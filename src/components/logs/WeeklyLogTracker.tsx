"use client"

import { useState, useEffect, useMemo } from "react"
import { db } from "@/lib/firebaseClient"
import { 
    collection, 
    query, 
    where, 
    getDocs, 
    orderBy, 
    Timestamp 
} from "firebase/firestore"
import { useProjectContext } from "@/contexts/ProjectContext"
import { 
    Table, 
    TableBody, 
    TableCell, 
    TableHead, 
    TableHeader, 
    TableRow 
} from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { 
    Search, 
    Truck, 
    CheckCircle2, 
    AlertCircle,
    Building2,
    Filter,
    FileDown,
    Activity,
    CalendarDays,
    Plus,
    History
} from "lucide-react"
import { Input } from "@/components/ui/input"
import { format, subDays, startOfDay } from "date-fns"
import { vi } from "date-fns/locale"
import { Card, CardContent } from "@/components/ui/card"
import * as XLSX from 'xlsx'
import { CreateLogDialog } from "./CreateLogDialog"

export function WeeklyLogTracker() {
    const { currentProjectId, activeProjectIds } = useProjectContext()
    const [machines, setMachines] = useState<any[]>([])
    const [logs, setLogs] = useState<any[]>([])
    const [loading, setLoading] = useState(true)
    const [searchTerm, setSearchTerm] = useState("")
    const [selectedBCH, setSelectedBCH] = useState("all")
    const [selectedPrefix, setSelectedPrefix] = useState("all")
    const [statusFilter, setStatusFilter] = useState<"all" | "updated" | "missing">("all")
    
    // State for CreateLogDialog
    const [isCreateOpen, setIsCreateOpen] = useState(false)
    const [selectedMachineForLog, setSelectedMachineForLog] = useState<any>(null)

    useEffect(() => {
        fetchData()
    }, [currentProjectId, activeProjectIds])

    const fetchData = async () => {
        if (!db) return
        setLoading(true)
        try {
            // 1. Fetch all active machines from Firebase
            const machinesRef = collection(db, 'machines')
            let machinesQuery = query(machinesRef, where('status', '==', 'active'))
            
            // Note: If activeProjectIds is used, we'll filter locally after fetching to avoid Firebase 'in' limits.

            // 2. Fetch logs for last 7 days from Firebase
            const sevenDaysAgoStr = format(subDays(new Date(), 7), 'yyyy-MM-dd')
            const logsRef = collection(db, 'daily_logs')
            const logsQuery = query(
                logsRef, 
                where('date', '>=', sevenDaysAgoStr),
                orderBy('date', 'desc')
            )

            const [machinesSnap, logsSnap] = await Promise.all([
                getDocs(machinesQuery),
                getDocs(logsQuery)
            ])

            let machinesData = machinesSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }))
            if (activeProjectIds && activeProjectIds.length > 0) {
                machinesData = machinesData.filter(m => activeProjectIds.includes(String((m as any).project_id)))
            }
            const logsData = logsSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }))

            setMachines(machinesData)
            setLogs(logsData)
        } catch (error) {
            console.error("Error fetching Firebase data:", error)
        } finally {
            setLoading(false)
        }
    }

    // Process data to identify which machines are updated
    const trackerData = useMemo(() => {
        const latestLogsMap = new Map()
        logs.forEach((l: any) => {
            if (!latestLogsMap.has(l.machine_code)) {
                latestLogsMap.set(l.machine_code, l)
            }
        })
        
        return machines.map(m => {
            const latestLog = latestLogsMap.get(m.code)
            const isUpdated = !!latestLog
            
            const prefixMatch = m.code?.match(/^[A-Za-z]+/);
            const prefix = prefixMatch ? prefixMatch[0].toUpperCase() : 'KHÁC';
            
            return {
                ...m,
                isUpdated,
                prefix,
                latestLogDate: latestLog?.date
            }
        }).sort((a, b) => {
            if (a.isUpdated === b.isUpdated) return (a.code || '').localeCompare(b.code || '')
            return a.isUpdated ? 1 : -1 
        })
    }, [machines, logs])

    // Filter logic remains the same
    const bchOptions = useMemo(() => {
        const set = new Set(machines.map(m => m.project_name).filter(Boolean))
        return Array.from(set).sort()
    }, [machines])

    const prefixOptions = useMemo(() => {
        const set = new Set(machines.map(m => {
             const prefixMatch = m.code?.match(/^[A-Za-z]+/);
             return prefixMatch ? prefixMatch[0].toUpperCase() : 'KHÁC';
        }))
        return Array.from(set).sort()
    }, [machines])

    const filteredData = trackerData.filter(m => {
        if (selectedBCH !== 'all' && m.project_name !== selectedBCH) return false
        if (selectedPrefix !== 'all' && m.prefix !== selectedPrefix) return false
        if (statusFilter === 'updated' && !m.isUpdated) return false
        if (statusFilter === 'missing' && m.isUpdated) return false
        if (searchTerm && !m.code?.toLowerCase().includes(searchTerm.toLowerCase())) return false
        return true
    })

    const stats = {
        total: trackerData.filter(m => {
            if (selectedBCH !== 'all' && m.project_name !== selectedBCH) return false
            if (selectedPrefix !== 'all' && m.prefix !== selectedPrefix) return false
            return true
        }).length,
        updated: trackerData.filter(m => {
            if (selectedBCH !== 'all' && m.project_name !== selectedBCH) return false
            if (selectedPrefix !== 'all' && m.prefix !== selectedPrefix) return false
            return m.isUpdated
        }).length,
        missing: trackerData.filter(m => {
            if (selectedBCH !== 'all' && m.project_name !== selectedBCH) return false
            if (selectedPrefix !== 'all' && m.prefix !== selectedPrefix) return false
            return !m.isUpdated
        }).length
    }

    const handleExport = () => {
        const data = filteredData.map(m => ({
            "Mã máy": m.code,
            "Tên máy": m.name,
            "Ban chỉ huy": m.project_name || "N/A",
            "Bộ phận": m.department || "N/A",
            "Trạng thái": m.isUpdated ? "Đã cập nhật" : "CHƯA CẬP NHẬT (MISSING)",
            "Ngày cập nhật gần nhất": m.latestLogDate ? format(new Date(m.latestLogDate), 'dd/MM/yyyy') : "Chưa có",
            "Tuần rà soát": `${format(subDays(new Date(), 7), 'dd/MM')} - ${format(new Date(), 'dd/MM')}`
        }))
        const ws = XLSX.utils.json_to_sheet(data)
        const wb = XLSX.utils.book_new()
        XLSX.utils.book_append_sheet(wb, ws, "TheoDoiCapNhat")
        XLSX.writeFile(wb, `TheoDoi_NhatTrinh_${format(new Date(), 'ddMMyyyy')}.xlsx`)
    }

    const openAddLog = (machine: any) => {
        setSelectedMachineForLog(machine)
        setIsCreateOpen(true)
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center gap-2 text-slate-500 bg-white w-fit px-4 py-2 rounded-2xl border border-slate-100 shadow-sm">
                <CalendarDays className="w-4 h-4 text-blue-500" />
                <span className="text-xs font-bold uppercase tracking-wider">Tuần hiện tại:</span>
                <span className="text-xs font-black text-slate-900">{format(subDays(new Date(), 7), 'dd/MM')} - {format(new Date(), 'dd/MM/yyyy')}</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card 
                    className={`rounded-2xl border-none shadow-sm cursor-pointer transition-all hover:scale-[1.02] active:scale-95 ${statusFilter === 'all' ? 'bg-blue-600 ring-4 ring-blue-100' : 'bg-blue-50/50'}`}
                    onClick={() => setStatusFilter('all')}
                >
                    <CardContent className="p-4 flex items-center gap-4">
                        <div className={`${statusFilter === 'all' ? 'bg-white text-blue-600' : 'bg-blue-600 text-white'} p-3 rounded-xl shadow-lg`}>
                            <Truck className="w-5 h-5" />
                        </div>
                        <div>
                            <p className={`text-[10px] font-black uppercase tracking-widest ${statusFilter === 'all' ? 'text-blue-100' : 'text-blue-600'}`}>Tổng thiết bị</p>
                            <p className={`text-2xl font-black ${statusFilter === 'all' ? 'text-white' : 'text-blue-900'}`}>{stats.total}</p>
                        </div>
                    </CardContent>
                </Card>

                <Card 
                    className={`rounded-2xl border-none shadow-sm cursor-pointer transition-all hover:scale-[1.02] active:scale-95 ${statusFilter === 'updated' ? 'bg-emerald-600 ring-4 ring-emerald-100' : 'bg-emerald-50/50'}`}
                    onClick={() => setStatusFilter('updated')}
                >
                    <CardContent className="p-4 flex items-center gap-4">
                        <div className={`${statusFilter === 'updated' ? 'bg-white text-emerald-600' : 'bg-emerald-600 text-white'} p-3 rounded-xl shadow-lg`}>
                            <CheckCircle2 className="w-5 h-5" />
                        </div>
                        <div>
                            <p className={`text-[10px] font-black uppercase tracking-widest ${statusFilter === 'updated' ? 'text-emerald-100' : 'text-emerald-600'}`}>Đã cập nhật</p>
                            <p className={`text-2xl font-black ${statusFilter === 'updated' ? 'text-white' : 'text-emerald-900'}`}>{stats.updated}</p>
                        </div>
                    </CardContent>
                </Card>

                <Card 
                    className={`rounded-2xl border-none shadow-sm cursor-pointer transition-all hover:scale-[1.02] active:scale-95 ${statusFilter === 'missing' ? 'bg-rose-600 ring-4 ring-rose-100' : 'bg-rose-50/50'}`}
                    onClick={() => setStatusFilter('missing')}
                >
                    <CardContent className="p-4 flex items-center gap-4">
                        <div className={`${statusFilter === 'missing' ? 'bg-white text-rose-600' : 'bg-rose-600 text-white'} p-3 rounded-xl shadow-lg`}>
                            <AlertCircle className="w-5 h-5" />
                        </div>
                        <div>
                            <p className={`text-[10px] font-black uppercase tracking-widest ${statusFilter === 'missing' ? 'text-rose-100' : 'text-rose-600'}`}>Chưa cập nhật</p>
                            <p className={`text-2xl font-black ${statusFilter === 'missing' ? 'text-white' : 'text-rose-900'}`}>{stats.missing}</p>
                        </div>
                    </CardContent>
                </Card>
            </div>

            <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-xl shadow-slate-200/50 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-3">
                        <div className="relative flex-1 min-w-[240px]">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                            <Input 
                                placeholder="Tìm mã máy..."
                                className="pl-9 rounded-xl border-slate-200 h-11 focus:ring-2 ring-blue-500/10"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                        </div>
                        
                        <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-4 h-11 min-w-[180px]">
                            <Building2 className="h-4 w-4 text-slate-400" />
                            <select
                                value={selectedBCH}
                                onChange={(e) => setSelectedBCH(e.target.value)}
                                className="bg-transparent border-none text-xs font-black text-slate-700 outline-none w-full uppercase tracking-tight"
                            >
                                <option value="all">BCH: TẤT CẢ</option>
                                {bchOptions.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                            </select>
                        </div>

                        <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-4 h-11 min-w-[150px]">
                            <Filter className="h-4 w-4 text-slate-400" />
                            <select
                                value={selectedPrefix}
                                onChange={(e) => setSelectedPrefix(e.target.value)}
                                className="bg-transparent border-none text-xs font-black text-slate-700 outline-none w-full uppercase tracking-tight"
                            >
                                <option value="all">LOẠI: TẤT CẢ</option>
                                {prefixOptions.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                            </select>
                        </div>
                    </div>

                    <Button 
                        onClick={handleExport} 
                        className="rounded-xl h-11 bg-slate-900 hover:bg-slate-800 text-white font-black text-xs gap-2 px-6 shadow-lg shadow-slate-200"
                    >
                        <FileDown className="w-4 h-4" /> XUẤT EXCEL
                    </Button>
                </div>

                <div className="rounded-2xl border border-slate-100 overflow-hidden shadow-sm">
                    <Table>
                        <TableHeader className="bg-slate-50/50">
                            <TableRow>
                                <TableHead className="text-[10px] font-black uppercase text-slate-400 tracking-widest py-4 pl-6">Thiết bị</TableHead>
                                <TableHead className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Ban chỉ huy / Dự án</TableHead>
                                <TableHead className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Cập nhật cuối</TableHead>
                                <TableHead className="text-[10px] font-black uppercase text-slate-400 tracking-widest text-center">Trạng thái (7 ngày)</TableHead>
                                <TableHead className="text-[10px] font-black uppercase text-slate-400 tracking-widest text-right pr-6">Hành động</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {loading ? (
                                <TableRow><TableCell colSpan={5} className="text-center py-20 text-slate-400 font-bold italic">Đang đồng bộ dữ liệu...</TableCell></TableRow>
                            ) : filteredData.length === 0 ? (
                                <TableRow><TableCell colSpan={5} className="text-center py-20 text-slate-400 font-bold italic">Không tìm thấy thiết bị phù hợp</TableCell></TableRow>
                            ) : filteredData.map((m) => (
                                <TableRow key={m.id} className="hover:bg-slate-50/50 transition-colors border-b last:border-0">
                                    <TableCell className="py-4 pl-6">
                                        <div className="flex items-center gap-3">
                                            <div className={`h-8 w-8 rounded-lg flex items-center justify-center ${m.isUpdated ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'}`}>
                                                <Activity className="w-4 h-4" />
                                            </div>
                                            <div className="flex flex-col">
                                                <span className="font-black text-slate-900 text-sm tracking-tight">{m.code}</span>
                                                <span className="text-[10px] text-slate-400 font-bold truncate max-w-[150px] uppercase">{m.name}</span>
                                            </div>
                                        </div>
                                    </TableCell>
                                    <TableCell>
                                        <div className="flex flex-col">
                                            <span className="text-xs font-bold text-slate-700">{m.project_name || 'Chưa phân dự án'}</span>
                                            <span className="text-[9px] text-slate-400 font-black uppercase">VINCONS GROUP</span>
                                        </div>
                                    </TableCell>
                                    <TableCell>
                                        <div className="flex items-center gap-2">
                                            <History className="w-3 h-3 text-slate-300" />
                                            <span className={`text-xs font-bold ${m.isUpdated ? 'text-slate-600' : 'text-slate-400 italic'}`}>
                                                {m.latestLogDate ? format(new Date(m.latestLogDate), 'dd/MM') : 'Chưa có dữ liệu'}
                                            </span>
                                        </div>
                                    </TableCell>
                                    <TableCell className="text-center">
                                        {m.isUpdated ? (
                                            <div className="inline-flex items-center gap-1.5 text-emerald-600 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-100">
                                                <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                                <span className="text-[10px] font-black uppercase">Đã cập nhật</span>
                                            </div>
                                        ) : (
                                            <div className="inline-flex items-center gap-1.5 text-rose-600 bg-rose-50 px-3 py-1 rounded-full border border-rose-100">
                                                <div className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                                                <span className="text-[10px] font-black uppercase">Chưa có số</span>
                                            </div>
                                        )}
                                    </TableCell>
                                    <TableCell className="text-right pr-6">
                                        {!m.isUpdated && (
                                            <Button 
                                                onClick={() => openAddLog(m)}
                                                variant="ghost" 
                                                className="h-8 w-8 p-0 rounded-full hover:bg-rose-50 text-rose-600 transition-all hover:scale-110"
                                                title="Cập nhật ngay"
                                            >
                                                <Plus className="w-4 h-4" />
                                            </Button>
                                        )}
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </div>
            </div>

            {isCreateOpen && (
                <CreateLogDialog 
                    open={isCreateOpen}
                    onOpenChange={setIsCreateOpen}
                    machines={machines}
                    onSuccess={fetchData}
                />
            )}
        </div>
    )
}
