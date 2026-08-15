"use client"

import { useState } from "react"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Loader2, Calendar, Truck, Clock, Fuel, FileText, ChevronRight, Plus, Pencil } from "lucide-react"
import { db } from "@/lib/firebaseClient"
import { collection, addDoc, updateDoc, doc, setDoc, getDocs, query, where, serverTimestamp } from "firebase/firestore"
import { useRouter } from "next/navigation"
import { useEffect } from "react"

interface FormFieldConfig {
    id: string
    label: string
    enabled: boolean
    required: boolean
    placeholder?: string
}

const DEFAULT_CONFIG: FormFieldConfig[] = [
    { id: "date", label: "Ngày báo cáo", enabled: true, required: true },
    { id: "machine_code", label: "Mã thiết bị", enabled: true, required: true },
    { id: "hours_added", label: "Số giờ chạy", enabled: true, required: true },
    { id: "odo_km", label: "Số Km (ODO)", enabled: true, required: false },
    { id: "fuel_consumed", label: "Nhiên liệu (Lít)", enabled: true, required: false },
    { id: "operator_name", label: "Người vận hành", enabled: false, required: false },
    { id: "notes", label: "Ghi chú công việc", enabled: true, required: false },
]

interface Machine {
    id: string
    code: string
    name: string
    project_name?: string
    current_hours?: number
}

interface CreateLogDialogProps {
    open: boolean
    onOpenChange: (open: boolean) => void
    machines: Machine[]
    onSuccess?: () => void
    editingLog?: any
}

export function CreateLogDialog({ open, onOpenChange, machines, onSuccess, editingLog }: CreateLogDialogProps) {
    const [loading, setLoading] = useState(false)
    const [formConfig, setFormConfig] = useState<FormFieldConfig[]>(DEFAULT_CONFIG)
    const [formData, setFormData] = useState({
        machineCode: "",
        date: new Date().toISOString().split('T')[0],
        hoursAdded: "",
        fuelConsumed: "",
        note: "",
        operatorName: ""
    })
    const router = useRouter()

    useEffect(() => {
        const loadConfig = () => {
            const saved = localStorage.getItem("vincons_log_form_config")
            if (saved) {
                try {
                    setFormConfig(JSON.parse(saved))
                } catch (e) {
                    console.error(e)
                }
            }
        }
        loadConfig()
        window.addEventListener("log_form_config_updated", loadConfig)
        return () => window.removeEventListener("log_form_config_updated", loadConfig)
    }, [])

    const getField = (id: string): FormFieldConfig => formConfig.find(f => f.id === id) || { id, label: "", enabled: false, required: false }

    useEffect(() => {
        if (editingLog && open) {
            setFormData({
                machineCode: editingLog.machine_code || editingLog.machines?.code || "",
                date: editingLog.date || (editingLog.created_at ? new Date(editingLog.created_at).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]),
                hoursAdded: String(editingLog.hours_added || ""),
                fuelConsumed: String(editingLog.fuel_consumed || ""),
                note: editingLog.notes || editingLog.note || "",
                operatorName: editingLog.operator_name || ""
            })
        } else if (!editingLog && open) {
            setFormData({
                machineCode: "",
                date: new Date().toISOString().split('T')[0],
                hoursAdded: "",
                fuelConsumed: "",
                note: "",
                operatorName: ""
            })
        }
    }, [editingLog, open])

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!db) return
        setLoading(true)

        try {
            const machine = machines.find(m => m.code === formData.machineCode)
            if (!machine) {
                throw new Error("Không tìm thấy mã máy hợp lệ")
            }

            const newHoursAdded = parseFloat(formData.hoursAdded) || 0;
            
            if (!editingLog && newHoursAdded > 100) {
                 if (!confirm(`Cảnh báo: Bạn đang nhập số giờ chạy là ${newHoursAdded} giờ. Đây là số giờ hoạt động trong ngày hay chỉ số ODO trên đồng hồ?\n\nNhấn OK nếu đây đúng là SỐ GIỜ HOẠT ĐỘNG, hoặc Hủy để nhập lại.`)) {
                     setLoading(false);
                     return;
                 }
            }

            const payload = {
                date: formData.date,
                hours_added: newHoursAdded,
                fuel_consumed: parseFloat(formData.fuelConsumed) || 0,
                machine_id: machine.id,
                notes: formData.note,
                machine_code: machine.code,
                operator_name: formData.operatorName || null,
                updated_at: serverTimestamp()
            }

            if (editingLog) {
                // Update Firebase Document
                const logRef = doc(db, 'daily_logs', editingLog.id)
                await updateDoc(logRef, payload)
                
                // Sync machine hours if needed
                const oldHours = parseFloat(editingLog.hours_added) || 0
                const diff = newHoursAdded - oldHours
                if (diff !== 0) {
                    const machineRef = doc(db, 'machines', machine.id)
                    const freshHours = machine.current_hours || 0
                    await updateDoc(machineRef, {
                        current_hours: Math.max(0, freshHours + diff),
                        updated_at: serverTimestamp()
                    })
                }
            } else {
                // Add new document to Firebase
                // Use a composite ID or search for existing log for the same machine and date to prevent duplicates
                const logsRef = collection(db, 'daily_logs')
                const q = query(logsRef, where('machine_id', '==', machine.id), where('date', '==', formData.date))
                const existing = await getDocs(q)
                
                if (!existing.empty) {
                    // Update existing
                    const existingDoc = existing.docs[0]
                    await updateDoc(doc(db, 'daily_logs', existingDoc.id), payload)
                } else {
                    // Add new
                    await addDoc(logsRef, {
                        ...payload,
                        created_at: serverTimestamp()
                    })
                }

                // Update machine hours
                const machineRef = doc(db, 'machines', machine.id)
                const freshHours = machine.current_hours || 0
                await updateDoc(machineRef, {
                    current_hours: freshHours + newHoursAdded,
                    updated_at: serverTimestamp()
                })
            }

            setFormData({
                machineCode: "",
                date: new Date().toISOString().split('T')[0],
                hoursAdded: "",
                fuelConsumed: "",
                note: "",
                operatorName: ""
            })
            onOpenChange(false)
            if (onSuccess) onSuccess()
            router.refresh()

        } catch (err: any) {
            console.error(err)
            alert("Lỗi khi cập nhật Firebase: " + err.message)
        } finally {
            setLoading(false)
        }
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[480px] rounded-[32px] p-0 overflow-hidden border-none shadow-2xl">
                <div className="bg-[#123788] px-6 py-8 text-white relative overflow-hidden">
                    <div className="relative z-10">
                        <DialogTitle className="text-2xl font-black flex items-center gap-2">
                            {editingLog ? <Pencil className="w-6 h-6 text-blue-200" /> : <Plus className="w-6 h-6 text-blue-200" />}
                            {editingLog ? "Cập Nhật Nhật Trình" : "Tạo Báo Cáo Ngày"}
                        </DialogTitle>
                        <DialogDescription className="text-blue-100/70 font-medium italic mt-1">
                            {editingLog ? "Chỉnh sửa thông tin nhật trình đã ghi nhận." : "Nhập nhật trình hoạt động cho máy & thiết bị."}
                        </DialogDescription>
                    </div>
                    <div className="absolute -right-10 -top-10 w-32 h-32 bg-white/10 rounded-full blur-2xl"></div>
                </div>

                <form onSubmit={handleSubmit} className="p-6 space-y-5 bg-white">
                    <div className="grid grid-cols-1 gap-5">
                        {getField("date").enabled && (
                            <div className="space-y-2">
                                <Label htmlFor="date" className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-1.5 ml-1">
                                    <Calendar className="w-3 h-3" /> {getField("date").label}
                                </Label>
                                <Input
                                    id="date"
                                    type="date"
                                    value={formData.date}
                                    onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                                    className="h-12 rounded-2xl border-slate-100 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500/20 font-bold transition-all"
                                    required={getField("date").required}
                                />
                            </div>
                        )}

                        {getField("machine_code").enabled && (
                            <div className="space-y-2">
                                <Label htmlFor="machine" className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-1.5 ml-1">
                                    <Truck className="w-3 h-3" /> {getField("machine_code").label}
                                </Label>
                                <Select
                                    onValueChange={(val) => setFormData({ ...formData, machineCode: val })}
                                    value={formData.machineCode}
                                    disabled={!!editingLog}
                                >
                                    <SelectTrigger className="h-12 rounded-2xl border-slate-100 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500/20 font-black tracking-tight transition-all">
                                        <SelectValue placeholder="Chọn thiết bị..." />
                                    </SelectTrigger>
                                    <SelectContent className="max-h-[250px] rounded-2xl shadow-xl border-slate-100">
                                        {machines.map((m) => (
                                            <SelectItem key={m.id} value={m.code} className="rounded-xl focus:bg-blue-50">
                                                <div className="flex flex-col">
                                                    <span className="font-black text-slate-900">{m.code}</span>
                                                    <span className="text-[10px] text-slate-500 font-medium">{m.name} {m.project_name ? `• ${m.project_name}` : ''}</span>
                                                </div>
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        )}

                        <div className="grid grid-cols-2 gap-4">
                            {getField("hours_added").enabled && (
                                <div className="space-y-2">
                                    <Label htmlFor="hours" className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-1.5 ml-1">
                                        <Clock className="w-3 h-3" /> {getField("hours_added").label}
                                    </Label>
                                    <div className="relative">
                                        <Input
                                            id="hours"
                                            type="number"
                                            step="0.1"
                                            placeholder="0.0"
                                            value={formData.hoursAdded}
                                            onChange={(e) => setFormData({ ...formData, hoursAdded: e.target.value })}
                                            className="h-12 rounded-2xl border-slate-100 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500/20 font-black text-lg pl-4 pr-12 transition-all"
                                            required={getField("hours_added").required}
                                        />
                                        <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] font-black text-slate-400 uppercase">giờ</span>
                                    </div>
                                </div>
                            )}

                            {getField("fuel_consumed").enabled && (
                                <div className="space-y-2">
                                    <Label htmlFor="fuel" className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-1.5 ml-1">
                                        <Fuel className="w-3 h-3" /> {getField("fuel_consumed").label}
                                    </Label>
                                    <div className="relative">
                                        <Input
                                            id="fuel"
                                            type="number"
                                            step="1"
                                            placeholder="0"
                                            value={formData.fuelConsumed}
                                            onChange={(e) => setFormData({ ...formData, fuelConsumed: e.target.value })}
                                            className="h-12 rounded-2xl border-slate-100 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500/20 font-black text-lg pl-4 pr-12 transition-all"
                                            required={getField("fuel_consumed").required}
                                        />
                                        <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] font-black text-slate-400 uppercase">lít</span>
                                    </div>
                                </div>
                            )}
                        </div>

                        {getField("notes").enabled && (
                            <div className="space-y-2">
                                <Label htmlFor="note" className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-1.5 ml-1">
                                    <FileText className="w-3 h-3" /> {getField("notes").label}
                                </Label>
                                <Textarea
                                    id="note"
                                    placeholder={getField("notes").placeholder || "Mô tả công việc hôm nay..."}
                                    value={formData.note}
                                    onChange={(e) => setFormData({ ...formData, note: e.target.value })}
                                    className="min-h-[100px] rounded-2xl border-slate-100 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500/20 font-medium p-4 transition-all"
                                    required={getField("notes").required}
                                />
                            </div>
                        )}
                    </div>

                    <div className="pt-2">
                        <Button 
                            type="submit" 
                            disabled={!formData.machineCode || loading}
                            className="w-full h-14 rounded-2xl bg-[#123788] hover:bg-[#0d2a6a] text-white font-black text-lg shadow-lg shadow-blue-900/10 active:scale-[0.98] transition-all flex items-center justify-center gap-2"
                        >
                            {loading ? (
                                <Loader2 className="h-6 w-6 animate-spin" />
                            ) : (
                                <>
                                    {editingLog ? "CẬP NHẬT DỮ LIỆU" : "LƯU BÁO CÁO NGÀY"}
                                    <ChevronRight className="w-5 h-5" />
                                </>
                            )}
                        </Button>
                        <Button
                            type="button"
                            variant="ghost"
                            onClick={() => onOpenChange(false)}
                            className="w-full mt-2 h-10 rounded-xl text-slate-400 font-bold text-xs uppercase tracking-widest hover:bg-slate-50 transition-colors"
                        >
                            Hủy bỏ
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    )
}
