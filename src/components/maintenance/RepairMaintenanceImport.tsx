"use client"

import { useState } from "react"
import { Upload, CheckCircle, AlertTriangle, Loader2, FileSpreadsheet, History, Info, FileText, Wrench, Settings, Calendar } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Progress } from "@/components/ui/progress"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger } from "@/components/ui/dialog"

export function RepairMaintenanceImport({ type }: { type?: string }) {
    const [loading, setLoading] = useState(false)
    const [result, setResult] = useState<any>(null)
    const [error, setError] = useState<string | null>(null)
    const [dragActive, setDragActive] = useState(false)
    const [dateFormat, setDateFormat] = useState<'DDMMYYYY' | 'MMDDYYYY'>('DDMMYYYY')

    const handleFile = async (file: File) => {
        setLoading(true)
        setError(null)
        setResult(null)

        const formData = new FormData()
        formData.append("file", file)
        formData.append("dateFormat", dateFormat)

        try {
            const response = await fetch("/api/import/excel", {
                method: "POST",
                body: formData,
            })

            const data = await response.json()

            if (!response.ok) {
                throw new Error(data.message || "Lỗi khi xử lý file trên server")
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

    return (
        <Dialog>
            <DialogTrigger asChild>
                <Button variant="outline" className="bg-white hover:bg-slate-50 border-slate-200 text-slate-700 font-bold rounded-xl shadow-sm">
                    <FileSpreadsheet className="h-4 w-4 mr-2 text-emerald-600" />
                    <span>Import Excel</span>
                </Button>
            </DialogTrigger>
            <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto p-0 border-none shadow-2xl rounded-3xl">
                <Card className="w-full border-none shadow-none bg-white">
                    <DialogHeader className="text-center pb-2 pt-8 flex flex-col items-center">
                        <div className="mx-auto w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mb-4">
                            <FileSpreadsheet className="w-8 h-8 text-blue-600" />
                        </div>
                        <DialogTitle className="text-2xl font-bold bg-gradient-to-r from-blue-700 to-indigo-600 bg-clip-text text-transparent">
                            Import Sửa chữa & Bảo dưỡng
                        </DialogTitle>
                        <DialogDescription className="text-slate-500">
                            Cập nhật nhật ký sửa chữa, vật tư và bảo dưỡng định kỳ từ Excel chuyên dụng.
                        </DialogDescription>
                    </DialogHeader>
                    <CardContent className="space-y-6 pt-4 pb-8 px-8">
                        {/* Requirements Info */}
                        <div className="bg-amber-50/50 rounded-xl p-4 border border-amber-100 flex gap-3 text-sm text-amber-800">
                            <Info className="w-5 h-5 flex-shrink-0 mt-0.5 text-amber-600" />
                            <div className="space-y-2">
                                <p className="font-bold">Quy tắc bắt buộc:</p>
                                <ul className="list-disc ml-4 space-y-1 opacity-90">
                                    <li>File phải có 2 sheet: <strong className="text-blue-700">"Chi tiết sửa chữa"</strong> và <strong className="text-emerald-700">"Chi tiết bảo dưỡng"</strong>.</li>
                                    <li>Tên cột (Header) phải khớp tuyệt đối theo mẫu chuẩn của hệ thống.</li>
                                    <li>Dữ liệu được cập nhật theo Mã Tài Sản (Mã TS).</li>
                                </ul>
                            </div>
                        </div>

                        {/* Date Format Selection */}
                        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 bg-slate-50 rounded-xl border border-slate-100">
                            <div className="flex items-center gap-2 text-sm text-slate-600 font-medium">
                                <Settings className="w-4 h-4 text-slate-400" />
                                Định dạng ngày trong Excel:
                            </div>
                            <div className="flex gap-2">
                                <button
                                    onClick={() => setDateFormat('DDMMYYYY')}
                                    className={`px-3 py-1.5 text-xs font-bold rounded-lg border transition-all flex items-center gap-2 ${dateFormat === 'DDMMYYYY' ? 'bg-blue-600 text-white border-blue-600 shadow-sm' : 'bg-white text-slate-500 border-slate-200 hover:border-blue-300'}`}
                                >
                                    <Calendar className="w-3 h-3" /> DD/MM/YYYY (VN)
                                </button>
                                <button
                                    onClick={() => setDateFormat('MMDDYYYY')}
                                    className={`px-3 py-1.5 text-xs font-bold rounded-lg border transition-all flex items-center gap-2 ${dateFormat === 'MMDDYYYY' ? 'bg-blue-600 text-white border-blue-600 shadow-sm' : 'bg-white text-slate-500 border-slate-200 hover:border-blue-300'}`}
                                >
                                    <Calendar className="w-3 h-3" /> MM/DD/YYYY (US)
                                </button>
                            </div>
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
                                        <p className="text-blue-600 font-medium animate-pulse">Đang xử lý dữ liệu sửa chữa & bảo dưỡng...</p>
                                        <Progress value={undefined} className="h-1" />
                                    </div>
                                ) : (
                                    <>
                                        <Upload className={`w-12 h-12 mb-4 transition-transform group-hover:-translate-y-1 ${dragActive ? 'text-blue-500' : 'text-slate-400'}`} />
                                        <p className="text-lg font-medium text-slate-700">
                                            Kéo thả file .xlsx / .xlsm vào đây
                                        </p>
                                        <p className="text-sm text-slate-400 mt-1">
                                            hoặc <span className="text-blue-600 font-semibold underline decoration-2 underline-offset-4">chọn từ máy tính</span>
                                        </p>
                                        <div className="mt-4 flex gap-2">
                                            <Badge variant="secondary" className="bg-slate-200 text-slate-600 font-normal">.xlsx</Badge>
                                            <Badge variant="secondary" className="bg-slate-200 text-slate-600 font-normal">.xlsm</Badge>
                                        </div>
                                    </>
                                )}
                            </div>
                            <input
                                type="file"
                                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                                accept=".xlsx, .xlsm"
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
                                    <AlertTitle className="text-emerald-800 font-bold">Import Thành công!</AlertTitle>
                                    <AlertDescription className="text-emerald-700">
                                        <div className="grid grid-cols-2 gap-4 mt-3">
                                            <div className="bg-white/60 p-3 rounded-lg border border-emerald-100 flex items-center gap-3">
                                                <div className="p-2 bg-blue-100 text-blue-600 rounded-lg">
                                                    <FileText className="w-5 h-5" />
                                                </div>
                                                <div>
                                                    <p className="text-[10px] text-slate-500 uppercase font-bold">Tổng bản ghi</p>
                                                    <p className="text-xl font-bold text-slate-800">{result.total_rows}</p>
                                                </div>
                                            </div>
                                            <div className="bg-white/60 p-3 rounded-lg border border-emerald-100 flex items-center gap-3">
                                                <div className="p-2 bg-emerald-100 text-emerald-600 rounded-lg">
                                                    <Wrench className="w-5 h-5" />
                                                </div>
                                                <div>
                                                    <p className="text-[10px] text-emerald-600 uppercase font-bold">Thành công</p>
                                                    <p className="text-xl font-bold text-emerald-700">{result.success_rows}</p>
                                                </div>
                                            </div>
                                        </div>
                                    </AlertDescription>
                                </Alert>

                                {/* Warnings / Skipped Rows Section */}
                                {result.errors && result.errors.filter((e: any) => e.message.startsWith('Bỏ qua:')).length > 0 && (
                                    <div className="bg-amber-50 rounded-xl border border-amber-100 p-4 space-y-3">
                                        <div className="flex items-center gap-2 text-amber-800">
                                            <AlertTriangle className="h-5 w-5 text-amber-600" />
                                            <span className="font-bold">Dữ liệu bị bỏ qua ({result.errors.filter((e: any) => e.message.startsWith('Bỏ qua:')).length})</span>
                                        </div>
                                        <div className="max-h-32 overflow-y-auto text-sm space-y-1 pr-2">
                                            {result.errors.filter((e: any) => e.message.startsWith('Bỏ qua:')).map((err: any, idx: number) => (
                                                <div key={idx} className="flex gap-2 text-amber-700">
                                                    <span className="font-mono text-[10px] bg-amber-100 px-1.5 py-0.5 rounded shrink-0 h-fit mt-0.5">
                                                        {err.sheet} #{err.row}
                                                    </span>
                                                    <span>{err.message}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {/* Critical Errors Section */}
                                {result.errors && result.errors.filter((e: any) => !e.message.startsWith('Bỏ qua:')).length > 0 && (
                                    <div className="max-h-48 overflow-y-auto rounded-xl border border-red-100 bg-red-50 p-4 space-y-2">
                                        <p className="text-xs font-bold text-red-500 uppercase tracking-widest flex items-center gap-2">
                                            <AlertTriangle className="w-3 h-3" /> Lỗi Nghiêm Trọng (Sheet - Dòng)
                                        </p>
                                        {result.errors.filter((e: any) => !e.message.startsWith('Bỏ qua:')).map((err: any, idx: number) => (
                                            <div key={idx} className="text-sm text-slate-600 py-1 border-b border-red-100 last:border-0 flex gap-2">
                                                <span className="font-mono text-[10px] bg-red-100 px-1.5 rounded flex items-center font-bold text-red-700">
                                                    {err.sheet} (Dòng {err.row})
                                                </span>
                                                <span className="text-red-600 font-medium">{err.message}</span>
                                            </div>
                                        ))}
                                    </div>
                                )}

                                <div className="flex gap-3">
                                    <Button
                                        variant="outline"
                                        className="w-full h-12 border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-800 font-bold rounded-xl transition-all"
                                        onClick={() => setResult(null)}
                                    >
                                        Import file khác
                                    </Button>
                                </div>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </DialogContent>
        </Dialog>
    )
}
