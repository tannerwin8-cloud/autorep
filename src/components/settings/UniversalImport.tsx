"use client"

import { useState, useRef } from "react"
import { Upload, FileUp, CheckCircle, AlertTriangle, Loader2, FileSpreadsheet, Database, ChevronRight, X, Info, CheckCircle2, History, Wrench, ShieldCheck, ArrowRight, Tractor, Download, HelpCircle, FileText } from "lucide-react"
import * as XLSX from 'xlsx'
import { useRouter } from 'next/navigation'
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { cn } from "@/lib/utils"
import { exportToExcel } from "@/lib/utils/excel"
import { db } from "@/lib/firebaseClient"
import { collection, getDocs } from "firebase/firestore"

type ImportStage = 'upload' | 'analyzing' | 'review' | 'importing' | 'completed'
type DataScope = 'all' | 'fleet' | 'warehouse' | 'technical' | 'reports'

interface UniversalImportProps {
    scope?: DataScope
    defaultMode?: 'import' | 'export'
    onComplete?: () => void
    importType?: 'machines' | 'repairs' | 'maintenance' | 'logs'
}

export function UniversalImport({ scope = 'all', defaultMode = 'import', onComplete, importType }: UniversalImportProps) {
    const router = useRouter()
    const [mode, setMode] = useState<'import' | 'export'>(defaultMode)
    const [stage, setStage] = useState<ImportStage>('upload')
    const [dateFormat, setDateFormat] = useState<'DDMMYYYY' | 'MMDDYYYY'>('DDMMYYYY')
    const [file, setFile] = useState<File | null>(null)
    const [result, setResult] = useState<any>(null)
    const [error, setError] = useState<string | null>(null)
    const [progress, setProgress] = useState(0)
    const [activeTab, setActiveTab] = useState<'classification' | 'errors' | 'data'>('classification')
    const fileInputRef = useRef<HTMLInputElement>(null)

    const reset = () => {
        setStage('upload')
        setFile(null)
        setResult(null)
        setError(null)
        setProgress(0)
        if (fileInputRef.current) fileInputRef.current.value = ''
    }

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const selectedFile = e.target.files?.[0]
        if (!selectedFile) return
        setFile(selectedFile)
        startAnalysis(selectedFile)
    }

    const startAnalysis = async (fileToProcess: File) => {
        setStage('analyzing')
        setError(null)
        setProgress(10)

        try {
            const formData = new FormData()
            formData.append("file", fileToProcess)
            formData.append("dryRun", "true")
            formData.append("dateFormat", dateFormat)

            const response = await fetch("/api/import/excel", {
                method: "POST",
                body: formData,
            })

            const processed = await response.json()
            if (!response.ok) throw new Error(processed.message || "Lỗi phân tích file")

            setResult(processed)
            setStage('review')
            setProgress(100)
        } catch (err: any) {
            setError(err.message)
            setStage('upload')
        }
    }

    const executeImport = async () => {
        if (!file) return
        setStage('importing')
        setProgress(10)

        try {
            const formData = new FormData()
            formData.append("file", file)
            formData.append("dryRun", "false")
            formData.append("dateFormat", dateFormat)

            const response = await fetch("/api/import/excel", {
                method: "POST",
                body: formData,
            })

            const finalResult = await response.json()
            if (!response.ok) throw new Error(finalResult.message || "Lỗi khi import")

            setResult(finalResult)
            setStage('completed')
            setProgress(100)
            if (onComplete) onComplete()
        } catch (err: any) {
            setError(err.message)
            setStage('review')
        }
    }

    const exportData = async (type: string) => {
        try {
            setStage('importing') // Reuse loading state
            setProgress(30)
            
            let data: any[] = []
            let columns: any[] = []
            let fileName = ""
            let sheetName = ""

            switch (type) {
                case 'fleet_summary': {
                    const snap = await getDocs(collection(db, 'machines'))
                    data = snap.docs.map(d => ({ id: d.id, ...d.data() }))
                    columns = [
                        { header: 'Mã TS', key: 'code' },
                        { header: 'Tên thiết bị', key: 'name' },
                        { header: 'Model/Nhãn hiệu', key: 'model' },
                        { header: 'Dự án', key: 'project_name' },
                        { header: 'Tình trạng', key: 'status' }
                    ]
                    fileName = "Bao_Cao_Tong_Hop_Xe_May"
                    sheetName = "Danh sách Xe máy"
                    break
                }
                case 'inventory_status': {
                    const snap = await getDocs(collection(db, 'parts'))
                    data = snap.docs.map(d => ({ id: d.id, ...d.data() }))
                    columns = [
                        { header: 'Mã Phụ tùng', key: 'part_number' },
                        { header: 'Tên Phụ tùng', key: 'name' },
                        { header: 'Quy cách', key: 'specification' },
                        { header: 'Tồn kho', key: 'stock_quantity' },
                        { header: 'Đơn vị', key: 'unit' }
                    ]
                    fileName = "Bao_Cao_Ton_Kho"
                    sheetName = "Tồn kho Phụ tùng"
                    break
                }
                default:
                    throw new Error("Loại export chưa được hỗ trợ")
            }

            setProgress(80)
            exportToExcel([{ name: sheetName, data, columns }], fileName)
            
            setProgress(100)
            setStage('completed')
        } catch (err: any) {
            setError(err.message)
            setStage('upload')
        }
    }

    const downloadTemplate = (type: string) => {
        let headers: string[] = []
        let fileName = ''

        switch (type) {
            case 'machines':
                headers = [
                    "Mã TS", "Tên thiết bị", "Nhóm thiết bị", "Loại máy", "Model",
                    "Biển số", "Số khung", "Số máy",
                    "Khối thi công", "Bộ phận quản lý", "BCH sử dụng",
                    "Hãng sản xuất", "NCC",
                    "ODO Giờ hiện tại", "ODO Km hiện tại",
                    "Định mức bảo dưỡng (giờ)",
                    "ODO Giờ thực hiện BD", "ODO Giờ BD kế tiếp",
                    "Ngày thực hiện BD", "Số hợp đồng", "Ngày mua",
                    "Tình trạng", "Ngày cập nhật"
                ]
                fileName = "Mau_Danh_Sach_Thiet_Bi.xlsx"
                break
            case 'maintenance':
                headers = [
                    "Mã TS", "Ngày BD", "Giờ máy BD", "Mức bảo dưỡng",
                    "Tên vật tư", "Mã vật tư", "Số lượng VT BD", "Đơn vị tính",
                    "Nội dung SC/BĐ", "Thợ bảo dưỡng", "Phòng/Bộ phận quản lý"
                ]
                fileName = "Mau_Nhat_Ky_Bao_Duong.xlsx"
                break
            case 'repairs':
                headers = [
                    "Mã TS", "Ngày nhận báo hỏng", "Giờ máy", "Số Km",
                    "Tình trạng hỏng", "Nguyên nhân", "Mức độ hỏng",
                    "Nội dung SC/BĐ", "Tên VT", "Mã VT", "ĐVT", "SL",
                    "Trả cũ", "Tổ SC", "Phòng/Bộ phận quản lý", "Ngày ra xưởng"
                ]
                fileName = "Mau_Nhat_Ky_Sua_Chua.xlsx"
                break
            case 'standards':
                headers = [
                    "Mã TS", "Tên thiết bị", "Khối sử dụng", "Mốc BD (giờ)",
                    "Mã vật tư", "Tên vật tư", "Thông số kỹ thuật", "Số lượng VT BD", "Đơn vị"
                ]
                fileName = "Mau_Dinh_Muc_Bao_Duong.xlsx"
                break
            case 'parts':
                headers = [
                    "Mã phụ tùng", "Tên phụ tùng", "Quy cách", "Đơn vị",
                    "Tồn kho", "Giá nhập", "Nhà cung cấp", "Vị trí kho"
                ]
                fileName = "Mau_Danh_Muc_Phu_Tung.xlsx"
                break
            default: return
        }

        const exampleRow = headers.reduce((acc: Record<string, string>, h) => { acc[h] = ''; return acc }, {})
        const ws = XLSX.utils.json_to_sheet([exampleRow], { header: headers })
        // Add note row
        XLSX.utils.sheet_add_aoa(ws, [['(Dòng ví dụ - xóa trước khi nhập)']], { origin: 'A2' })
        const wb = XLSX.utils.book_new()
        XLSX.utils.book_append_sheet(wb, ws, 'Dữ liệu')
        const notes = XLSX.utils.aoa_to_sheet([
            ['LƯU Ý QUAN TRỌNG'],
            [''],
            ['1. Cột "Mã TS" là BẮT BUỘC, không được để trống.'],
            ['2. Định dạng ngày: DD/MM/YYYY (Vd: 15/05/2025).'],
            ['3. Không thay đổi tên cột header (dòng đầu tiên).'],
            ['4. Xóa dòng ví dụ trước khi nhập dữ liệu thật.'],
            ['5. Lưu file dưới dạng .xlsx trước khi tải lên.'],
        ])
        XLSX.utils.book_append_sheet(wb, notes, 'Hướng dẫn')
        XLSX.writeFile(wb, fileName)
    }

    const getTypeLabel = (type: string) => {
        switch (type) {
            case 'machines': return 'Xe & Thiết bị'
            case 'daily_logs': return 'Nhật trình'
            case 'maintenance_history': return 'Lịch sử BD'
            case 'parts': return 'Phụ tùng'
            case 'error_codes': return 'Mã lỗi'
            case 'repairs_mixed': return 'Sửa chữa & BD'
            case 'maintenance': return 'Bảo dưỡng'
            case 'maintenance_standards': return 'Định mức BD'
            default: return 'Không xác định'
        }
    }

    const renderStepIndicator = () => {
        if (mode === 'export') return null
        return (
            <div className="flex items-center justify-center gap-2 mb-8 select-none">
                {[
                    { id: 'upload', label: 'Tải file', icon: FileUp },
                    { id: 'review', label: 'Kiểm tra', icon: ShieldCheck },
                    { id: 'completed', label: 'Kết quả', icon: CheckCircle2 }
                ].map((step, idx) => {
                    const isActive = stage === step.id || (step.id === 'review' && stage === 'analyzing') || (step.id === 'completed' && stage === 'importing')
                    const isDone = (step.id === 'upload' && (stage === 'review' || stage === 'importing' || stage === 'completed')) || (step.id === 'review' && stage === 'completed')
                    
                    return (
                        <div key={step.id} className="flex items-center">
                            <div className={cn(
                                "flex items-center gap-2 px-4 py-2 rounded-2xl transition-all duration-500",
                                isActive ? "bg-blue-600 text-white shadow-lg shadow-blue-200" : isDone ? "bg-emerald-50 text-emerald-600" : "bg-slate-50 text-slate-400"
                            )}>
                                <step.icon className="w-4 h-4" />
                                <span className="text-xs font-black uppercase tracking-wider">{step.label}</span>
                            </div>
                            {idx < 2 && <div className={cn("w-12 h-[2px] mx-2 rounded-full", isDone ? "bg-emerald-200" : "bg-slate-100")} />}
                        </div>
                    )
                })}
            </div>
        )
    }

    const filteredTemplates = [
        { id: 'machines', label: 'Danh sách Máy móc & Thiết bị', desc: '23 cột · Thông tin đầy đủ', color: 'blue', scopes: ['all', 'fleet'] },
        { id: 'maintenance', label: 'Nhật ký Bảo dưỡng', desc: '11 cột · Vật tư & giờ máy', color: 'emerald', scopes: ['all', 'technical'] },
        { id: 'repairs', label: 'Nhật ký Sửa chữa', desc: '16 cột · Chi tiết SC + VT', color: 'orange', scopes: ['all', 'technical'] },
        { id: 'standards', label: 'Định mức Bảo dưỡng', desc: '8 cột · Hướng dẫn & mốc BD', color: 'purple', scopes: ['all', 'technical'] },
        { id: 'parts', label: 'Danh mục Phụ tùng', desc: '8 cột · Tồn kho & giá nhập', color: 'indigo', scopes: ['all', 'warehouse'] }
    ].filter(t => t.scopes.includes(scope))

    const exportOptions = [
        { id: 'fleet_summary', label: 'Báo cáo Tổng hợp Xe máy', icon: Tractor, color: 'blue', scopes: ['all', 'fleet'] },
        { id: 'inventory_status', label: 'Báo cáo Tồn kho Phụ tùng', icon: Database, color: 'indigo', scopes: ['all', 'warehouse'] },
        { id: 'maintenance_history', label: 'Lịch sử Bảo dưỡng Chi tiết', icon: History, color: 'emerald', scopes: ['all', 'technical'] },
        { id: 'repair_cost', label: 'Báo cáo Chi phí Sửa chữa', icon: Wrench, color: 'orange', scopes: ['all', 'technical', 'reports'] }
    ].filter(o => o.scopes.includes(scope))

    return (
        <div className="w-full bg-slate-50/50 min-h-[500px] flex flex-col p-6 md:p-10">
            {/* Header */}
            <div className="flex items-center justify-between mb-8">
                <div>
                    <h2 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-3">
                        <div className="p-3 bg-white rounded-2xl shadow-sm border border-slate-100">
                            <FileSpreadsheet className="w-6 h-6 text-emerald-500" />
                        </div>
                        Trung tâm Chuyển đổi Dữ liệu
                    </h2>
                    <p className="text-sm text-slate-500 font-medium mt-1">
                        {mode === 'import' ? 'Tăng tốc cập nhật dữ liệu hàng loạt' : 'Trích xuất dữ liệu sang định dạng Excel'}
                    </p>
                </div>

                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-2xl border border-slate-200 shadow-inner">
                    <button 
                        onClick={() => setMode('import')}
                        className={cn("px-4 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all", mode === 'import' ? "bg-white text-blue-600 shadow-sm" : "text-slate-400 hover:text-slate-600")}
                    >
                        Import
                    </button>
                    <button 
                        onClick={() => setMode('export')}
                        className={cn("px-4 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all", mode === 'export' ? "bg-white text-emerald-600 shadow-sm" : "text-slate-400 hover:text-slate-600")}
                    >
                        Export
                    </button>
                </div>

                {stage !== 'upload' && (
                    <Button variant="ghost" size="icon" onClick={reset} className="rounded-full hover:bg-slate-200/50">
                        <X className="w-5 h-5 text-slate-400" />
                    </Button>
                )}
            </div>

            {renderStepIndicator()}
            
            {/* --- DATA HUB CONTENT --- */}
            {mode === 'import' ? (
                <>
                    {/* STAGE 1: UPLOAD */}
                    {stage === 'upload' && (
                <div className="flex-1 flex flex-col items-center justify-center animate-in fade-in zoom-in-95 duration-500">
                    <label className="group relative w-full max-w-xl h-64 border-2 border-dashed border-slate-200 hover:border-blue-400 bg-white hover:bg-blue-50/30 rounded-[40px] cursor-pointer transition-all flex flex-col items-center justify-center p-8 text-center overflow-hidden">
                        <div className="absolute inset-0 bg-gradient-to-b from-transparent to-slate-50/50 opacity-0 group-hover:opacity-100 transition-opacity" />

                        <div className="relative z-10 flex flex-col items-center">
                            <div className="w-20 h-20 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-500 border border-blue-100 shadow-sm">
                                <Upload className="w-10 h-10" />
                            </div>
                            <p className="text-lg font-black text-slate-800 tracking-tight">Kéo thả hoặc Click để tải file</p>
                            <p className="text-sm text-slate-400 font-bold mt-2">Hỗ trợ .xlsx, .xlsm (Dung lượng tối đa 20MB)</p>
                        </div>

                        <input type="file" ref={fileInputRef} className="hidden" accept=".xlsx, .xls, .xlsm" onChange={handleFileSelect} />
                    </label>

                    {/* Date Format Selector */}
                    <div className="w-full max-w-xl mt-6 flex items-center justify-between bg-white p-4 rounded-2xl border border-slate-200 shadow-sm animate-in slide-in-from-bottom-4 delay-150 duration-700">
                        <div className="flex items-center gap-3">
                            <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg">
                                <FileSpreadsheet className="w-5 h-5" />
                            </div>
                            <div>
                                <p className="text-sm font-bold text-slate-800">Định dạng ngày tháng</p>
                                <p className="text-[10px] text-slate-500">Chọn định dạng ngày hiện có trong file Excel</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
                            <button
                                onClick={() => setDateFormat('DDMMYYYY')}
                                className={cn("px-3 py-1.5 rounded-lg text-xs font-bold transition-all", dateFormat === 'DDMMYYYY' ? "bg-white text-indigo-600 shadow-sm" : "text-slate-500 hover:text-slate-700")}
                            >
                                DD/MM/YYYY
                            </button>
                            <button
                                onClick={() => setDateFormat('MMDDYYYY')}
                                className={cn("px-3 py-1.5 rounded-lg text-xs font-bold transition-all", dateFormat === 'MMDDYYYY' ? "bg-white text-indigo-600 shadow-sm" : "text-slate-500 hover:text-slate-700")}
                            >
                                MM/DD/YYYY
                            </button>
                        </div>
                    </div>

                    {/* Template Downloads & Guidelines */}
                    <div className="w-full max-w-xl mt-10 grid grid-cols-1 md:grid-cols-2 gap-6 animate-in slide-in-from-bottom-4 delay-300 duration-700">
                        {/* Download Templates */}
                        <div className="bg-white p-6 rounded-[32px] border border-slate-100 shadow-sm">
                            <h4 className="flex items-center gap-2 text-[11px] font-black uppercase text-slate-400 tracking-wider mb-4"><Download className="w-4 h-4" /> Tải file mẫu chuẩn</h4>
                            <div className="space-y-1.5">
                                {filteredTemplates.map(t => (
                                    <button
                                        key={t.id}
                                        onClick={() => downloadTemplate(t.id)}
                                        className="w-full flex items-center justify-between p-3 rounded-2xl hover:bg-slate-50 border border-transparent hover:border-slate-100 transition-all group"
                                    >
                                        <div className="text-left">
                                            <span className="text-xs font-bold text-slate-700 block leading-tight">{t.label}</span>
                                            {(t as any).desc && <span className="text-[10px] text-slate-400 font-medium">{(t as any).desc}</span>}
                                        </div>
                                        <div className={cn("w-8 h-8 rounded-xl flex items-center justify-center transition-colors shrink-0",
                                            t.color === 'blue' ? "bg-blue-50 text-blue-500 group-hover:bg-blue-500 group-hover:text-white" :
                                            t.color === 'emerald' ? "bg-emerald-50 text-emerald-500 group-hover:bg-emerald-500 group-hover:text-white" :
                                            t.color === 'orange' ? "bg-orange-50 text-orange-500 group-hover:bg-orange-500 group-hover:text-white" :
                                            t.color === 'purple' ? "bg-purple-50 text-purple-500 group-hover:bg-purple-500 group-hover:text-white" :
                                            "bg-indigo-50 text-indigo-500 group-hover:bg-indigo-500 group-hover:text-white"
                                        )}>
                                            <FileText className="w-4 h-4" />
                                        </div>
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Rules/Tips */}
                        <div className="bg-white p-6 rounded-[32px] border border-slate-100 shadow-sm">
                            <h4 className="flex items-center gap-2 text-[11px] font-black uppercase text-slate-400 tracking-wider mb-4"><HelpCircle className="w-4 h-4" /> Quy tắc nhận diện</h4>
                            <div className="space-y-4">
                                <div className="flex gap-3">
                                    <div className="w-6 h-6 bg-slate-100 rounded-lg flex items-center justify-center shrink-0 text-[10px] font-black">01</div>
                                    <p className="text-[11px] font-bold text-slate-500 leading-relaxed">
                                        Hệ thống tự động nhận diện sheet dựa trên tên (Vd: <span className="text-blue-600">"Xe máy"</span>, <span className="text-emerald-600">"Bảo dưỡng"</span>).
                                    </p>
                                </div>
                                <div className="flex gap-3">
                                    <div className="w-6 h-6 bg-slate-100 rounded-lg flex items-center justify-center shrink-0 text-[10px] font-black">02</div>
                                    <p className="text-[11px] font-bold text-slate-500 leading-relaxed">
                                        Cột <span className="text-slate-900">"Mã TS"</span> (Mã thiết bị) là bắt buộc và phải có trong file.
                                    </p>
                                </div>
                                <div className="flex gap-3">
                                    <div className="w-6 h-6 bg-slate-100 rounded-lg flex items-center justify-center shrink-0 text-[10px] font-black">03</div>
                                    <p className="text-[11px] font-bold text-slate-500 leading-relaxed">
                                        Định dạng ngày đang chọn là <span className="text-slate-900 font-black">{dateFormat === 'DDMMYYYY' ? 'DD/MM/YYYY' : 'MM/DD/YYYY'}</span>.
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>

                    {error && (
                        <Alert variant="destructive" className="max-w-xl mt-6 rounded-3xl border-red-100 bg-red-50/50 animate-in slide-in-from-top-4">
                            <AlertTriangle className="h-5 w-5" />
                            <AlertTitle className="font-black pt-0.5">Lỗi xử lý</AlertTitle>
                            <AlertDescription className="text-xs font-bold opacity-80">{error}</AlertDescription>
                        </Alert>
                    )}

                    <div className="mt-12 flex flex-wrap justify-center gap-6 opacity-40 grayscale group-hover:grayscale-0 transition-all">
                        <div className="flex items-center gap-2 px-4 py-2 bg-slate-100 rounded-xl text-[10px] font-black uppercase text-slate-500"><Tractor className="w-3 h-3" /> Thiết bị</div>
                        <div className="flex items-center gap-2 px-4 py-2 bg-slate-100 rounded-xl text-[10px] font-black uppercase text-slate-500"><History className="w-3 h-3" /> Nhật trình</div>
                        <div className="flex items-center gap-2 px-4 py-2 bg-slate-100 rounded-xl text-[10px] font-black uppercase text-slate-500"><Wrench className="w-3 h-3" /> Bảo dưỡng</div>
                    </div>
                </div>
            )}

            {/* STAGE: ANALYZING / IMPORTING */}
            {(stage === 'analyzing' || stage === 'importing') && (
                <div className="flex-1 flex flex-col items-center justify-center text-center animate-in fade-in duration-300">
                    <div className="relative w-24 h-24 mb-6">
                        <div className="absolute inset-0 bg-blue-100 rounded-full animate-ping opacity-20" />
                        <div className="relative w-full h-full bg-white rounded-full border-4 border-slate-50 flex items-center justify-center shadow-xl">
                            <Loader2 className="w-10 h-10 text-blue-600 animate-spin" strokeWidth={3} />
                        </div>
                    </div>
                    <h3 className="text-xl font-black text-slate-900 tracking-tight mb-2">
                        {stage === 'analyzing' ? 'Đang phân tích cấu trúc...' : 'Đang xử lý dữ liệu...'}
                    </h3>
                    <p className="text-sm text-slate-400 font-bold italic mb-8">Vui lòng không đóng cửa sổ này</p>

                    <div className="w-full max-w-sm h-3 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
                        <div className="h-full bg-blue-600 transition-all duration-1000 ease-out shadow-[0_0_10px_rgba(37,99,235,0.5)]" style={{ width: `${progress}%` }} />
                    </div>
                </div>
            )}

            {/* STAGE: REVIEW */}
            {stage === 'review' && result && (
                <div className="flex-1 space-y-8 animate-in fade-in slide-in-from-bottom-8 duration-700">
                    {/* Preview Summary */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div className="bg-white p-6 rounded-[32px] shadow-sm border border-slate-100 flex flex-col items-center text-center">
                            <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mb-4"><Database className="w-6 h-6" /></div>
                            <span className="text-4xl font-black text-slate-900">{result.success_rows}</span>
                            <span className="text-[10px] font-black uppercase text-slate-400 tracking-widest mt-1">Hạng mục sẵn sàng</span>
                        </div>
                        <div className="bg-white p-6 rounded-[32px] shadow-sm border border-slate-100 flex flex-col items-center text-center">
                            <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center mb-4"><FileSpreadsheet className="w-6 h-6" /></div>
                            <span className="text-4xl font-black text-slate-900">{Object.keys(result.details || {}).length}</span>
                            <span className="text-[10px] font-black uppercase text-slate-400 tracking-widest mt-1">Loại dữ liệu (Sheets)</span>
                        </div>
                        <div className={cn(
                            "p-6 rounded-[32px] shadow-sm flex flex-col items-center text-center border transition-colors",
                            result.failed_rows > 0 ? "bg-red-50 border-red-100" : "bg-white border-slate-100"
                        )}>
                            <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center mb-4", result.failed_rows > 0 ? "bg-red-100 text-red-600" : "bg-slate-50 text-slate-300")}><AlertTriangle className="w-6 h-6" /></div>
                            <span className={cn("text-4xl font-black", result.failed_rows > 0 ? "text-red-600" : "text-slate-300")}>{result.failed_rows}</span>
                            <span className="text-[10px] font-black uppercase text-slate-400 tracking-widest mt-1">Phát hiện lỗi</span>
                        </div>
                    </div>

                    {/* Detailed List */}
                    <Card className="rounded-[32px] overflow-hidden border-slate-100 shadow-sm bg-white">
                        <div className="px-8 py-5 border-b border-slate-50 flex items-center justify-between">
                            <span className="text-[11px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2"><Info className="w-4 h-4" /> Chi tiết phân tích</span>
                            <span className="text-[10px] font-bold text-blue-600 bg-blue-50 px-3 py-1 rounded-full uppercase">File: {file?.name}</span>
                        </div>
                        <div className="divide-y divide-slate-50">
                            {Object.entries(result.details || {}).map(([sheet, detail]: [string, any]) => (
                                <div key={sheet} className="px-8 py-6 flex items-center justify-between hover:bg-slate-50/50 transition-colors">
                                    <div className="flex items-center gap-4">
                                        <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center shadow-sm", detail.failed > 0 ? "bg-orange-50 text-orange-600 border border-orange-100" : "bg-emerald-50 text-emerald-600 border border-emerald-100")}>
                                            <FileSpreadsheet className="w-5 h-5" />
                                        </div>
                                        <div>
                                            <p className="font-extrabold text-slate-800 text-base leading-tight mb-1">{sheet}</p>
                                            <p className="text-[10px] font-black uppercase tracking-tighter text-slate-400 bg-slate-100 w-fit px-2 py-0.5 rounded-md">{getTypeLabel(detail.type)}</p>
                                        </div>
                                    </div>
                                    <div className="flex gap-10 items-center">
                                        <div className="text-right">
                                            <p className="text-lg font-black text-emerald-600 leading-none mb-1">{detail.success}</p>
                                            <p className="text-[9px] font-black uppercase text-slate-400">Hợp lệ</p>
                                        </div>
                                        {detail.failed > 0 && (
                                            <div className="text-right pr-4">
                                                <p className="text-lg font-black text-red-500 leading-none mb-1">{detail.failed}</p>
                                                <p className="text-[9px] font-black uppercase text-slate-400">Lỗi/Bỏ qua</p>
                                            </div>
                                        )}
                                        <div className="w-8 h-8 rounded-full bg-slate-50 text-slate-200 flex items-center justify-center border border-slate-100">
                                            <ChevronRight className="w-4 h-4" />
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </Card>

                    {/* Footer Actions */}
                    <div className="flex items-center gap-4 pt-4 pb-8">
                        <Button
                            variant="outline"
                            onClick={reset}
                            className="flex-1 h-14 rounded-2xl border-slate-200 text-slate-500 font-extrabold text-sm hover:bg-slate-50"
                        >
                            <X className="w-4 h-4 mr-2" /> Làm lại
                        </Button>
                        <Button
                            onClick={executeImport}
                            disabled={result.success_rows === 0}
                            className={cn(
                                "flex-[2] h-14 rounded-2xl font-black text-sm tracking-tight shadow-lg transition-all",
                                result.success_rows > 0 ? "bg-blue-600 hover:bg-blue-700 shadow-blue-200 hover:scale-[1.02]" : "bg-slate-200"
                            )}
                        >
                            Chấp nhận & Bắt đầu Import <ArrowRight className="w-5 h-5 ml-2" />
                        </Button>
                    </div>
                </div>
            )}

            {/* STAGE: COMPLETED */}
            {stage === 'completed' && result && (
                <div className="flex-1 flex flex-col items-center justify-center text-center py-10 animate-in zoom-in-95 duration-700">
                    <div className="w-24 h-24 bg-emerald-50 text-emerald-500 rounded-[35px] flex items-center justify-center mb-8 border border-emerald-100 shadow-lg shadow-emerald-50 animate-bounce cursor-pointer">
                        <CheckCircle2 className="w-12 h-12" strokeWidth={3} />
                    </div>

                    <h3 className="text-3xl font-black text-slate-900 tracking-tight mb-2">Import thành công!</h3>
                    <p className="text-lg text-slate-500 font-bold mb-10">Đã cập nhật <span className="text-emerald-600">{result.success_rows}</span> hạng mục vào hệ thống.</p>

                    <div className="flex flex-col sm:flex-row gap-4 w-full max-w-sm">
                        <Button
                            variant="outline"
                            onClick={reset}
                            className="flex-1 h-14 rounded-2xl border-slate-200 text-slate-700 font-extrabold text-sm"
                        >
                            Quay lại Hub
                        </Button>
                        <Button
                            onClick={() => {
                                router.refresh()
                                if (onComplete) onComplete()
                            }}
                            className="flex-[1.5] h-14 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-black text-sm shadow-xl shadow-blue-100"
                        >
                            <Tractor className="w-5 h-5 mr-4" /> Làm mới hệ thống
                        </Button>
                    </div>

                    <div className="mt-12 flex items-center gap-2 p-4 bg-emerald-50 rounded-2xl text-emerald-600 border border-emerald-100 transition-all hover:scale-105">
                        <Info className="w-4 h-4" />
                        <span className="text-xs font-black uppercase tracking-widest">Dữ liệu đã được lưu trữ an toàn</span>
                    </div>
                </div>
            )}
            </>
            ) : (
                /* --- EXPORT HUB --- */
                <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-6 animate-in fade-in slide-in-from-right-8 duration-600">
                    {exportOptions.length > 0 ? exportOptions.map(opt => (
                        <div key={opt.id} className="group bg-white p-8 rounded-[40px] border border-slate-100 shadow-sm hover:shadow-2xl hover:shadow-slate-200/50 hover:-translate-y-1 transition-all flex items-start gap-6 relative overflow-hidden">
                            <div className={cn(
                                "absolute bottom-0 right-0 w-32 h-32 opacity-5 translate-x-8 translate-y-8 transition-transform group-hover:scale-125",
                                opt.color === 'blue' ? "text-blue-600" : opt.color === 'indigo' ? "text-indigo-600" : "text-emerald-600"
                            )}>
                                <opt.icon className="w-full h-full" />
                            </div>
                            
                            <div className={cn(
                                "w-16 h-16 rounded-[24px] flex items-center justify-center shrink-0 border",
                                opt.color === 'blue' ? "bg-blue-50 text-blue-600 border-blue-100" : 
                                opt.color === 'indigo' ? "bg-indigo-50 text-indigo-600 border-indigo-100" : 
                                "bg-emerald-50 text-emerald-600 border-emerald-100"
                            )}>
                                <opt.icon className="w-8 h-8" />
                            </div>
                            
                            <div className="flex-1 pr-4 z-10">
                                <h3 className="text-lg font-black text-slate-900 mb-2">{opt.label}</h3>
                                <p className="text-[10px] text-slate-400 font-bold leading-relaxed mb-6 opacity-80 uppercase tracking-tighter">Kết xuất dữ liệu định dạng .XLSX chuẩn mẫu báo cáo Vincons</p>
                                
                                <Button 
                                    onClick={() => exportData(opt.id)}
                                    className={cn(
                                        "h-10 rounded-xl px-6 font-black text-[10px] uppercase tracking-widest shadow-lg",
                                        opt.color === 'blue' ? "bg-blue-600 shadow-blue-100" : opt.color === 'indigo' ? "bg-indigo-600 shadow-indigo-100" : "bg-emerald-600 shadow-emerald-100"
                                    )}
                                >
                                    Khởi tạo Export <ArrowRight className="w-4 h-4 ml-2" />
                                </Button>
                            </div>
                        </div>
                    )) : (
                        <div className="col-span-2 flex flex-col items-center justify-center p-20 text-slate-300">
                            <Info className="w-12 h-12 mb-4 opacity-10" />
                            <p className="font-bold uppercase text-xs tracking-widest">Không có tùy chọn Export khả dụng cho phân vùng này</p>
                        </div>
                    )}
                </div>
            )}
        </div>
    )
}

