import { createClient } from '@/utils/supabase/server'
import { supabaseServer } from '@/lib/supabaseServer'
import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'

export async function POST(request: Request) {
    try {
        const supabase = await createClient()

        // 1. Verify Authentication
        const cookieStore = await cookies()
        const currentUsername = cookieStore.get('vincons_username')?.value
        if (!currentUsername) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        // 2. Verify Authorization (Admin only)
        const { data: dbUsers } = await supabaseServer
            .from('users')
            .select('role')
            .eq('username', currentUsername)
            .limit(1)

        const dbUser = dbUsers?.[0]
        const currentUserRole = dbUser?.role
        const isSuperAdmin = currentUserRole === 'super_admin' || currentUserRole === 'admin' || currentUserRole === 'admin_tong'
        const isProjectAdmin = currentUserRole === 'project_admin'

        // Allow Super Admin OR Project Admin (who now has 'users:manage' permission concept)
        if (!isSuperAdmin && !isProjectAdmin) {
            return NextResponse.json({ error: 'Forbidden: Admin access required' }, { status: 403 })
        }

        // 3. Parse Request
        const { id, username, password, name, role, department, assigned_projects, permissions } = await request.json()

        if (!username || !name) {
            return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
        }

        const email = username.includes('@') ? username : `${username}@vincons.com`
        let authUserId: string | null = null
        let targetUserId: number | null = id || null

        // Prep metadata payload securely
        const safeMetadata: any = { username, name, role }
        if (Array.isArray(permissions)) {
            safeMetadata.permissions = permissions
        }

        if (id) {
            // --- UPDATE EXISTING USER ---
            const { data: existingUser } = await supabaseServer
                .from('users')
                .select('auth_user_id')
                .eq('id', id)
                .single()

            authUserId = existingUser?.auth_user_id

            // Update Auth if password provided
            if (authUserId) {
                const updateData: any = {
                    user_metadata: safeMetadata
                }
                if (password) updateData.password = password

                await supabaseServer.auth.admin.updateUserById(authUserId, updateData)
            } else {
                // If user exists in DB but not in Auth, create Auth entry
                const { data: newAuth, error: createAuthError } = await supabaseServer.auth.admin.createUser({
                    email,
                    password: password || 'Vincons@2026', // Default if not provided
                    email_confirm: true,
                    user_metadata: safeMetadata
                })
                if (!createAuthError) authUserId = newAuth.user.id
            }

            // Update public.users
            const payload: any = { username, name, role, department }
            if (Array.isArray(permissions)) {
                payload.custom_permissions = permissions // Also save to public.users just in case
            }
            if (authUserId) {
                payload.auth_user_id = authUserId
                payload.auth_id = authUserId
            }
            if (password) payload.password = password

            const { error: dbError } = await supabaseServer
                .from('users')
                .update(payload)
                .eq('id', id)

            if (dbError) throw dbError

        } else {
            // --- CREATE NEW USER ---
            if (!password) {
                return NextResponse.json({ error: 'Mật khẩu là bắt buộc khi tạo mới' }, { status: 400 })
            }

            const { data: authData, error: createAuthError } = await supabaseServer.auth.admin.createUser({
                email,
                password,
                email_confirm: true,
                user_metadata: safeMetadata
            })

            if (createAuthError) {
                // Check multiple variations of the 'User Exists' error message
                const msg = createAuthError.message;
                const isDuplicate = msg.includes('already has been registered') || msg.includes('User already registered');

                if (isDuplicate) {
                    // Try to list users to find the ID (Increase limit to find hidden users)
                    // Note: This is an expensive operation but necessary for recovery of orphaned accounts
                    const { data: listData, error: listError } = await supabaseServer.auth.admin.listUsers({ page: 1, perPage: 1000 })

                    if (listError) throw listError

                    const existingAuth = listData.users.find((u: any) => u.email?.toLowerCase() === email.toLowerCase())

                    if (existingAuth) {
                        authUserId = existingAuth.id
                        // Proceed to link/update public.users using this found ID
                    } else {
                        // Exists in Auth but not found in list (maybe > 1000 users? or inconsistency)
                        return NextResponse.json({
                            error: 'Tên đăng nhập đã tồn tại trong hệ thống. Vui lòng chọn tên khác hoặc liên hệ Admin để kiểm tra.'
                        }, { status: 400 })
                    }
                } else {
                    throw createAuthError
                }
            } else {
                authUserId = authData.user.id
            }

            const payload: any = {
                username,
                password,
                name,
                role,
                department,
                auth_user_id: authUserId,
                auth_id: authUserId
            }
            if (Array.isArray(permissions)) {
                payload.custom_permissions = permissions
            }

            const { data: newUser, error: dbError } = await supabaseServer
                .from('users')
                .upsert(payload, { onConflict: 'username' })
                .select()
                .single()

            if (dbError) throw dbError
            targetUserId = Number(newUser.id)
        }

        // 6. Sync Project Members
        if (targetUserId && assigned_projects !== undefined) {
            const projectIds = Array.isArray(assigned_projects) ? assigned_projects.map(pid => Number(pid)) : []

            // Delete existing (simple full replacement strategy)
            await supabaseServer.from('project_members').delete().eq('user_id', targetUserId)

            if (projectIds.length > 0) {
                // A. Resolve Department ID
                let departmentId: string | null = null;
                if (department && typeof department === 'string' && department.trim() !== '') {
                    // Sanitize input to prevent PostgREST SQL injection
                    const cleanDept = department.trim().replace(/["',]/g, '');

                    // Try case-insensitive match
                    const { data: existingDept } = await supabaseServer
                        .from('description')
                        .select('id')
                        .or(`code.ilike."${cleanDept}",name.ilike."${cleanDept}"`)
                        .limit(1)
                        .maybeSingle(); // Use maybeSingle to avoid errors if 0 rows

                    if (existingDept) {
                        departmentId = existingDept.id;
                    } else {
                        // Create new Department (Master Data) on the fly
                        const { data: newDept, error: createDeptError } = await supabaseServer
                            .from('description')
                            .insert({ code: cleanDept, name: cleanDept })
                            .select('id')
                            .single();

                        if (newDept) {
                            departmentId = newDept.id;
                        } else {
                            // If create failed (e.g. race condition), try fetch one last time
                            const { data: retryDept } = await supabaseServer
                                .from('description')
                                .select('id')
                                .or(`code.ilike."${cleanDept}",name.ilike."${cleanDept}"`)
                                .maybeSingle();
                            if (retryDept) departmentId = retryDept.id;
                        }
                    }
                }

                // B. Insert Members with Role & Department
                const records = projectIds.map(pid => ({
                    user_id: targetUserId,
                    project_id: pid,
                    role: role,
                    department_id: departmentId
                }))

                const { error: insertError } = await supabaseServer.from('project_members').insert(records)

                if (insertError) {
                    console.error('Error syncing project members:', insertError)
                    throw new Error(`Lỗi cập nhật dự án: ${insertError.message}`)
                }
            }
        }

        return NextResponse.json({ success: true })

    } catch (error: any) {
        console.error('API Error (User Admin):', error)
        return NextResponse.json({ error: error.message }, { status: 500 })
    }
}
