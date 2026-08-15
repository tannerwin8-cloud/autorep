import { Metadata } from "next"
import { cookies } from "next/headers"
import { createClient } from "@/utils/supabase/server"
import { supabaseServer } from "@/lib/supabaseServer" // For service role data fetching
import { fetchAllData } from "@/lib/supabase-data" // For bypassing 1000-row limit
import { VehicleManager } from "@/components/vehicles/VehicleManager"
import { checkIsSuperAdmin } from "@/constants/roleDefinitions"

export const metadata: Metadata = {
    title: "Quản lý Xe",
    description: "Danh sách và trạng thái hoạt động của xe máy thiết bị",
}

export const dynamic = 'force-dynamic';

export default async function VehiclesPage({
    searchParams
}: {
    searchParams: Promise<{
        page?: string,
        q?: string,
        project?: string,
        ncc?: string,
        dept?: string,
        status?: string
    }>
}) {
    // 1. Get User Session & Permissions using cookie-based auth
    const cookieStore = await cookies()
    const cookieUsername = cookieStore.get('vincons_username')?.value
    const cookieRole = cookieStore.get('vincons_role')?.value

    // Clean up string-serialized undefined/null from cookies
    let resolvedUsername = cookieUsername || ''
    if (resolvedUsername === 'undefined' || resolvedUsername === 'null' || !resolvedUsername.trim()) {
        resolvedUsername = ''
    }

    console.log(`[VehiclesPage] Auth Check:
      - Cookie Username: ${cookieUsername !== undefined ? `"${cookieUsername}"` : 'undefined'}
      - Cookie Role: ${cookieRole !== undefined ? `"${cookieRole}"` : 'undefined'}
      - Resolved Username: "${resolvedUsername}"`)

    // Fetch user details from public.users for scoping
    let dbUser: any = null
    if (resolvedUsername) {
        const { data, error } = await supabaseServer
            .from('users')
            .select('id, role, assigned_projects')
            .eq('username', resolvedUsername)
            .maybeSingle()
        
        if (error) {
            console.error(`[VehiclesPage] Error querying user "${resolvedUsername}":`, error)
        } else {
            dbUser = data
        }
    }

    // Clean up and resolve role
    let rawRole = dbUser?.role || cookieRole || 'observer'
    if (rawRole === 'undefined' || rawRole === 'null' || !rawRole.trim()) {
        rawRole = 'observer'
    }
    const role = rawRole.toLowerCase().trim()

    // Robust Super Admin Check using centralized logic
    const isSuperAdmin = checkIsSuperAdmin(role, resolvedUsername)

    // Robust Project ID parsing (Legacy)
    const rawProjectIds = (dbUser?.assigned_projects as any) || []
    let assignedProjectIds: number[] = []

    try {
        const parsed = typeof rawProjectIds === 'string' ? JSON.parse(rawProjectIds) : rawProjectIds
        assignedProjectIds = Array.isArray(parsed)
            ? parsed.map(id => Number(id)).filter(id => !isNaN(id))
            : []
    } catch (e) {
        console.warn("[VehiclesPage] Failed to parse assigned projects", e)
    }

    // NEW: Fetch Granular Permissions from project_members
    let permissionFilterString = ""
    let granularMode = false

    if (!isSuperAdmin && dbUser?.id) {
        const { data: members, error: pmError } = await supabaseServer
            .from('project_members')
            .select('project_id, department_id, role')
            .eq('user_id', dbUser.id)

        if (pmError) {
            console.error(`[VehiclesPage] Error querying project members for user ${dbUser.id}:`, pmError)
        } else if (members && members.length > 0) {
            granularMode = true
            const conditions: string[] = []

            members.forEach(m => {
                // Logic: 
                // 1. If 'project_admin', they usually oversee the whole project (View All in Project).
                // 2. For ANY other role (Site Manager, Technician, etc.), if they have a `department_id`, restrict them.
                // 3. If `department_id` is NULL, they see the whole project (Legacy behavior or General Staff).

                if (m.role === 'project_admin' || !m.department_id) {
                    conditions.push(`project_id.eq.${m.project_id}`)
                } else {
                    // Restricted to Department
                    conditions.push(`and(project_id.eq.${m.project_id},department_id.eq.${m.department_id})`)
                }
            })

            if (conditions.length > 0) {
                permissionFilterString = conditions.join(',')
            }
        }
    }

    // 2. PARSE FILTERS FROM URL
    const params = await searchParams
    const q = params.q || ""
    const currentPage = Number(params.page) || 0

    // Log complete auth & permission resolution before fetch
    console.log(`[VehiclesPage] Scoping Summary:
      - DB User ID: ${dbUser?.id || 'null'}
      - Role: "${role}"
      - isSuperAdmin: ${isSuperAdmin}
      - Granular Mode: ${granularMode}
      - Legacy Projects Count: ${assignedProjectIds.length} (${JSON.stringify(assignedProjectIds)})
      - Scoping Filter String: "${permissionFilterString || 'none'}"`)

    // 3. FETCH OPTIMIZED DATA FROM VIEW (5.1)
    // 3. FETCH OPTIMIZED DATA FROM VIEW (5.1)

    const { data: machinesData, error: fetchError } = await fetchAllData('v_machines_full_stats', {
        select: '*',
        client: supabaseServer,
        filter: (query) => {
            // Apply search filter (Server side for efficiency)
            if (q) {
                const terms = q.split(/\s+/).filter(Boolean)
                if (terms.length > 0) {
                    const orConditions = terms.map(term => 
                        `code.ilike.%${term}%,model.ilike.%${term}%,name.ilike.%${term}%,serial_number.ilike.%${term}%`
                    ).join(',')
                    query = query.or(orConditions)
                }
            }

            // Apply security scoping
            if (!isSuperAdmin) {
                if (granularMode) {
                    // Use granular permissions (Project + Department)
                    if (permissionFilterString) {
                        query = query.or(permissionFilterString)
                    } else {
                        // User exists in members table but has no valid rows? Block access.
                        query = query.eq('id', '00000000-0000-0000-0000-000000000000')
                    }
                } else if (assignedProjectIds.length > 0) {
                    // Fallback to Legacy Array
                    query = query.in('project_id', assignedProjectIds)
                } else {
                    // No access (Fallback for observer/unconfigured accounts)
                    console.log(`[VehiclesPage] resticting all access for user: "${resolvedUsername}"`)
                    query = query.eq('id', '00000000-0000-0000-0000-000000000000')
                }
            } else {
                // Super Admin sees all - No filter added
                // console.log(`[VehiclesPage] Query running with Super Admin bypass (unfiltered)`)
            }

            return query
        },
        order: { column: 'code', ascending: true }
    })

    if (fetchError) {
        console.error('[VehiclesPage] View Fetch Error:', fetchError)
        return (
            <div className="p-8 text-red-500 bg-red-50 rounded-xl border border-red-200">
                <h3 className="font-extrabold text-xl mb-2">Lỗi truy vấn dữ liệu (View Fetch Error)</h3>
                <pre className="p-4 bg-white rounded border text-xs overflow-auto">
                    {JSON.stringify(fetchError, null, 2)}
                </pre>
            </div>
        )
    }

    const allMachines = machinesData || []
    // console.log(`[VehiclesPage] Fetched ${allMachines.length} machines.`);
    const totalCount = allMachines.length

    // 4. CALCULATE ACCURATE STATS (Local calculation from fetched data is faster than 4 remote calls)
    const stats = {
        total: allMachines.length,
        overdue: allMachines.filter((m: any) => m.computed_is_overdue).length,
        maintenance: allMachines.filter((m: any) => m.status === 'maintenance').length,
        safe: 0
    }
    stats.safe = stats.total - stats.overdue - stats.maintenance

    // 5. ASSEMBLE FINAL DATA & PROJECTS LIST
    const finalMachines = allMachines.map((m: any) => ({
        ...m,
        // Map view names back to frontend expected keys
        projects: m.project_details,
        last_log_date: m.computed_last_update,
        is_overdue: m.computed_is_overdue
    }))

    // Fetch projects for filters
    const { data: projectsTable } = await supabaseServer.from("projects").select("id, name")
    const projectsFromMachines = Array.from(new Set(allMachines.map((m: any) => m.project_details?.name).filter(Boolean)))
    const projectsFromTable = projectsTable?.map(p => p.name).filter(Boolean) || []
    const projects = Array.from(new Set([...projectsFromMachines, ...projectsFromTable])).sort() as string[]

    // Fetch Departments (Master Data)
    const { data: departments } = await supabaseServer.from("description").select("id, code, name").order('name', { ascending: true })

    return (
        <div className="space-y-6">
            <VehicleManager
                initialMachines={finalMachines}
                totalCount={totalCount || 0}
                currentPage={currentPage}
                initialStats={stats}
                maintenanceStandards={[]} // No longer fetching massive standards table
                projects={projects}
                projectsList={projectsTable || []}
                departmentDescriptions={departments || []}
            />
        </div>
    )
}
