import { Metadata } from "next"
import { UserList } from "@/components/settings/users/UserList"
import { supabaseServer } from "@/lib/supabaseServer"
import { createClient } from "@/utils/supabase/server"
import { redirect } from "next/navigation"
import { cookies } from "next/headers"
import { checkIsSuperAdmin } from "@/constants/roleDefinitions"

export const metadata: Metadata = {
    title: "Quản lý Nhân sự | Settings",
    description: "Quản lý tài khoản, phân quyền và phòng ban.",
}

export const dynamic = 'force-dynamic';

export default async function UsersPage() {
    const supabase = await createClient()

    // 1. Verify Authentication via cookies (since we use custom auth)
    const cookieStore = await cookies()
    const username = cookieStore.get('vincons_username')?.value

    if (!username) {
        redirect('/login?returnUrl=/settings/users')
    }

    // 2. Fetch requester profile to check role and projects
    const { data: dbUser } = await supabaseServer
        .from('users')
        .select('*')
        .eq('username', username)
        .single()

    if (!dbUser) {
        return <div className="p-8 text-center text-red-500 font-bold">Lỗi: Không tìm thấy hồ sơ người dùng trong hệ thống.</div>
    }

    const isSuperAdmin = checkIsSuperAdmin(dbUser.role, dbUser.username)

    // 3. Build filtered query for users
    let query = supabaseServer
        .from('v_users_full')
        .select('*')

    // If not super admin, restrict view. 
    // site_manager and project_admin can see users in their projects.
    // technician/observer shouldn't even be here (handled by UI visibility, but let's be safe)
    if (!isSuperAdmin) {
        if (dbUser.role === 'project_admin' || dbUser.role === 'site_manager') {
            // Get user's assigned projects
            const { data: memberRecords } = await supabaseServer
                .from('project_members')
                .select('project_id')
                .eq('user_id', dbUser.id)

            const projectIds = memberRecords?.map(m => m.project_id) || []

            if (projectIds.length > 0) {
                // In v_users_full, assigned_project_ids is likely an array. 
                // We want users who have an overlap with requester's projects.
                // Note: v_users_full logic depends on how it's defined. 
                // Assuming it's a view, we can use filter operators.
                query = query.filter('assigned_project_ids', 'ov', `{${projectIds.join(',')}}`)
            } else {
                // Not assigned to any project, shouldn't see anyone (or maybe just self)
                query = query.eq('id', dbUser.id)
            }
        } else {
            // Low level users only see themselves
            query = query.eq('id', dbUser.id)
        }
    }

    const { data: rawUsers } = await query.order('created_at', { ascending: false })

    // Compatibility Layer: Mapping View columns to Component props
    const users = rawUsers?.map((u: any) => ({
        ...u,
        role: u.system_role, // Align with UserList's expectation
        assigned_projects: u.assigned_project_ids,
        project_details: u.project_assignments // Align with UserList's item rendering
    })) || []

    // Fetch projects for the dialog/filters
    let projectQuery = supabaseServer.from('projects').select('id, name, description, department')
    if (!isSuperAdmin) {
        const { data: memberRecords } = await supabaseServer
            .from('project_members')
            .select('project_id')
            .eq('user_id', dbUser.id)
        const projectIds = memberRecords?.map(m => m.project_id) || []
        projectQuery = projectQuery.in('id', projectIds)
    }
    const { data: projects } = await projectQuery

    // Fetch Departments (Master Data)
    const { data: departments } = await supabaseServer.from('description').select('id, code, name').order('name', { ascending: true })

    return (
        <div className="space-y-6 pb-8">
            <div className="space-y-2">
                <h1 className="text-2xl font-bold tracking-tight text-gray-900">Quản lý Nhân sự</h1>
                <p className="text-gray-500 text-sm">Quản lý danh sách nhân viên, tài khoản đăng nhập và phân quyền dự án.</p>
            </div>
            <UserList
                initialUsers={users || []}
                initialProjects={projects || []}
                initialDepartments={departments || []}
            />
        </div>
    )
}
