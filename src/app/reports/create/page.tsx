"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
    ArrowLeft,
    FileText,
    Calendar,
    Truck,
    ChevronRight,
    Settings,
    Zap,
    Download,
    Eye,
    CheckCircle2,
    ShieldCheck
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue
} from "@/components/ui/select"
import { supabase } from "@/lib/supabaseClient"
import * as XLSX from "xlsx"

export default function CreateReportPage() {
    const router = useRouter()
    const [step, setStep] = useState(1)
    const [reportType, setReportType] = useState("")
    const [isGenerating, setIsGenerating] = useState(false)

    // Filter State
    const [startDate, setStartDate] = useState("")
    const [endDate, setEndDate] = useState("")
    const [selectedProject, setSelectedProject] = useState("all")
    const [selectedCategory, setSelectedCategory] = useState("Tất cả")

    const reportTypes = [
        {
            id: "daily",
            title: "Báo cáo Tổng hợp Tình trạng",
            description: "Tổng hợp tình trạng hoạt động và giờ máy hàng ngày của toàn bộ thiết bị.",
            icon: FileText,
            color: "text-blue-600",
            bg: "bg-blue-50",
            tab: "daily"
        },
        {
            id: "maintenance",
            title: "Báo cáo Kế hoạch Bảo dưỡng",
            description: "Danh sách thiết bị sắp đến hạn hoặc quá hạn bảo dưỡng định kỳ.",
            icon: Settings,
            color: "text-orange-600",
            bg: "bg-orange-50",
            tab: "schedule"
        },
        {
            id: "fuel",
            title: "Báo cáo Tiêu thụ Nhiên liệu",
            description: "Phân tích mức tiêu hao nhiên liệu và hiệu suất vận hành của xe máy.",
            icon: Zap,
            color: "text-yellow-600",
            bg: "bg-yellow-50",
            tab: "overview"
        },
        {
            id: "history",
            title: "Báo cáo Lịch sử Sửa chữa",
            description: "Chi tiết các hạng mục đã thay thế và chi phí sửa chữa trong giai đoạn.",
            icon: ShieldCheck,
            color: "text-emerald-600",
            bg: "bg-emerald-50",
            tab: "details"
        }
    ]

    const handleGenerate = () => {
        setIsGenerating(true)
        setTimeout(() => {
            setIsGenerating(false)
            setStep(3)
        }, 1500)
    }

    const handleViewOnline = () => {
        const typeInfo = reportTypes.find(t => t.id === reportType)
        if (typeInfo) {
            router.push(`/reports?tab=${typeInfo.tab}`)
        }
    }

    const handleDownload = async () => {
        try {
            setIsGenerating(true)

            // 1. Fetch data from Supabase
            let query = supabase.from('machines').select('*')

            if (selectedProject !== 'all') {
                query = query.eq('project_name', selectedProject)
            }

            if (selectedCategory !== 'Tất cả') {
                query = query.eq('category', selectedCategory)
            }

            const { data, error } = await query.limit(5000)

            if (error) throw error

            // 2. Format data for Excel
            const reportData = data.map(m => ({
                'Mã tài sản': m.code,
                'Tên thiết bị': m.name,
                'Loại': m.category,
                'Dự án': m.project_name || m.projects?.name || 'Văn phòng',
                'Trạng thái': m.status === 'active' ? 'Hoạt động' : (m.status === 'maintenance' ? 'Bảo dưỡng' : 'Dừng máy'),
                'Giờ hiện tại': m.current_hours,
                'Mốc bảo dưỡng kế tiếp': m.odo_gio_bd_ke_tiep || m.next_maintenance_hours || '-',
                'Ghi chú': m.description || ''
            }))

            // 3. Create Workbook
            const wb = XLSX.utils.book_new()
            const ws = XLSX.utils.json_to_sheet(reportData)

            // Add Styles (basic)
            const wscols = [
                { wch: 15 }, { wch: 30 }, { wch: 15 }, { wch: 25 },
                { wch: 15 }, { wch: 15 }, { wch: 25 }, { wch: 40 }
            ]
            ws['!cols'] = wscols

            XLSX.utils.book_append_sheet(wb, ws, "Báo cáo")

            // 4. Trigger Download
            const fileName = `Bao_cao_${reportType}_${new Date().toISOString().split('T')[0]}.xlsx`
            XLSX.writeFile(wb, fileName)

        } catch (err) {
            console.error("Lỗi xuất báo cáo:", err)
            alert("Không thể tạo file báo cáo. Vui lòng thử lại sau.")
        } finally {
            setIsGenerating(false)
        }
    }

    return (
        <div className="min-h-screen bg-slate-50/50 pb-20 p-4 md:p-8">
            <div className="max-w-4xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
                {/* Header */}
                <div className="flex flex-col gap-2">
                    <Link href="/reports" className="flex items-center gap-2 text-sm text-slate-500 hover:text-slate-900 transition-colors w-fit">
                        <ArrowLeft className="h-4 w-4" />
                        <span>Quay lại Trung tâm Báo cáo</span>
                    </Link>
                    <div className="flex justify-between items-center">
                        <h1 className="text-3xl font-bold text-slate-900">Tạo Báo Cáo Tùy Chỉnh</h1>
                        <div className="flex items-center gap-2">
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${step >= 1 ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-500'}`}>1</div>
                            <div className={`h-1 w-8 rounded-full ${step >= 2 ? 'bg-blue-600' : 'bg-slate-200'}`}></div>
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${step >= 2 ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-500'}`}>2</div>
                            <div className={`h-1 w-8 rounded-full ${step >= 3 ? 'bg-blue-600' : 'bg-slate-200'}`}></div>
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${step >= 3 ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-500'}`}>3</div>
                        </div>
                    </div>
                </div>

                {/* Step 1: Chọn loại báo cáo */}
                {step === 1 && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-in fade-in zoom-in-95 duration-500">
                        {reportTypes.map((type) => (
                            <Card
                                key={type.id}
                                className={`cursor-pointer transition-all hover:shadow-xl group border-2 ${reportType === type.id ? 'border-blue-500 bg-blue-50/30' : 'border-transparent hover:border-slate-200'}`}
                                onClick={() => {
                                    setReportType(type.id)
                                    setStep(2)
                                }}
                            >
                                <CardContent className="p-6 flex gap-4">
                                    <div className={`h-12 w-12 rounded-xl ${type.bg} ${type.color} flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform`}>
                                        <type.icon className="h-6 w-6" />
                                    </div>
                                    <div className="space-y-1">
                                        <h3 className="font-bold text-slate-900 group-hover:text-blue-600 transition-colors">{type.title}</h3>
                                        <p className="text-sm text-slate-500 leading-relaxed">{type.description}</p>
                                    </div>
                                    <ChevronRight className="h-5 w-5 text-slate-300 ml-auto self-center group-hover:text-blue-500 transition-colors" />
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                )}

                {/* Step 2: Cấu hình báo cáo */}
                {step === 2 && (
                    <Card className="border-none shadow-2xl rounded-3xl overflow-hidden glassmorphism animate-in fade-in slide-in-from-right-8 duration-500">
                        <CardHeader className="bg-slate-900 text-white p-8">
                            <CardTitle className="text-2xl flex items-center gap-3">
                                <Settings className="h-6 w-6 text-blue-400" />
                                Cấu hình báo cáo {reportTypes.find(t => t.id === reportType)?.title}
                            </CardTitle>
                            <CardDescription className="text-slate-400">
                                Thiết lập các thông số lọc để tạo dữ liệu chính xác nhất.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="p-8 space-y-8">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                <div className="space-y-4">
                                    <Label className="text-slate-700 font-bold flex items-center gap-2">
                                        <Calendar className="h-4 w-4" /> Khoảng thời gian
                                    </Label>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <span className="text-xs text-slate-500 uppercase font-medium">Từ ngày</span>
                                            <Input
                                                type="date"
                                                value={startDate}
                                                onChange={(e) => setStartDate(e.target.value)}
                                                className="rounded-xl border-slate-200 focus:ring-blue-500"
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <span className="text-xs text-slate-500 uppercase font-medium">Đến ngày</span>
                                            <Input
                                                type="date"
                                                value={endDate}
                                                onChange={(e) => setEndDate(e.target.value)}
                                                className="rounded-xl border-slate-200 focus:ring-blue-500"
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div className="space-y-4">
                                    <Label className="text-slate-700 font-bold flex items-center gap-2">
                                        📁 Lọc theo Dự án
                                    </Label>
                                    <Select value={selectedProject} onValueChange={setSelectedProject}>
                                        <SelectTrigger className="rounded-xl h-11 border-slate-200">
                                            <SelectValue placeholder="Tất cả dự án" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">Tất cả dự án</SelectItem>
                                            <SelectItem value="Cam Lâm - Vĩnh Hảo">Dự án Cam Lâm - Vĩnh Hảo</SelectItem>
                                            <SelectItem value="Diễn Châu - Bãi Vọt">Dự án Diễn Châu - Bãi Vọt</SelectItem>
                                            <SelectItem value="Vành đai 4">Dự án Vành đai 4 - Hà Nội</SelectItem>
                                            <SelectItem value="Văn phòng">Văn phòng / Khác</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>

                            <div className="space-y-4">
                                <Label className="text-slate-700 font-bold flex items-center gap-2">
                                    <Truck className="h-4 w-4" /> Loại thiết bị
                                </Label>
                                <div className="flex flex-wrap gap-2">
                                    {["Tất cả", "Máy xúc", "Máy ủi", "Xe ben", "Xe lu", "Máy san"].map((cat) => (
                                        <button
                                            key={cat}
                                            onClick={() => setSelectedCategory(cat)}
                                            className={`px-4 py-2 rounded-full border transition-all active:scale-95 text-sm font-medium ${selectedCategory === cat ? 'bg-blue-600 border-blue-600 text-white shadow-md' : 'border-slate-200 hover:bg-blue-50 hover:border-blue-200 hover:text-blue-600'}`}
                                        >
                                            {cat}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="pt-6 flex justify-end gap-3 border-t border-slate-100">
                                <Button variant="outline" onClick={() => setStep(1)} className="rounded-xl h-11 px-8">Quay lại</Button>
                                <Button
                                    onClick={handleGenerate}
                                    disabled={isGenerating}
                                    className="bg-blue-600 hover:bg-blue-700 rounded-xl h-11 px-10 shadow-lg shadow-blue-200"
                                >
                                    {isGenerating ? "Đang xử lý dữ liệu..." : "Tạo Báo Cáo"}
                                </Button>
                            </div>
                        </CardContent>
                    </Card>
                )}

                {/* Step 3: Kết quả & Tải về */}
                {step === 3 && (
                    <div className="space-y-6 animate-in zoom-in-95 duration-700">
                        <div className="bg-emerald-50 border border-emerald-100 p-8 rounded-[2rem] text-center space-y-4 shadow-sm relative overflow-hidden">
                            <div className="absolute top-0 right-0 p-4 opacity-10">
                                <CheckCircle2 className="h-32 w-32 text-emerald-600" />
                            </div>
                            <div className="h-20 w-20 bg-emerald-500 rounded-full flex items-center justify-center mx-auto text-white shadow-lg animate-bounce">
                                <CheckCircle2 className="h-10 w-10" />
                            </div>
                            <h2 className="text-2xl font-bold text-emerald-900">Báo cáo đã sẵn sàng!</h2>
                            <p className="text-emerald-700 max-w-md mx-auto">Hệ thống đã phân tích thành công các bản ghi dữ liệu cho yêu cầu của bạn.</p>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <Card className="rounded-2xl border-slate-100 shadow-sm hover:shadow-md transition-shadow">
                                <CardContent className="p-6 flex items-center gap-5">
                                    <div className="h-14 w-14 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center">
                                        <Eye className="h-7 w-7" />
                                    </div>
                                    <div className="flex-1">
                                        <h4 className="font-bold text-slate-900">Xem trực tuyến</h4>
                                        <p className="text-sm text-slate-500 text-ellipsis overflow-hidden">Hiển thị dữ liệu dạng biểu đồ tương tác.</p>
                                    </div>
                                    <Button onClick={handleViewOnline} size="sm" variant="outline" className="rounded-lg border-blue-200 text-blue-600 hover:bg-blue-50">Mở</Button>
                                </CardContent>
                            </Card>

                            <Card className="rounded-2xl border-slate-100 shadow-sm hover:shadow-md transition-shadow">
                                <CardContent className="p-6 flex items-center gap-5">
                                    <div className="h-14 w-14 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center">
                                        <Download className="h-7 w-7" />
                                    </div>
                                    <div className="flex-1">
                                        <h4 className="font-bold text-slate-900">Tải về (PDF/Excel)</h4>
                                        <p className="text-sm text-slate-500">Lưu trữ hoặc gửi qua Zalo/Email.</p>
                                    </div>
                                    <Button onClick={handleDownload} disabled={isGenerating} size="sm" variant="outline" className="rounded-lg border-emerald-200 text-emerald-600 hover:bg-emerald-50">
                                        {isGenerating ? "..." : "Tải"}
                                    </Button>
                                </CardContent>
                            </Card>
                        </div>

                        <div className="flex justify-center pt-8">
                            <Button variant="link" onClick={() => setStep(1)} className="text-slate-500">
                                Tạo báo cáo khác
                            </Button>
                        </div>
                    </div>
                )}
            </div>

            <style jsx>{`
                .glassmorphism {
                    background: rgba(255, 255, 255, 0.8);
                    backdrop-filter: blur(12px);
                    -webkit-backdrop-filter: blur(12px);
                    border: 1px solid rgba(255, 255, 255, 0.3);
                }
            `}</style>
        </div>
    )
}
