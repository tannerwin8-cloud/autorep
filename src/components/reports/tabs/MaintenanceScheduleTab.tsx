"use client"
import { MaintenanceScheduleReport } from "@/components/reports/MaintenanceScheduleReport"
import { Machine } from "@/types/reports"

interface Props {
    overdueList: Machine[]
    upcomingList: Machine[]
    maintenanceMap: Map<string, number>
}

export function MaintenanceScheduleTab({ overdueList, upcomingList, maintenanceMap }: Props) {
    return <MaintenanceScheduleReport overdueList={overdueList} upcomingList={upcomingList} maintenanceMap={maintenanceMap} />
}
