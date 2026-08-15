"use client"

import { useState, useMemo, memo } from "react"
import Link from "next/link"
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import * as XLSX from 'xlsx'
import { CreateLogDialog } from "./CreateLogDialog"
import { ImportLogsDialog } from "./ImportLogsDialog"
import { CreateRepairDialog } from "@/components/repairs/CreateRepairDialog"
import { toast } from "@/hooks/use-toast"
import { db } from "@/lib/firebaseClient"
import { doc, deleteDoc, updateDoc, getDoc, serverTimestamp } from "firebase/firestore"
import { useProjectContext } from "@/contexts/ProjectContext"
import {
    Plus,
    Trash2,
    Truck,
    Search,
    Download,
    Building2,
    Clock,
    Activity,
    FileText,
    FileUp,
    Wrench,
    Pencil
} from "lucide-react"

interface Log {
    id: string
    created_at: string
    hours_added: number
    odo_km?: number
    note?: string
    notes?: string
    machine_code: string
    machines?: {
        code: string
        project_id?: string
        project_name?: string
        department?: string
    }
}

interface LogManagerProps {
    initialLogs: Log[]
    projects: string[]
    departments: string[]
    machinesList: any[]
}

// MEMOIZED SUB-COMPONENTS FOR PERFORMANCE
// ----------------------------------------------------------------------------

const LogMobileItem = memo(({ log, machinesList, onRepair, onDelete, onEdit }: {
    log: Log,
    machinesList: any[],
    onRepair: (log: any) => void,
    onDelete: (id: string, machineCode: string, hoursAdded: number) => void,
    onEdit: (log: any) => void
}) => {
    return (
        <div className="relative bg-white border-b border-slate-100 last:border-0 p-3 active:bg-slate-50 transition-colors block group">
            {/* Left Status Strip (Blue for logs) */}
            <div className="absolute left-0 top-0 bottom-0 w-[3px] bg-blue-500" />

            <div className="pl-3 flex flex-col gap-1">
                {/* Row 1: Code + Date */}
                <div className="flex justify-between items-center leading-none">
                    <div className="flex items-center gap-2">
                        <span className="font-black text-slate-900 text-sm tracking-tight">{log.machines?.code || log.machine_code}</span>
                        <span className="text-[10px] text-slate-400 font-bold uppercase tracking-tight">
                            {log.created_at ? new Date(log.created_at).toLocaleDateString('vi-VN') : ''}
                        </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                        <span className="font-mono font-bold text-blue-600 text-sm tracking-tight bg-blue-50 px-1.5 py-0.5 rounded border border-blue-100">
                            +{log.hours_added}h
                        </span>
                    </div>
                </div>

                {/* Row 2: Project/Dept + Actions */}
                <div className="flex justify-between items-center mt-0.5">
                    <div className="flex items-center gap-1.5 min-w-0 flex-1 mr-2">
                        <div className="w-1.5 h-1.5 rounded-full bg-slate-300 shrink-0" />
                        <span className="text-[11px] font-medium text-slate-500 truncate">
                            {log.machines?.project_name || "N/A"} • {log.machines?.department || "N/A"}
                        </span>
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            onClick={() => onEdit(log)}
                            className="p-1 text-amber-600 hover:bg-amber-50 rounded"
                        >
                            <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                            onClick={() => onRepair(log)}
                            className="p-1 text-blue-600 hover:bg-blue-50 rounded"
                        >
                            <Wrench className="w-3.5 h-3.5" />
                        </button>
                        <button
                            onClick={() => onDelete(log.id, log.machines?.code || log.machine_code, log.hours_added)}
                            className="p-1 text-slate-400 hover:bg-red-50 hover:text-red-500 rounded"
                        >
                            <Trash2 className="w-3.5 h-3.5" />
                        </button>
                    </div>

                </div>

                {/* Optional Note Row - Only if exists and very compact */}
                {(log.note || log.notes) && (
                    <div className="mt-1 flex items-start gap-1.5">
                        <FileText className="w-3 h-3 text-slate-300 mt-0.5 shrink-0" />
                        <p className="text-[10px] text-slate-500 leading-tight italic line-clamp-1">{log.note || log.notes}</p>
                    </div>
                )}
            </div>
        </div>
    );
});
LogMobileItem.displayName = "LogMobileItem";

export function LogManager({ initialLogs, projects, departments, machinesList }: LogManagerProps) {
    const [selectedProject, setSelectedProject] = useState('all')
    const [selectedDepartment, setSelectedDepartment] = useState('all')
    const [searchTerm, setSearchTerm] = useState('')
    const [logs, setLogs] = useState(initialLogs)
    const [isCreateOpen, setIsCreateOpen] = useState(false)
    const [isImportOpen, setIsImportOpen] = useState(false)
    const [isRepairOpen, setIsRepairOpen] = useState(false)
    const [isEditOpen, setIsEditOpen] = useState(false)
    const [editingLog, setEditingLog] = useState<any>(null)
    const [selectedMachineCode, setSelectedMachineCode] = useState("")
    const [selectedInitialData, setSelectedInitialData] = useState<any>(null)
    const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false)

    const { activeProjectIds } = useProjectContext()

    const filteredLogs = useMemo(() => {
        return logs.filter(log => {
            if (activeProjectIds.length > 0) {
                const projId = log.machines?.project_id;
                if (!projId || !activeProjectIds.includes(String(projId))) return false;
            } else if (selectedProject === 'unassigned') {
                if (log.machines?.project_id || log.machines?.project_name) return false;
            }

            if (selectedDepartment !== 'all') {
                const dept = log.machines?.department
                if (selectedDepartment === 'unassigned') {
                    if (dept) return false
                } else {
                    if (dept !== selectedDepartment) return false
                }
            }
            if (searchTerm) {
                const term = searchTerm.toLowerCase()
                const code = log.machines?.code?.toLowerCase() || ''
                const note = (log.note || log.notes || '').toLowerCase()
                if (!code.includes(term) && !note.includes(term)) return false
            }
            return true
        })
    }, [logs, selectedProject, selectedDepartment, searchTerm, activeProjectIds])

    const availableDepartments = useMemo(() => {
        if (selectedProject === 'all') return departments
        const relatedMachines = machinesList.filter(m => {
            if (selectedProject === 'unassigned') return !m.project_name
            return m.project_name === selectedProject
        })
        const depts = new Set(relatedMachines.map(m => m.department).filter(Boolean))
        return Array.from(depts).sort()
    }, [selectedProject, departments, machinesList])

    const handleDelete = async (id: string, machineCode: string, hoursAdded: number) => {
        if (!confirm("Bạn có chắc chắn muốn xóa nhật trình này?")) return
        if (!db) return
        try {
            // Delete from Firebase
            await deleteDoc(doc(db, 'daily_logs', id))
            
            // Revert machine hours
            const machine = machinesList.find(m => m.code === machineCode)
            if (machine && hoursAdded) {
                const machineRef = doc(db, 'machines', machine.id)
                const machineSnap = await getDoc(machineRef)
                if (machineSnap.exists()) {
                    const currentHours = machineSnap.data().current_hours || 0
                    await updateDoc(machineRef, {
                        current_hours: Math.max(0, currentHours - hoursAdded),
                        updated_at: serverTimestamp()
                    })
                }
            }

            setLogs(logs.filter(l => l.id !== id))
            toast({ title: "Đã xóa nhật trình và cập nhật lại giờ máy" })
        } catch (error: any) {
            toast({ title: "Lỗi khi xóa", description: error.message, variant: "destructive" })
        }
    }

    const handleExportExcel = () => {
        const data = filteredLogs.map(log => ({
            "Ngày": log.created_at ? new Date(log.created_at).toLocaleDateString('vi-VN') : '',
            "Mã tài sản": log.machines?.code || log.machine_code,
            "Dự án": log.machines?.project_name || '',
            "Bộ phận": log.machines?.department || '',
            "Giờ hoạt động (h)": log.hours_added,
            "ODO Km (km)": log.odo_km || 0,
            "Ghi chú": log.note || log.notes || ''
        }))
        const ws = XLSX.utils.json_to_sheet(data)
        const wb = XLSX.utils.book_new()
        XLSX.utils.book_append_sheet(wb, ws, "NhatKyHoatDong")
        XLSX.writeFile(wb, "NhatKyHoatDong.xlsx")
    }

    return (
        <div className="md:space-y-6 pb-24 md:pb-0" suppressHydrationWarning>
            {/* Dialogs */}
            <CreateLogDialog
                open={isCreateOpen}
                onOpenChange={setIsCreateOpen}
                machines={machinesList}
                onSuccess={() => window.location.reload()}
            />

            <CreateLogDialog
                open={isEditOpen}
                onOpenChange={setIsEditOpen}
                machines={machinesList}
                editingLog={editingLog}
                onSuccess={() => window.location.reload()}
            />

            <ImportLogsDialog
                open={isImportOpen}
                onOpenChange={setIsImportOpen}
                machines={machinesList}
            />

            <CreateRepairDialog
                open={isRepairOpen}
                onOpenChange={setIsRepairOpen}
                machines={machinesList}
                initialMachineCode={selectedMachineCode}
                initialData={selectedInitialData}
                onSuccess={() => {
                    toast({
                        title: "Thành công",
                        description: "Đã tạo phiếu sửa chữa từ nhật trình.",
                        variant: 'default',
                        className: "bg-green-50 border-green-200 text-green-900"
                    })
                }}
            />

            {/* Desktop Header & Toolbar */}
            <div className="hidden md:flex flex-col gap-4 bg-white p-4 sm:p-5 rounded-2xl border shadow-sm">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-3">
                        <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 h-11 min-w-[160px] group focus-within:ring-2 focus-within:ring-blue-500/20 focus-within:border-blue-500 transition-all">
                            <Truck className="h-4 w-4 text-slate-400" />
                            <select
                                value={selectedProject}
                                onChange={(e) => {
                                    setSelectedProject(e.target.value)
                                    setSelectedDepartment('all')
                                }}
                                className="bg-transparent border-none text-sm font-bold text-slate-700 cursor-pointer w-full outline-none"
                            >
                                <option value="all">Dự án: Tất cả</option>
                                {projects.map((p, idx) => <option key={idx} value={p}>{p}</option>)}
                                <option value="unassigned">Chưa phân loại</option>
                            </select>
                        </div>

                        <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 h-11 min-w-[160px] focus-within:ring-2 focus-within:ring-blue-500/20 focus-within:border-blue-500 transition-all">
                            <Building2 className="h-4 w-4 text-slate-400" />
                            <select
                                value={selectedDepartment}
                                onChange={(e) => setSelectedDepartment(e.target.value)}
                                className="bg-transparent border-none text-sm font-bold text-slate-700 cursor-pointer w-full outline-none"
                            >
                                <option value="all">Bộ phận: Tất cả</option>
                                {availableDepartments.map((d: any, idx: number) => <option key={idx} value={d}>{d}</option>)}
                                <option value="unassigned">Chưa phân loại</option>
                            </select>
                        </div>

                        <div className="relative w-full sm:w-[240px] group">
                            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
                            <Input
                                placeholder="Tìm mã xe..."
                                className="pl-10 h-11 w-full rounded-xl border-slate-200 bg-slate-50 focus-visible:ring-2 focus-visible:ring-blue-500/20 focus-visible:border-blue-500 transition-all font-medium"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <Button onClick={() => setIsCreateOpen(true)} className="flex-1 lg:flex-none gap-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl h-11 px-6 font-bold shadow-sm hover:shadow-md transition-all">
                            <Plus className="h-4 w-4" /> Tạo nhật trình
                        </Button>
                        <Button onClick={() => setIsImportOpen(true)} variant="outline" className="flex-1 lg:flex-none gap-2 text-blue-700 bg-blue-50 border-blue-100 hover:bg-blue-100 rounded-xl h-11 px-5 font-bold transition-all">
                            <FileUp className="h-4 w-4" /> Import
                        </Button>
                        <Link href="/logs/tracker">
                            <Button variant="outline" className="flex-1 lg:flex-none gap-2 text-amber-700 bg-amber-50 border-amber-100 hover:bg-amber-100 rounded-xl h-11 px-5 font-bold transition-all">
                                <Activity className="h-4 w-4" /> Theo dõi cập nhật
                            </Button>
                        </Link>
                        <Button variant="outline" onClick={handleExportExcel} className="flex-1 lg:flex-none gap-2 text-emerald-700 bg-emerald-50 border-emerald-100 hover:bg-emerald-100 rounded-xl h-11 px-5 font-bold transition-all">
                            <Download className="h-4 w-4" /> Xuất Excel
                        </Button>
                    </div>
                </div>
            </div>

            {/* Mobile Sticky Header */}
            <div className="md:hidden sticky top-16 z-30 bg-slate-50/95 backdrop-blur-sm border-b border-slate-200 -mx-4 -mt-4 shadow-sm transition-all">
                <div className="px-4 pt-3 pb-2 flex items-center justify-between gap-3">
                    {!isMobileSearchOpen ? (
                        <>
                            <h1 className="text-base font-black text-slate-900 tracking-tighter uppercase leading-none">
                                Nhật trình thiết bị
                                <span className="block text-[10px] text-slate-400 font-bold mt-0.5">{filteredLogs.length} bản ghi</span>
                            </h1>
                            <div className="flex gap-1">
                                <Button variant="ghost" size="icon" onClick={() => setIsMobileSearchOpen(true)} className="h-8 w-8 text-slate-500 hover:bg-slate-100 rounded-full">
                                    <Search className="w-4 h-4" />
                                </Button>
                                <Button variant="ghost" size="icon" onClick={() => setIsCreateOpen(true)} className="h-8 w-8 text-blue-600 hover:bg-blue-50 rounded-full">
                                    <Plus className="w-5 h-5" />
                                </Button>
                            </div>
                        </>
                    ) : (
                        <div className="flex-1 flex items-center gap-2">
                            <div className="relative flex-1">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                                <Input
                                    autoFocus
                                    placeholder="Tìm mã xe..."
                                    className="pl-8 h-8 text-xs rounded-full bg-white border-slate-200 focus-visible:ring-1 ring-blue-500/50"
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                />
                            </div>
                            <Button variant="ghost" size="sm" onClick={() => {
                                setIsMobileSearchOpen(false)
                                setSearchTerm('')
                            }} className="text-slate-500 text-[10px] font-black uppercase px-2">
                                Hủy
                            </Button>
                        </div>
                    )}
                </div>

                {/* Mobile Horizontal Filters */}
                <div className="w-full pb-2 px-4 flex gap-2 overflow-x-auto no-scrollbar">
                    <select
                        value={selectedProject}
                        onChange={(e) => {
                            setSelectedProject(e.target.value)
                            setSelectedDepartment('all')
                        }}
                        className="px-3 py-1 rounded-full text-[10px] font-bold bg-white text-slate-700 border border-slate-200 tracking-tight whitespace-nowrap outline-none"
                    >
                        <option value="all">Tất cả dự án</option>
                        {projects.map((p, idx) => <option key={idx} value={p}>{p}</option>)}
                        <option value="unassigned">Chưa phân loại</option>
                    </select>

                    <select
                        value={selectedDepartment}
                        onChange={(e) => setSelectedDepartment(e.target.value)}
                        className="px-3 py-1 rounded-full text-[10px] font-bold bg-white text-slate-700 border border-slate-200 tracking-tight whitespace-nowrap outline-none"
                    >
                        <option value="all">Tất cả bộ phận</option>
                        {availableDepartments.map((d: any, idx: number) => <option key={idx} value={d}>{d}</option>)}
                        <option value="unassigned">Chưa phân loại</option>
                    </select>
                </div>
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block rounded-2xl border bg-white shadow-sm overflow-hidden">
                <Table>
                    <TableHeader>
                        <TableRow className="bg-slate-50/80 hover:bg-slate-50/80 border-b">
                            <TableHead className="w-[150px] font-bold text-slate-600">NGÀY</TableHead>
                            <TableHead className="font-bold text-slate-600">MÃ TÀI SẢN</TableHead>
                            <TableHead className="font-bold text-slate-600">BỘ PHẬN</TableHead>
                            <TableHead className="text-center font-bold text-slate-600">ODO GIỜ</TableHead>
                            <TableHead className="text-center font-bold text-slate-600">ODO KM</TableHead>
                            <TableHead className="font-bold text-slate-600">GHI CHÚ</TableHead>
                            <TableHead className="text-right font-bold text-slate-600 px-6">HÀNH ĐỘNG</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {filteredLogs.map((log) => (
                            <TableRow key={log.id} className="hover:bg-slate-50/50 transition-colors border-b last:border-0">
                                <TableCell className="font-medium text-slate-600">
                                    {log.created_at ? new Date(log.created_at).toLocaleDateString('vi-VN') : '-'}
                                </TableCell>
                                <TableCell>
                                    <div className="flex items-center gap-3">
                                        <div className="h-10 w-10 rounded-xl bg-blue-50 flex items-center justify-center text-blue-600 border border-blue-100 shadow-sm">
                                            <Truck className="h-5 w-5" />
                                        </div>
                                        <div>
                                            <span className="font-bold text-slate-900 block">{log.machines?.code || "Unknown"}</span>
                                            <span className="text-[10px] text-slate-400 uppercase font-semibold">{log.machines?.project_name || "N/A"}</span>
                                        </div>
                                    </div>
                                </TableCell>
                                <TableCell>
                                    <span className="text-sm font-medium text-slate-500">{log.machines?.department || "Chưa phân loại"}</span>
                                </TableCell>
                                <TableCell className="text-center">
                                    <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-black bg-blue-50 text-blue-700 border border-blue-100">
                                        +{log.hours_added}h
                                    </span>
                                </TableCell>
                                <TableCell className="text-center">
                                    <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-black bg-emerald-50 text-emerald-700 border border-emerald-100">
                                        {log.odo_km ? `${log.odo_km} km` : '-'}
                                    </span>
                                </TableCell>
                                <TableCell className="text-slate-500 max-w-[200px] truncate" title={log.note || ''}>
                                    {log.note || log.notes || "-"}
                                </TableCell>
                                <TableCell className="text-right px-6">
                                    <div className="flex justify-end gap-1">
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            className="h-9 w-9 rounded-xl text-amber-500 hover:text-amber-700 hover:bg-amber-50"
                                            onClick={() => {
                                                setEditingLog(log)
                                                setIsEditOpen(true)
                                            }}
                                            title="Sửa nhật trình"
                                        >
                                            <Pencil className="h-4 w-4" />
                                        </Button>
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            className="h-9 w-9 rounded-xl text-blue-500 hover:text-blue-700 hover:bg-blue-50"
                                            onClick={() => {
                                                const machine = machinesList.find(m => m.code === (log.machines?.code || log.machine_code))
                                                setSelectedMachineCode(log.machines?.code || log.machine_code)
                                                setSelectedInitialData({
                                                    hours: machine?.current_hours || "",
                                                    km: log.odo_km || machine?.current_km || "",
                                                    date: log.created_at ? log.created_at.split('T')[0].split(' ')[0] : ""
                                                })
                                                setIsRepairOpen(true)
                                            }}
                                            title="Tạo phiếu sửa chữa"
                                        >
                                            <Wrench className="h-4 w-4" />
                                        </Button>
                                        <Button 
                                            variant="ghost" 
                                            size="icon" 
                                            className="h-9 w-9 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50"
                                            onClick={() => handleDelete(log.id, log.machines?.code || log.machine_code, log.hours_added)}
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </Button>
                                    </div>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </div>

            {/* Mobile List Container */}
            <div className="md:hidden -mx-4 -mt-4 pt-4 min-h-[50vh]">
                {filteredLogs.length > 0 ? (
                    filteredLogs.map((log) => (
                        <LogMobileItem 
                            key={log.id} 
                            log={log} 
                            machinesList={machinesList}
                            onRepair={(log) => {
                                const machine = machinesList.find(m => m.code === (log.machines?.code || log.machine_code))
                                setSelectedMachineCode(log.machines?.code || log.machine_code)
                                setSelectedInitialData({
                                    hours: machine?.current_hours || "",
                                    km: log.odo_km || machine?.current_km || "",
                                    date: log.created_at ? log.created_at.split('T')[0].split(' ')[0] : ""
                                })
                                setIsRepairOpen(true)
                            }}
                            onDelete={handleDelete}
                            onEdit={(log) => {
                                setEditingLog(log)
                                setIsEditOpen(true)
                            }}
                        />
                    ))
                ) : (
                    <div className="py-20 text-center text-slate-400 flex flex-col items-center">
                        <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center mb-3 shadow-sm border border-slate-100">
                            <Search className="w-5 h-5 opacity-40" />
                        </div>
                        <p className="text-xs font-bold">Không tìm thấy nhật trình</p>
                    </div>
                )}
            </div>

            {/* FAB for Mobile */}
            <div className="md:hidden fixed bottom-20 right-4 z-40">
                <Button
                    onClick={() => setIsImportOpen(true)}
                    size="icon"
                    className="h-12 w-12 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white shadow-xl shadow-emerald-500/30 border-2 border-white/20 active:scale-95 transition-all"
                >
                    <FileUp className="h-6 w-6" />
                </Button>
            </div>
        </div>
    )
}
