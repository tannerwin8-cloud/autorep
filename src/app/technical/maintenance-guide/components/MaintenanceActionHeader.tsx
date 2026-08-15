"use client"
import { ChevronLeft, Download, Plus, Copy, MoreVertical, Database } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { useRouter } from "next/navigation"
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

interface Props {
    selectedObject: any;
    setSelectedId: (id: string | null) => void;
    isExporting: boolean;
    handleDownloadImage: () => void;
    handleCopyImage: () => void;
    handleExportExcel?: () => void;
}

export function MaintenanceActionHeader({ selectedObject, setSelectedId, isExporting, handleDownloadImage, handleCopyImage, handleExportExcel }: Props) {
    const router = useRouter();

    return (
        <div className="bg-white sticky top-0 z-10 px-4 py-3 flex items-center justify-between shadow-sm border-b border-slate-100">
            <button
                onClick={() => setSelectedId(null)}
                className="flex items-center text-[#3B5998] font-medium text-lg leading-none"
                disabled={isExporting}
            >
                <ChevronLeft className="w-6 h-6 mr-1" />
                Quay lại
            </button>
            <div className="absolute left-1/2 -translate-x-1/2 font-bold text-slate-900 text-lg whitespace-nowrap overflow-hidden text-ellipsis max-w-[150px] text-center">
                {selectedObject.id}
            </div>
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button
                        disabled={isExporting}
                        className="bg-[#4267B2] hover:bg-[#365899] rounded-full px-4 h-10 font-bold shadow-sm flex items-center gap-1.5"
                    >
                        <MoreVertical className="w-4 h-4" />
                        {isExporting ? '...' : (
                            <>
                                <span>Thêm</span>
                            </>
                        )}
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48 rounded-xl p-1 shadow-xl border-slate-100">
                    <DropdownMenuItem
                        onClick={handleDownloadImage}
                        className="flex items-center gap-2.5 px-3 py-2.5 cursor-pointer rounded-lg focus:bg-blue-50 focus:text-blue-600 font-medium"
                    >
                        <Download className="w-4 h-4" />
                        <span>Lưu vào thư viện</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                        onClick={handleCopyImage}
                        className="flex items-center gap-2.5 px-3 py-2.5 cursor-pointer rounded-lg focus:bg-blue-50 focus:text-blue-600 font-medium"
                    >
                        <Copy className="w-4 h-4" />
                        <span>Copy vào bộ nhớ</span>
                    </DropdownMenuItem>
                    {handleExportExcel && (
                        <DropdownMenuItem
                            onClick={handleExportExcel}
                            className="flex items-center gap-2.5 px-3 py-2.5 cursor-pointer rounded-lg focus:bg-emerald-50 focus:text-emerald-600 font-medium"
                        >
                            <Download className="w-4 h-4" />
                            <span>Trích xuất Excel</span>
                        </DropdownMenuItem>
                    )}
                    <DropdownMenuItem
                        onClick={() => router.push('/technical/maintenance-guide/bulk-update')}
                        className="flex items-center gap-2.5 px-3 py-2.5 cursor-pointer rounded-lg focus:bg-orange-50 focus:text-orange-600 font-medium"
                    >
                        <Database className="w-4 h-4 text-orange-500" />
                        <span>Cập nhật mã hàng loạt</span>
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
        </div>
    )
}
