import { Metadata } from "next"
import { LogManager } from "@/components/logs/LogManager"
import { LogsHeader } from "@/components/logs/LogsHeader"
import { LogService, MachineService } from "@/services"
import { DailyLog, Machine } from "@/types"

export const metadata: Metadata = {
    title: "Nhật trình",
    description: "Quản lý ODO và lịch trình phương tiện",
}

export const dynamic = 'force-dynamic';

export default async function LogsPage() {
    // 1. Fetch data through services
    const [logsResult, machinesRes] = await Promise.all([
        LogService.getRecent(100),
        MachineService.getAll()
    ])

    const machines = (machinesRes.data || []) as Machine[]
    const logs = logsResult.data || []

    // Create a Map for quick lookup: code -> info
    const machineMap = new Map<string, { project_name: string, department: string }>()
    machines.forEach(m => {
        if (m.code) {
            machineMap.set(m.code, {
                project_name: m.project_name || '',
                department: m.department || ''
            })
        }
    })

    // 2. Map info into logs
    const formattedLogs = logs.map((log: any) => {
        const info = machineMap.get(log.machine_code)
        return {
            ...log,
            machines: {
                code: log.machine_code,
                project_name: info?.project_name || null,
                department: info?.department || null
            }
        }
    }) || []

    // 3. Extract filters
    const distinctProjects = Array.from(new Set(machines.map(m => m.project_name).filter(Boolean))) as string[]
    const distinctDepartments = Array.from(new Set(machines.map(m => m.department).filter(Boolean))) as string[]

    return (
        <div className="space-y-6">
            <LogsHeader />
            <LogManager
                initialLogs={formattedLogs}
                projects={distinctProjects}
                departments={distinctDepartments} // ADDED
                machinesList={machines || []}
            />
        </div>
    )
}
