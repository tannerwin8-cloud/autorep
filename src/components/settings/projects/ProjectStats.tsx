"use client"

import * as React from "react"
import { supabase } from "@/lib/supabaseClient"

export function ProjectStats() {
    const [stats, setStats] = React.useState({
        totalMachines: 0,
        machinesWithProject: 0,
        totalProjects: 0
    })
    const [loading, setLoading] = React.useState(true)

    React.useEffect(() => {
        async function fetchStats() {
            try {
                // 1. Total Machines
                const { count: totalMachinesCount } = await supabase
                    .from('machines')
                    .select('*', { count: 'exact', head: true })

                // 2. Machines with projects (project_id is not null)
                const { count: machinesWithProjectCount } = await supabase
                    .from('machines')
                    .select('*', { count: 'exact', head: true })
                    .not('project_id', 'is', null)

                // 3. Total Projects
                const { count: totalProjectsCount } = await supabase
                    .from('projects')
                    .select('*', { count: 'exact', head: true })

                setStats({
                    totalMachines: totalMachinesCount || 0,
                    machinesWithProject: machinesWithProjectCount || 0,
                    totalProjects: totalProjectsCount || 0
                })
            } catch (error) {
                console.error("Error fetching project stats:", error)
            } finally {
                setLoading(false)
            }
        }

        fetchStats()
    }, [])

    if (loading) {
        return (
            <div className="flex items-center gap-4 text-sm text-gray-400 bg-white/50 px-4 py-2 rounded-md border shadow-sm animate-pulse">
                Đang tải thống kê...
            </div>
        )
    }

    return (
        <div className="flex items-center gap-4 text-sm text-gray-500 bg-white px-4 py-2 rounded-md border shadow-sm w-fit">
            <div className="flex items-center gap-2">
                <span className="font-semibold text-gray-700">Tổng xe:</span>
                <span className="tabular-nums">{stats.totalMachines.toLocaleString()}</span>
            </div>
            <div className="h-4 w-px bg-gray-300" />
            <div className="flex items-center gap-2">
                <span className="font-semibold text-gray-700">Xe có dự án:</span>
                <span className="text-green-600 tabular-nums">{stats.machinesWithProject.toLocaleString()}</span>
            </div>
            <div className="h-4 w-px bg-gray-300" />
            <div className="flex items-center gap-2">
                <span className="font-semibold text-gray-700">Dự án:</span>
                <span className="text-blue-600 tabular-nums">{stats.totalProjects.toLocaleString()}</span>
            </div>
        </div>
    )
}
