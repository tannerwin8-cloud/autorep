"use client"

import { useMemo } from "react"
import { Bell, MapPin, Plus, Search, CheckCircle2, AlertCircle, Clock, CalendarDays, MoreHorizontal, ChevronRight, Filter } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import Link from "next/link"
import { GlobalSummary, Summary, DailyLog, Project } from "@/types"
import { cn } from "@/lib/utils"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useProjectFilter } from "@/hooks/useProjectFilter"

interface MobileDashboardProps {
    summaries: Summary[]
    globalSummary: GlobalSummary | null
    recentLogs: DailyLog[]
    projects: Project[]
    onQuickAction?: (action: string) => void
}

export function MobileDashboard({ summaries, globalSummary, recentLogs, projects }: MobileDashboardProps) {
    const { selectedProject, setSelectedProject } = useProjectFilter()

    const currentSummary = useMemo(() => {
        if (selectedProject === 'all') return globalSummary
        const projectId = parseInt(selectedProject)
        const summary = summaries.find(s => {
            const project = projects.find(p => p.name === s.project_name)
            return project?.id === projectId
        })
        return summary || globalSummary
    }, [selectedProject, summaries, globalSummary, projects])

    const {
        total_machines: totalMachines,
        active_count: activeMachines,
        maintenance_count: maintenanceMachines,
        overdue_count: overdueCount
    } = currentSummary || { total_machines: 0, active_count: 0, maintenance_count: 0, overdue_count: 0 }

    return (
        <div className="pb-24 bg-slate-50 min-h-screen">
            {/* Header */}
            <header className="sticky top-0 z-30 bg-white/80 backdrop-blur-md border-b border-slate-100 px-4 py-3 flex items-center justify-between">
                <div className="flex items-center gap-2 flex-1 max-w-[70%]">
                    <MapPin className="w-5 h-5 text-blue-600 shrink-0" />
                    <Select value={selectedProject} onValueChange={setSelectedProject}>
                        <SelectTrigger className="border-none bg-transparent shadow-none p-0 h-auto font-bold text-slate-900 text-lg w-full focus:ring-0">
                            <SelectValue placeholder="Chọn dự án" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">Tất cả dự án</SelectItem>
                            {projects.map(p => (
                                <SelectItem key={p.id} value={p.id.toString()}>{p.name}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
                <Button variant="ghost" size="icon" className="relative text-slate-600">
                    <Bell className="w-6 h-6" />
                    <span className="absolute top-2 right-2 w-2 h-2 bg-red-500 rounded-full border border-white"></span>
                </Button>
            </header>

            {/* KPI Cards (Horizontal Swipe) */}
            <div className="mt-4">
                <ScrollArea className="w-full whitespace-nowrap">
                    <div className="flex w-max space-x-4 p-4">
                        {/* Total Assets */}
                        <Card className="w-[160px] bg-white border-slate-100 shadow-sm shrink-0 rounded-2xl overflow-hidden">
                            <CardContent className="p-4">
                                <div className="p-2 bg-blue-50 w-fit rounded-xl text-blue-600 mb-3">
                                    <CalendarDays className="w-5 h-5" />
                                </div>
                                <p className="text-slate-500 text-xs font-semibold uppercase tracking-wider mb-1">Tổng tài sản</p>
                                <p className="text-2xl font-black text-slate-900">{totalMachines}</p>
                            </CardContent>
                        </Card>

                        {/* Available */}
                        <Card className="w-[160px] bg-white border-slate-100 shadow-sm shrink-0 rounded-2xl overflow-hidden">
                            <CardContent className="p-4">
                                <div className="p-2 bg-emerald-50 w-fit rounded-xl text-emerald-600 mb-3">
                                    <CheckCircle2 className="w-5 h-5" />
                                </div>
                                <p className="text-emerald-600 text-xs font-semibold uppercase tracking-wider mb-1">Sẵn sàng</p>
                                <div className="flex items-end gap-2">
                                    <p className="text-2xl font-black text-emerald-700">{activeMachines}</p>
                                    <span className="text-xs font-bold text-emerald-500 mb-1">
                                        {totalMachines > 0 ? Math.round((activeMachines / totalMachines) * 100) : 0}%
                                    </span>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Maintenance */}
                        <Card className="w-[160px] bg-white border-slate-100 shadow-sm shrink-0 rounded-2xl overflow-hidden">
                            <CardContent className="p-4">
                                <div className="p-2 bg-amber-50 w-fit rounded-xl text-amber-600 mb-3">
                                    <Clock className="w-5 h-5" />
                                </div>
                                <p className="text-amber-600 text-xs font-semibold uppercase tracking-wider mb-1">Đang sửa</p>
                                <p className="text-2xl font-black text-amber-700">{maintenanceMachines}</p>
                            </CardContent>
                        </Card>

                        {/* Overdue */}
                        <Card className="w-[160px] bg-white border-slate-100 shadow-sm shrink-0 rounded-2xl overflow-hidden">
                            <CardContent className="p-4">
                                <div className="p-2 bg-red-50 w-fit rounded-xl text-red-600 mb-3">
                                    <AlertCircle className="w-5 h-5" />
                                </div>
                                <p className="text-red-500 text-xs font-semibold uppercase tracking-wider mb-1">Cảnh báo</p>
                                <p className="text-2xl font-black text-red-600">{overdueCount}</p>
                            </CardContent>
                        </Card>
                    </div>
                    <ScrollBar orientation="horizontal" className="invisible" />
                </ScrollArea>
            </div>

            {/* Recent Activity */}
            <div className="px-4 mt-2">
                <div className="flex items-center justify-between mb-4">
                    <h2 className="text-lg font-bold text-slate-900">Hoạt động gần đây</h2>
                    <Link href="/logs" className="text-sm font-semibold text-blue-600">Xem tất cả</Link>
                </div>

                <div className="space-y-4">
                    {recentLogs.slice(0, 5).map((log, index) => (
                        <div key={log.id} className="relative pl-6 pb-2 border-l-2 border-slate-100 last:border-0 hover:bg-white/50 p-2 rounded-r-xl transition-colors">
                            <div className="absolute -left-[9px] top-3 w-4 h-4 rounded-full bg-white border-4 border-blue-500 shadow-sm"></div>
                            <div className="flex justify-between items-start mb-1">
                                <p className="font-bold text-slate-900">{log.machine_code}</p>
                                <span className="text-xs text-slate-400 font-medium">{new Date(log.created_at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</span>
                            </div>
                            <p className="text-sm text-slate-600">
                                Cập nhật <span className="font-bold text-emerald-600">+{log.hours_added}h</span> hoạt động
                            </p>
                            {log.note && (
                                <p className="text-xs text-slate-400 mt-1 italic line-clamp-1">"{log.note}"</p>
                            )}
                        </div>
                    ))}
                </div>
            </div>

            {/* Floating Action Button */}
            <Link href="/repairs/request" className="fixed bottom-24 right-4 shadow-lg shadow-blue-600/30 z-40 animate-in zoom-in duration-300">
                <Button size="icon" className="h-14 w-14 rounded-full bg-blue-600 hover:bg-blue-700 text-white border-2 border-white/20">
                    <Plus className="h-7 w-7" />
                </Button>
            </Link>
        </div>
    )
}
