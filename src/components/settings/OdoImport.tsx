"use client"

import { useState } from "react"
import { Upload, CheckCircle, AlertTriangle, Loader2, FileSpreadsheet, History, Info, FileDown } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Progress } from "@/components/ui/progress"
import { Badge } from "@/components/ui/badge"
import * as XLSX from 'xlsx'

export function OdoImport() {
    const [loading, setLoading] = useState(false)
    const [result, setResult] = useState<any>(null)
    const [error, setError] = useState<string | null>(null)
    const [dragActive, setDragActive] = useState(false)

    const handleFile = async (file: File) => {
        setLoading(true)
        setError(null)
        setResult(null)

        const formData = new FormData()
        formData.append("file", file)

        try {
            const response = await fetch("/api/import/odo", {
                method: "POST",
                body: formData,
            })

            const data = await response.json()

            if (!response.ok) {
                throw new Error(data.error || "Lỗi khi xử lý file trên server")
            }

            setResult(data)
        } catch (err: any) {
            console.error("Import error:", err)
            setError(err.message || "Không thể xử lý file Excel.")
        } finally {
            setLoading(false)
        }
    }

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (file) handleFile(file)
    }

    const handleDrag = (e: React.DragEvent) => {
        e.preventDefault()
        e.stopPropagation()
        if (e.type === "dragenter" || e.type === "dragover") {
            setDragActive(true)
        } else if (e.type === "dragleave") {
            setDragActive(false)
        }
    }

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault()
        e.stopPropagation()
        setDragActive(false)
        const file = e.dataTransfer.files?.[0]
        if (file) handleFile(file)
    }

    const handleDownloadTemplate = () => {
        const headers = [
            "Trạng thái Sử dụng", "Mã TS", "Dự Án hiện tại", "Bộ phận sử dụng",
            "Ngày cập nhật", "ODO km cập nhật", "ODO Giờ cập nhật"
        ]
        const sample = [
            "Đang hoạt động", "4C0001", "Vinhomes Cổ Loa", "Đội thi công số 1",
            "2024-01-01", 5000, 1000
        ]

        const ws = XLSX.utils.aoa_to_sheet([
            ["Mẫu Import ODO (Dòng tiêu đề - Hệ thống sẽ bỏ qua dòng này)"],
            headers,
            sample
        ])

        // Auto-width columns
        const wscols = headers.map(h => ({ wch: h.length + 5 }));
        ws['!cols'] = wscols;

        const wb = XLSX.utils.book_new()
        XLSX.utils.book_append_sheet(wb, ws, "Template")
        XLSX.writeFile(wb, "Mau_Import_ODO.xlsx")
    }

    return (
        <Card className="w-full max-w-2xl mx-auto border-none shadow-xl bg-white/50 backdrop-blur-sm">
            <CardHeader className="text-center pb-2">
                <div className="mx-auto w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mb-4">
                    <FileSpreadsheet className="w-8 h-8 text-blue-600" />
                </div>
                <CardTitle className="text-2xl font-bold bg-gradient-to-r from-blue-700 to-indigo-600 bg-clip-text text-transparent">
                    Import ODO & Bảo dưỡng
                </CardTitle>
                <CardDescription className="text-slate-500">
                    Cập nhật số giờ hoạt động và tình trạng kỹ thuật MMTB hàng loạt từ file Excel.
                </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6 pt-4">
                {/* Rules Info */}
                <div className="bg-blue-50/50 rounded-xl p-4 border border-blue-100 flex flex-col sm:flex-row gap-3 justify-between items-start sm:items-center">
                    <div className="flex gap-3 text-sm text-blue-700">
                        <Info className="w-5 h-5 flex-shrink-0 mt-0.5" />
                        <ul className="list-disc ml-4 space-y-1">
                            <li>Bỏ qua dòng 1, Header chuẩn ở <strong>dòng 2</strong>.</li>
                            <li>Dữ liệu bắt đầu từ <strong>dòng 3</strong>.</li>
                            <li>Chỉ cập nhật nếu <strong>Ngày cập nhật</strong> mới hơn dữ liệu cũ.</li>
                        </ul>
                    </div>
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={handleDownloadTemplate}
                        className="text-blue-600 border-blue-200 hover:bg-blue-100 hover:text-blue-700 gap-2 shrink-0 bg-white"
                    >
                        <FileDown className="w-4 h-4" />
                        Tải biểu mẫu
                    </Button>
                </div>

                {/* Dropzone */}
                <div
                    className={`relative group flex flex-col items-center justify-center w-full h-56 border-2 border-dashed rounded-2xl transition-all duration-300
                        ${dragActive ? 'border-blue-500 bg-blue-50/50' : 'border-slate-200 bg-slate-50/30 hover:bg-slate-50/80 hover:border-blue-300'}`}
                    onDragEnter={handleDrag}
                    onDragLeave={handleDrag}
                    onDragOver={handleDrag}
                    onDrop={handleDrop}
                >
                    <div className="flex flex-col items-center justify-center text-center px-4">
                        {loading ? (
                            <div className="space-y-4 w-full px-12">
                                <Loader2 className="w-12 h-12 text-blue-500 animate-spin mx-auto" />
                                <p className="text-blue-600 font-medium animate-pulse">Đang phân tích dữ liệu & Tính toán ODO...</p>
                                <Progress value={undefined} className="h-1" />
                            </div>
                        ) : (
                            <>
                                <Upload className={`w-12 h-12 mb-4 transition-transform group-hover:-translate-y-1 ${dragActive ? 'text-blue-500' : 'text-slate-400'}`} />
                                <p className="text-lg font-medium text-slate-700">
                                    Thả file Excel vào đây
                                </p>
                                <p className="text-sm text-slate-400 mt-1">
                                    hoặc <span className="text-blue-600 font-semibold underline decoration-2 underline-offset-4">chọn từ máy tính</span>
                                </p>
                                <div className="mt-4 flex gap-2">
                                    <Badge variant="secondary" className="bg-slate-200 text-slate-600 font-normal">.xlsx</Badge>
                                    <Badge variant="secondary" className="bg-slate-200 text-slate-600 font-normal">.xls</Badge>
                                </div>
                            </>
                        )}
                    </div>
                    <input
                        type="file"
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                        accept=".xlsx, .xls"
                        onChange={handleChange}
                        disabled={loading}
                    />
                </div>

                {/* Status Messages */}
                {error && (
                    <Alert variant="destructive" className="rounded-xl border-red-100 bg-red-50">
                        <AlertTriangle className="h-5 w-5" />
                        <AlertTitle>Lỗi Import</AlertTitle>
                        <AlertDescription>{error}</AlertDescription>
                    </Alert>
                )}

                {result && (
                    <div className="space-y-4 animate-in fade-in slide-in-from-top-2 duration-500">
                        <Alert className="border-emerald-200 bg-emerald-50 rounded-xl">
                            <CheckCircle className="h-5 w-5 text-emerald-600" />
                            <AlertTitle className="text-emerald-800 font-bold">Hoàn tất xử lý!</AlertTitle>
                            <AlertDescription className="text-emerald-700">
                                <div className="grid grid-cols-3 gap-4 mt-3">
                                    <div className="bg-white/60 p-3 rounded-lg border border-emerald-100">
                                        <p className="text-xs text-slate-500 uppercase tracking-wider font-semibold">Tổng số</p>
                                        <p className="text-xl font-bold text-slate-800">{result.total_rows}</p>
                                    </div>
                                    <div className="bg-white/60 p-3 rounded-lg border border-emerald-100">
                                        <p className="text-xs text-emerald-600 uppercase tracking-wider font-semibold">Thành công</p>
                                        <p className="text-xl font-bold text-emerald-600">{result.success_rows}</p>
                                    </div>
                                    <div className="bg-white/60 p-3 rounded-lg border border-emerald-100">
                                        <p className="text-xs text-red-500 uppercase tracking-wider font-semibold">Lỗi/Bỏ qua</p>
                                        <p className="text-xl font-bold text-red-500">{result.failed_rows}</p>
                                    </div>
                                </div>
                            </AlertDescription>
                        </Alert>

                        {result.errors && result.errors.length > 0 && (
                            <div className="max-h-48 overflow-y-auto rounded-xl border border-slate-100 bg-slate-50/50 p-4 space-y-2">
                                <p className="text-xs font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2">
                                    <History className="w-3 h-3" /> Chi tiết lỗi / Skip
                                </p>
                                {result.errors.map((err: any, idx: number) => (
                                    <div key={idx} className="text-sm text-slate-600 py-1 border-b border-slate-200/50 last:border-0 flex gap-2">
                                        <span className="font-mono text-xs bg-slate-200 px-1.5 rounded">Dòng {err.row}</span>
                                        <span>{err.message}</span>
                                    </div>
                                ))}
                            </div>
                        )}

                        <Button
                            className="w-full h-12 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold rounded-xl shadow-lg transition-all"
                            onClick={() => setResult(null)}
                        >
                            Tiếp tục Import file khác
                        </Button>
                    </div>
                )}
            </CardContent>
        </Card>
    )
}
