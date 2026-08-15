"use client"
import Link from "next/link"
import { ArrowLeft, LayoutDashboard, FileText, ClipboardList, CalendarDays, ShieldAlert } from "lucide-react"
import { useState, useMemo, useEffect, Suspense } from "react"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useSearchParams } from "next/navigation"

// New Tab Components
import { OverviewTab } from "./tabs/OverviewTab"
import { DailyStatusTab } from "./tabs/DailyStatusTab"
import { MaintenanceDetailsTab } from "./tabs/MaintenanceDetailsTab"
import { MaintenanceScheduleTab } from "./tabs/MaintenanceScheduleTab"
import { DataAuditTab } from "./tabs/DataAuditTab"

// Shared Utilities
import { getMaintenanceInfo } from "@/lib/utils/maintenance"
import { useReportsData } from "@/hooks/useReportsData"
import { useProjectStore } from "@/store/useProjectStore"

import { Machine, SummaryStats, DepartmentDescription, MaintenanceStandard } from "@/types/reports"

interface ReportsContentProps {
    machines: Machine[]
    totalMachines: number
    summaryStats: SummaryStats
    logsToday: any[]
    recentLogs?: any[]
    maintenanceStandards: MaintenanceStandard[]
    departmentDescriptions?: DepartmentDescription[]
}

export function ReportsContent({
    machines,
    summaryStats,
    logsToday,
    recentLogs = [],
    maintenanceStandards,
    departmentDescriptions = []
}: ReportsContentProps) {
    const { selectedProject, setSelectedProject } = useProjectStore()
    const searchParams = useSearchParams()
    const defaultTab = searchParams.get('tab') || 'overview'

    useEffect(() => {
        // Sync with existing localStorage for compatibility (if any)
        const saved = localStorage.getItem('vincons_current_project')
        if (saved && saved !== selectedProject) setSelectedProject(saved)

        const handleProjectChange = (e: any) => {
            if (e.detail !== selectedProject) setSelectedProject(e.detail)
        }
        window.addEventListener('project-changed', handleProjectChange)
        return () => window.removeEventListener('project-changed', handleProjectChange)
    }, [selectedProject, setSelectedProject])

    const { 
        stats, 
        categorizedData, 
        reportedVehicles, 
        unreportedVehicles, 
        dataAnomalies, 
        deptStats, 
        mappingAudit,
        maintenanceMap
    } = useReportsData({
        machines,
        selectedProject,
        maintenanceStandards,
        logsToday,
        recentLogs,
        departmentDescriptions,
        summaryStats
    })

    const { total, activeCount, maintenanceCount, overdueCount, activePercent } = stats

    const [activeTab, setActiveTab] = useState(defaultTab)

    return (
        <Suspense fallback={<div className="flex items-center justify-center min-h-[400px] text-slate-500 font-medium">Đang tải báo cáo...</div>}>
            <div className="space-y-6 animate-in fade-in duration-500 pb-20">
                <header className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                    <div>
                        <Link href="/" className="flex items-center gap-2 text-sm text-gray-500 mb-2 hover:text-gray-900 transition-colors w-fit">
                            <ArrowLeft className="h-4 w-4" /> <span>Trở về</span>
                        </Link>
                        <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Trung tâm Báo cáo</h1>
                        <p className="text-slate-500">Phân tích dữ liệu vận hành và kỹ thuật.</p>
                    </div>
                    <Link href="/reports/create">
                        <Button className="bg-blue-600 hover:bg-blue-700 shadow-md shadow-blue-200">
                            Tạo báo cáo mới
                        </Button>
                    </Link>
                </header>

                <Tabs defaultValue={activeTab} onValueChange={setActiveTab} className="w-full space-y-6">
                    <TabsList className="bg-slate-100 p-1 rounded-xl w-full flex overflow-x-auto justify-start no-scrollbar border border-slate-200/50 shadow-sm">
                        <TabsTrigger value="overview" className="rounded-lg flex items-center gap-2 px-4 py-2 transition-all"><LayoutDashboard className="w-4 h-4" /> Tổng quan</TabsTrigger>
                        <TabsTrigger value="daily" className="rounded-lg flex items-center gap-2 px-4 py-2 transition-all"><FileText className="w-4 h-4" /> Tổng hợp</TabsTrigger>
                        <TabsTrigger value="details" className="rounded-lg flex items-center gap-2 px-4 py-2 transition-all"><ClipboardList className="w-4 h-4" /> Chi tiết BDSC</TabsTrigger>
                        <TabsTrigger value="schedule" className="rounded-lg flex items-center gap-2 px-4 py-2 transition-all"><CalendarDays className="w-4 h-4" /> Kế hoạch BD</TabsTrigger>
                        <TabsTrigger value="audit" className="rounded-lg flex items-center gap-2 relative px-4 py-2 transition-all">
                            <ShieldAlert className="w-4 h-4" /> Kiểm soát
                            {dataAnomalies.length > 0 && <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] w-4 h-4 rounded-full flex items-center justify-center font-bold shadow-sm">{dataAnomalies.length}</span>}
                        </TabsTrigger>
                    </TabsList>

                    <TabsContent value="overview" className="focus-visible:outline-none">
                        {activeTab === 'overview' && (
                            <OverviewTab 
                                total={total} activeCount={activeCount} maintenanceCount={maintenanceCount} overdueCount={overdueCount} activePercent={activePercent}
                                overdueList={categorizedData.overdueList} upcomingList={categorizedData.upcomingList} activeList={categorizedData.activeList}
                                maintenanceList={categorizedData.maintenanceList} brokenList={categorizedData.brokenList} deptStats={deptStats}
                                mappingAudit={mappingAudit} reportedVehicles={reportedVehicles} unreportedVehicles={unreportedVehicles} logsTodayCount={logsToday?.length || 0}
                                maintenanceMap={maintenanceMap} dataAnomalies={dataAnomalies}
                            />
                        )}
                    </TabsContent>

                    <TabsContent value="daily" className="focus-visible:outline-none">
                        {activeTab === 'daily' && <DailyStatusTab machines={machines} departmentDescriptions={departmentDescriptions} recentLogs={recentLogs} />}
                    </TabsContent>

                    <TabsContent value="details" className="focus-visible:outline-none">
                        {activeTab === 'details' && <MaintenanceDetailsTab />}
                    </TabsContent>

                    <TabsContent value="schedule" className="focus-visible:outline-none">
                        {activeTab === 'schedule' && <MaintenanceScheduleTab overdueList={categorizedData.overdueList} upcomingList={categorizedData.upcomingList} maintenanceMap={maintenanceMap} />}
                    </TabsContent>

                    <TabsContent value="audit" className="focus-visible:outline-none">
                        {activeTab === 'audit' && <DataAuditTab dataAnomalies={dataAnomalies} />}
                    </TabsContent>
                </Tabs>
            </div>
        </Suspense>
    )
}

