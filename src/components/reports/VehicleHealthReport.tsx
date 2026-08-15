"use client"

import { useState, useMemo } from "react"
// Trỏ về đúng vị trí mới tại technical/vehicle-health
import { useVehicleHealth } from "@/app/technical/vehicle-health/useVehicleHealth"
import { VehicleFilterBar } from "@/app/technical/vehicle-health/VehicleFilterBar"
import { VehicleCard } from "@/app/technical/vehicle-health/VehicleCard"

interface VehicleHealthReportProps {
    projectId: string
    initialData?: any[]
    isLoading?: boolean
}

export function VehicleHealthReport({ projectId, initialData = [], isLoading = false }: VehicleHealthReportProps) {
    const [searchQuery, setSearchQuery] = useState("")
    const [filterStatus, setFilterStatus] = useState<"all" | "critical" | "stable">("all")

    const machinesData = initialData

    const displayMachines = useMemo(() => {
        if (!machinesData) return []
        return machinesData.filter((m: any) => {
            const matchesSearch = 
                (m.code || "").toLowerCase().includes(searchQuery.toLowerCase()) || 
                (m.name || "").toLowerCase().includes(searchQuery.toLowerCase())
            
            const matchesFilter = filterStatus === "all" ? true :
                                filterStatus === "critical" ? m.healthScore < 50 : 
                                m.healthScore >= 50
            
            return matchesSearch && matchesFilter
        })
    }, [machinesData, searchQuery, filterStatus])

    const criticalCount = useMemo(() => 
        machinesData.filter((m: any) => m.healthScore < 50).length
    , [machinesData])

    if (isLoading) {
        return <div className="p-10 text-center text-slate-400 italic">Đang tải dữ liệu sức khỏe...</div>
    }

    return (
        <div className="space-y-6">
            <VehicleFilterBar 
                searchQuery={searchQuery}
                setSearchQuery={setSearchQuery}
                filterStatus={filterStatus}
                setFilterStatus={setFilterStatus}
                totalCount={machinesData.length}
                criticalCount={criticalCount}
            />

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {displayMachines.map((m: any) => (
                    <VehicleCard key={m.id} machine={m} />
                ))}
            </div>

            {displayMachines.length === 0 && (
                <div className="text-center py-10 bg-slate-50 rounded-2xl border-2 border-dashed border-slate-200">
                    <p className="text-slate-400 italic">Không có dữ liệu thiết bị cho dự án này</p>
                </div>
            )}
        </div>
    )
}
