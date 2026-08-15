"use client"

import * as React from "react"
import { db } from "@/lib/firebaseClient"
import { collection, query, where, getDocs, doc, updateDoc, addDoc, serverTimestamp } from "firebase/firestore"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Clock, Save, Truck, Calendar as CalendarIcon, Activity } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { toast } from "@/hooks/use-toast"

export function MobileEntryForm() {
    const [loading, setLoading] = React.useState(false)
    const [machineCode, setMachineCode] = React.useState("")
    const [date, setDate] = React.useState(new Date().toISOString().split('T')[0]) // Default today YYYY-MM-DD
    const [startHours, setStartHours] = React.useState("")
    const [endHours, setEndHours] = React.useState("")
    const [currentHoursDisplay, setCurrentHoursDisplay] = React.useState<number | null>(null)
    const [machineInfo, setMachineInfo] = React.useState<any>(null)
    const [km, setKm] = React.useState("")
    const [note, setNote] = React.useState("")

    // Auto-fetch machine hours when code is entered
    React.useEffect(() => {
        const fetchMachine = async () => {
            if (!db) return
            if (machineCode.trim().length >= 2) {
                const q = query(
                    collection(db, "machines"),
                    where("code", "==", machineCode.trim())
                )
                const querySnapshot = await getDocs(q)
                
                if (!querySnapshot.empty) {
                    const docData = querySnapshot.docs[0].data()
                    const id = querySnapshot.docs[0].id
                    const data = { id, ...docData }
                    setMachineInfo(data)
                    setCurrentHoursDisplay(data.current_hours)
                    // Pre-fill Start Hours if empty
                    if (!startHours) setStartHours(String(data.current_hours || 0))
                } else {
                    setMachineInfo(null)
                    setCurrentHoursDisplay(null)
                }
            } else {
                setMachineInfo(null)
                setCurrentHoursDisplay(null)
            }
        }
        
        const timer = setTimeout(fetchMachine, 500)
        return () => clearTimeout(timer)
    }, [machineCode])

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!db) return
        setLoading(true)

        try {
            // 1. Find machine by code
            const q = query(
                collection(db, "machines"),
                where("code", "==", machineCode.trim())
            )
            const querySnapshot = await getDocs(q)

            if (querySnapshot.empty) {
                toast({
                    title: "Lỗi tìm kiếm",
                    description: `Không tìm thấy mã xe '${machineCode}'`,
                    variant: "destructive"
                })
                setLoading(false)
                return
            }

            const machineDoc = querySnapshot.docs[0]
            const machineId = machineDoc.id
            const machines = machineDoc.data()
            const currentHoursVal = machines.current_hours || 0

            // 2. Logic: Nhập số cũ/mới đều được
            const inputStart = parseFloat(startHours) || currentHoursVal
            const inputEnd = parseFloat(endHours) || 0
            
            let hoursAdded = 0
            let finalOdo = currentHoursVal

            if (inputEnd > inputStart) {
                hoursAdded = inputEnd - inputStart
                finalOdo = inputEnd
            } else {
                hoursAdded = inputEnd
                finalOdo = currentHoursVal + inputEnd
            }

            const inputKm = parseFloat(km) || 0

            // 3. Submit Log to Firebase
            // Check for existing log for same machine and date
            const logsRef = collection(db, "daily_logs")
            const logQuery = query(logsRef, where("machine_id", "==", machineId), where("date", "==", date))
            const existingLogs = await getDocs(logQuery)

            const payload = {
                machine_id: machineId,
                machine_code: machineCode.trim(),
                date: date,
                hours_added: hoursAdded, 
                odo_km: inputKm,
                notes: note,
                created_at: serverTimestamp(),
                updated_at: serverTimestamp()
            }

            if (!existingLogs.empty) {
                const logId = existingLogs.docs[0].id
                await updateDoc(doc(db, "daily_logs", logId), {
                    ...payload,
                    updated_at: serverTimestamp()
                })
            } else {
                await addDoc(logsRef, payload)
            }

            // 4. Update machine hours and KM
            const machineRef = doc(db, "machines", machineId)
            await updateDoc(machineRef, {
                current_hours: finalOdo,
                current_km: inputKm,
                updated_at: serverTimestamp()
            })

            // 5. Submit notification
            await addDoc(collection(db, "notifications"), {
                project_name: machineInfo?.project_name || "Vincons",
                title: `Nhật trình lái xe: ${machineCode}`,
                message: `Đã cập nhật giờ máy: +${hoursAdded}h (Tổng: ${finalOdo}h).`,
                type: 'success',
                created_at: serverTimestamp()
            })

            toast({
                title: "Thành công",
                description: "Cập nhật nhật trình thành công!",
                variant: 'default',
                className: "bg-green-50 border-green-200 text-green-900"
            })

            setMachineCode("")
            setStartHours("")
            setEndHours("")
            setKm("")
            setNote("")

        } catch (error: any) {
            console.error("Submit Error:", error)
            toast({
                title: "Lỗi",
                description: error.message || "Đã có lỗi xảy ra",
                variant: "destructive"
            })
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="max-w-md w-full bg-[#e8e9e9] min-h-screen flex flex-col pb-10 mx-auto">
            {/* Premium Header */}
            <div className="bg-[#123788] px-6 pt-10 pb-14 text-white relative overflow-hidden shrink-0 shadow-lg">
                <div className="relative z-10">
                    <div className="flex items-center justify-between mb-4">
                        <div className="h-12 w-12 bg-white/20 rounded-2xl flex items-center justify-center backdrop-blur-md border border-white/20 shadow-inner">
                            <Clock className="h-6 w-6 text-white" />
                        </div>
                        <div className="bg-white/10 px-3 py-1 rounded-full backdrop-blur-md text-[10px] font-black uppercase tracking-widest border border-white/10">
                            Firebase Entry
                        </div>
                    </div>
                    <h1 className="text-3xl font-black leading-tight tracking-tight">Cập nhật hoạt động</h1>
                    <p className="text-blue-100/80 text-sm mt-2 font-medium">Ghi nhận ODO & Giờ hoạt động hàng ngày</p>
                </div>

                {/* Decorative Elements */}
                <div className="absolute -right-16 -top-16 w-48 h-48 bg-white/10 rounded-full blur-3xl"></div>
                <div className="absolute -left-10 bottom-0 w-32 h-32 bg-indigo-400/20 rounded-full blur-2xl"></div>
            </div>

            <div className="px-5 -mt-10 relative z-20 flex-grow">
                <div className="bg-white rounded-[2rem] p-6 shadow-2xl shadow-blue-500/5 border border-white">
                    <form onSubmit={handleSubmit} className="space-y-6">
                        {/* Asset Code */}
                        <div className="space-y-2">
                            <label className="text-[11px] font-black text-slate-400 uppercase tracking-[0.15em] ml-1">Mã Tài Sản <span className="text-red-500">*</span></label>
                            <div className="relative group">
                                <Truck className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
                                <input
                                    placeholder="VD: XE01"
                                    className="w-full pl-12 pr-4 py-4 rounded-2xl bg-slate-50 border-2 border-transparent focus:border-blue-500 focus:bg-white transition-all outline-none font-bold text-slate-900"
                                    value={machineCode}
                                    onChange={(e) => setMachineCode(e.target.value.toUpperCase())}
                                    required
                                />
                            </div>
                        </div>

                        {/* Date */}
                        <div className="space-y-2">
                            <label className="text-[11px] font-black text-slate-400 uppercase tracking-[0.15em] ml-1">Ngày làm việc</label>
                            <div className="relative group">
                                <CalendarIcon className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
                                <input
                                    type="date"
                                    className="w-full pl-12 pr-4 py-4 rounded-2xl bg-slate-50 border-2 border-transparent focus:border-blue-500 focus:bg-white transition-all outline-none font-bold text-slate-700"
                                    value={date}
                                    onChange={(e) => setDate(e.target.value)}
                                    required
                                />
                            </div>
                        </div>

                        {/* Stats Grid */}
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <label className="text-[11px] font-black text-slate-400 uppercase tracking-[0.15em] ml-1">Số cũ (Bắt đầu)</label>
                                <div className="relative group">
                                    <Clock className="absolute left-4 top-1/2 -translate-y-1/2 h-4.5 w-4.5 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
                                    <input
                                        type="number"
                                        step="0.1"
                                        placeholder="Số đầu ca"
                                        className="w-full pl-10 pr-4 py-4 rounded-2xl bg-slate-50 border-2 border-transparent focus:border-blue-500 focus:bg-white transition-all outline-none font-bold text-slate-700 font-mono text-lg"
                                        value={startHours}
                                        onChange={(e) => setStartHours(e.target.value)}
                                        required
                                    />
                                </div>
                            </div>
                            <div className="space-y-2">
                                <label className="text-[11px] font-black text-slate-400 uppercase tracking-[0.15em] ml-1">Số mới (Kết thúc) <span className="text-red-500">*</span></label>
                                <div className="relative group">
                                    <Clock className="absolute left-4 top-1/2 -translate-y-1/2 h-4.5 w-4.5 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
                                    <input
                                        type="number"
                                        step="0.1"
                                        placeholder="Số trên ĐH"
                                        className="w-full pl-10 pr-4 py-4 rounded-2xl bg-slate-50 border-2 border-transparent focus:border-blue-500 focus:bg-white transition-all outline-none font-black text-slate-900 font-mono text-lg"
                                        value={endHours}
                                        onChange={(e) => setEndHours(e.target.value)}
                                        required
                                    />
                                </div>
                            </div>

                            <div className="space-y-2 col-span-2">
                                <label className="text-[11px] font-black text-slate-400 uppercase tracking-[0.15em] ml-1">ODO KM <span className="text-red-500">*</span></label>
                                <div className="relative group">
                                    <Activity className="absolute left-4 top-1/2 -translate-y-1/2 h-4.5 w-4.5 text-slate-400 group-focus-within:text-emerald-500 transition-colors" />
                                    <input
                                        type="number"
                                        placeholder="0"
                                        className="w-full pl-10 pr-4 py-4 rounded-2xl bg-slate-50 border-2 border-transparent focus:border-emerald-500 focus:bg-white transition-all outline-none font-black text-slate-900 font-mono text-lg"
                                        value={km}
                                        onChange={(e) => setKm(e.target.value)}
                                        required
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Note */}
                        <div className="space-y-2">
                            <label className="text-[11px] font-black text-slate-400 uppercase tracking-[0.15em] ml-1">Ghi chú (Tùy chọn)</label>
                            <textarea
                                placeholder="Lộ trình, sự cố, yêu cầu sửa chữa..."
                                className="w-full px-5 py-4 rounded-2xl bg-slate-50 border-2 border-transparent focus:border-blue-500 focus:bg-white transition-all outline-none font-medium text-slate-700 min-h-[120px] resize-none"
                                value={note}
                                onChange={(e) => setNote(e.target.value)}
                            />
                        </div>

                        {/* Action Button */}
                        <Button
                            type="submit"
                            className="w-full h-16 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-black text-lg shadow-xl shadow-blue-600/20 transition-all active:scale-95 disabled:opacity-50 flex items-center justify-center gap-3 mt-4"
                            disabled={loading}
                        >
                            {loading ? (
                                <div className="animate-spin rounded-full h-6 w-6 border-3 border-white border-t-transparent" />
                            ) : (
                                <>
                                    <Save className="h-6 w-6" /> GỬI CẬP NHẬT
                                </>
                            )}
                        </Button>
                    </form>
                </div>

                <p className="text-center text-slate-400 text-[10px] font-bold uppercase tracking-widest mt-8">
                    © 2024 Vincons Asset Management System
                </p>
            </div>
        </div>
    )
}
