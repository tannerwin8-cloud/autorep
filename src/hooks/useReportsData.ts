import { useMemo } from "react"
import { getMaintenanceInfo } from "@/lib/utils/maintenance"
import { Machine, MaintenanceStandard, DepartmentDescription, SummaryStats } from "@/types/reports"

interface UseReportsDataProps {
    machines: Machine[]
    selectedProject: string
    maintenanceStandards: MaintenanceStandard[]
    logsToday: any[]
    recentLogs: any[]
    departmentDescriptions: DepartmentDescription[]
    summaryStats: SummaryStats
    inventoryData?: any
    warehouseMaterials?: any[]
}

export function useReportsData({
    machines,
    selectedProject,
    maintenanceStandards,
    logsToday,
    recentLogs,
    departmentDescriptions,
    summaryStats,
    inventoryData,
    warehouseMaterials = []
}: UseReportsDataProps) {
    // 1. Filtered Machines
    const filteredMachines = useMemo(() => {
        if (!selectedProject || selectedProject === "all") return machines
        
        return machines.filter(m => 
            String(m.project_id) === String(selectedProject) || 
            String(m.project_name) === String(selectedProject)
        )
    }, [machines, selectedProject])

    // 2. Maintenance Map
    const maintenanceMap = useMemo(() => {
        const map = new Map()
        maintenanceStandards?.forEach(std => map.set(std.machine_code, std.interval_hours))
        return map
    }, [maintenanceStandards])

    // 3. Categorized Data
    const categorizedData = useMemo(() => {
        const lists = {
            overdueList: [] as Machine[],
            maintenanceList: [] as Machine[],
            activeList: [] as Machine[],
            brokenList: [] as Machine[],
            upcomingList: [] as Machine[]
        }

        filteredMachines.forEach(m => {
            const info = getMaintenanceInfo(m, maintenanceMap)
            if (info.isOverdue) lists.overdueList.push(m)
            else if (info.isMaint) lists.maintenanceList.push(m)
            else if (m.status === 'active') lists.activeList.push(m)
            else lists.brokenList.push(m)

            if (info.displayRemaining !== null && info.displayRemaining > 0 && info.displayRemaining <= 50) {
                lists.upcomingList.push(m)
            }
        })
        return lists
    }, [filteredMachines, maintenanceMap])

    // 4. Daily Log Stats
    const reportedCodes = useMemo(() => 
        new Set(logsToday?.map(l => String(l.machine_code || '').trim().toUpperCase()) || []),
    [logsToday])

    const reportedVehicles = useMemo(() => 
        filteredMachines.filter(m => reportedCodes.has(String(m.code || '').trim().toUpperCase())),
    [filteredMachines, reportedCodes])

    const unreportedVehicles = useMemo(() => 
        filteredMachines.filter(m => !reportedCodes.has(String(m.code || '').trim().toUpperCase())),
    [filteredMachines, reportedCodes])

    // 5. Overall Stats
    const stats = useMemo(() => {
        const isAll = selectedProject === "all"
        const total = isAll ? summaryStats.total : filteredMachines.length
        const activeCount = isAll ? summaryStats.active : categorizedData.activeList.length
        const maintenanceCount = isAll ? summaryStats.maintenance : categorizedData.maintenanceList.length
        const overdueCount = isAll ? summaryStats.overdue : categorizedData.overdueList.length
        const activePercent = total > 0 ? ((activeCount / total) * 100).toFixed(1) : 0

        return {
            total,
            activeCount,
            maintenanceCount,
            overdueCount,
            activePercent
        }
    }, [selectedProject, summaryStats, filteredMachines, categorizedData])

    // 6. Data Anomalies
    const dataAnomalies = useMemo(() => {
        const anomalies: any[] = []
        const logsByMachine: Record<string, any[]> = {}
        recentLogs?.forEach(log => {
            if (!logsByMachine[log.machine_code]) logsByMachine[log.machine_code] = []
            logsByMachine[log.machine_code].push(log)
        })

        Object.entries(logsByMachine).forEach(([code, machineLogs]) => {
            const sorted = machineLogs.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
            for (let i = 1; i < sorted.length; i++) {
                const prev = sorted[i - 1], curr = sorted[i]
                const hoursDiff = (curr.hours_next || curr.hours_added) - (prev.hours_next || prev.hours_added)
                const dayDiff = (new Date(curr.date).getTime() - new Date(prev.date).getTime()) / (1000 * 60 * 60 * 24)

                if (hoursDiff < 0) {
                    anomalies.push({ machine_code: code, type: 'error', message: `Số giờ bị lùi (${prev.hours_next || prev.hours_added}h -> ${curr.hours_next || curr.hours_added}h)`, date: curr.date, value: hoursDiff })
                } else if (dayDiff > 0 && dayDiff <= 1.5 && hoursDiff > 24) {
                    anomalies.push({ machine_code: code, type: 'error', message: `Số giờ tăng bất thường (${hoursDiff}h/ngày)`, date: curr.date, value: hoursDiff })
                }
            }
        })

        // NEW: Inventory Anomalies
        warehouseMaterials?.forEach(m => {
            if (m.stock_vincons < 0 || m.stock_vinalpha < 0) {
                anomalies.push({
                    machine_code: m.code || "KHO",
                    type: 'error',
                    message: `Vật tư [${m.name}] bị âm tồn kho (${m.stock_vincons}/${m.stock_vinalpha}).`,
                    date: new Date().toISOString()
                })
            }
            if (m.price > 1000000 && !m.min_stock) {
                anomalies.push({
                    machine_code: m.code || "KHO",
                    type: 'warning',
                    message: `Vật tư giá trị cao (>1tr) chưa thiết lập ngưỡng ROP.`,
                    date: new Date().toISOString()
                })
            }
        })

        // NEW: Project Snapshot Audit
        machines.forEach(m => {
            if (!m.project_id || !m.project_name) {
                anomalies.push({
                    machine_code: m.code,
                    type: 'warning',
                    message: "Máy chưa được gán Dự án hoặc thiếu Snapshot dự án.",
                    date: (m as any).created_at || new Date().toISOString()
                })
            }
        })

        return anomalies.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    }, [recentLogs, warehouseMaterials, machines])

    // 7. Department Stats
    const deptStats = useMemo(() => {
        const stats: Record<string, Record<string, { count: number, vehicles: Machine[] }>> = {}
        const idMap = new Map(departmentDescriptions.map(d => [d.id, d.name]))
        const codeMap = new Map(departmentDescriptions.map(d => [String(d.code).trim().toLowerCase(), d.name]))

        filteredMachines.forEach(m => {
            const p = m.project_name || 'Chưa phân loại'
            const d = (m.department_id && idMap.get(m.department_id)) || (m.department && codeMap.get(m.department.trim().toLowerCase())) || m.department || 'Chưa xác định'
            if (!stats[p]) stats[p] = {}
            if (!stats[p][d]) stats[p][d] = { count: 0, vehicles: [] }
            stats[p][d].count++; stats[p][d].vehicles.push(m)
        })
        return Object.entries(stats).sort(([, a], [, b]) => Object.values(b).reduce((s, v) => s + v.count, 0) - Object.values(a).reduce((s, v) => s + v.count, 0))
    }, [filteredMachines, departmentDescriptions])

    // 8. Mapping Audit
    const mappingAudit = useMemo(() => ({
        unmappedMachines: filteredMachines.filter(m => !m.department_id && !m.department),
        invalidDeptCodes: filteredMachines.filter(m => {
            const deptCodes = new Set(departmentDescriptions.map(d => String(d.code).trim().toLowerCase()))
            if (m.department_id && departmentDescriptions.some(d => d.id === m.department_id)) return false
            return m.department && !deptCodes.has(m.department.trim().toLowerCase())
        }),
        departmentsWithNoMachines: departmentDescriptions.filter(d => {
            const hasMachines = filteredMachines.some(m => 
                m.department_id === d.id || 
                String(m.department).trim().toLowerCase() === String(d.code).trim().toLowerCase()
            )
            return !hasMachines
        })
    }), [filteredMachines, departmentDescriptions])

    return {
        filteredMachines,
        categorizedData,
        reportedVehicles,
        unreportedVehicles,
        stats,
        dataAnomalies,
        deptStats,
        mappingAudit,
        maintenanceMap
    }
}
