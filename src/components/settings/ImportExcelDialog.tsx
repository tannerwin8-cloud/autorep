"use client"

import { useState } from "react"
import { Upload, FileSpreadsheet, Download, Layers } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog"
import { UniversalImport } from "./UniversalImport"
import * as XLSX from "xlsx"

interface ImportExcelDialogProps {
    type: 'machines' | 'repairs' | 'maintenance' | 'logs'
    trigger?: React.ReactNode
}

const TYPE_META: Record<string, { label: string; color: string; bgClass: string; iconColor: string }> = {
    machines: {
        label: "Máy móc & Thiết bị",
        color: "blue",
        bgClass: "from-blue-600 to-blue-700",
        iconColor: "text-blue-500",
    },
    repairs: {
        label: "Nhật ký Sửa chữa",
        color: "orange",
        bgClass: "from-orange-500 to-orange-600",
        iconColor: "text-orange-500",
    },
    maintenance: {
        label: "Nhật ký Bảo dưỡng",
        color: "emerald",
        bgClass: "from-emerald-600 to-emerald-700",
        iconColor: "text-emerald-500",
    },
    logs: {
        label: "Nhật trình hàng ngày",
        color: "violet",
        bgClass: "from-violet-600 to-violet-700",
        iconColor: "text-violet-500",
    },
}

const TEMPLATES: Record<string, { headers: string[]; example: Record<string, any>; fileName: string }> = {
    machines: {
        headers: [
            "Mã TS", "Tên thiết bị", "Nhóm thiết bị", "Loại máy", "Model",
            "Biển số", "Số khung", "Số máy",
            "Khối thi công", "Bộ phận quản lý", "BCH sử dụng",
            "Hãng sản xuất", "NCC",
            "ODO Giờ hiện tại", "ODO Km hiện tại",
            "Định mức bảo dưỡng (giờ)",
            "ODO Giờ thực hiện BD", "ODO Giờ BD kế tiếp",
            "Ngày thực hiện BD",
            "Số hợp đồng", "Ngày mua", "Tình trạng", "Ngày cập nhật"
        ],
        example: {
            "Mã TS": "XE-001", "Tên thiết bị": "Máy xúc Hitachi ZX200",
            "Nhóm thiết bị": "Máy xúc", "Loại máy": "Máy xúc đào",
            "Model": "ZX200-5G", "Biển số": "29C-12345",
            "Số khung": "SK-ABC123", "Số máy": "SM-XYZ789",
            "Khối thi công": "DA-Tuyen-Quang", "Bộ phận quản lý": "Cổ Loa",
            "BCH sử dụng": "BCH 01", "Hãng sản xuất": "Hitachi",
            "NCC": "Công ty Vincons", "ODO Giờ hiện tại": 1500,
            "ODO Km hiện tại": 12000, "Định mức bảo dưỡng (giờ)": 500,
            "ODO Giờ thực hiện BD": 1200, "ODO Giờ BD kế tiếp": 1700,
            "Ngày thực hiện BD": "01/03/2025",
            "Số hợp đồng": "HĐ-2024-001", "Ngày mua": "15/01/2023",
            "Tình trạng": "Hoạt động", "Ngày cập nhật": "15/05/2025"
        },
        fileName: "Mau_Danh_Sach_Thiet_Bi.xlsx"
    },
    repairs: {
        headers: [
            "Mã TS", "Ngày nhận báo hỏng", "Giờ máy", "Số Km",
            "Tình trạng hỏng", "Nguyên nhân", "Mức độ hỏng",
            "Nội dung SC/BĐ", "Tên VT", "Mã VT", "ĐVT", "SL",
            "Trả cũ", "Tổ SC", "Phòng/Bộ phận quản lý", "Ngày ra xưởng"
        ],
        example: {
            "Mã TS": "XE-001", "Ngày nhận báo hỏng": "01/04/2025",
            "Giờ máy": 1500, "Số Km": 12000,
            "Tình trạng hỏng": "Hỏng bơm thủy lực",
            "Nguyên nhân": "Mòn tự nhiên", "Mức độ hỏng": "Nặng",
            "Nội dung SC/BĐ": "Thay thế bơm mới",
            "Tên VT": "Bơm thủy lực", "Mã VT": "P-HYD-001",
            "ĐVT": "Cái", "SL": 1, "Trả cũ": "Có",
            "Tổ SC": "Tổ 1", "Phòng/Bộ phận quản lý": "Cổ Loa",
            "Ngày ra xưởng": "03/04/2025"
        },
        fileName: "Mau_Nhat_Ky_Sua_Chua.xlsx"
    },
    maintenance: {
        headers: [
            "Mã TS", "Ngày BD", "Giờ máy BD", "Mức bảo dưỡng",
            "Tên vật tư", "Mã vật tư", "Số lượng VT BD", "Đơn vị tính",
            "Nội dung SC/BĐ", "Thợ bảo dưỡng", "Phòng/Bộ phận quản lý"
        ],
        example: {
            "Mã TS": "XE-001", "Ngày BD": "10/04/2025",
            "Giờ máy BD": 1700, "Mức bảo dưỡng": 500,
            "Tên vật tư": "Dầu nhớt động cơ",
            "Mã vật tư": "OIL-15W40", "Số lượng VT BD": 20,
            "Đơn vị tính": "Lít",
            "Nội dung SC/BĐ": "Thay dầu động cơ định kỳ 500 giờ",
            "Thợ bảo dưỡng": "Nguyễn Văn A",
            "Phòng/Bộ phận quản lý": "Cổ Loa"
        },
        fileName: "Mau_Nhat_Ky_Bao_Duong.xlsx"
    },
    logs: {
        headers: [
            "Mã TS", "Ngày", "Giờ hoạt động", "Nhiên liệu (lít)",
            "Số Km", "Công việc thực hiện", "Ghi chú"
        ],
        example: {
            "Mã TS": "XE-001", "Ngày": "15/05/2025",
            "Giờ hoạt động": 8, "Nhiên liệu (lít)": 55,
            "Số Km": 12150, "Công việc thực hiện": "Đào móng tầng B1",
            "Ghi chú": "Hoạt động bình thường"
        },
        fileName: "Mau_Nhat_Trinh_Hang_Ngay.xlsx"
    }
}

export function ImportExcelDialog({ type, trigger }: ImportExcelDialogProps) {
    const [open, setOpen] = useState(false)
    const meta = TYPE_META[type] || TYPE_META.machines
    const tpl = TEMPLATES[type] || TEMPLATES.machines

    const handleDownloadTemplate = () => {
        const ws = XLSX.utils.json_to_sheet([tpl.example], { header: tpl.headers })
        // Style header row
        const wb = XLSX.utils.book_new()
        XLSX.utils.book_append_sheet(wb, ws, "Dữ liệu")
        // Add a notes sheet
        const notes = XLSX.utils.aoa_to_sheet([
            ["LƯU Ý QUAN TRỌNG"],
            [""],
            ["1. Cột 'Mã TS' là BẮT BUỘC, không được để trống."],
            ["2. Định dạng ngày: DD/MM/YYYY (Vd: 15/05/2025)."],
            ["3. Không thay đổi tên các cột header."],
            ["4. Có thể xóa dòng ví dụ trước khi nhập dữ liệu thật."],
            ["5. Lưu file dưới dạng .xlsx trước khi tải lên."],
        ])
        XLSX.utils.book_append_sheet(wb, notes, "Hướng dẫn")
        XLSX.writeFile(wb, tpl.fileName)
    }

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                {trigger || (
                    <Button variant="outline" className="gap-2 border-dashed">
                        <Upload className="w-4 h-4" />
                        Nhập Excel
                    </Button>
                )}
            </DialogTrigger>

            <DialogContent className="max-w-5xl max-h-[92vh] flex flex-col p-0 overflow-hidden rounded-2xl gap-0">
                {/* Header Bar */}
                <div className="bg-white border-b border-slate-100 px-8 py-5 flex items-center gap-4 shrink-0">
                    <div className="p-2.5 bg-blue-50 rounded-xl">
                        <FileSpreadsheet className="w-6 h-6 text-blue-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                        <DialogTitle className="text-xl font-black text-slate-900 uppercase tracking-tight leading-none">
                            Nhập dữ liệu {meta.label}
                        </DialogTitle>
                        <p className="text-sm text-slate-500 font-medium mt-1">
                            Hệ thống tự động quét file và cập nhật dữ liệu hàng loạt
                        </p>
                    </div>
                    {/* Download template shortcut */}
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={handleDownloadTemplate}
                        className="gap-2 border-emerald-200 text-emerald-700 hover:bg-emerald-50 font-bold shrink-0"
                    >
                        <Download className="w-4 h-4" />
                        Tải file mẫu
                    </Button>
                </div>

                {/* Column Preview Banner */}
                <div className="bg-slate-50 border-b border-slate-100 px-8 py-3 shrink-0">
                    <div className="flex items-start gap-2">
                        <Layers className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                        <div>
                            <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 mr-2">
                                Cột bắt buộc trong file:
                            </span>
                            <span className="text-[11px] font-bold text-slate-600">
                                {tpl.headers.slice(0, 8).join(" · ")}
                                {tpl.headers.length > 8 && (
                                    <span className="text-slate-400"> · +{tpl.headers.length - 8} cột khác</span>
                                )}
                            </span>
                        </div>
                    </div>
                </div>

                {/* Main Content */}
                <div className="flex-1 overflow-y-auto">
                    <UniversalImport
                        onComplete={() => setOpen(false)}
                        importType={type}
                    />
                </div>
            </DialogContent>
        </Dialog>
    )
}
