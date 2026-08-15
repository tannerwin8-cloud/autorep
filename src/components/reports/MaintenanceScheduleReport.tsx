"use client"

import { Download, AlertTriangle, Clock, CheckCircle, CalendarDays } from "lucide-react"
import { Button } from "@/components/ui/button"
import { exportToExcel } from "@/lib/utils/excel"
import { Machine } from "@/types/reports"
import { getMaintenanceInfo } from "@/lib/utils/maintenance"
import { useMemo, useState } from "react"

interface Props {
    overdueList: Machine[]
    upcomingList: Machine[]
    maintenanceMap: Map<string, number>
}

export function MaintenanceScheduleReport({ overdueList, upcomingList, maintenanceMap }: Props) {
    const [avgDailyHours, setAvgDailyHours] = useState<number>(8)
    const [selectedMonth, setSelectedMonth] = useState<string>('all')

    const reportMachines = useMemo(() => {
        const all = [
            ...overdueList.map(m => ({ ...m, _tmp_status: 'overdue' })), 
            ...upcomingList.map(m => ({ ...m, _tmp_status: 'upcoming' }))
        ]
        
        return all.map(m => {
            const info = getMaintenanceInfo(m, maintenanceMap)
            const remaining = info.displayRemaining !== null ? info.displayRemaining : 0
            
            let estimatedDate = 'Đã quá hạn'
            let estimatedMonthStr = 'Quá hạn'
            let estimatedDateObj: Date | null = null

            if (m._tmp_status === 'upcoming') {
                const daysLeft = remaining / avgDailyHours
                estimatedDateObj = new Date(Date.now() + daysLeft * 24 * 60 * 60 * 1000)
                estimatedDate = estimatedDateObj.toLocaleDateString('vi-VN')
                estimatedMonthStr = `Tháng ${estimatedDateObj.getMonth() + 1}/${estimatedDateObj.getFullYear()}`
            }

            return {
                ...m,
                metrics: {
                    nextDue: info.nextMaint,
                    remaining,
                    status: m._tmp_status,
                    estimatedDate,
                    estimatedMonthStr,
                    estimatedDateObj
                }
            }
        }).sort((a, b) => a.metrics.remaining - b.metrics.remaining)
    }, [overdueList, upcomingList, maintenanceMap, avgDailyHours])

    const availableMonths = useMemo(() => {
        const months = new Set<string>()
        reportMachines.forEach(m => {
            if (m.metrics.status === 'upcoming') {
                months.add(m.metrics.estimatedMonthStr)
            }
        })
        return Array.from(months).sort((a, b) => {
            const [mA, yA] = a.replace('Tháng ', '').split('/')
            const [mB, yB] = b.replace('Tháng ', '').split('/')
            if (yA !== yB) return parseInt(yA) - parseInt(yB)
            return parseInt(mA) - parseInt(mB)
        })
    }, [reportMachines])

    const filteredMachines = useMemo(() => {
        if (selectedMonth === 'all') return reportMachines
        if (selectedMonth === 'overdue') return reportMachines.filter(m => m.metrics.status === 'overdue')
        return reportMachines.filter(m => m.metrics.estimatedMonthStr === selectedMonth)
    }, [reportMachines, selectedMonth])

    const handleExport = () => {
        if (!filteredMachines || filteredMachines.length === 0) return
        
        const overdue = filteredMachines.filter(m => m.metrics.status === 'overdue')
        const upcoming = filteredMachines.filter(m => m.metrics.status === 'upcoming')

        const columns = [
            { header: "Mã thiết bị", key: "code", width: 15 },
            { header: "Tên thiết bị", key: "name", width: 30 },
            { header: "Dự án", key: "project", width: 25 },
            { header: "Giờ hiện tại", key: "current", width: 15 },
            { header: "Mốc bảo dưỡng", key: "next", width: 15 },
            { header: "Còn lại (giờ)", key: "remaining", width: 15 },
            { header: "Trạng thái", key: "status", width: 15 },
            { header: "Ngày dự kiến", key: "estimatedDate", width: 15 }
        ]

        const formatMachine = (m: any) => ({
            code: m.code,
            name: m.name,
            project: m.project_name || 'N/A',
            current: m.current_hours,
            next: m.metrics.nextDue,
            remaining: m.metrics.remaining,
            status: m.metrics.status === 'overdue' ? 'QUÁ HẠN' : 'Sắp đến',
            estimatedDate: m.metrics.estimatedDate
        })

        exportToExcel([
            { name: "Tổng hợp", data: filteredMachines.map(formatMachine), columns },
            { name: "Quá hạn", data: overdue.map(formatMachine), columns },
            { name: "Sắp đến hạn", data: upcoming.map(formatMachine), columns }
        ], `Ke_hoach_Bao_duong`)
    }

    return (
        <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white/80 backdrop-blur-sm p-4 rounded-2xl border border-slate-200 shadow-sm sticky top-0 z-10 mr-1">
                <div>
                    <h3 className="font-bold text-slate-700">Kế hoạch Bảo dưỡng kỹ thuật</h3>
                    <p className="text-xs text-slate-400">Danh sách thiết bị sắp chạm mốc hoặc đã quá hạn bảo dưỡng.</p>
                </div>
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 w-full sm:w-auto">
                    <select 
                        value={selectedMonth}
                        onChange={(e) => setSelectedMonth(e.target.value)}
                        className="h-9 rounded-lg border border-slate-200 text-sm px-3 bg-white text-slate-700 outline-none focus:ring-2 focus:ring-blue-500/20"
                    >
                        <option value="all">Tất cả thời gian</option>
                        <option value="overdue">Đã quá hạn</option>
                        {availableMonths.map(m => (
                            <option key={m} value={m}>{m}</option>
                        ))}
                    </select>

                    <select 
                        value={avgDailyHours}
                        onChange={(e) => setAvgDailyHours(Number(e.target.value))}
                        className="h-9 rounded-lg border border-slate-200 text-sm px-3 bg-white text-slate-700 outline-none focus:ring-2 focus:ring-blue-500/20"
                    >
                        <option value={4}>Tốc độ: 4h/ngày</option>
                        <option value={8}>Tốc độ: 8h/ngày</option>
                        <option value={10}>Tốc độ: 10h/ngày</option>
                        <option value={12}>Tốc độ: 12h/ngày</option>
                        <option value={16}>Tốc độ: 16h/ngày</option>
                        <option value={20}>Tốc độ: 20h/ngày</option>
                        <option value={24}>Tốc độ: 24h/ngày</option>
                    </select>

                    <Button onClick={handleExport} disabled={!filteredMachines?.length} variant="outline" className="flex-1 sm:flex-none text-blue-600 border-blue-200 hover:bg-blue-50 h-9 rounded-lg">
                        <Download className="w-4 h-4 mr-2" /> Xuất
                    </Button>
                </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
                <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                        <thead className="bg-slate-50/50 text-slate-500 font-bold border-b border-slate-100">
                            <tr>
                                <th className="p-4 whitespace-nowrap">Trạng thái</th>
                                <th className="p-4 whitespace-nowrap">Mã thiết bị</th>
                                <th className="p-4 whitespace-nowrap">Dự án hiện tại</th>
                                <th className="p-4 text-right whitespace-nowrap">Giờ hiện tại</th>
                                <th className="p-4 text-right whitespace-nowrap">Mốc bảo dưỡng</th>
                                <th className="p-4 text-right whitespace-nowrap font-bold">Còn lại</th>
                                <th className="p-4 text-right whitespace-nowrap">Ngày dự kiến</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                            {reportMachines && reportMachines.length > 0 ? (
                                reportMachines.map((m: any) => (
                                    <tr key={m.id} className="hover:bg-slate-50/50 transition-colors group">
                                        <td className="p-4">
                                            {m.metrics.status === 'overdue' ? (
                                                <span className="flex items-center text-rose-600 font-bold text-[10px] bg-rose-50 px-2 py-1 rounded-full w-fit border border-rose-100 uppercase tracking-tighter">
                                                    <AlertTriangle className="w-3 h-3 mr-1" /> Quá hạn
                                                </span>
                                            ) : (
                                                <span className="flex items-center text-amber-600 font-bold text-[10px] bg-amber-50 px-2 py-1 rounded-full w-fit border border-amber-100 uppercase tracking-tighter">
                                                    <Clock className="w-3 h-3 mr-1" /> Sắp đến
                                                </span>
                                            )}
                                        </td>
                                        <td className="p-4">
                                            <div className="font-bold text-slate-800">{m.code}</div>
                                            <div className="text-[10px] text-slate-400 truncate max-w-[150px]">{m.name}</div>
                                        </td>
                                        <td className="p-4 text-slate-500 font-medium">{m.project_name || 'N/A'}</td>
                                        <td className="p-4 text-right font-mono text-slate-500">{m.current_hours}h</td>
                                        <td className="p-4 text-right font-bold text-blue-600">{m.metrics.nextDue}h</td>
                                        <td className={`p-4 text-right font-bold ${m.metrics.remaining < 0 ? 'text-rose-500' : 'text-amber-600'}`}>
                                            {m.metrics.remaining}h
                                        </td>
                                        <td className="p-4 text-right">
                                            {m.metrics.status === 'overdue' ? (
                                                <span className="text-rose-500 font-bold text-xs">Đã quá hạn</span>
                                            ) : (
                                                <div>
                                                    <div className="font-bold text-slate-800">{m.metrics.estimatedDate}</div>
                                                    <div className="text-[10px] text-slate-500">{m.metrics.estimatedMonthStr}</div>
                                                </div>
                                            )}
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={7} className="p-20 text-center bg-emerald-50/30">
                                        <div className="mx-auto w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mb-4">
                                            <CheckCircle className="w-8 h-8 text-emerald-600" />
                                        </div>
                                        <p className="font-bold text-emerald-800">Tất cả thiết bị đều an toàn!</p>
                                        <p className="text-sm text-emerald-600">Không có xe nào đến hạn hoặc quá hạn bảo dưỡng.</p>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    )
}
