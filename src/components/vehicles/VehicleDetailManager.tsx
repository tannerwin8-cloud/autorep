"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { supabase } from "@/lib/supabaseClient"
import { updateMachineHoursAction, addMaintenanceLogAction } from "@/app/actions/vehicleDetailActions"
import { ArrowLeft, Save, Plus, Search, FileText, Wrench, Trash2, Calendar, DollarSign, Info, AlertTriangle } from "lucide-react"
import { validateEngineHours } from "@/lib/utils/validation"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
    DialogDescription,
    DialogFooter
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { QRCodeDialog } from "./QRCodeDialog"

interface Machine {
    // New Excel Fields
    category?: string
    type?: string
    chassis_number?: string
    engine_number?: string
    owner?: string
    manufacturer?: string
    supplier?: string
    contract_number?: string
    warranty_expiration_date?: string

    id: string
    code: string
    name?: string
    model?: string
    brand?: string
    machine_type?: string
    serial_number?: string
    status: string
    project_id?: number // Added
    department?: string // Added
    department_id?: string // Added
    project_name?: string
    description?: string
    current_hours: number
    current_km?: number
    year_manufactured?: number
    purchase_date?: string
    warranty_until?: string
    odo_gio_thuc_hien_bd?: number
    last_maintenance_hours?: number
    odo_gio_bd_ke_tiep?: number
    next_maintenance_hours?: number
    maintenance_interval?: number
    gio_con_lai?: number
    maintenance_status?: string
    last_maintenance_date?: string
    updated_at: string
}

interface HistoryItem {
    id: string
    date: string
    hours_at_maintenance: number
    maintenance_level: string
    task_name: string
    notes?: string
    cost?: number
    km_at_maintenance?: number
}

interface DetailProps {
    machine: Machine
    history: HistoryItem[]
    nextMaintenanceHours: number
    lastLogDate?: string | null
}

export function VehicleDetailManager({ machine: initialMachine, history: initialHistory, nextMaintenanceHours, lastLogDate }: DetailProps) {
    const router = useRouter()
    const [machine, setMachine] = useState(initialMachine)
    const [maintenanceHistory, setMaintenanceHistory] = useState(initialHistory)
    const [projects, setProjects] = useState<any[]>([])
    const [departments, setDepartments] = useState<any[]>([])

    // Fetch Projects and Departments
    useEffect(() => {
        const fetchMetadata = async () => {
            const { data: proj } = await supabase.from('projects').select('id, name').order('name')
            if (proj) setProjects(proj)

            const { data: dept } = await supabase.from('description').select('id, code, name').order('name')
            if (dept) setDepartments(dept)
        }
        fetchMetadata()
    }, [])

    const [updateHours, setUpdateHours] = useState("")
    const [isUpdatingHours, setIsUpdatingHours] = useState(false)
    const [isMeterReset, setIsMeterReset] = useState(false)
    const [showGpsWarning, setShowGpsWarning] = useState(false)

    // States for Add Log
    const [isAddLogOpen, setIsAddLogOpen] = useState(false)
    const [newLog, setNewLog] = useState({
        date: new Date().toISOString().split('T')[0],
        hours: "",
        type: "Bảo dưỡng định kỳ",
        description: "",
        cost: "",
        notes: ""
    })
    const [isAddingLog, setIsAddingLog] = useState(false)
    const [selectedLog, setSelectedLog] = useState<HistoryItem | null>(null)

    // Filter
    const [searchTerm, setSearchTerm] = useState("")
    const [filterType, setFilterType] = useState<"all" | "Bảo dưỡng" | "Sửa chữa">("all")

    // States for Edit Machine
    const [isEditDetailOpen, setIsEditDetailOpen] = useState(false)
    const [editMachine, setEditMachine] = useState({ ...machine })
    const [isSavingDetail, setIsSavingDetail] = useState(false)

    // 1. Handle Update Hours
    const handleUpdateHours = async (e?: React.FormEvent, force: boolean = false) => {
        if (e) e.preventDefault()
        const nextHours = parseFloat(updateHours)
        if (isNaN(nextHours)) {
            alert("Vui lòng nhập số giờ hợp lệ")
            return
        }

        const currentHours = machine.current_hours || 0
        const isReducing = nextHours < currentHours;

        // FMS Validation - Use the checkbox state as force flag
        const validation = validateEngineHours(
            currentHours,
            nextHours,
            false, // manual update
            isMeterReset || force // force if checkbox is checked
        )

        if (!validation.success) {
            alert(validation.message)
            return
        }

        if (validation.warning && !force && !isMeterReset) {
            if (confirm(validation.message)) {
                handleUpdateHours(undefined, true)
            }
            return
        }

        setIsUpdatingHours(true)
        try {
            const updatedMachine = await updateMachineHoursAction(
                machine.id,
                machine.code,
                nextHours,
                currentHours,
                isMeterReset,
                force,
                isReducing,
                machine.project_name || 'N/A'
            )

            if (updatedMachine) {
                setMachine(updatedMachine as any);
            }

            setUpdateHours("")
            setIsMeterReset(false)
            alert(`Thành công! Đã cập nhật giờ máy thành ${nextHours}h.`)
            router.refresh()
        } catch (error: any) {
            console.error(error)
            alert("Lỗi khi cập nhật giờ: " + error.message)
        } finally {
            setIsUpdatingHours(false)
        }
    }



    // 2. Handle Add Log
    const handleAddLog = async () => {
        const logHours = parseFloat(newLog.hours) || 0
        const currentHours = machine.current_hours || 0

        // FMS Validation
        const validation = validateEngineHours(currentHours, logHours, false, false)
        if (!validation.success) {
            alert(validation.message)
            return
        }

        setIsAddingLog(true)
        try {
            const data = await addMaintenanceLogAction(
                machine.id,
                machine.code,
                machine.project_name || 'N/A',
                newLog,
                currentHours
            )

            if (data) {
                setMaintenanceHistory([data as any, ...maintenanceHistory])

                // Update machine with new hours and maintenance date
                const updates: any = {}

                if (logHours > currentHours) {
                    updates.current_hours = logHours
                }

                const interval = machine.maintenance_interval || 500
                let nextMaint = machine.odo_gio_bd_ke_tiep || machine.next_maintenance_hours || 0
                if (nextMaint === 0) {
                    nextMaint = Math.ceil(((logHours > currentHours ? logHours : currentHours) + 1) / interval) * interval
                }

                // FIX: Auto-update next cycle if Routine Maintenance
                if (newLog.type === 'Bảo dưỡng định kỳ') {
                    updates.last_maintenance_date = newLog.date
                    updates.odo_gio_thuc_hien_bd = logHours
                    updates.last_maintenance_hours = logHours

                    nextMaint = logHours + interval
                    updates.odo_gio_bd_ke_tiep = nextMaint
                    updates.next_maintenance_hours = nextMaint
                    updates.maintenance_status = 'HOẠT ĐỘNG'
                    updates.status = 'active'

                    const newCurrentHours = (logHours > currentHours) ? logHours : currentHours
                    updates.gio_con_lai = nextMaint - newCurrentHours
                } else {
                    const newCurrentHours = (logHours > currentHours) ? logHours : currentHours
                    const remaining = nextMaint - newCurrentHours
                    updates.gio_con_lai = remaining

                    if (remaining <= 0) updates.maintenance_status = 'QUÁ HẠN'
                    else if (remaining <= 50) updates.maintenance_status = 'SẮP ĐẾN HẠN'
                    else updates.maintenance_status = 'HOẠT ĐỘNG'

                    updates.odo_gio_bd_ke_tiep = nextMaint
                    updates.next_maintenance_hours = nextMaint
                }

                setMachine(prev => ({
                    ...prev,
                    current_hours: updates.current_hours || prev.current_hours,
                    last_maintenance_date: updates.last_maintenance_date || prev.last_maintenance_date,
                    odo_gio_thuc_hien_bd: updates.odo_gio_thuc_hien_bd || prev.odo_gio_thuc_hien_bd,
                    odo_gio_bd_ke_tiep: updates.odo_gio_bd_ke_tiep || prev.odo_gio_bd_ke_tiep,
                    next_maintenance_hours: updates.next_maintenance_hours || prev.next_maintenance_hours,
                    maintenance_status: updates.maintenance_status || prev.maintenance_status,
                    status: updates.status || prev.status,
                    gio_con_lai: updates.gio_con_lai !== undefined ? updates.gio_con_lai : prev.gio_con_lai
                }))

                setIsAddLogOpen(false)
                setNewLog({
                    date: new Date().toISOString().split('T')[0],
                    hours: "",
                    type: "Bảo dưỡng định kỳ",
                    description: "",
                    cost: "",
                    notes: ""
                })
                alert("Đã thêm nhật ký và cập nhật trạng thái thiết bị!")
                router.refresh()
            }
        } catch (error: any) {
            console.error(error)
            alert("Lỗi khi thêm nhật ký: " + error.message)
        } finally {
            setIsAddingLog(false)
        }
    }

    // 3. Handle Edit Detail
    const handleSaveDetail = async () => {
        setIsSavingDetail(true)
        try {
            const { error } = await supabase.from('machines')
                .update({
                    code: editMachine.code,
                    name: editMachine.name,
                    status: editMachine.status, // ADDED
                    model: editMachine.model,
                    project_id: editMachine.project_id, // ADDED
                    project_name: editMachine.project_name,
                    department: editMachine.department, // ADDED
                    department_id: editMachine.department_id, // ADDED (Robustness)
                    category: editMachine.category,
                    type: editMachine.type,
                    chassis_number: editMachine.chassis_number,
                    engine_number: editMachine.engine_number,
                    manufacturer: editMachine.manufacturer,
                    supplier: editMachine.supplier,
                    owner: editMachine.owner,
                    maintenance_interval: editMachine.maintenance_interval,
                    odo_gio_bd_ke_tiep: editMachine.odo_gio_bd_ke_tiep,
                    next_maintenance_hours: editMachine.odo_gio_bd_ke_tiep, // SYNC
                    gio_con_lai: (editMachine.odo_gio_bd_ke_tiep || 0) - (editMachine.current_hours || 0),
                    updated_at: new Date().toISOString()
                })
                .eq('id', machine.id)

            if (error) throw error

            const isCodeChanged = machine.code !== editMachine.code;
            await supabase.from('notifications').insert({
                title: isCodeChanged ? `Thay đổi mã thiết bị: ${machine.code} → ${editMachine.code}` : `Cập nhật thiết bị: ${editMachine.code}`,
                message: isCodeChanged
                    ? `Mã thiết bị đã được thay đổi từ ${machine.code} sang ${editMachine.code}`
                    : `Thông tin thiết bị ${editMachine.code} đã được cập nhật thành công.`,
                type: 'info',
                project_name: editMachine.project_name || null,
                is_read: false
            });

            setMachine({ ...editMachine, updated_at: new Date().toISOString() })
            setIsEditDetailOpen(false)
            alert("Đã cập nhật thông tin thành công!")
            router.refresh()
        } catch (error: any) {
            console.error(error)
            if (error.code === '23505') {
                alert(`Lỗi: Mã máy "${editMachine.code}" đã được sử dụng cho một thiết bị khác. Vui lòng kiểm tra lại!`)
            } else {
                alert("Lỗi khi cập nhật thông tin: " + error.message)
            }
        } finally {
            setIsSavingDetail(false)
        }
    }

    // 4. Delete Vehicle
    const handleDeleteVehicle = async () => {
        if (!confirm("Bạn có chắc chắn muốn xóa xe này và toàn bộ lịch sử liên quan? Hành động này không thể hoàn tác!")) return

        try {
            const { error } = await supabase.from('machines').delete().eq('id', machine.id)
            if (error) throw error
            router.push('/vehicles')
        } catch (error: any) {
            alert("Lỗi khi xóa xe: " + error.message)
        }
    }

    // Derived
    const filteredHistory = maintenanceHistory.filter(h => {
        const matchesSearch =
            h.task_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            h.maintenance_level?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            h.notes?.toLowerCase().includes(searchTerm.toLowerCase())

        const isMaintenance = h.maintenance_level !== "Sửa chữa";
        const matchesType = filterType === "all" ||
            (filterType === "Bảo dưỡng" && isMaintenance) ||
            (filterType === "Sửa chữa" && !isMaintenance);

        return matchesSearch && matchesType
    })

    return (
        <div className="relative min-h-screen animate-in fade-in pb-24" suppressHydrationWarning>
            {/* Ambient Background */}
            <div className="fixed inset-0 z-[-1] bg-gradient-to-br from-slate-50 via-slate-50 to-blue-50/40 pointer-events-none" />
            <div className="fixed top-0 left-1/4 w-[500px] h-[500px] bg-blue-400/10 rounded-full blur-[120px] pointer-events-none" />
            <div className="fixed bottom-0 right-1/4 w-[600px] h-[600px] bg-emerald-400/10 rounded-full blur-[120px] pointer-events-none" />

            <div className="space-y-6 relative z-10">
                {/* Header */}
                <div>
                    <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4 mb-2">
                        <div className="space-y-3">
                            <Link href="/vehicles" className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-widest text-slate-500 bg-white/60 backdrop-blur-md px-3 py-1.5 rounded-xl hover:bg-slate-100 hover:text-slate-900 transition-all shadow-sm border border-slate-200/60 w-fit">
                                <ArrowLeft className="h-4 w-4" />
                                Quay lại danh sách
                            </Link>
                            <h1 className="text-4xl font-black text-slate-900 tracking-tighter flex items-center gap-3 bg-gradient-to-br from-slate-900 to-slate-700 bg-clip-text text-transparent">
                                {machine.code}
                                <span className={cn(
                                    "text-[11px] font-black uppercase tracking-widest px-3 py-1 rounded-xl shadow-sm border flex items-center gap-1.5 mt-1",
                                    machine.status === 'maintenance' 
                                        ? 'bg-blue-50/80 text-blue-700 border-blue-200 shadow-blue-500/10' 
                                        : 'bg-emerald-50/80 text-emerald-700 border-emerald-200 shadow-emerald-500/10'
                                )}>
                                    <div className={cn("w-1.5 h-1.5 rounded-full animate-pulse", machine.status === 'maintenance' ? 'bg-blue-500' : 'bg-emerald-500')} />
                                    {machine.status === 'active' ? 'Hoạt động' : (machine.status === 'maintenance' ? 'Bảo dưỡng' : machine.status)}
                                </span>
                            </h1>
                            <div className="flex items-center gap-3">
                                <span className="text-[11px] font-bold text-slate-600 bg-white/60 backdrop-blur-md px-3 py-1.5 rounded-xl border border-slate-200/60 shadow-sm flex items-center gap-2">
                                    <span className="text-slate-400 uppercase tracking-widest text-[9px] font-black">BỘ PHẬN:</span>
                                    <span className="text-slate-800">{machine.department || machine.description || machine.project_name || 'N/A'}</span>
                                </span>
                                <span className="text-[11px] font-bold text-slate-500 bg-white/60 backdrop-blur-md px-3 py-1.5 rounded-xl border border-slate-200/60 shadow-sm flex items-center gap-2">
                                    <span className="text-slate-400 uppercase tracking-widest text-[9px] font-black">CẬP NHẬT:</span>
                                    {machine.updated_at ? new Date(machine.updated_at).toLocaleDateString("vi-VN") : 'N/A'}
                                </span>
                            </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <QRCodeDialog
                                machineId={machine.id}
                                machineCode={machine.code}
                                machineName={machine.name || ''}
                            />
                            <Button
                                variant="outline"
                                className="rounded-xl bg-white/60 backdrop-blur-md border border-slate-200/60 text-slate-700 hover:text-blue-600 hover:border-blue-300 hover:bg-blue-50/50 shadow-sm transition-all h-10 px-4 font-bold"
                                onClick={() => {
                                    setEditMachine({ ...machine })
                                    setIsEditDetailOpen(true)
                                }}
                            >
                                <FileText className="w-4 h-4 mr-2" /> Sửa thông tin
                            </Button>
                            <Button 
                                variant="outline" 
                                className="rounded-xl bg-white/60 backdrop-blur-md border border-red-100 text-red-500 hover:text-red-600 hover:border-red-300 hover:bg-red-50/50 shadow-sm transition-all h-10 px-4 font-bold" 
                            >
                                <Trash2 className="w-4 h-4 mr-2" /> Xóa thiết bị
                            </Button>
                        </div>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* LEFT COLUMN: Controls */}
                <div className="space-y-6">
                    {/* Hours Card */}
                    <Card className="border-none shadow-[0_8px_30px_rgb(0,0,0,0.04)] bg-white/70 backdrop-blur-xl rounded-[32px] overflow-hidden">
                        <CardContent className="p-6">
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
                                Giờ hoạt động hiện tại
                            </p>
                            <p className="text-5xl font-black text-slate-900 mt-2 font-mono tracking-tighter drop-shadow-sm bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent w-fit">
                                {machine.current_hours || 0}<span className="text-3xl text-slate-300 ml-1">h</span>
                            </p>

                            <div className="mt-8 p-4 rounded-2xl bg-white/50 backdrop-blur-md border border-white shadow-inner">
                                <label className="text-[10px] font-black text-slate-500 block mb-3 uppercase tracking-widest">Cập nhật Giờ máy</label>
                                <form className="space-y-3" onSubmit={handleUpdateHours}>
                                    <div className="flex gap-2 relative">
                                        <div className="relative flex-1">
                                            <Input
                                                placeholder="Nhập giờ mới..."
                                                type="number"
                                                className="bg-white/80 border-slate-200/60 rounded-xl h-12 pl-4 pr-10 font-bold focus-visible:ring-blue-500"
                                                value={updateHours}
                                                onChange={(e) => setUpdateHours(e.target.value)}
                                            />
                                            <span className="absolute right-4 top-3.5 text-slate-400 font-bold">h</span>
                                        </div>
                                        <Button size="icon" className="h-12 w-12 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 shadow-lg shadow-blue-500/20 shrink-0 transition-transform hover:scale-105 active:scale-95" disabled={isUpdatingHours}>
                                            <Save className="h-5 w-5 drop-shadow-md" />
                                        </Button>
                                    </div>
                                    <div className="flex items-center gap-2 px-2 mt-2">
                                        <input 
                                            type="checkbox" 
                                            id="meter-reset" 
                                            className="w-4 h-4 rounded-md border-slate-300 bg-white/50 text-blue-600 focus:ring-blue-500 shadow-sm"
                                            checked={isMeterReset}
                                            onChange={(e) => setIsMeterReset(e.target.checked)}
                                        />
                                        <label htmlFor="meter-reset" className="text-[11px] font-bold text-slate-600 cursor-pointer select-none">
                                            Thay đồng hồ giờ / Sửa sai số liệu
                                        </label>
                                    </div>
                                    {updateHours && parseFloat(updateHours) < (machine.current_hours || 0) && !isMeterReset && (
                                        <p className="text-[10px] font-bold text-red-600 bg-red-50/80 p-3 rounded-xl border border-red-100 flex items-start gap-2 shadow-sm">
                                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                            Cần xác nhận nếu thay đổi đồng hồ giờ nhỏ hơn hiện tại.
                                        </p>
                                    )}
                                </form>
                            </div>

                            <div className="mt-8 space-y-4">
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                                    <Wrench className="w-3.5 h-3.5 text-blue-400" />
                                    Thông tin Bảo dưỡng
                                </p>
                                <div className="space-y-2">
                                    {(() => {
                                        // IMPROVED: Logic consistent with maintenance status calculation
                                        const lastMaintHours = machine.odo_gio_thuc_hien_bd ?? machine.last_maintenance_hours ?? 0;

                                        // Try to find the matching log to get the date. Priority to record with matching hours.
                                        const matchingLog = maintenanceHistory.find(h =>
                                            h.hours_at_maintenance === lastMaintHours &&
                                            h.maintenance_level !== 'Sửa chữa'
                                        ) || maintenanceHistory.find(h => h.maintenance_level !== 'Sửa chữa');

                                        const displayDate = matchingLog?.date
                                            ? new Date(matchingLog.date).toLocaleDateString('vi-VN')
                                            : (machine.last_maintenance_date ? new Date(machine.last_maintenance_date).toLocaleDateString('vi-VN') : 'Chưa có');

                                        const displayHours = lastMaintHours > 0
                                            ? `${lastMaintHours}h`
                                            : (matchingLog?.hours_at_maintenance !== undefined ? `${matchingLog.hours_at_maintenance}h` : '0h');

                                        return (
                                            <>
                                                <div className="flex justify-between items-center p-3 rounded-xl bg-white/50 border border-slate-100 shadow-sm">
                                                    <span className="text-xs font-bold text-slate-500">Ngày BD gần nhất:</span>
                                                    <span className="text-sm font-black text-slate-900">
                                                        {displayDate}
                                                    </span>
                                                </div>
                                                <div className="flex justify-between items-center p-3 rounded-xl bg-blue-50/50 border border-blue-100/50 shadow-sm">
                                                    <span className="text-xs font-bold text-slate-500">ODO BD kế tiếp:</span>
                                                    <span className="text-sm font-black text-blue-600 font-mono">
                                                        {(machine.odo_gio_bd_ke_tiep !== null && machine.odo_gio_bd_ke_tiep !== undefined) ? `${machine.odo_gio_bd_ke_tiep}h` : `${nextMaintenanceHours}h`}
                                                    </span>
                                                </div>
                                                <div className="flex justify-between items-center p-3 rounded-xl bg-white/50 border border-slate-100 shadow-sm">
                                                    <span className="text-xs font-bold text-slate-500">Giờ BD gần nhất:</span>
                                                    <span className="text-sm font-black text-slate-900 font-mono">
                                                        {displayHours}
                                                    </span>
                                                </div>
                                                <div className="flex justify-between items-center px-3 pt-2 text-[10px] font-bold">
                                                    <span className="text-slate-400">Ngày cập nhật hiện tại:</span>
                                                    <span className="text-slate-500">
                                                        {lastLogDate ? new Date(lastLogDate).toLocaleDateString("vi-VN") : 'Chưa có nhật ký'}
                                                    </span>
                                                </div>
                                            </>
                                        );
                                    })()}
                                    {machine.maintenance_status && (
                                        <div className="flex justify-between items-center p-3 rounded-xl mt-2 bg-slate-50/80 border border-slate-200">
                                            <span className="text-xs font-bold text-slate-600">Tình trạng:</span>
                                            <span className={cn(
                                                "text-xs font-black uppercase tracking-widest px-2.5 py-1 rounded-lg",
                                                machine.maintenance_status === 'QUÁ HẠN' ? 'bg-red-100 text-red-600' : 'bg-emerald-100 text-emerald-600'
                                            )}>
                                                {machine.maintenance_status}
                                            </span>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Maintenance Suggestions */}
                            <div className="mt-8 p-5 rounded-2xl bg-gradient-to-br from-blue-50 to-indigo-50/30 border border-blue-100/60 shadow-inner relative overflow-hidden">
                                <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none">
                                    <Wrench className="w-24 h-24" />
                                </div>
                                <p className="text-[10px] font-black text-blue-600 uppercase tracking-widest mb-4 flex items-center gap-2">
                                    <Info className="w-3.5 h-3.5" />
                                    Gợi ý bảo dưỡng kế tiếp
                                </p>
                                <div className="space-y-3 text-sm relative z-10">
                                    {(() => {
                                        const nextMaint = (machine.odo_gio_bd_ke_tiep !== null && machine.odo_gio_bd_ke_tiep !== undefined) ? machine.odo_gio_bd_ke_tiep : nextMaintenanceHours
                                        const interval = machine.maintenance_interval || 500

                                        // Round to nearest reasonable level for display (e.g. 1573 -> 1500 if interval is 500)
                                        const maintenanceLevel = Math.round(nextMaint / 250) * 250
                                        const levelInHours = Math.floor(nextMaint / interval) * interval

                                        // Determine tasks based on level
                                        const isMajor = levelInHours % 1000 === 0
                                        const isMedium = levelInHours % 500 === 0
                                        const isBasic = !isMajor && !isMedium

                                        return (
                                            <>
                                                <div className="flex items-start gap-2.5">
                                                    <div className="w-1.5 h-1.5 rounded-full bg-blue-500 mt-1.5 shrink-0" />
                                                    <span className="text-slate-700 font-medium">
                                                        <span className="font-bold text-slate-900">Mức BD {maintenanceLevel}h:</span> Bảo dưỡng {isMajor ? 'Lớn' : isMedium ? 'Trung bình' : 'Định kỳ'}
                                                    </span>
                                                </div>
                                                <div className="flex items-start gap-2.5">
                                                    <div className="w-1.5 h-1.5 rounded-full bg-slate-300 mt-1.5 shrink-0" />
                                                    <span className="text-slate-600 font-medium">Thay nhớt động cơ + lọc nhớt</span>
                                                </div>
                                                {isBasic && (
                                                    <div className="flex items-start gap-2.5">
                                                        <div className="w-1.5 h-1.5 rounded-full bg-slate-300 mt-1.5 shrink-0" />
                                                        <span className="text-slate-600 font-medium">Kiểm tra lọc gió, mức dầu thủy lực</span>
                                                    </div>
                                                )}
                                                {isMedium && (
                                                    <>
                                                        <div className="flex items-start gap-2.5">
                                                            <div className="w-1.5 h-1.5 rounded-full bg-slate-300 mt-1.5 shrink-0" />
                                                            <span className="text-slate-600 font-medium">Thay lọc gió, lọc nhiên liệu</span>
                                                        </div>
                                                        <div className="flex items-start gap-2.5">
                                                            <div className="w-1.5 h-1.5 rounded-full bg-slate-300 mt-1.5 shrink-0" />
                                                            <span className="text-slate-600 font-medium">Kiểm tra phanh, bánh xe</span>
                                                        </div>
                                                    </>
                                                )}
                                                {isMajor && (
                                                    <>
                                                        <div className="flex items-start gap-2.5">
                                                            <div className="w-1.5 h-1.5 rounded-full bg-slate-300 mt-1.5 shrink-0" />
                                                            <span className="text-slate-600 font-medium">Thay dầu thủy lực + lọc thủy lực</span>
                                                        </div>
                                                        <div className="flex items-start gap-2.5">
                                                            <div className="w-1.5 h-1.5 rounded-full bg-slate-300 mt-1.5 shrink-0" />
                                                            <span className="text-slate-600 font-medium">Kiểm tra tổng thể hệ thống điện, làm mát</span>
                                                        </div>
                                                    </>
                                                )}
                                            </>
                                        )
                                    })()}
                                </div>
                            </div>

                            <Link href={`/technical/maintenance-guide?search=${machine.code}`}>
                                <Button variant="outline" className="w-full mt-6 rounded-xl border-blue-200 bg-white/50 text-blue-600 hover:bg-blue-50 font-bold transition-all">
                                    <FileText className="mr-2 h-4 w-4" /> Xem Hướng dẫn Bảo dưỡng
                                </Button>
                            </Link>
                        </CardContent>
                    </Card>
                </div>                {/* RIGHT COLUMN: Logs */}
                <div className="lg:col-span-2">
                    <Card className="border-none shadow-[0_8px_30px_rgb(0,0,0,0.04)] bg-white/70 backdrop-blur-xl rounded-[32px] overflow-hidden flex flex-col h-full">
                        <CardContent className="p-6 flex-1 flex flex-col">
                            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
                                <div className="flex flex-col gap-1">
                                    <h3 className="text-xl font-black text-slate-900 tracking-tight flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-slate-100 to-slate-200 flex items-center justify-center shadow-inner">
                                            <Wrench className="h-5 w-5 text-slate-500" />
                                        </div>
                                        Nhật ký Bảo dưỡng
                                    </h3>
                                    <div className="flex gap-1.5 mt-2 bg-slate-100/80 backdrop-blur-md p-1 rounded-2xl w-fit">
                                        {(["all", "Bảo dưỡng", "Sửa chữa"] as const).map((type) => (
                                            <button
                                                key={type}
                                                onClick={() => setFilterType(type)}
                                                className={cn(
                                                    "text-[10px] px-4 py-1.5 rounded-xl font-black uppercase tracking-widest transition-all duration-300",
                                                    filterType === type
                                                        ? "bg-white text-blue-600 shadow-sm scale-100"
                                                        : "text-slate-400 hover:text-slate-600 hover:bg-slate-200/50 scale-95 hover:scale-100"
                                                )}
                                            >
                                                {type === "all" ? "Tất cả" : (type === "Bảo dưỡng" ? "Bảo dưỡng" : "Sửa chữa")}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                                <div className="flex items-center gap-3 w-full sm:w-auto">
                                    <div className="relative flex-1 sm:w-[250px] group">
                                        <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400 transition-colors group-focus-within:text-blue-500" />
                                        <Input
                                            placeholder="Tìm kiếm nhật ký..."
                                            className="pl-9 h-10 bg-white/60 border-slate-200/60 rounded-xl focus-visible:ring-blue-500 font-medium transition-all group-focus-within:bg-white group-focus-within:shadow-sm"
                                            value={searchTerm}
                                            onChange={(e) => setSearchTerm(e.target.value)}
                                        />
                                    </div>
                                    <Dialog open={isAddLogOpen} onOpenChange={setIsAddLogOpen}>
                                        <DialogTrigger asChild>
                                            <Button className="h-10 px-4 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white shadow-lg shadow-blue-500/20 font-bold transition-all hover:scale-105 active:scale-95">
                                                <Plus className="h-4 w-4 mr-2" /> Thêm nhật ký
                                            </Button>
                                        </DialogTrigger>
                                        <DialogContent className="sm:max-w-[500px]">
                                            <DialogHeader>
                                                <DialogTitle>Thêm nhật ký bảo dưỡng</DialogTitle>
                                                <DialogDescription>Nhập thông tin công việc bảo dưỡng, sửa chữa.</DialogDescription>
                                            </DialogHeader>
                                            <div className="grid gap-4 py-4">
                                                <div className="grid grid-cols-2 gap-4">
                                                    <div className="space-y-2">
                                                        <Label>Ngày</Label>
                                                        <Input type="date" value={newLog.date} onChange={e => setNewLog({ ...newLog, date: e.target.value })} />
                                                    </div>
                                                    <div className="space-y-2">
                                                        <Label>Giờ máy</Label>
                                                        <Input type="number" placeholder="VD: 500" value={newLog.hours} onChange={e => setNewLog({ ...newLog, hours: e.target.value })} />
                                                    </div>
                                                </div>
                                                <div className="grid grid-cols-2 gap-4">
                                                    <div className="space-y-2">
                                                        <Label>Loại công việc</Label>
                                                        <Select value={newLog.type} onValueChange={(val) => setNewLog({ ...newLog, type: val })}>
                                                            <SelectTrigger>
                                                                <SelectValue placeholder="Chọn loại" />
                                                            </SelectTrigger>
                                                            <SelectContent>
                                                                <SelectItem value="Bảo dưỡng định kỳ">Bảo dưỡng định kỳ</SelectItem>
                                                                <SelectItem value="Sửa chữa">Sửa chữa</SelectItem>
                                                                <SelectItem value="Thay thế phụ tùng">Thay thế phụ tùng</SelectItem>
                                                            </SelectContent>
                                                        </Select>
                                                    </div>
                                                    <div className="space-y-2">
                                                        <Label>Chi phí (VNĐ)</Label>
                                                        <Input type="number" placeholder="0" value={newLog.cost} onChange={e => setNewLog({ ...newLog, cost: e.target.value })} />
                                                    </div>
                                                </div>
                                                <div className="space-y-2">
                                                    <Label>Mô tả công việc</Label>
                                                    <Input placeholder="VD: Thay nhớt, lọc gió..." value={newLog.description} onChange={e => setNewLog({ ...newLog, description: e.target.value })} />
                                                </div>
                                                <div className="space-y-2">
                                                    <Label>Ghi chú thêm</Label>
                                                    <Input placeholder="Chi tiết khác..." value={newLog.notes} onChange={e => setNewLog({ ...newLog, notes: e.target.value })} />
                                                </div>
                                            </div>
                                            <DialogFooter>
                                                <Button variant="outline" onClick={() => setIsAddLogOpen(false)}>Hủy</Button>
                                                <Button onClick={handleAddLog} disabled={isAddingLog}>Lưu nhật ký</Button>
                                            </DialogFooter>
                                        </DialogContent>
                                    </Dialog>
                                </div>
                            </div>

                            {/* History List */}
                            <div className="space-y-3 overflow-y-auto flex-1 pr-2 max-h-[600px] custom-scrollbar">
                                {filteredHistory.length > 0 ? (
                                    filteredHistory.map((item) => (
                                        <div
                                            key={item.id}
                                            onClick={() => setSelectedLog(item)}
                                            className="group flex gap-4 p-4 rounded-2xl border border-slate-100 bg-white/60 hover:bg-white transition-all duration-300 cursor-pointer hover:shadow-[0_8px_30px_rgb(0,0,0,0.06)] hover:-translate-y-0.5 relative overflow-hidden"
                                        >
                                            <div className={cn(
                                                "absolute left-0 top-0 bottom-0 w-1 transition-all duration-300",
                                                item.maintenance_level === 'Sửa chữa' ? 'bg-red-500 opacity-0 group-hover:opacity-100' : 'bg-blue-500 opacity-0 group-hover:opacity-100'
                                            )} />
                                            <div className={cn(
                                                "h-12 w-12 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-110",
                                                item.maintenance_level === 'Sửa chữa' ? 'bg-red-50 text-red-500' : 'bg-blue-50 text-blue-500'
                                            )}>
                                                <Wrench className="w-5 h-5" />
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <div className="flex justify-between items-start gap-4">
                                                    <div className="flex-1 min-w-0 space-y-1.5">
                                                        <div className="flex items-center gap-3">
                                                            <h4 className="font-bold text-slate-900 truncate max-w-[300px] text-base" title={item.task_name}>
                                                                {item.task_name}
                                                            </h4>
                                                            <span className={cn(
                                                                "text-[9px] px-2.5 py-1 rounded-lg font-black uppercase tracking-widest shrink-0 border",
                                                                item.maintenance_level === 'Sửa chữa' ? 'bg-red-50/50 text-red-600 border-red-100' : 'bg-blue-50/50 text-blue-600 border-blue-100'
                                                            )}>
                                                                {item.maintenance_level}
                                                            </span>
                                                        </div>
                                                        <p className="text-sm text-slate-500 truncate overflow-hidden whitespace-nowrap font-medium" title={item.notes}>
                                                            {item.notes}
                                                        </p>
                                                    </div>
                                                    <div className="text-right shrink-0 space-y-1">
                                                        <span className="flex items-center justify-end gap-1.5 text-[11px] font-bold text-slate-400 uppercase tracking-widest">
                                                            <Calendar className="w-3 h-3" />
                                                            {new Date(item.date).toLocaleDateString('vi-VN')}
                                                        </span>
                                                        <span className="block text-sm font-black text-slate-700 font-mono">
                                                            {item.hours_at_maintenance}h
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    ))
                                ) : (
                                    <div className="flex flex-col items-center justify-center py-20 opacity-50">
                                        <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center mb-4">
                                            <FileText className="w-8 h-8 text-slate-300" />
                                        </div>
                                        <p className="text-slate-500 font-bold">Không tìm thấy dữ liệu.</p>
                                    </div>
                                )}
                            </div>

                            {/* Detail Dialog */}
                            <Dialog open={!!selectedLog} onOpenChange={(open) => !open && setSelectedLog(null)}>
                                <DialogContent className="sm:max-w-[500px] bg-white/90 backdrop-blur-xl border-slate-200/60 shadow-2xl rounded-3xl overflow-hidden">
                                    <div className="absolute top-0 left-0 right-0 h-32 bg-gradient-to-b from-blue-50/80 to-transparent pointer-events-none" />
                                    <DialogHeader className="relative z-10 pt-4 px-2">
                                        <div className="flex items-center gap-4 mb-2">
                                            <div className={cn(
                                                "w-14 h-14 rounded-2xl flex items-center justify-center shadow-inner",
                                                selectedLog?.maintenance_level === 'Sửa chữa' ? 'bg-red-50 text-red-500' : 'bg-blue-50 text-blue-500'
                                            )}>
                                                <Wrench className="h-6 w-6" />
                                            </div>
                                            <div>
                                                <DialogTitle className="text-2xl font-black text-slate-900 tracking-tight">{selectedLog?.maintenance_level}</DialogTitle>
                                                <DialogDescription className="text-slate-500 font-medium">Chi tiết nhật ký kỹ thuật</DialogDescription>
                                            </div>
                                        </div>
                                    </DialogHeader>

                                    {selectedLog && (
                                        <div className="space-y-6 py-4 relative z-10 px-2">
                                            <div className="grid grid-cols-3 gap-3">
                                                <div className="p-4 rounded-2xl bg-white border border-slate-100 shadow-sm flex flex-col items-center justify-center text-center">
                                                    <Calendar className="h-5 w-5 text-blue-500 mb-2" />
                                                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Ngày thực hiện</p>
                                                    <p className="text-sm font-bold text-slate-900">
                                                        {new Date(selectedLog.date).toLocaleDateString('vi-VN')}
                                                    </p>
                                                </div>
                                                <div className="p-4 rounded-2xl bg-white border border-slate-100 shadow-sm flex flex-col items-center justify-center text-center">
                                                    <Info className="h-5 w-5 text-orange-500 mb-2" />
                                                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Số Giờ ODO</p>
                                                    <p className="text-sm font-bold text-slate-900 font-mono">
                                                        {selectedLog.hours_at_maintenance}h
                                                    </p>
                                                </div>
                                                <div className="p-4 rounded-2xl bg-white border border-slate-100 shadow-sm flex flex-col items-center justify-center text-center">
                                                    <Info className="h-5 w-5 text-emerald-500 mb-2" />
                                                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Số Km ODO</p>
                                                    <p className="text-sm font-bold text-slate-900 font-mono">
                                                        {selectedLog.km_at_maintenance || 0} km
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="space-y-4">
                                                <div>
                                                    <Label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block flex items-center gap-2">
                                                        <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                                                        Nội dung công việc
                                                    </Label>
                                                    <div className="p-4 rounded-2xl bg-blue-50/50 border border-blue-100/50 text-slate-800 font-bold leading-relaxed whitespace-pre-wrap text-sm shadow-inner">
                                                        {selectedLog.task_name}
                                                    </div>
                                                </div>

                                                {selectedLog.notes && (
                                                    <div>
                                                        <Label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 block flex items-center gap-2">
                                                            <span className="w-1.5 h-1.5 rounded-full bg-slate-300" />
                                                            Phân loại / Mức bảo dưỡng
                                                        </Label>
                                                        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 text-slate-600 font-medium text-sm whitespace-pre-wrap">
                                                            {selectedLog.notes}
                                                        </div>
                                                    </div>
                                                )}

                                                {selectedLog.cost && selectedLog.cost > 0 && (
                                                    <div className="flex justify-between items-center p-5 rounded-2xl bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-100/50 shadow-inner mt-6">
                                                        <span className="text-xs font-black text-emerald-700 uppercase tracking-widest">Chi phí dự kiến:</span>
                                                        <span className="text-xl font-black text-emerald-600 font-mono drop-shadow-sm">
                                                            {selectedLog.cost.toLocaleString()} đ
                                                        </span>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    )}

                                    <DialogFooter className="relative z-10 pb-2 px-2">
                                        <Button
                                            variant="outline"
                                            onClick={() => setSelectedLog(null)}
                                            className="w-full sm:w-auto rounded-xl font-bold border-slate-200"
                                        >
                                            Đóng
                                        </Button>
                                    </DialogFooter>
                                </DialogContent>
                            </Dialog>
                        </CardContent>
                    </Card>
                </div>
            </div>
            {/* Edit Detail Dialog */}
            <Dialog open={isEditDetailOpen} onOpenChange={setIsEditDetailOpen}>
                <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>Sửa thông tin thiết bị</DialogTitle>
                        <DialogDescription>Cập nhật thông tin chi tiết của thiết bị {machine.code}</DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-6 py-4">
                        {/* Section 1: Basic Info */}
                        <div className="space-y-4">
                            <h4 className="text-sm font-bold text-blue-600 uppercase border-b pb-1">Thông tin chung</h4>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label htmlFor="code">Mã máy</Label>
                                    <Input id="code" value={editMachine.code} onChange={(e) => setEditMachine({ ...editMachine, code: e.target.value })} />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="name">Tên máy</Label>
                                    <Input id="name" value={editMachine.name || ""} onChange={(e) => setEditMachine({ ...editMachine, name: e.target.value })} />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label htmlFor="status">Trạng thái hiện tại</Label>
                                    <Select
                                        value={editMachine.status}
                                        onValueChange={(val) => setEditMachine({ ...editMachine, status: val })}
                                    >
                                        <SelectTrigger>
                                            <SelectValue placeholder="Chọn trạng thái" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="active">Hoạt động</SelectItem>
                                            <SelectItem value="maintenance">Bảo dưỡng</SelectItem>
                                            <SelectItem value="repair">Sửa chữa</SelectItem>
                                            <SelectItem value="broken">Hỏng</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="model">Model</Label>
                                    <Input id="model" value={editMachine.model || ""} onChange={(e) => setEditMachine({ ...editMachine, model: e.target.value })} />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label htmlFor="project">Dự án hiện tại</Label>
                                    <Select
                                        value={editMachine.project_id?.toString() || (editMachine.project_name ? "custom" : "")}
                                        onValueChange={(val) => {
                                            if (val === "custom") return
                                            const p = projects.find(prj => prj.id.toString() === val)
                                            if (p) {
                                                setEditMachine({
                                                    ...editMachine,
                                                    project_id: p.id,
                                                    project_name: p.name
                                                })
                                            }
                                        }}
                                    >
                                        <SelectTrigger>
                                            <SelectValue placeholder="Chọn dự án" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {projects.map(p => (
                                                <SelectItem key={p.id} value={p.id.toString()}>{p.name}</SelectItem>
                                            ))}
                                            {/* Fallback if current project_name doesn't match ID or custom text */}
                                            {editMachine.project_name && !editMachine.project_id && (
                                                <SelectItem value="custom" disabled>{editMachine.project_name} (Hiện tại)</SelectItem>
                                            )}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="department">Ban chỉ huy / Khối thi công</Label>
                                    <Select
                                        value={editMachine.department_id || (editMachine.department ? "custom" : "")}
                                        onValueChange={(val) => {
                                            if (val === "custom") return
                                            const d = departments.find(dept => dept.id === val)
                                            if (d) {
                                                setEditMachine({
                                                    ...editMachine,
                                                    department_id: d.id,
                                                    department: d.code // Keep legacy field in sync
                                                })
                                            }
                                        }}
                                    >
                                        <SelectTrigger>
                                            <SelectValue placeholder="Chọn bộ phận" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {departments.map(d => (
                                                <SelectItem key={d.id} value={d.id}>{d.name} ({d.code})</SelectItem>
                                            ))}
                                            {/* Legacy compatibility */}
                                            {editMachine.department && !editMachine.department_id && (
                                                <SelectItem value="custom" disabled>{editMachine.department} (Hiện tại)</SelectItem>
                                            )}
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>
                        </div>

                        {/* Section 2: Asset Details */}
                        <div className="space-y-4">
                            <h4 className="text-sm font-bold text-blue-600 uppercase border-b pb-1">Thông tin chi tiết tài sản</h4>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label htmlFor="category">Nhóm thiết bị</Label>
                                    <Input id="category" value={editMachine.category || ""} onChange={(e) => setEditMachine({ ...editMachine, category: e.target.value })} />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="type">Chủng loại</Label>
                                    <Input id="type" value={editMachine.type || ""} onChange={(e) => setEditMachine({ ...editMachine, type: e.target.value })} />
                                </div>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label htmlFor="chassis">Số khung</Label>
                                    <Input id="chassis" value={editMachine.chassis_number || ""} onChange={(e) => setEditMachine({ ...editMachine, chassis_number: e.target.value })} />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="engine">Số máy</Label>
                                    <Input id="engine" value={editMachine.engine_number || ""} onChange={(e) => setEditMachine({ ...editMachine, engine_number: e.target.value })} />
                                </div>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label htmlFor="manufacturer">Hãng sản xuất</Label>
                                    <Input id="manufacturer" value={editMachine.manufacturer || ""} onChange={(e) => setEditMachine({ ...editMachine, manufacturer: e.target.value })} />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="owner">Chủ sở hữu</Label>
                                    <Input id="owner" value={editMachine.owner || ""} onChange={(e) => setEditMachine({ ...editMachine, owner: e.target.value })} />
                                </div>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="supplier">Nhà cung cấp</Label>
                                <Input id="supplier" value={editMachine.supplier || ""} onChange={(e) => setEditMachine({ ...editMachine, supplier: e.target.value })} />
                            </div>
                        </div>

                        {/* Section 3: Maintenance Config */}
                        <div className="space-y-4">
                            <h4 className="text-sm font-bold text-orange-600 uppercase border-b pb-1">Cấu hình bảo dưỡng</h4>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label htmlFor="interval">Định mức BD (h)</Label>
                                    <Input
                                        id="interval"
                                        type="number"
                                        value={editMachine.maintenance_interval || ""}
                                        onChange={(e) => {
                                            const newInterval = parseInt(e.target.value) || 0
                                            const lastMaint = editMachine.odo_gio_thuc_hien_bd || 0
                                            const nextMaint = lastMaint + newInterval
                                            setEditMachine({
                                                ...editMachine,
                                                maintenance_interval: newInterval,
                                                odo_gio_bd_ke_tiep: nextMaint,
                                                gio_con_lai: nextMaint - editMachine.current_hours
                                            })
                                        }}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="next_bd">Mốc BD tiếp (ODO)</Label>
                                    <Input
                                        id="next_bd"
                                        type="number"
                                        value={editMachine.odo_gio_bd_ke_tiep || ""}
                                        onChange={(e) => {
                                            const nextVal = parseInt(e.target.value) || 0
                                            setEditMachine({
                                                ...editMachine,
                                                odo_gio_bd_ke_tiep: nextVal,
                                                gio_con_lai: nextVal - editMachine.current_hours
                                            })
                                        }}
                                    />
                                </div>
                            </div>
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setIsEditDetailOpen(false)}>Hủy</Button>
                        <Button onClick={handleSaveDetail} disabled={isSavingDetail} className="bg-blue-600 hover:bg-blue-700">
                            {isSavingDetail ? "Đang lưu..." : "Lưu thay đổi"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    )
}
