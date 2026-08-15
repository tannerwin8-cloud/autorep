"use client"
import { ChevronRight, Plus, Pencil, Trash2, FileText, Wand2 } from 'lucide-react'
import { Checkbox } from "@/components/ui/checkbox"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import React from 'react'
import { StockStatusBadge } from "./StockStatusBadge"

interface Props {
    selectedObject: any;
    activeIntervals: string[];
    collapsedIntervals: Set<string>;
    toggleCollapse: (hours: string) => void;
    isExporting: boolean;
    selectedItems: any[];
    toggleSelectItem: (item: any, intervalHours: string) => void;
    setEditingItem: (item: any) => void;
    handleDeleteItem: (intervalHours: string, index: number) => void;
    handleQuickBulkEdit: (item: any) => void;
    localHiddenKeys?: Set<string>;
    selectedId?: string | null;
}

export function MaintenanceList({
    selectedObject,
    activeIntervals,
    collapsedIntervals,
    toggleCollapse,
    isExporting,
    selectedItems,
    toggleSelectItem,
    setEditingItem,
    handleDeleteItem,
    handleQuickBulkEdit,
    localHiddenKeys,
    selectedId
}: Props) {
    if (activeIntervals.length === 0) {
        return (
            <div className="text-center py-32 bg-slate-50">
                <div className="w-20 h-20 bg-white rounded-3xl shadow-xl border border-slate-200 flex items-center justify-center mx-auto mb-6">
                    <FileText className="w-10 h-10 text-slate-200" />
                </div>
                <h3 className="text-lg font-black text-slate-900">Không có dữ liệu vật tư</h3>
                <p className="text-slate-500 text-sm mt-1 mb-6">Vui lòng chọn hoặc thêm mới định mức cho máy này</p>
                {!isExporting && (
                    <Button
                        onClick={() => setEditingItem({ interval: '', index: null, data: { name: '', unit: 'Cái', quantity: 1 } })}
                        className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold px-6 h-12 shadow-lg shadow-blue-500/20"
                    >
                        <Plus className="w-5 h-5 mr-2" />
                        Tạo định mức đầu tiên
                    </Button>
                )}
            </div>
        )
    }

    return (
        <div className="custom-scrollbar">
            {activeIntervals.map((hours) => {
                const interval = selectedObject.intervals.find((i: any) => i.hours === hours)
                if (!interval) return null
                const isCollapsed = collapsedIntervals.has(hours)

                return (
                    <div key={hours} className="border-b-8 border-slate-50 last:border-0 group/section bg-white overflow-hidden">
                        {/* Section Header - STICKY */}
                        {(activeIntervals.length > 1 || isExporting) && (
                            <div
                                onClick={() => toggleCollapse(hours)}
                                className={cn(
                                    "px-6 py-4 cursor-pointer transition-all flex items-center justify-between border-b border-slate-100",
                                    isCollapsed ? "bg-slate-50 text-slate-500" : "bg-white"
                                )}
                            >
                                <div className="flex items-center gap-4">
                                    <div className={cn(
                                        "w-10 h-10 rounded-2xl flex items-center justify-center transition-all duration-300 shadow-sm",
                                        isCollapsed ? "bg-slate-200 text-slate-400" :
                                            parseInt(hours) < 1000 ? "bg-blue-50 text-blue-600" :
                                                parseInt(hours) < 5000 ? "bg-emerald-50 text-emerald-600" :
                                                    "bg-orange-50 text-orange-600",
                                        !isCollapsed && "scale-110 shadow-md"
                                    )}>
                                        <ChevronRight className={cn("w-6 h-6 transition-transform", !isCollapsed && "rotate-90")} />
                                    </div>
                                    <div className="flex flex-col">
                                        <span className={cn(
                                            "text-xl font-black tracking-tight transition-colors",
                                            isCollapsed ? "text-slate-400" : "text-slate-900"
                                        )}>
                                            MỨC {hours} GIỜ
                                        </span>
                                    </div>
                                </div>
                                <div className="flex items-center gap-4">
                                    <Badge variant="secondary" className={cn(
                                        "px-3 py-1 rounded-xl text-[10px] font-black uppercase tracking-wider h-8 flex items-center gap-1.5 border-none",
                                        isCollapsed ? "bg-slate-100 text-slate-400" : "bg-slate-100 text-slate-600"
                                    )}>
                                        <div className={cn(
                                            "w-1.5 h-1.5 rounded-full animate-pulse",
                                            parseInt(hours) < 1000 ? "bg-blue-500" :
                                                parseInt(hours) < 5000 ? "bg-emerald-500" :
                                                    "bg-orange-500"
                                        )} />
                                        {interval.items.length} hạng mục
                                    </Badge>
                                    {!isExporting && (
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            className={cn(
                                                "h-10 px-4 rounded-xl font-black text-[11px] uppercase transition-all hover:scale-105 active:scale-95 border-2",
                                                isCollapsed ? "bg-white border-slate-100 text-slate-400" :
                                                    parseInt(hours) < 1000 ? "border-blue-100 text-blue-600 hover:bg-blue-50 hover:border-blue-200" :
                                                        parseInt(hours) < 5000 ? "border-emerald-100 text-emerald-600 hover:bg-emerald-50 hover:border-emerald-200" :
                                                            "border-orange-100 text-orange-600 hover:bg-orange-50 hover:border-orange-200"
                                            )}
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                setEditingItem({ interval: hours, index: null, data: { name: '', unit: 'Cái', quantity: 1 } });
                                            }}
                                        >
                                            <Plus className="w-4 h-4 mr-1.5 stroke-[3px]" />
                                            Thêm vật tư
                                        </Button>
                                    )}
                                </div>
                            </div>
                        )}

                        {!isCollapsed && (
                            <div className="animate-in fade-in slide-in-from-top-2 duration-300">
                                {interval.items.map((item: any, idx: number) => {
                                    // ✅ Optimistic hide: JSON items xóa tức thọi
                                    if (localHiddenKeys && selectedId) {
                                        const hk = `${selectedId}-${hours}-${item.name}`
                                        if (localHiddenKeys.has(hk)) return null
                                    }
                                    const isSelected = selectedItems.some(si => si.intervalHours === hours && si.name === item.name)
                                    const isCore = item.name.toLowerCase().includes('lọc') || item.name.toLowerCase().includes('dầu');

                                    return (
                                        <div key={idx} className={cn(
                                            "grid grid-cols-12 items-stretch border-b border-slate-100 last:border-0 hover:bg-slate-50/80 transition-all group/item min-h-[72px]",
                                            isSelected ? "bg-blue-50/50 ring-1 ring-inset ring-blue-500/10" : "bg-white"
                                        )}>
                                            <div className="col-span-1 flex items-center justify-center font-mono text-[11px] text-slate-300 border-r border-slate-100 font-black bg-slate-50/10">
                                                {idx + 1 < 10 ? `0${idx + 1}` : idx + 1}
                                            </div>
                                            <div className={cn(
                                                isExporting ? "col-span-6" : "col-span-5",
                                                "py-4 px-8 border-r border-slate-100 flex items-center gap-4"
                                            )}>
                                                {!isExporting && (
                                                    <Checkbox
                                                        checked={isSelected}
                                                        onCheckedChange={() => toggleSelectItem(item, hours)}
                                                        className="h-5 w-5 rounded-lg border-slate-300 data-[state=checked]:bg-blue-600 data-[state=checked]:border-blue-600 transition-all cursor-pointer shadow-sm hover:shadow-md"
                                                    />
                                                )}
                                                <div className="flex flex-col min-w-0">
                                                    <div className="flex items-center gap-2 mb-1">
                                                        <h3 className={cn(
                                                            "text-sm font-black leading-snug truncate",
                                                            isCore ? "text-slate-900" : "text-slate-700 font-bold"
                                                        )}>
                                                            {item.name}
                                                        </h3>
                                                        {isCore && (
                                                            <Badge className="bg-blue-600/10 text-blue-600 text-[8px] font-black px-1.5 py-0 h-4 border-none uppercase tracking-tighter">CORE</Badge>
                                                        )}
                                                        {item.idCode && (
                                                            <StockStatusBadge code={item.idCode} />
                                                        )}
                                                    </div>
                                                    {item.donaldsonCode && (
                                                        <div className="flex items-center gap-2">
                                                            <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-tight">Ref:</span>
                                                            <span className="text-[10px] bg-slate-800 text-white font-black px-2 py-0.5 rounded-md shadow-sm uppercase tracking-tighter tabular-nums">
                                                                {item.donaldsonCode}
                                                            </span>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                            <div className="col-span-2 py-4 px-6 border-r border-slate-100 flex flex-col items-center justify-center gap-1.5 overflow-hidden">
                                                <div className="text-[11px] font-black text-slate-600 font-mono tracking-tighter bg-slate-100 px-3 py-1 rounded-xl w-full text-center border border-slate-200/50 truncate group-hover/item:border-slate-300 group-hover/item:bg-white transition-all">
                                                    {item.idCode || '-'}
                                                </div>
                                                {item.maintenance_unit && (
                                                    <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest leading-none">{item.maintenance_unit}</span>
                                                )}
                                            </div>
                                            <div className={cn(
                                                "col-span-3 py-4 px-6 flex items-center justify-center gap-3 group-hover/item:bg-blue-50/20 transition-all bg-slate-50/5",
                                                !isExporting && "border-r border-slate-100"
                                            )}>
                                                <span className="text-4xl font-black text-slate-900 font-mono tracking-tighter tabular-nums leading-none">
                                                    {item.quantity?.toString().replace('.', ',')}
                                                </span>
                                                <div className="flex flex-col items-start gap-1">
                                                    <span className="text-[11px] font-black text-slate-400 uppercase tracking-widest leading-none">
                                                        {item.unit}
                                                    </span>
                                                    <div className={cn(
                                                        "w-2 h-2 rounded-full shadow-sm",
                                                        parseInt(hours) < 1000 ? "bg-blue-500 shadow-blue-200" :
                                                            parseInt(hours) < 5000 ? "bg-emerald-500 shadow-emerald-200" :
                                                                "bg-orange-500 shadow-orange-200"
                                                    )} />
                                                </div>
                                            </div>
                                            {!isExporting && (
                                                <div className="col-span-1 flex items-center justify-center bg-slate-50/30 opacity-20 group-hover/item:opacity-100 transition-opacity">
                                                    <div className="flex gap-1 items-center justify-center">
                                                        <button
                                                            className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-white rounded-lg transition-all shadow-sm hover:shadow-md border border-transparent hover:border-blue-100"
                                                            onClick={() => setEditingItem({
                                                                interval: hours,
                                                                index: idx,
                                                                data: {
                                                                    ...item,
                                                                    original_ref: item.original_ref || item.name
                                                                }
                                                            })}
                                                            title="Sửa định mức này"
                                                        >
                                                            <Pencil className="w-4 h-4" />
                                                        </button>
                                                        <button
                                                            className="p-1.5 text-slate-400 hover:text-purple-600 hover:bg-white rounded-lg transition-all shadow-sm hover:shadow-md border border-transparent hover:border-purple-100"
                                                            onClick={() => handleQuickBulkEdit(item)}
                                                            title="Đồng bộ mã vật tư này lên TẤT CẢ các mức giờ"
                                                        >
                                                            <Wand2 className="w-4 h-4" />
                                                        </button>
                                                        <button
                                                            className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-white rounded-lg transition-all shadow-sm hover:shadow-md border border-transparent hover:border-red-100"
                                                            onClick={() => handleDeleteItem(hours, idx)}
                                                            title="Xóa"
                                                        >
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    )
                                })}
                            </div>
                        )}
                    </div>
                )
            })}
        </div>
    )
}
