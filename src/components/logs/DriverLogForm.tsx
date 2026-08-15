"use client"

import React, { useState, useEffect } from 'react'
import { createClient } from "@/utils/supabase/client"
import { Save, CheckCircle, Clock, Truck, Calendar, Activity, AlertTriangle, Info, RefreshCw, Pencil, Plus, History, RotateCcw } from 'lucide-react'
import { Button } from "@/components/ui/button"
import { useRouter } from 'next/navigation'
import { toast } from "@/hooks/use-toast"

interface VehicleData {
    id: string
    code: string
    model?: string
    project_name?: string
    current_hours: number
    current_km?: number
    status: string // active, maintenance
    maintenance_interval?: number
    next_maintenance_hours?: number
    last_maintenance_hours?: number
    last_maintenance_date?: string
    updated_at?: any
    last_log_date?: string | null
}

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
    { id: "notes", label: "Ghi chú công việc", enabled: false, required: false },
]

interface MaintenanceStatus {
    hoursSinceLastMaintenance: number
    remaining: number
    status: 'safe' | 'warning' | 'overdue'
    nextMaintenance: number
}

export function DriverLogForm() {
    const router = useRouter()
    const [formData, setFormData] = useState({
        assetCode: '',
        date: new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }),
        odoHours: '',
        odoStartHours: '',
        odoKm: '',
        note: '',
        operatorName: '',
        fuelConsumed: ''
    })
    const [formConfig, setFormConfig] = useState<FormFieldConfig[]>(DEFAULT_CONFIG)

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

    const [vehicleData, setVehicleData] = useState<VehicleData | null>(null)
    const [isSearching, setIsSearching] = useState(false)
    const [searchError, setSearchError] = useState('')
    const [submitted, setSubmitted] = useState(false)
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [maintenanceStatus, setMaintenanceStatus] = useState<MaintenanceStatus | null>(null)
    const [maintenanceInterval, setMaintenanceInterval] = useState(500)
    const [isOffline, setIsOffline] = useState(false) // Fix hydration mismatch: always start false to match SSR
    const [pendingSync, setPendingSync] = useState(0)

    // Sync Offline Logs Logic
    const syncOfflineLogs = async () => {
        if (!navigator.onLine) return

        const cached = localStorage.getItem('vincons_offline_logs')
        if (!cached) return

        try {
            const logs = JSON.parse(cached)
            if (!Array.isArray(logs) || logs.length === 0) return

            console.log(`Đang đồng bộ ${logs.length} nhật trình offline...`)
            let successfulIndices: number[] = []

            for (let i = 0; i < logs.length; i++) {
                const log = logs[i]
                try {
                    const { p_current_hours, p_machine_id, ...logPayload } = log;

                    const response = await fetch('/api/daily-logs', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                        },
                        body: JSON.stringify({
                            ...logPayload,
                            force_update: true
                        }),
                    });

                    const result = await response.json();
                    if (!response.ok || result.success === false) {
                        throw new Error(result.message || result.error || 'Lỗi đồng bộ');
                    }

                    successfulIndices.push(i)
                } catch (e) {
                    console.error("Lỗi đồng bộ log offline:", e)
                }
            }

            const remainingLogs = logs.filter((_, idx) => !successfulIndices.includes(idx))
            if (remainingLogs.length > 0) {
                localStorage.setItem('vincons_offline_logs', JSON.stringify(remainingLogs))
            } else {
                localStorage.removeItem('vincons_offline_logs')
            }

            setPendingSync(remainingLogs.length)

            if (successfulIndices.length > 0) {
                toast({
                    title: "Đã đồng bộ",
                    description: `Đã đẩy ${successfulIndices.length} nhật trình offline lên hệ thống.`,
                    className: "bg-blue-600 text-white border-none"
                })
            }
        } catch (err) {
            console.error("Sync failed:", err)
        }
    }

    // Monitor connectivity
    useEffect(() => {
        setIsOffline(typeof navigator !== 'undefined' ? !navigator.onLine : false)
        
        const handleOnline = () => {
            setIsOffline(false)
            syncOfflineLogs()
        }
        const handleOffline = () => setIsOffline(true)

        window.addEventListener('online', handleOnline)
        window.addEventListener('offline', handleOffline)

        const cached = localStorage.getItem('vincons_offline_logs')
        if (cached) {
            const logs = JSON.parse(cached)
            setPendingSync(logs.length)
            if (navigator.onLine) syncOfflineLogs()
        }

        return () => {
            window.removeEventListener('online', handleOnline)
            window.removeEventListener('offline', handleOffline)
        }
    }, [])

    // Debounce search
    useEffect(() => {
        const timer = setTimeout(() => {
            if (formData.assetCode.length >= 2) {
                findVehicle(formData.assetCode)
            } else {
                setVehicleData(null)
                setSearchError('')
                setMaintenanceStatus(null)
            }
        }, 500)
        return () => clearTimeout(timer)
    }, [formData.assetCode])

    // Calculate Maintenance Status
    useEffect(() => {
        if (vehicleData && formData.odoHours) {
            const currentInputHours = parseInt(formData.odoHours) || 0
            const interval = vehicleData.maintenance_interval || maintenanceInterval

            const lastMaintenanceOdo = vehicleData.last_maintenance_hours || 0
            const hoursSinceLastMaintenance = currentInputHours - lastMaintenanceOdo

            const remaining = interval - hoursSinceLastMaintenance

            let nextMaintenanceTarget = vehicleData.next_maintenance_hours
            if (!nextMaintenanceTarget && lastMaintenanceOdo > 0) {
                nextMaintenanceTarget = lastMaintenanceOdo + interval
            } else if (!nextMaintenanceTarget) {
                nextMaintenanceTarget = Math.ceil((currentInputHours + 1) / interval) * interval
            }

            let status: 'safe' | 'warning' | 'overdue' = 'safe'
            if (hoursSinceLastMaintenance >= interval) status = 'overdue'
            else if (hoursSinceLastMaintenance >= interval - 50) status = 'warning'

            setMaintenanceStatus({
                hoursSinceLastMaintenance,
                remaining,
                status,
                nextMaintenance: nextMaintenanceTarget || 0
            })
        } else {
            setMaintenanceStatus(null)
        }
    }, [vehicleData, formData.odoHours, maintenanceInterval])

    const findVehicle = async (code: string) => {
        setIsSearching(true)
        setSearchError('')
        try {
            const supabase = createClient()
            const { data, error } = await supabase
                .from('machines')
                .select('*')
                .ilike('code', code.trim())
                .limit(1)
                .maybeSingle()

            if (data && !error) {
                const machineId = data.id

                const interval = data.maintenance_interval || 500
                setMaintenanceInterval(interval)

                const effectiveLastDate = data.last_maintenance_date
                const effectiveLastHours = data.last_maintenance_hours || data.odo_gio_thuc_hien_bd || 0

                setFormData(prev => ({
                    ...prev,
                    odoStartHours: String(data.current_hours || 0)
                }))

                const vehicle: VehicleData = {
                    id: machineId,
                    code: data.code,
                    model: data.model || data.name,
                    project_name: data.project_name || data.department,
                    current_hours: data.current_hours || 0,
                    current_km: data.current_km || 0,
                    status: data.status || 'active',
                    maintenance_interval: data.maintenance_interval || 500,
                    next_maintenance_hours: data.next_maintenance_hours || data.odo_gio_bd_ke_tiep,
                    last_maintenance_hours: effectiveLastHours,
                    last_maintenance_date: effectiveLastDate,
                    updated_at: data.updated_at,
                    last_log_date: null
                }

                // Fetch latest log
                const { data: logData } = await supabase
                    .from('daily_logs')
                    .select('date')
                    .eq('machine_id', machineId)
                    .order('date', { ascending: false })
                    .limit(1)

                if (logData && logData.length > 0 && logData[0].date) {
                    vehicle.last_log_date = logData[0].date
                } else if (data.updated_at) {
                    const d = new Date(data.updated_at)
                    vehicle.last_log_date = d.toLocaleDateString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' })
                }

                setVehicleData(vehicle)
            } else {
                setVehicleData(null)
                setSearchError('Không tìm thấy mã tài sản này.')
            }
        } catch (err) {
            console.error(err)
            setSearchError('Lỗi khi tìm kiếm.')
        } finally {
            setIsSearching(false)
        }
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!formData.assetCode || !formData.odoHours || !vehicleData || isSubmitting) return

        setIsSubmitting(true)
        const inputStart = parseFloat(formData.odoStartHours) || vehicleData.current_hours
        const inputEnd = parseFloat(formData.odoHours) || 0
        const inputKm = parseInt(formData.odoKm) || 0

        if (inputEnd < inputStart) {
            toast({
                title: "Lỗi nhập liệu",
                description: `Số giờ mới (${inputEnd}) không thể nhỏ hơn số giờ hiện tại (${inputStart}). Vui lòng kiểm tra lại.`,
                variant: "destructive"
            })
            return
        }

        let hoursAdded = inputEnd - inputStart
        let finalOdo = inputEnd

        if (hoursAdded > 24) {
            if (!confirm(`CẢNH BÁO: Số giờ làm việc tăng đột biến (+${hoursAdded}h trong 1 ngày). Bạn có chắc chắn thông tin này là chính xác?`)) {
                return
            }
        }

        const nextMaint = vehicleData.next_maintenance_hours || 0

        const payload = {
            machine_id: vehicleData.id,
            machine_code: vehicleData.code,
            date: formData.date,
            hours_added: hoursAdded > 0 ? hoursAdded : 0,
            odo_km: inputKm,
            note: formData.note + ` [Cập nhật: +${hoursAdded}h, Tổng: ${finalOdo}h]`,
            force_update: true
        }

        try {
            if (!navigator.onLine) {
                throw new Error("OFFLINE")
            }

            const response = await fetch('/api/daily-logs', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(payload),
            });

            const result = await response.json();
            if (!response.ok || result.success === false) {
                throw new Error(result.message || result.error || 'Lỗi khi cập nhật nhật trình');
            }

            toast({
                title: "Thành công",
                description: "Đã cập nhật nhật trình lái xe.",
                variant: 'default',
                className: "bg-green-50 border-green-200 text-green-900"
            })

            setSubmitted(true)
            setFormData(prev => ({
                ...prev,
                assetCode: '',
                odoHours: '',
                odoKm: '',
                note: '',
            }))
            setVehicleData(null)

            setTimeout(() => {
                setSubmitted(false)
            }, 5000)

        } catch (err: any) {
            console.error("Submit Error:", err)

            if (err.message === "OFFLINE" || !navigator.onLine) {
                const cached = localStorage.getItem('vincons_offline_logs')
                const logs = cached ? JSON.parse(cached) : []
                logs.push({ ...payload, p_current_hours: finalOdo, p_machine_id: vehicleData.id })
                localStorage.setItem('vincons_offline_logs', JSON.stringify(logs))
                setPendingSync(logs.length)

                toast({
                    title: "Lưu ngoại tuyến",
                    description: "Không có mạng. Nhật trình đã được lưu tạm vào máy.",
                    className: "bg-orange-100 border-orange-200 text-orange-900"
                })

                setSubmitted(true)
                setFormData(prev => ({ ...prev, assetCode: '', odoHours: '', odoKm: '', note: '' }))
                setVehicleData(null)
                setIsSubmitting(false)
                return
            }

            toast({
                title: "Lỗi cập nhật",
                description: err.message || "Có lỗi xảy ra",
                variant: "destructive"
            })
        } finally {
            setIsSubmitting(false)
        }
    }

    const getStatusColor = (status: MaintenanceStatus['status']) => {
        if (status === 'overdue') return 'text-red-600 bg-red-50 border-red-200'
        if (status === 'warning') return 'text-amber-600 bg-amber-50 border-amber-200'
        return 'text-emerald-600 bg-emerald-50 border-emerald-200'
    }

    return (
        <div className="max-w-md w-full bg-[#e8e9e9] min-h-screen flex flex-col pb-10">
            <div className="bg-[#123788] px-6 pt-8 pb-12 text-white relative overflow-hidden shrink-0">
                <div className="relative z-10">
                    <div className="flex items-center justify-between mb-2">
                        <div className="bg-white/10 px-3 py-1 rounded-full backdrop-blur-md text-[10px] font-bold uppercase tracking-widest border border-white/10">
                            Vincons
                        </div>
                        {isOffline && (
                            <div className="flex items-center gap-1.5 bg-red-500/20 px-3 py-1 rounded-full border border-red-400/30">
                                <Activity className="w-3 h-3 text-red-200" />
                                <span className="text-[9px] font-black uppercase text-red-100">Ngoại tuyến</span>
                            </div>
                        )}
                        {pendingSync > 0 && !isOffline && (
                            <div className="flex items-center gap-1.5 bg-emerald-500/20 px-3 py-1 rounded-full border border-emerald-400/30">
                                <RefreshCw className="w-3 h-3 text-emerald-200 animate-spin" />
                                <span className="text-[9px] font-black uppercase text-emerald-100">Đồng bộ ({pendingSync})</span>
                            </div>
                        )}
                    </div>
                    <h1 className="text-2xl font-black mt-2 leading-tight">Cập nhật giờ lái xe</h1>
                    <p className="text-blue-100/80 text-sm mt-1 font-medium italic">Hệ thống quản lý nhật trình</p>
                </div>
                <div className="absolute -right-12 -top-12 w-48 h-48 bg-white/10 rounded-full blur-3xl animate-pulse"></div>
            </div>

            <div className="px-5 -mt-8 relative z-20 flex-grow">
                {submitted ? (
                    <div className="bg-white rounded-3xl p-8 text-center shadow-xl border border-slate-100">
                        <div className="w-20 h-20 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-6 shadow-inner ring-4 ring-emerald-50">
                            <CheckCircle className="w-10 h-10" />
                        </div>
                        <h3 className="text-2xl font-black text-slate-900 mb-3">Thành công!</h3>
                        <p className="text-slate-500 text-sm leading-relaxed mb-8">Dữ liệu nhật trình đã được ghi nhận vào hệ thống.</p>
                        <Button onClick={() => setSubmitted(false)} className="w-full bg-slate-900 text-white h-14 rounded-2xl font-black text-lg transition-all active:scale-95">NHẬP PHIẾU MỚI</Button>
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className={`bg-white rounded-3xl p-5 shadow-lg border-2 transition-all duration-300 ${searchError ? 'border-red-100' : vehicleData ? 'border-blue-100' : 'border-white'}`}>
                            <div className="flex items-center gap-3 mb-4">
                                <div className={`h-10 w-10 rounded-xl flex items-center justify-center ${vehicleData ? 'bg-blue-100 text-blue-600' : 'bg-slate-100 text-slate-400'}`}>
                                    <Truck className="h-5 w-5" />
                                </div>
                                <div>
                                    <label className="text-[10px] font-black text-slate-900 uppercase tracking-widest leading-none">Mã tài sản</label>
                                    <p className="text-xs text-slate-500 font-bold mt-0.5">Nhập mã xe</p>
                                </div>
                            </div>
                            <div className="relative group">
                                <input
                                    type="text"
                                    required
                                    value={formData.assetCode}
                                    onChange={e => setFormData(prev => ({ ...prev, assetCode: e.target.value.toUpperCase() }))}
                                    className="w-full bg-[#eaf1f9cc] px-4 py-4 rounded-2xl text-2xl font-black tracking-[0.2em] font-mono outline-none border-2 transition-all text-center border-transparent focus:border-blue-500"
                                    placeholder="4C0001"
                                />
                                {isSearching && <div className="absolute right-4 top-1/2 -translate-y-1/2 animate-spin rounded-full h-5 w-5 border-3 border-blue-600 border-t-transparent"></div>}
                            </div>
                            {searchError && <div className="mt-3 flex items-center gap-2 p-3 bg-red-50 rounded-xl text-red-600 font-bold text-xs"><AlertTriangle className="h-4 w-4" />{searchError}</div>}
                            {vehicleData && (
                                <div className="mt-5 pt-5 border-t border-slate-100 space-y-3 animate-in slide-in-from-top-4">
                                    <div className="flex justify-between items-center px-1">
                                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Dự án</span>
                                        <span className="text-xs font-black text-slate-900 bg-slate-100 px-3 py-1 rounded-full">{vehicleData.project_name || 'CHƯA PHÂN LOẠI'}</span>
                                    </div>
                                    <div className="grid grid-cols-2 gap-2 mt-2">
                                        <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100"><p className="text-[9px] font-bold text-slate-400 uppercase mb-1">Cập nhật gần nhất</p><p className="text-xs font-black text-slate-700">{vehicleData.last_log_date || '---'}</p></div>
                                        <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100"><p className="text-[9px] font-bold text-slate-400 uppercase mb-1">Số giờ hiện tại</p><p className="text-xs font-black text-blue-600 font-mono">{vehicleData.current_hours}h</p></div>
                                    </div>
                                    {(() => {
                                        const interval = vehicleData.maintenance_interval || maintenanceInterval;
                                        const lastMaint = vehicleData.last_maintenance_hours || 0;
                                        let nextMaint = vehicleData.next_maintenance_hours;
                                        
                                        if (!nextMaint) {
                                            if (lastMaint > 0) nextMaint = lastMaint + interval;
                                            else nextMaint = Math.ceil((vehicleData.current_hours + 1) / interval) * interval;
                                        }
                                        
                                        const remaining = nextMaint - vehicleData.current_hours;
                                        const isWarning = remaining <= 50;
                                        const isOverdue = remaining <= 0;
                                        
                                        return (
                                            <div className={`mt-2 p-3 rounded-2xl border ${isOverdue ? 'bg-red-50 border-red-200' : isWarning ? 'bg-amber-50 border-amber-200' : 'bg-emerald-50 border-emerald-200'}`}>
                                                <div className="flex justify-between items-center">
                                                    <div>
                                                        <p className={`text-[9px] font-bold uppercase mb-1 ${isOverdue ? 'text-red-500' : isWarning ? 'text-amber-600' : 'text-emerald-600'}`}>
                                                            {isOverdue ? 'QUÁ HẠN BẢO DƯỠNG' : 'TỚI HẠN BẢO DƯỠNG SAU'}
                                                        </p>
                                                        <p className={`text-sm font-black font-mono ${isOverdue ? 'text-red-600' : isWarning ? 'text-amber-700' : 'text-emerald-700'}`}>
                                                            {isOverdue ? Math.abs(remaining) + 'h (Quá hạn)' : remaining + 'h'}
                                                        </p>
                                                    </div>
                                                    <div className="text-right">
                                                        <p className={`text-[9px] font-bold uppercase mb-1 ${isOverdue ? 'text-red-500' : isWarning ? 'text-amber-600' : 'text-emerald-600'}`}>Mốc bảo dưỡng</p>
                                                        <p className={`text-sm font-black font-mono ${isOverdue ? 'text-red-600' : isWarning ? 'text-amber-700' : 'text-emerald-700'}`}>{nextMaint}h</p>
                                                    </div>
                                                </div>
                                            </div>
                                        )
                                    })()}
                                </div>
                            )}
                        </div>

                        <div className="bg-white rounded-3xl p-5 shadow-lg">
                            <div className="flex items-center gap-3 mb-4">
                                <Calendar className="h-4.5 w-4.5 text-slate-400" />
                                <label className="text-[10px] font-black text-slate-900 uppercase tracking-widest">Ngày báo cáo</label>
                            </div>
                            <input type="date" required value={formData.date} onChange={e => setFormData({ ...formData, date: e.target.value })} className="w-full bg-slate-50 px-4 py-3 rounded-2xl font-bold text-slate-700 outline-none" />
                        </div>

                        <div className="bg-white rounded-3xl p-5 shadow-lg space-y-4">
                            <div className="space-y-2">
                                <div className="flex items-center gap-2 mb-1"><Clock className="h-3.5 w-3.5 text-blue-500" /><label className="text-[10px] font-black text-slate-900 uppercase tracking-widest text-center w-full">Số mới (Giờ máy)</label></div>
                                <input type="number" step="0.1" min="0" placeholder="0.0" value={formData.odoHours} onChange={e => setFormData({ ...formData, odoHours: e.target.value })} className="w-full bg-[#eaf1f9cc] px-4 py-4 rounded-2xl font-black text-2xl text-slate-900 font-mono outline-none text-center" required />
                            </div>
                            {getField("odo_km").enabled && (
                                <div className="space-y-2">
                                    <div className="flex items-center gap-2 mb-1"><Activity className="h-3.5 w-3.5 text-emerald-500" /><label className="text-[10px] font-black text-slate-900 uppercase tracking-widest">ODO KM</label></div>
                                    <input type="number" step="1" min="0" placeholder="0" value={formData.odoKm} onChange={e => setFormData({ ...formData, odoKm: e.target.value })} className="w-full bg-[#eaf1f9cc] px-4 py-3 rounded-2xl font-black text-xl text-slate-900 font-mono outline-none text-center" required={getField("odo_km").required} />
                                </div>
                            )}
                        </div>

                        {/* Ghi chú block removed completely as requested */}

                        <div className="pt-4 px-2">
                            <Button type="submit" className={`w-full h-16 rounded-2xl font-black text-lg tracking-widest shadow-2xl transition-all active:scale-95 flex items-center justify-center gap-3 ${(!vehicleData || isSearching || isSubmitting) ? 'bg-slate-300 text-slate-400' : 'bg-blue-600 hover:bg-blue-700 text-white'}`} disabled={!vehicleData || isSearching || isSubmitting}>
                                {isSubmitting ? (
                                    <div className="flex items-center gap-2">
                                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                        ĐANG LƯU...
                                    </div>
                                ) : (
                                    <>
                                        <Save className="h-6 w-6" /> LƯU NHẬT TRÌNH
                                    </>
                                )}
                            </Button>
                        </div>
                    </form>
                )}
            </div>
        </div>
    )
}
