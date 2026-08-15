"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { LayoutDashboard, ClipboardList, CalendarDays, TrendingUp } from "lucide-react"
import {
    InteractiveProgressBars,
    InteractiveDailyCards,
    VehicleListModal
} from "../InteractiveReports"
import { useState, useMemo } from "react"
import { Machine } from "@/types/reports"
import { getMaintenanceInfo } from "@/lib/utils/maintenance"
import { MaintenanceRunwayChart, AIHealthInsight } from "../AdvancedStats"

interface OverviewTabProps {
    total: number
    activeCount: number
    maintenanceCount: number
    overdueCount: number
    activePercent: string | number
    overdueList: Machine[]
    upcomingList: Machine[]
    activeList: Machine[]
    maintenanceList: Machine[]
    brokenList: Machine[]
    deptStats: [string, Record<string, { count: number; vehicles: Machine[] }>][]
    mappingAudit: {
        unmappedMachines: Machine[]
        departmentsWithNoMachines: any[]
        invalidDeptCodes: Machine[]
    }
    reportedVehicles: any[]
    unreportedVehicles: any[]
    logsTodayCount: number
    maintenanceMap: Map<string, number>
    dataAnomalies: any[]
    onNavigate?: (tab: string) => void
}

export function OverviewTab({
    total,
    activeCount,
    maintenanceCount,
    overdueCount,
    activePercent,
    overdueList,
    upcomingList,
    activeList,
    maintenanceList,
    brokenList,
    deptStats,
    mappingAudit,
    reportedVehicles,
    unreportedVehicles,
    logsTodayCount,
    maintenanceMap,
    dataAnomalies,
    onNavigate
}: OverviewTabProps) {
    const [modalData, setModalData] = useState<{ title: string; vehicles: Machine[] } | null>(null)

    // Prepare Runway Data
    const runwayData = useMemo(() => {
        const all = [...overdueList, ...upcomingList, ...activeList, ...maintenanceList, ...brokenList]
        return all.map(m => {
            const info = getMaintenanceInfo(m, maintenanceMap)
            const displayName = m.name ? `${m.code} - ${m.name}` : m.code
            return {
                name: m.code,
                fullName: displayName,
                remaining: info.displayRemaining || 0,
                status: info.isOverdue ? 'overdue' as const : (info.displayRemaining || 0) <= 50 ? 'upcoming' as const : 'normal' as const
            }
        })
    }, [overdueList, upcomingList, activeList, maintenanceList, brokenList, maintenanceMap])

    return (
        <div className="space-y-6 animate-in fade-in duration-700">
            {/* Top 4 Stats */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <Card className="border-none shadow-sm bg-white hover:shadow-md transition-shadow rounded-2xl overflow-hidden glass-card">
                    <CardContent className="p-5">
                        <div className="flex items-start justify-between">
                            <div className="flex-1">
                                <p className="text-xs font-medium text-slate-500 mb-2 font-bold uppercase tracking-widest">Tổng số xe</p>
                                <p className="text-4xl font-black text-slate-900 mb-1 leading-none">{total}</p>
                                <p className="text-[10px] text-slate-400 font-medium">Đang quản lý hệ thống</p>
                            </div>
                            <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center shrink-0 shadow-lg shadow-blue-100">
                                <LayoutDashboard className="h-7 w-7 text-white" />
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <Card className="border-none shadow-sm bg-white hover:shadow-md transition-shadow rounded-2xl overflow-hidden glass-card">
                    <CardContent className="p-5">
                        <div className="flex items-start justify-between">
                            <div className="flex-1">
                                <p className="text-xs font-medium text-slate-500 mb-2 font-bold uppercase tracking-widest">Hiệu suất vận hành</p>
                                <p className="text-4xl font-black text-slate-900 mb-1 leading-none">{activePercent}%</p>
                                <p className="text-[10px] text-emerald-600 font-bold uppercase italic tracking-tighter">{activeCount} xe sẵn sàng</p>
                            </div>
                            <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-700 flex items-center justify-center shrink-0 shadow-lg shadow-emerald-100">
                                <TrendingUp className="h-7 w-7 text-white" />
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <Card 
                    onClick={() => onNavigate?.('details')}
                    className="border-none shadow-sm bg-white hover:shadow-xl transition-all rounded-2xl overflow-hidden glass-card cursor-pointer active:scale-95 group"
                >
                    <CardContent className="p-5">
                        <div className="flex items-start justify-between">
                            <div className="flex-1">
                                <p className="text-xs font-medium text-slate-500 mb-2 font-bold uppercase tracking-widest group-hover:text-orange-600 transition-colors">Đang trực bảo dưỡng</p>
                                <p className="text-4xl font-black text-slate-900 mb-1 leading-none">{maintenanceCount}</p>
                                <p className="text-[10px] text-orange-600 font-bold uppercase tracking-tight">Click xem chi tiết lịch sử »</p>
                            </div>
                            <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center shrink-0 shadow-lg shadow-orange-100 group-hover:shadow-orange-200 transition-all">
                                <ClipboardList className="h-7 w-7 text-white" />
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <Card 
                    onClick={() => onNavigate?.('schedule')}
                    className="border-none shadow-sm bg-white hover:shadow-xl transition-all rounded-2xl overflow-hidden glass-card cursor-pointer active:scale-95 group"
                >
                    <CardContent className="p-5">
                        <div className="flex items-start justify-between">
                            <div className="flex-1">
                                <p className="text-xs font-medium text-slate-500 mb-2 font-bold uppercase tracking-widest group-hover:text-rose-600 transition-colors">Quá hạn bảo dưỡng</p>
                                <p className={`text-4xl font-black mb-1 leading-none ${overdueCount > 0 ? 'text-rose-600 animate-pulse' : 'text-slate-900'}`}>{overdueCount}</p>
                                <p className="text-[10px] text-rose-500 font-bold uppercase italic tracking-widest">Kế hoạch BD kế tiếp »</p>
                            </div>
                            <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-rose-500 to-rose-700 flex items-center justify-center shrink-0 shadow-lg shadow-rose-100 group-hover:shadow-rose-200 transition-all">
                                <CalendarDays className="h-7 w-7 text-white" />
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Advanced Charts Section */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2">
                    <MaintenanceRunwayChart data={runwayData} />
                </div>
                <div>
                    <AIHealthInsight anomalies={dataAnomalies} />
                </div>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
                <Card className="border-none shadow-sm rounded-2xl overflow-hidden bg-white/50 backdrop-blur-sm border border-slate-100">
                    <CardHeader className="border-b bg-slate-50/50 py-3">
                        <CardTitle className="text-base font-bold flex items-center gap-2 text-slate-900">
                            Phân tích Trạng thái (Realtime)
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="p-5">
                        <InteractiveProgressBars stats={[
                            { label: "Quá hạn bảo dưỡng (Cần xử lý ngay)", value: overdueCount, color: "bg-gradient-to-r from-rose-500 to-rose-600", vehicles: overdueList as any },
                            { label: "Sắp đến hạn (< 50h)", value: upcomingList?.length || 0, color: "bg-gradient-to-r from-amber-400 to-amber-500", vehicles: upcomingList as any },
                            { label: "Đang hoạt động (Sẵn sàng)", value: activeCount, color: "bg-gradient-to-r from-emerald-500 to-emerald-600", vehicles: activeList as any },
                            { label: "Đang bảo dưỡng / Sửa chữa", value: maintenanceCount, color: "bg-gradient-to-r from-orange-500 to-orange-600", vehicles: maintenanceList as any },
                            { label: "Khác / Chưa xác định", value: brokenList?.length || 0, color: "bg-slate-400", vehicles: brokenList as any }
                        ]} />
                    </CardContent>
                </Card>

                <Card className="border-none shadow-sm rounded-2xl overflow-hidden bg-white/50 backdrop-blur-sm border border-slate-100">
                    <CardHeader className="border-b bg-slate-50/50 py-3">
                        <CardTitle className="text-base font-bold flex items-center gap-2 text-slate-900">
                            Phân bổ Bộ phận (Tất cả Dự án)
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="p-5">
                        <div className="space-y-6 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                            {deptStats.map(([projectName, depts], idx) => (
                                <div key={projectName} className="space-y-2">
                                    <div className="flex items-center justify-between bg-blue-50/70 p-2.5 rounded-xl border border-blue-100">
                                        <span className="text-sm font-black text-blue-900 uppercase tracking-tight">{projectName}</span>
                                        <span className="text-xs bg-blue-500 text-white font-black px-2.5 py-1 rounded-lg shadow-sm shadow-blue-100">
                                            {Object.values(depts).reduce((s, v) => s + v.count, 0)} xe
                                        </span>
                                    </div>
                                    <div className="pl-4 space-y-1">
                                        {Object.entries(depts)
                                            .sort(([, a], [, b]) => b.count - a.count)
                                            .map(([deptName, data]) => (
                                                <div
                                                    key={deptName}
                                                    onClick={() => setModalData({ title: `Thiết bị thuộc ${deptName} (${projectName})`, vehicles: data.vehicles })}
                                                    className="flex items-center justify-between py-2.5 border-b border-slate-100 last:border-0 hover:bg-white px-3 rounded-xl transition-all group cursor-pointer"
                                                >
                                                    <span className="text-sm font-medium text-slate-600 group-hover:text-blue-600 transition-colors capitalize">{deptName}</span>
                                                    <span className="text-sm font-black text-slate-300 group-hover:text-blue-600 font-mono">{data.count}</span>
                                                </div>
                                            ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Daily Monitoring */}
            <Card className="border-none shadow-sm rounded-2xl overflow-hidden bg-white">
                <CardHeader className="border-b bg-slate-50/50 py-3">
                    <CardTitle className="text-base font-bold flex items-center gap-2 text-slate-900">
                        Giám sát Nhật trình (Hôm nay: {new Date().toLocaleDateString("vi-VN")})
                    </CardTitle>
                </CardHeader>
                <CardContent className="p-6">
                    <InteractiveDailyCards
                        reportedVehicles={reportedVehicles as any}
                        unreportedVehicles={unreportedVehicles as any}
                        totalLogsFound={logsTodayCount}
                    />
                </CardContent>
            </Card>

            {modalData && (
                <VehicleListModal
                    title={modalData.title}
                    vehicles={modalData.vehicles as any}
                    onClose={() => setModalData(null)}
                />
            )}
        </div>
    )
}
