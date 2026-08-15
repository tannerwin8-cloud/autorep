"use client"

import { useState } from "react"
import { Search, Plus, Calendar, Archive, Clock, AlertCircle, CheckCircle2, MoreVertical, Wrench, Trash2, Settings, Package } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area"
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { exportRepairToTaskAssignmentExcel } from "@/lib/utils/excel"

// Define generic Repair type compatible with the one in RepairManager
export interface Repair {
    id: string
    date: string
    description: string
    status: string
    machine_code: string
    type?: string
    ticket_code?: string
    machines?: {
        project_name?: string
        department?: string
    }
    [key: string]: any
}

interface MobileRepairListProps {
    repairs: Repair[]
    totalCount: number
    filters: any
    updateFilters: (newFilters: any) => void
    onEdit: (repair: Repair) => void
    onDelete: (id: string) => void
    onCreate: () => void
    onWorkshopCreate?: () => void
    onExternalPurchaseCreate?: () => void
}

export function MobileRepairList({ repairs, filters, updateFilters, onEdit, onDelete, onCreate, onWorkshopCreate, onExternalPurchaseCreate }: MobileRepairListProps) {
    const [isSearchVisible, setIsSearchVisible] = useState(false)
    const [isFilterOpen, setIsFilterOpen] = useState(false)

    // Map status filter to tabs
    const statusTabs = [
        { id: 'all', label: 'Tất cả' },
        { id: 'pending', label: 'Chờ xử lý' },
        { id: 'in_progress', label: 'Đang làm' },
        { id: 'completed', label: 'Hoàn thành' },
        { id: 'broken', label: 'Dừng máy' },
    ]

    const getStatusBadge = (status: string) => {
        const base = "text-[10px] font-black px-2 py-1 rounded-lg border uppercase tracking-tight"
        switch (status) {
            case 'completed': return <span className={cn(base, "text-emerald-700 bg-emerald-50 border-emerald-100")}>Hoàn thành</span>
            case 'broken': return <span className={cn(base, "text-red-700 bg-red-50 border-red-100")}>Dừng máy</span>
            case 'repairing':
            case 'in_progress': return <span className={cn(base, "text-blue-700 bg-blue-50 border-blue-100")}>Đang sửa</span>
            case 'waiting_materials': return <span className={cn(base, "text-orange-700 bg-orange-50 border-orange-100")}>Vật tư</span>
            default: return <span className={cn(base, "text-slate-600 bg-slate-50 border-slate-200")}>Chờ xử lý</span>
        }
    }

    const getTypeLabel = (type?: string) => {
        if (type === 'maintenance') return 'BẢO DƯỠNG'
        return 'SỬA CHỮA'
    }

    return (
        <div className="bg-slate-50 min-h-screen pb-20" suppressHydrationWarning>
            {/* Sticky Header Container */}
            <div className="sticky top-[64px] z-40 w-full bg-white border-b border-slate-200 shadow-sm transition-all duration-300">
                <div className="max-w-md mx-auto">
                    <div className="px-4 py-4 flex items-center justify-between gap-3">
                        {!isSearchVisible ? (
                            <>
                                <div className="flex flex-col">
                                    <h1 className="text-base font-black text-slate-900 tracking-tight uppercase leading-none">
                                        Phiếu sửa chữa
                                    </h1>
                                    <div className="flex items-center gap-1.5 mt-2">
                                        <span className="text-[11px] font-black text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full">
                                            {repairs.length} phiếu
                                        </span>
                                    </div>
                                </div>
                                <div className="flex items-center gap-1">
                                    <Sheet open={isFilterOpen} onOpenChange={setIsFilterOpen}>
                                        <SheetTrigger asChild>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className={cn(
                                                    "h-11 w-11 rounded-2xl transition-all",
                                                    (filters.from || filters.to || filters.company !== 'all') ? "text-blue-600 bg-blue-50 shadow-inner" : "text-slate-500 hover:bg-slate-100"
                                                )}
                                            >
                                                <Settings className="w-5 h-5" />
                                            </Button>
                                        </SheetTrigger>
                                        <SheetContent side="bottom" className="rounded-t-[32px] h-[70vh] p-6">
                                            <SheetHeader className="mb-6">
                                                <SheetTitle className="text-left font-black uppercase tracking-tight flex items-center gap-2">
                                                    <Settings className="w-5 h-5 text-blue-600" /> Bộ lọc nâng cao
                                                </SheetTitle>
                                            </SheetHeader>
                                            
                                            <div className="space-y-6">
                                                <div className="space-y-3">
                                                    <label className="text-xs font-black text-slate-400 uppercase tracking-widest pl-1">Pháp nhân (Công ty)</label>
                                                    <div className="grid grid-cols-3 gap-2">
                                                        {[
                                                            { id: 'all', label: 'TẤT CẢ' },
                                                            { id: 'vincons', label: 'VINCONS' },
                                                            { id: 'vinalpha', label: 'VINALPHA' }
                                                        ].map((c) => (
                                                            <button
                                                                key={c.id}
                                                                onClick={() => updateFilters({ company: c.id })}
                                                                className={cn(
                                                                    "py-3 rounded-2xl text-[10px] font-black transition-all border",
                                                                    filters.company === c.id
                                                                        ? "bg-blue-600 text-white border-blue-600 shadow-lg shadow-blue-100"
                                                                        : "bg-white text-slate-400 border-slate-100"
                                                                )}
                                                            >
                                                                {c.label}
                                                            </button>
                                                        ))}
                                                    </div>
                                                </div>

                                                <div className="space-y-3">
                                                    <label className="text-xs font-black text-slate-400 uppercase tracking-widest pl-1 text-sm">Khoảng thời gian</label>
                                                    <div className="grid grid-cols-2 gap-3">
                                                        <div className="space-y-1">
                                                            <span className="text-[10px] text-slate-400 font-bold ml-1">Từ ngày</span>
                                                            <Input
                                                                type="date"
                                                                value={filters.from || ''}
                                                                onChange={(e) => updateFilters({ from: e.target.value })}
                                                                className="h-12 rounded-2xl border-slate-200 font-bold"
                                                            />
                                                        </div>
                                                        <div className="space-y-1">
                                                            <span className="text-[10px] text-slate-400 font-bold ml-1">Đến ngày</span>
                                                            <Input
                                                                type="date"
                                                                value={filters.to || ''}
                                                                onChange={(e) => updateFilters({ to: e.target.value })}
                                                                className="h-12 rounded-2xl border-slate-200 font-bold"
                                                            />
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="pt-6 border-t flex gap-3">
                                                    <Button 
                                                        variant="ghost" 
                                                        className="flex-1 h-14 rounded-2xl font-black uppercase text-slate-400"
                                                        onClick={() => updateFilters({ from: '', to: '', company: 'all' })}
                                                    >
                                                        Xóa bộ lọc
                                                    </Button>
                                                    <Button 
                                                        className="flex-1 h-14 rounded-2xl font-black uppercase bg-slate-900 text-white shadow-xl"
                                                        onClick={() => setIsFilterOpen(false)}
                                                    >
                                                        Áp dụng
                                                    </Button>
                                                </div>
                                            </div>
                                        </SheetContent>
                                    </Sheet>

                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        onClick={() => setIsSearchVisible(true)}
                                        className="h-11 w-11 text-slate-500 hover:bg-slate-100 rounded-2xl transition-all"
                                    >
                                        <Search className="w-5 h-5" />
                                    </Button>
                                </div>
                            </>
                        ) : (
                            <div className="flex-1 flex items-center gap-2 py-0.5">
                                <div className="relative flex-1">
                                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                                    <Input
                                        autoFocus
                                        placeholder="Tìm mã máy, nội dung..."
                                        className="pl-12 h-12 text-base rounded-2xl bg-slate-50 border-slate-200 focus-visible:ring-2 ring-blue-500/20"
                                        value={filters.search || ''}
                                        onChange={(e) => updateFilters({ search: e.target.value })}
                                    />
                                </div>
                                <Button variant="ghost" size="sm" onClick={() => {
                                    setIsSearchVisible(false)
                                    updateFilters({ search: '' })
                                }} className="text-slate-500 text-xs font-black uppercase px-3 h-12">
                                    Hủy
                                </Button>
                            </div>
                        )}
                    </div>

                    {/* Horizontal Status Tabs */}
                    <div className="w-full pb-4 overflow-x-auto no-scrollbar">
                        <div className="max-w-md mx-auto px-4 flex w-max gap-3 min-w-full">
                            {statusTabs.map((tab) => {
                                const isActive = filters.status === tab.id || (tab.id === 'all' && !filters.status)
                                return (
                                    <button
                                        key={tab.id}
                                        onClick={() => updateFilters({ status: tab.id })}
                                        className={cn(
                                            "px-4 py-2 rounded-2xl text-[11px] font-black transition-all border tracking-tight active:scale-95 whitespace-nowrap",
                                            isActive
                                                ? "bg-slate-900 text-white border-slate-900 shadow-lg shadow-slate-200"
                                                : "bg-white text-slate-500 border-slate-100 hover:bg-slate-50"
                                        )}
                                    >
                                        {tab.label}
                                    </button>
                                )
                            })}
                        </div>
                    </div>
                </div>
            </div>

            {/* Ticket List - Added bottom padding here instead of root div */}
            <div className="flex-1 max-w-md mx-auto w-full px-4 pt-4 pb-32 space-y-3">
                {repairs.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20 text-slate-400">
                        <div className="w-16 h-16 bg-gradient-to-br from-slate-100 to-slate-50 rounded-full flex items-center justify-center mb-4 shadow-sm border border-slate-200">
                            <Archive className="w-7 h-7 opacity-50" />
                        </div>
                        <p className="font-black text-sm text-slate-600 mb-1">Không có phiếu nào</p>
                        <p className="text-xs text-slate-400">Hãy tạo phiếu sửa chữa mới hoặc thay đổi bộ lọc</p>
                    </div>
                ) : (
                    repairs.map((repair) => (
                        <div
                            key={repair.id}
                            className={cn(
                                "relative bg-white rounded-2xl border border-slate-100",
                                "shadow-sm active:shadow-none active:scale-[0.98] transition-all duration-200",
                                "overflow-hidden group"
                            )}
                        >
                            {/* Left colored bar based on type */}
                            <div className={cn(
                                "absolute left-0 top-0 bottom-0 w-[3px]",
                                repair.type === 'maintenance' ? "bg-purple-500" : "bg-blue-500"
                            )} />

                            <div className="pl-4 pr-3 py-2.5 flex items-center justify-between gap-2">
                                {/* Main Content - Clickable */}
                                <div className="flex-1 min-w-0 cursor-pointer" onClick={() => onEdit(repair)}>
                                    {/* Row 1: Asset Code (Left) & Ticket Code (Right) */}
                                    <div className="flex items-center justify-between mb-1.5">
                                        <div className="flex items-center gap-1.5">
                                            <span className="text-[11px] font-black text-slate-800 uppercase bg-slate-50 px-1.5 py-0.5 rounded-md border border-slate-100">
                                                {repair.machine_code}
                                            </span>
                                            <span className="text-[9px] text-slate-400 font-bold" suppressHydrationWarning>
                                                {new Date(repair.date).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })}
                                            </span>
                                        </div>
                                        {repair.ticket_code && (
                                            <span className="font-mono text-[10px] font-bold text-blue-500 bg-blue-50/50 px-1.5 py-0.5 rounded-md">
                                                #{repair.ticket_code.slice(-4)}
                                            </span>
                                        )}
                                    </div>

                                    {/* Row 2: Headline Description */}
                                    <p className="text-[13px] font-extrabold text-slate-900 leading-tight line-clamp-2 mb-2">
                                        {repair.description || "Chưa có mô tả"}
                                    </p>

                                    {/* Row 3: Status, Type, Project/Dept */}
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                        {getStatusBadge(repair.status)}
                                        <span className={cn(
                                            "text-[9px] font-black px-1.5 py-0.5 rounded-md",
                                            repair.type === 'maintenance'
                                                ? "bg-purple-50 text-purple-700 border border-purple-100"
                                                : "bg-blue-50 text-blue-700 border border-blue-100"
                                        )}>
                                            {repair.type === 'maintenance' ? 'Bảo dưỡng' : 'Sửa chữa'}
                                        </span>

                                        {/* Project / Dept Info */}
                                        <div className="flex items-center gap-1.5 ml-0.5">
                                            {repair.machines?.department && (
                                                <span className="text-[9px] text-slate-500 font-bold bg-slate-100/50 px-1.5 py-0.5 rounded">
                                                    {repair.machines.department}
                                                </span>
                                            )}
                                            {repair.machines?.project_name && (
                                                <span className="text-[9px] text-slate-400 font-medium italic truncate max-w-[100px]">
                                                    {repair.machines.project_name}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {/* Actions Dropdown */}
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            className={cn(
                                                "h-9 w-9 shrink-0 rounded-xl",
                                                "opacity-0 group-hover:opacity-100 group-active:opacity-100",
                                                "hover:bg-slate-100 transition-all"
                                            )}
                                            onClick={(e) => e.stopPropagation()}
                                        >
                                            <MoreVertical className="w-4 h-4 text-slate-400" />
                                        </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end" className="w-40">
                                        <DropdownMenuItem onClick={() => onEdit(repair)} className="gap-2">
                                            <Settings className="w-3.5 h-3.5" />
                                            <span className="font-bold text-xs">Chi tiết</span>
                                        </DropdownMenuItem>
                                        <DropdownMenuItem
                                            onClick={() => exportRepairToTaskAssignmentExcel(repair)}
                                            className="gap-2 text-orange-600 focus:text-orange-600 focus:bg-orange-50"
                                        >
                                            <span className="font-bold text-xs">Xuất Phiếu Giao Việc</span>
                                        </DropdownMenuItem>
                                        <DropdownMenuItem
                                            onClick={() => onDelete(repair.id)}
                                            className="gap-2 text-red-600 focus:text-red-600 focus:bg-red-50"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                            <span className="font-bold text-xs">Xóa phiếu</span>
                                        </DropdownMenuItem>
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            </div>
                        </div>
                    ))
                )}
            </div>

            {/* Floating Action Buttons */}
            <div className="fixed bottom-24 right-6 flex flex-col gap-3 z-50">
                {onWorkshopCreate && (
                    <Button
                        onClick={onWorkshopCreate}
                        size="icon"
                        className="h-12 w-12 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-200 border-2 border-white animate-in slide-in-from-bottom-4 duration-300"
                    >
                        <Package className="h-6 w-6" />
                    </Button>
                )}
                {onExternalPurchaseCreate && (
                    <Button
                        onClick={onExternalPurchaseCreate}
                        size="icon"
                        className="h-12 w-12 rounded-2xl bg-pink-600 hover:bg-pink-700 text-white shadow-lg shadow-pink-200 border-2 border-white animate-in slide-in-from-bottom-4 duration-400"
                    >
                        <Package className="h-6 w-6" />
                    </Button>
                )}
                <Button
                    onClick={onCreate}
                    size="icon"
                    className="h-14 w-14 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white shadow-xl shadow-blue-200 border-2 border-white transition-all active:scale-90"
                >
                    <Plus className="h-7 w-7" />
                </Button>
            </div>
        </div>
    )
}
