import { supabaseServer } from "@/lib/supabaseServer"
import { ReportsContent } from "@/components/reports/ReportsContent"

export const metadata = {
    title: "Báo cáo",
    description: "Báo cáo hoạt động và phân tích trạng thái thiết bị",
}

export const dynamic = 'force-dynamic';

export default async function ReportsPage() {
    // 1. Fetch Summary Stats - FAST (0.01s)
    // Synchronized with VehicleManager logic
    const [
        { count: totalCount },
        { count: overdueCount },
        { count: maintenanceCount },
        { count: activeCount }
    ] = await Promise.all([
        supabaseServer.from('machines').select('*', { count: 'exact', head: true }),
        supabaseServer.from('machines').select('*', { count: 'exact', head: true }).eq('is_overdue', true),
        // Match VehicleManager's "Bảo dưỡng" (18) which includes status AND upcoming (<50h)
        // Note: For TRUE parity, we check status or trigger-based flags if available
        supabaseServer.from('machines').select('*', { count: 'exact', head: true })
            .or('status.in.(maintenance,broken),gio_con_lai.lte.50'),
        supabaseServer.from('machines').select('*', { count: 'exact', head: true })
            .eq('status', 'active').eq('is_overdue', false).gt('gio_con_lai', 50)
    ])

    const summaryStats = {
        total: totalCount || 0,
        overdue: overdueCount || 0,
        maintenance: maintenanceCount || 0,
        active: activeCount || 0
    }

    // 2. Fetch ALL machines (Still needed for details, but we can now show stats immediately)
    let allMachines: any[] = []
    let hasMore = true
    let page = 0
    const pageSize = 1000

    while (hasMore) {
        const { data, error } = await supabaseServer
            .from('machines')
            .select(`
                id, code, name, status, current_hours, project_name, project_id, model, 
                department, department_id, description, is_overdue,
                maintenance_interval, maintenance_status, 
                last_maintenance_hours, odo_gio_thuc_hien_bd,
                next_maintenance_hours, odo_gio_bd_ke_tiep,
                gio_con_lai
            `)
            .range(page * pageSize, (page + 1) * pageSize - 1)

        if (error || !data || data.length === 0) {
            hasMore = false
        } else {
            allMachines = [...allMachines, ...data]
            if (data.length < pageSize) hasMore = false
            page++
        }
    }

    // 2. Fetch today's logs (Server-side filtering for efficiency)
    const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }) // "YYYY-MM-DD"

    const { data: logsToday, error: logsError } = await supabaseServer
        .from('daily_logs')
        .select('*')
        .eq('date', today)
        .order('created_at', { ascending: false })

    if (logsError) {
        console.error("Error fetching today's logs:", logsError)
    }

    // Fetch some recent logs for the debug table
    const { data: recentLogs } = await supabaseServer
        .from('daily_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50)

    // 3. Fetch maintenance standards
    console.log(`[ReportsPage] Target VN Date: ${today}`)
    console.log(`[ReportsPage] Logs Matched for Today (${today}): ${logsToday?.length}`)

    // 3. Fetch maintenance standards
    const { data: maintenanceStandards } = await supabaseServer
        .from('maintenance_standards')
        .select('*')
        .limit(10000)

    // 4. Fetch department descriptions (new)
    const { data: departmentDescriptions } = await supabaseServer
        .from('description')
        .select('id, code, name')
        .limit(1000)

    return (
        <ReportsContent
            machines={allMachines}
            totalMachines={allMachines.length}
            summaryStats={summaryStats}
            logsToday={logsToday || []}
            recentLogs={recentLogs}
            maintenanceStandards={maintenanceStandards || []}
            departmentDescriptions={departmentDescriptions || []}
        />
    )
}
