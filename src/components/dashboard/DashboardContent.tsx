"use client"

import { useState, useMemo, useEffect } from "react"
import { Card } from "@/components/ui/card"
import { CheckSquare, XSquare, Clock, Building2, ChevronRight, TrendingUp, AlertCircle, CheckCircle2, MoreHorizontal, Package, LayoutDashboard, Wrench, ShieldAlert, Tractor, ArrowRight, ExternalLink, History, Plus } from "lucide-react"
import Link from "next/link"
import { QuickActionsGrid } from "./DashboardClient"
import { InteractiveDailyCards } from "@/components/reports/InteractiveReports"
import { Summary, DailyLog, Project, GlobalSummary } from "@/types"
import { useProjectFilter } from "@/hooks/useProjectFilter"
import { cn } from "@/lib/utils"
import { useIsMobile } from "@/hooks/use-mobile"
import { MobileDashboard } from "./MobileDashboard"
import { supabase } from "@/lib/supabaseClient"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

interface Props {
    summaries: Summary[]
    globalSummary: GlobalSummary | null
    todayStats: { project_id: string | number, total_machines: number, reported_count: number, unreported_count: number }[]
    recentLogs: DailyLog[]
    projects: Project[]
    reportedMachines: any[]
    unreportedMachines: any[]
}

export function DashboardContent({ summaries, globalSummary, todayStats, recentLogs, projects, reportedMachines, unreportedMachines }: Props) {
    const isMobile = useIsMobile()
    const { selectedProject } = useProjectFilter()

    // Warehouse Stats State
    const [warehouseLoading, setWarehouseLoading] = useState(true)
    const [deadStock, setDeadStock] = useState<any[]>([])
    const [deadStockCapital, setDeadStockCapital] = useState(0)
    const [mostUsed, setMostUsed] = useState<any[]>([])

    // Maintenance Alerts State
    const [maintenanceAlerts, setMaintenanceAlerts] = useState<{ overdue: any[], upcoming: any[] }>({ overdue: [], upcoming: [] })
    const [isAlertModalOpen, setIsAlertModalOpen] = useState(false)
    const [activeAlertType, setActiveAlertType] = useState<'overdue' | 'upcoming'>('overdue')

    const currentSummary = useMemo(() => {
        if (selectedProject === 'all') return globalSummary
        const projectId = parseInt(selectedProject)
        const summary = summaries.find(s => {
            const project = projects.find(p => p.name === s.project_name)
            return project?.id === projectId
        })
        return summary || globalSummary
    }, [selectedProject, summaries, globalSummary, projects])

    const currentTodayStats = useMemo(() => {
        if (selectedProject === 'all') {
            return {
                total_machines: todayStats.reduce((sum, s) => sum + Number(s.total_machines), 0),
                reported_count: todayStats.reduce((sum, s) => sum + Number(s.reported_count), 0),
                unreported_count: todayStats.reduce((sum, s) => sum + Number(s.unreported_count), 0)
            }
        }
        const projectId = parseInt(selectedProject)
        const stats = todayStats.find(s => Number(s.project_id) === projectId)
        return stats || { total_machines: 0, reported_count: 0, unreported_count: 0 }
    }, [selectedProject, todayStats])

    const filteredReported = useMemo(() => {
        if (selectedProject === 'all') return reportedMachines
        const projectId = parseInt(selectedProject)
        return reportedMachines.filter(m => Number(m.project_id) === projectId || m.projects?.id === projectId)
    }, [selectedProject, reportedMachines])

    const filteredUnreported = useMemo(() => {
        if (selectedProject === 'all') return unreportedMachines
        const projectId = parseInt(selectedProject)
        return unreportedMachines.filter(m => Number(m.project_id) === projectId || m.projects?.id === projectId)
    }, [selectedProject, unreportedMachines])

    const {
        total_machines: totalMachines,
        active_count: activeMachines,
        maintenance_count: maintenanceMachines,
        overdue_count: overdueCount,
        upcoming_count: upcomingCount
    } = currentSummary || { total_machines: 0, active_count: 0, maintenance_count: 0, overdue_count: 0, upcoming_count: 0 }

    // Fetch Warehouse Data for Dashboard
    useEffect(() => {
        const fetchWarehouseData = async () => {
            setWarehouseLoading(true)
            try {
                const p_project_id = selectedProject === 'all' ? null : parseInt(selectedProject)
                const ninetyDaysAgo = new Date()
                ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90)

                // 1. Fetch Materials from Supabase
                let matQuery = supabase.from('warehouse_materials').select('*')
                if (p_project_id) {
                    matQuery = matQuery.eq('project_id', p_project_id)
                }
                const { data: allMaterialsData, error: matErr } = await matQuery
                if (matErr) throw matErr
                const allMaterials = allMaterialsData || []

                // 2. Fetch Recent OUT Transactions for Deadstock from Supabase
                const { data: txData, error: txErr } = await supabase
                    .from('inventory_transactions')
                    .select('material_id')
                    .eq('transaction_type', 'OUT')
                    .gte('created_at', ninetyDaysAgo.toISOString())
                if (txErr) throw txErr
                const recentTxIds = new Set((txData || []).map(d => d.material_id))

                const deadItems = allMaterials.filter(m => 
                    ((m.stock_vincons || 0) + (m.stock_vinalpha || 0)) > 0 && !recentTxIds.has(m.id)
                )
                setDeadStock(deadItems)
                setDeadStockCapital(deadItems.reduce((acc, m) => acc + (((m.stock_vincons || 0) + (m.stock_vinalpha || 0)) * (m.price || 0)), 0))

                // 3. Most Used (Mock or Simple logic for dashboard)
                setMostUsed([]) 

            } catch (error) {
                console.error("Dashboard warehouse fetch error:", error)
            } finally {
                setWarehouseLoading(false)
            }
        }
        fetchWarehouseData()
    }, [selectedProject])

    // Fetch Maintenance Alerts Data
    useEffect(() => {
        const fetchMaintenanceData = async () => {
            try {
                const p_project_id = selectedProject === 'all' ? null : parseInt(selectedProject)
                
                let machineQuery = supabase.from('machines').select('*')
                if (p_project_id) {
                    machineQuery = machineQuery.eq('project_id', p_project_id)
                }

                const { data, error } = await machineQuery
                if (error) throw error

                if (data && data.length > 0) {
                    // Logic from old is_overdue and gio_con_lai calculated from components
                    const overdue = data.filter(m => m.maintenance_status === 'QUÁ HẠN' || m.maintenance_status === 'OVERDUE')
                    const upcoming = data.filter(m => m.maintenance_status === 'SẮP ĐẾN HẠN' || m.maintenance_status === 'UPCOMING')
                    setMaintenanceAlerts({ overdue, upcoming })
                }
            } catch (error) {
                console.error("Dashboard maintenance fetch error:", error)
            }
        }
        fetchMaintenanceData()
    }, [selectedProject])

    const quickActions = [
        { title: "Trung tâm Báo cáo", iconName: "BarChart" as const, href: "/reports", color: "text-purple-600" },
        { title: "Tạo báo cáo", iconName: "FilePlus" as const, href: "/reports/create", color: "text-blue-600" },
        { title: "Nhật ký Lái xe", iconName: "ClipboardList" as const, href: "/logs", color: "text-slate-600" },
        { title: "Quản lý Thiết bị", iconName: "Database" as const, href: "/vehicles", color: "text-blue-600" },
        { title: "Tra cứu Mã lỗi", iconName: "AlertTriangle" as const, href: "/technical/error-codes", color: "text-red-500" },
        { title: "HD Bảo dưỡng", iconName: "Wrench" as const, href: "/technical/maintenance-guide", color: "text-orange-500" },
        { title: "Tra cứu OEM", iconName: "BookOpen" as const, href: "/technical/oem-lookup", color: "text-green-600" },
        { title: "Cài đặt", iconName: "Settings" as const, href: "/settings", color: "text-gray-600" }
    ]

    if (isMobile) {
        return (
            <MobileDashboard
                summaries={summaries}
                globalSummary={globalSummary}
                recentLogs={recentLogs}
                projects={projects}
            />
        )
    }

    return (
        <div className="space-y-6 pb-24 max-w-7xl mx-auto px-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Minimalist Header */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200/60 dark:border-slate-800 shadow-sm">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="space-y-1">
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950 border border-blue-200/50 dark:border-blue-800 text-blue-600 dark:text-blue-400 text-[10px] font-bold uppercase tracking-wider">
                            <TrendingUp className="w-3 h-3" /> Live Dashboard
                        </div>
                        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                            {selectedProject === 'all' ? 'Bảng Điều Hành Trung Tâm' : (projects.find(p => p.id.toString() === selectedProject)?.name || 'Dự án')}
                        </h1>
                        <p className="text-slate-500 dark:text-slate-400 text-sm font-medium">Theo dõi hoạt động và quản lý tài sản kỹ thuật thời gian thực</p>
                    </div>
                    <div>
                        <Link href="/reports/create" className="inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-5 py-2.5 rounded-xl font-bold transition-all text-xs uppercase tracking-wider">
                            <LayoutDashboard className="w-4 h-4" /> Xuất báo cáo
                        </Link>
                    </div>
                </div>

                <div className="mt-8 grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="bg-slate-50 dark:bg-slate-900/50 rounded-xl p-4 border border-slate-200/50 dark:border-slate-800/80">
                        <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Tổng thiết bị</p>
                        <div className="flex items-baseline gap-2">
                            <span className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">{totalMachines}</span>
                            <span className="text-slate-400 text-xs font-semibold">chiếc</span>
                        </div>
                    </div>
                    <div className="bg-slate-50 dark:bg-slate-900/50 rounded-xl p-4 border border-slate-200/50 dark:border-slate-800/80">
                        <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Đang sẵn sàng</p>
                        <div className="flex items-baseline gap-2">
                            <span className="text-3xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400">{activeMachines}</span>
                            <span className="text-slate-400 text-xs font-semibold">({Math.round((activeMachines / totalMachines) * 100 || 0)}%)</span>
                        </div>
                    </div>
                    <div className="bg-slate-50 dark:bg-slate-900/50 rounded-xl p-4 border border-slate-200/50 dark:border-slate-800/80">
                        <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Đang sửa chữa</p>
                        <div className="flex items-baseline gap-2">
                            <span className="text-3xl font-bold tracking-tight text-amber-600 dark:text-amber-400">{maintenanceMachines}</span>
                            <span className="text-slate-400 text-xs font-semibold">phiếu</span>
                        </div>
                    </div>
                    <div className="bg-slate-50 dark:bg-slate-900/50 rounded-xl p-4 border border-slate-200/50 dark:border-slate-800/80">
                        <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Bảo dưỡng trễ</p>
                        <div className="flex items-baseline gap-2">
                            <span className="text-3xl font-bold tracking-tight text-red-600 dark:text-red-400">{overdueCount}</span>
                            <span className="text-slate-400 text-xs font-semibold">cảnh báo</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Main Content Grid */}
            <div className="grid lg:grid-cols-12 gap-6">
                
                {/* Left Side: Monitoring & Actions (8/12) */}
                <div className="lg:col-span-8 space-y-6">
                    {/* Log Monitoring */}
                    <section className="bg-white p-5 rounded-2xl border border-slate-200/60 shadow-sm">
                        <div className="flex items-center justify-between mb-4 px-1">
                            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2 uppercase tracking-tight">
                                <Clock className="w-5 h-5 text-emerald-600" />
                                Giám sát Nhật trình
                                <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded ml-2 border border-emerald-200/50 uppercase tracking-wider">Hôm nay</span>
                            </h2>
                        </div>
                        <InteractiveDailyCards
                            reportedVehicles={filteredReported}
                            unreportedVehicles={filteredUnreported}
                            reportedCount={currentTodayStats.reported_count}
                            unreportedCount={currentTodayStats.unreported_count}
                        />
                    </section>


                    {/* Quick Utilities */}
                    <section className="space-y-4">
                        <div className="flex items-center gap-2 px-1">
                            <LayoutDashboard className="w-5 h-5 text-indigo-600" />
                            <h2 className="text-lg font-bold text-slate-900 uppercase tracking-tight">Tiện ích nhanh</h2>
                        </div>
                        <QuickActionsGrid actions={quickActions} />
                    </section>

                    {/* Maintenance Alerts */}
                    {(maintenanceAlerts.overdue.length > 0 || maintenanceAlerts.upcoming.length > 0) && (
                        <section className="bg-slate-50 p-5 rounded-2xl border border-slate-200/60 shadow-sm">
                            <div className="flex items-center justify-between mb-4 px-1">
                                <div className="flex items-center gap-2">
                                    <ShieldAlert className="w-5 h-5 text-rose-500" />
                                    <h2 className="text-lg font-bold text-slate-900 uppercase tracking-tight">Cảnh báo bảo dưỡng</h2>
                                </div>
                                <Link href="/maintenance" className="text-xs font-bold text-slate-500 hover:text-slate-900 flex items-center gap-1 uppercase tracking-wider">
                                    Chi tiết kỹ thuật <ArrowRight className="w-3 h-3" />
                                </Link>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {maintenanceAlerts.overdue.length > 0 && (
                                    <button 
                                        onClick={() => {
                                            setActiveAlertType('overdue')
                                            setIsAlertModalOpen(true)
                                        }}
                                        className="bg-white p-4 rounded-xl border border-rose-200/80 flex items-center justify-between group hover:shadow-md transition-all text-left"
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className="w-12 h-12 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center font-bold text-lg border border-rose-100">
                                                {maintenanceAlerts.overdue.length}
                                            </div>
                                            <div>
                                                <p className="font-bold text-slate-900 text-sm uppercase leading-tight">Máy quá hạn</p>
                                                <p className="text-[10px] text-slate-400 font-medium uppercase tracking-wider mt-0.5">Yêu cầu bảo dưỡng khẩn cấp</p>
                                            </div>
                                        </div>
                                        <ChevronRight className="w-4 h-4 text-slate-400 group-hover:translate-x-0.5 transition-transform" />
                                    </button>
                                )}
                                {maintenanceAlerts.upcoming.length > 0 && (
                                    <button 
                                        onClick={() => {
                                            setActiveAlertType('upcoming')
                                            setIsAlertModalOpen(true)
                                        }}
                                        className="bg-white p-4 rounded-xl border border-amber-200/80 flex items-center justify-between group hover:shadow-md transition-all text-left"
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className="w-12 h-12 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center font-bold text-lg border border-amber-100">
                                                {maintenanceAlerts.upcoming.length}
                                            </div>
                                            <div>
                                                <p className="font-bold text-slate-900 text-sm uppercase leading-tight">Sắp đến hạn</p>
                                                <p className="text-[10px] text-slate-400 font-medium uppercase tracking-wider mt-0.5">Dự kiến trong 50 giờ tới</p>
                                            </div>
                                        </div>
                                        <ChevronRight className="w-4 h-4 text-slate-400 group-hover:translate-x-0.5 transition-transform" />
                                    </button>
                                )}
                            </div>
                        </section>
                    )}
                </div>

                {/* Right Side: Warehouse & Logs (4/12) */}
                <div className="lg:col-span-4 space-y-6">
                    


                    {/* Activity Feed */}
                    <section className="bg-white rounded-2xl border border-slate-200/60 shadow-sm overflow-hidden flex flex-col">
                        <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Nhật ký hoạt động</h2>
                            <Clock className="w-4 h-4 text-slate-400" />
                        </div>
                        <div className="flex-1 min-h-[350px]">
                            {!recentLogs || recentLogs.length === 0 ? (
                                <div className="h-full flex flex-col items-center justify-center p-8 text-center text-slate-400">
                                    <div className="w-12 h-12 rounded-xl bg-slate-50 flex items-center justify-center mb-3 border border-slate-100">
                                        <AlertCircle className="w-6 h-6 opacity-20" />
                                    </div>
                                    <p className="font-bold uppercase text-[10px] tracking-widest">Chưa có hoạt động</p>
                                    <p className="text-[10px] mt-0.5">Dữ liệu sẽ hiển thị khi có cập nhật ODO</p>
                                </div>
                            ) : (
                                <div className="divide-y divide-slate-100">
                                    {recentLogs.slice(0, 5).map((log) => (
                                        <div key={log.id} className="p-4 hover:bg-slate-50 transition-all flex gap-3 group cursor-pointer border-l-2 border-l-transparent hover:border-l-blue-500">
                                            <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 border border-blue-100">
                                                <CheckCircle2 className="w-5 h-5" />
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <div className="flex justify-between items-start mb-0.5">
                                                    <p className="font-bold text-slate-950 truncate leading-none uppercase text-xs tracking-tight">{log.machine_code}</p>
                                                    <span className="text-[8px] font-bold text-slate-400 bg-slate-100 px-1 py-0.5 rounded uppercase tracking-tighter">
                                                        {new Date(log.created_at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                                                    </span>
                                                </div>
                                                <p className="text-[10px] font-bold text-emerald-600 uppercase">
                                                    +{log.hours_added}h hoạt động
                                                </p>
                                                {log.note && <p className="text-[10px] font-medium text-slate-500 mt-1 italic leading-relaxed line-clamp-2">"{log.note}"</p>}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                        <Link href="/logs" className="p-4 text-center text-[10px] font-bold uppercase tracking-widest text-slate-400 hover:text-blue-600 hover:bg-slate-50 transition-all border-t border-slate-100">
                            Xem tất cả hoạt động
                        </Link>
                    </section>
                </div>
            </div>

            {/* Maintenance Alert Drill-down Modal */}
            <MaintenanceAlertModal 
                isOpen={isAlertModalOpen}
                onClose={() => setIsAlertModalOpen(false)}
                type={activeAlertType}
                machines={activeAlertType === 'overdue' ? maintenanceAlerts.overdue : maintenanceAlerts.upcoming}
            />
        </div>
    )
}

function MaintenanceAlertModal({ 
    isOpen, 
    onClose, 
    type, 
    machines 
}: { 
    isOpen: boolean, 
    onClose: () => void, 
    type: 'overdue' | 'upcoming', 
    machines: any[] 
}) {
    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="max-w-4xl max-h-[85vh] overflow-hidden flex flex-col p-0 border-none shadow-2xl rounded-[2.5rem]">
                <DialogHeader className={cn(
                    "p-8 shrink-0 text-white relative overflow-hidden",
                    type === 'overdue' ? "bg-gradient-to-br from-rose-600 to-rose-700" : "bg-gradient-to-br from-amber-500 to-orange-600"
                )}>
                    <div className="relative z-10 flex items-center justify-between">
                        <div className="flex items-center gap-5">
                            <div className="w-16 h-16 bg-white/20 backdrop-blur-md rounded-[1.5rem] flex items-center justify-center border border-white/20 shadow-lg">
                                {type === 'overdue' ? <ShieldAlert className="w-8 h-8 text-white" /> : <Wrench className="w-8 h-8 text-white" />}
                            </div>
                            <div>
                                <DialogTitle className="text-3xl font-black uppercase tracking-tight">
                                    {type === 'overdue' ? 'Danh sách máy quá hạn' : 'Máy sắp đến kỳ bảo dưỡng'}
                                </DialogTitle>
                                <p className="text-white/80 text-sm font-bold mt-1 uppercase tracking-widest flex items-center gap-2">
                                    <Tractor className="w-4 h-4" /> {machines.length} thiết bị cần chú ý
                                </p>
                            </div>
                        </div>
                    </div>
                    {/* Background decorations */}
                    <div className="absolute -top-10 -right-10 w-40 h-40 bg-white/10 rounded-full blur-3xl"></div>
                </DialogHeader>

                <div className="flex-1 overflow-y-auto p-6 bg-slate-50 custom-scrollbar">
                    <div className="grid gap-4">
                        {machines.map((machine) => (
                            <div 
                                key={machine.id} 
                                className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm hover:shadow-md hover:border-blue-200 transition-all group flex flex-col md:flex-row md:items-center justify-between gap-4"
                            >
                                <div className="flex items-center gap-5">
                                    <div className="w-14 h-14 rounded-2xl bg-slate-50 text-slate-400 flex items-center justify-center border border-slate-100 group-hover:bg-blue-50 group-hover:text-blue-600 transition-colors">
                                        <Tractor className="w-7 h-7" />
                                    </div>
                                    <div>
                                        <div className="flex items-center gap-2 mb-1">
                                            <Badge className="bg-slate-900 text-white border-none font-black px-2.5 py-0.5 rounded-lg text-sm">
                                                {machine.code}
                                            </Badge>
                                            <span className="text-xs font-bold text-slate-400 uppercase tracking-tighter">
                                                {machine.model || 'N/A'}
                                            </span>
                                        </div>
                                        <p className="font-bold text-slate-700 uppercase text-sm line-clamp-1 group-hover:text-blue-700 transition-colors">
                                            {machine.name}
                                        </p>
                                    </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-6">
                                    <div className="text-right">
                                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">ODO hiện tại</p>
                                        <p className="font-black text-slate-900 text-lg leading-none">
                                            {machine.current_hours?.toLocaleString()} <span className="text-[10px] text-slate-400">h</span>
                                        </p>
                                    </div>

                                    <div className="text-right min-w-[100px]">
                                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">
                                            {type === 'overdue' ? 'Vượt định mức' : 'Thời gian còn lại'}
                                        </p>
                                        <p className={cn(
                                            "font-black text-lg leading-none",
                                            type === 'overdue' ? "text-rose-600" : "text-amber-600"
                                        )}>
                                            {type === 'overdue' 
                                                ? `+${Math.abs(machine.gio_con_lai || 0)}` 
                                                : machine.gio_con_lai} 
                                            <span className="text-[10px] opacity-60"> h</span>
                                        </p>
                                    </div>

                                    <div className="flex gap-2">
                                        <Link href={`/maintenance?asset=${machine.code}`}>
                                            <Button variant="outline" size="sm" className="rounded-xl font-bold text-xs border-slate-200 hover:bg-slate-50 gap-2">
                                                <History className="w-3.5 h-3.5" /> Lịch sử
                                            </Button>
                                        </Link>
                                        <Link href={`/maintenance`}>
                                            <Button size="sm" className={cn(
                                                "rounded-xl font-bold text-xs gap-2 shadow-sm",
                                                type === 'overdue' ? "bg-rose-600 hover:bg-rose-700" : "bg-blue-600 hover:bg-blue-700"
                                            )}>
                                                <Plus className="w-3.5 h-3.5" /> Lập phiếu
                                            </Button>
                                        </Link>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
                
                <div className="p-6 bg-white border-t border-slate-100 flex justify-between items-center shrink-0">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest italic">
                        * Dữ liệu được cập nhật dựa trên ODO mới nhất từ nhật trình
                    </p>
                    <Button variant="ghost" onClick={onClose} className="font-bold text-slate-500 hover:text-slate-900">
                        Đóng cửa sổ
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    )
}
