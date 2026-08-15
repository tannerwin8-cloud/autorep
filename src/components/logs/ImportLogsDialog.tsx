"use client"

import { useState, useRef } from "react"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { FileUp, Loader2, AlertCircle, CheckCircle2, Download } from "lucide-react"
import { db } from "@/lib/firebaseClient"
import { collection, addDoc, updateDoc, doc, getDocs, query, where, serverTimestamp } from "firebase/firestore"
import { useRouter } from "next/navigation"
import * as XLSX from 'xlsx'
import { Machine } from "@/types"

interface ImportLogsDialogProps {
    open: boolean
    onOpenChange: (open: boolean) => void
    machines: Machine[]
    onSuccess?: () => void
}

export function ImportLogsDialog({ open, onOpenChange, machines, onSuccess }: ImportLogsDialogProps) {
    const [loading, setLoading] = useState(false)
    const [importDate, setImportDate] = useState(new Date().toISOString().split('T')[0])
    const [previewData, setPreviewData] = useState<any[]>([])
    const [error, setError] = useState<string | null>(null)
    const [status, setStatus] = useState<{ total: number, success: number, skipped: number, failed: number } | null>(null)
    const fileInputRef = useRef<HTMLInputElement>(null)
    const router = useRouter()

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (!file) return

        setError(null)
        setStatus(null)
        const reader = new FileReader()
        reader.onload = (evt) => {
            try {
                const bstr = evt.target?.result
                const wb = XLSX.read(bstr, { type: 'binary' })
                const wsname = wb.SheetNames[0]
                const ws = wb.Sheets[wsname]
                const data = XLSX.utils.sheet_to_json(ws)

                if (data.length === 0) {
                    setError("File Excel không có dữ liệu.")
                    return
                }

                const firstRow: any = data[0]
                const columns = Object.keys(firstRow)
                const required = ["Mã tài sản", "Giờ máy", "Số KM"]
                const missing = required.filter(col => !columns.includes(col))

                if (missing.length > 0) {
                    setError(`Thiếu các cột bắt buộc: ${missing.join(", ")}`)
                    return
                }

                setPreviewData(data)
            } catch (err) {
                console.error(err)
                setError("Lỗi khi đọc file Excel. Vui lòng kiểm tra định dạng.")
            }
        }
        reader.readAsBinaryString(file)
    }

    const handleImport = async () => {
        if (!db || previewData.length === 0) return
        setLoading(true)
        setError(null)

        let successCount = 0
        let failedCount = 0
        let skippedCount = 0

        try {
            for (const row of previewData) {
                const machineCode = String(row["Mã tài sản"] || "").trim()
                const hexHours = parseFloat(row["Giờ máy"]) || 0
                const hexKm = parseFloat(row["Số KM"]) || 0

                if (!machineCode) {
                    failedCount++
                    continue
                }

                const machine = machines.find(m => m.code === machineCode)
                if (!machine) {
                    console.warn(`Machine not found: ${machineCode}`)
                    failedCount++
                    continue
                }

                const hoursAdded = Math.max(0, hexHours - (machine.current_hours || 0))

                try {
                    // Check duplicate for same machine and date
                    const logsRef = collection(db, 'daily_logs')
                    const q = query(logsRef, where('machine_id', '==', machine.id), where('date', '==', importDate))
                    const existingSnap = await getDocs(q)
                    
                    if (!existingSnap.empty) {
                        skippedCount++
                        continue
                    }

                    // 1. Insert into daily_logs
                    await addDoc(logsRef, {
                        machine_id: machine.id,
                        machine_code: machine.code,
                        date: importDate,
                        hours_added: hoursAdded,
                        odo_km: hexKm,
                        notes: "Import hàng loạt từ Excel",
                        created_at: serverTimestamp(),
                        updated_at: serverTimestamp()
                    })

                    // 2. Update machine hours and KM
                    const machineRef = doc(db, 'machines', machine.id)
                    await updateDoc(machineRef, {
                        current_hours: hexHours,
                        current_km: hexKm,
                        updated_at: serverTimestamp()
                    })

                    successCount++
                } catch (err) {
                    console.error(`Error importing ${machineCode}:`, err)
                    failedCount++
                }
            }

            setStatus({
                total: previewData.length,
                success: successCount,
                skipped: skippedCount,
                failed: failedCount
            })

            if (successCount > 0) {
                if (onSuccess) onSuccess()
                router.refresh()
            }
        } catch (err: any) {
            setError(`Lỗi hệ thống: ${err.message}`)
        } finally {
            setLoading(false)
        }
    }

    const downloadTemplate = () => {
        const data = [
            { "Mã tài sản": "XE-001", "Giờ máy": 1200.5, "Số KM": 5500 },
            { "Mã tài sản": "XE-002", "Giờ máy": 850, "Số KM": 3200 }
        ]
        const ws = XLSX.utils.json_to_sheet(data)
        const wb = XLSX.utils.book_new()
        XLSX.utils.book_append_sheet(wb, ws, "Template")
        XLSX.writeFile(wb, "Template_Import_NhatTrinh.xlsx")
    }

    return (
        <Dialog open={open} onOpenChange={(val) => {
            if (!loading) {
                onOpenChange(val)
                if (!val) {
                    setPreviewData([])
                    setError(null)
                    setStatus(null)
                }
            }
        }}>
            <DialogContent className="sm:max-w-[500px]">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <FileUp className="h-5 w-5 text-blue-600" />
                        Import Nhật Trình Hàng Loạt
                    </DialogTitle>
                    <DialogDescription>
                        Tải lên file Excel để cập nhật giờ máy và số KM cho nhiều thiết bị cùng lúc.
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-6 py-4">
                    <div className="space-y-2">
                        <Label htmlFor="import-date">Ngày ghi nhận</Label>
                        <Input
                            id="import-date"
                            type="date"
                            value={importDate}
                            onChange={(e) => setImportDate(e.target.value)}
                        />
                    </div>

                    {!status && (
                        <div className="space-y-4">
                            <div
                                onClick={() => fileInputRef.current?.click()}
                                className="group border-2 border-dashed border-slate-200 rounded-2xl p-8 flex flex-col items-center justify-center gap-3 hover:border-blue-400 hover:bg-blue-50 transition-all cursor-pointer"
                            >
                                <div className="h-12 w-12 rounded-full bg-slate-100 flex items-center justify-center group-hover:bg-blue-100 transition-colors">
                                    <FileUp className="h-6 w-6 text-slate-400 group-hover:text-blue-600" />
                                </div>
                                <div className="text-center">
                                    <p className="text-sm font-bold text-slate-700">Nhấn để chọn file Excel</p>
                                    <p className="text-xs text-slate-400 mt-1">Hỗ trợ .xlsx, .xls</p>
                                </div>
                                <input
                                    type="file"
                                    ref={fileInputRef}
                                    className="hidden"
                                    accept=".xlsx, .xls"
                                    onChange={handleFileChange}
                                />
                            </div>

                            {previewData.length > 0 && !error && (
                                <div className="bg-blue-50 border border-blue-100 rounded-xl p-3 flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <CheckCircle2 className="h-4 w-4 text-blue-600" />
                                        <span className="text-sm font-medium text-blue-700">Đã nhận {previewData.length} dòng dữ liệu</span>
                                    </div>
                                    <Button variant="ghost" size="sm" onClick={() => setPreviewData([])} className="text-blue-600 hover:bg-blue-100">Thay đổi</Button>
                                </div>
                            )}

                            <div className="flex justify-between items-center bg-slate-50 p-4 rounded-xl border border-slate-100">
                                <div>
                                    <p className="text-xs font-bold text-slate-500 uppercase">Cấu trúc yêu cầu:</p>
                                    <p className="text-[10px] text-slate-400 mt-1">Mã tài sản | Giờ máy | Số KM</p>
                                </div>
                                <Button variant="outline" size="sm" onClick={downloadTemplate} className="h-8 gap-2 border-slate-200 text-slate-600">
                                    <Download className="h-3.5 w-3.5" /> Template
                                </Button>
                            </div>
                        </div>
                    )}

                    {error && (
                        <div className="bg-red-50 border border-red-100 rounded-xl p-4 flex gap-3">
                            <AlertCircle className="h-5 w-5 text-red-500 shrink-0" />
                            <p className="text-sm text-red-700">{error}</p>
                        </div>
                    )}

                    {status && (
                        <div className="bg-slate-50 rounded-2xl p-6 text-center space-y-6 border border-slate-100 shadow-inner">
                            <div className="space-y-2">
                                <div className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-green-100 text-green-600 shadow-sm border-2 border-white">
                                    <CheckCircle2 className="h-8 w-8" />
                                </div>
                                <h3 className="text-xl font-bold text-slate-900 tracking-tight">Hoàn tất xử lý</h3>
                                <p className="text-sm text-slate-500 font-medium">Kết quả đối soát dữ liệu Nhật trình:</p>
                            </div>

                            <div className="grid grid-cols-3 gap-3">
                                <div className="bg-white p-4 rounded-2xl border shadow-sm flex flex-col items-center">
                                    <div className="h-2 w-full bg-green-500 rounded-full mb-3 opacity-20"></div>
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Cập nhật</p>
                                    <p className="text-2xl font-black text-green-600 mt-1">{status.success}</p>
                                </div>
                                <div className="bg-white p-4 rounded-2xl border shadow-sm flex flex-col items-center">
                                    <div className="h-2 w-full bg-amber-500 rounded-full mb-3 opacity-20"></div>
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Bỏ qua</p>
                                    <p className="text-2xl font-black text-amber-600 mt-1">{status.skipped}</p>
                                </div>
                                <div className="bg-white p-4 rounded-2xl border shadow-sm flex flex-col items-center">
                                    <div className="h-2 w-full bg-red-500 rounded-full mb-3 opacity-20"></div>
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Lỗi</p>
                                    <p className="text-2xl font-black text-red-500 mt-1">{status.failed}</p>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                <DialogFooter>
                    {!status ? (
                        <>
                            <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={loading}>Hủy</Button>
                            <Button
                                onClick={handleImport}
                                disabled={loading || previewData.length === 0 || !!error}
                                className="bg-blue-600 hover:bg-blue-700 min-w-[120px]"
                            >
                                {loading ? (
                                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                                ) : (
                                    <FileUp className="h-4 w-4 mr-2" />
                                )}
                                Bắt đầu Import
                            </Button>
                        </>
                    ) : (
                        <Button onClick={() => onOpenChange(false)} className="w-full">Đóng</Button>
                    )}
                </DialogFooter>
            </DialogContent>
        </Dialog>
    )
}
