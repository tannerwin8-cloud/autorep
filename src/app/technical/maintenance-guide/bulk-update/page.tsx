"use client"
import { useState } from 'react'

import { Database, RefreshCw, ChevronLeft, Search, CheckCircle2, AlertCircle, Info, Tractor } from 'lucide-react'
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import { cn } from "@/lib/utils"
import { useRouter } from "next/navigation"
import { useGlobalUpdate } from "../hooks/useGlobalUpdate"
import { Badge } from "@/components/ui/badge"

export default function BulkUpdatePage() {
    const router = useRouter()
    const [showSuggestions, setShowSuggestions] = useState(false)
    const {
        globalSearchName, setGlobalSearchName,
        globalSearchCode, setGlobalSearchCode,
        globalSearchObject, setGlobalSearchObject,
        filterNonVi, setFilterNonVi,
        globalNewCode, setGlobalNewCode,
        globalNewDonaldson, setGlobalNewDonaldson,
        globalNewName, setGlobalNewName,
        globalNewUnit, setGlobalNewUnit,
        globalNewQuantity, setGlobalNewQuantity,
        globalSelectedKeys, setGlobalSelectedKeys,
        matchedGlobalItems,
        availableObjects,
        isSaving,
        isLoading,
        handleGlobalSave,
        mutate
    } = useGlobalUpdate()

    return (
        <div className="min-h-screen bg-slate-50/50 pb-20">
            {/* Header */}
            <div className="bg-white border-b border-slate-200 sticky top-0 z-10 px-6 py-4 flex items-center justify-between shadow-sm backdrop-blur-md bg-white/80">
                <div className="flex items-center gap-4">
                    <button onClick={() => router.back()} className="p-2 hover:bg-slate-100 rounded-xl transition-all">
                        <ChevronLeft className="w-6 h-6 text-slate-600" />
                    </button>
                    <div>
                        <h1 className="text-xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                            Cập nhật Mã Vật tư Hàng loạt
                            <Badge className="bg-orange-500/10 text-orange-600 border-none font-black text-[10px] h-5 rounded-md px-1.5">MỚI</Badge>
                        </h1>
                        <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mt-0.5">Hệ thống chuẩn hóa danh mục bảo dưỡng</p>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <Button variant="outline" onClick={() => mutate()} className="rounded-xl border-slate-200 font-bold h-10 px-4">
                        <RefreshCw className={cn("w-4 h-4 mr-2 text-blue-600", isLoading && "animate-spin")} />
                        Làm mới
                    </Button>
                </div>
            </div>

            <div className="max-w-6xl mx-auto p-6 md:p-10 space-y-8">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                    {/* Left: Filters & Selection */}
                    <div className="lg:col-span-12 space-y-6">
                        <div className="bg-white rounded-3xl p-8 shadow-xl shadow-slate-200/50 border border-slate-100 space-y-6">
                            <div className="flex items-center gap-3">
                                <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center">
                                    <Search className="w-6 h-6" />
                                </div>
                                <div>
                                    <h2 className="text-lg font-black text-slate-900 leading-tight">1. Lọc hạng mục mục tiêu</h2>
                                    <p className="text-sm text-slate-500 font-medium">Tìm các vật tư cần gắn mã hoặc chuẩn hóa lại tên</p>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider flex items-center gap-1.5"><Info className="w-3 h-3" /> Tên vật tư hiện tại</label>
                                    <Input
                                        className="h-12 rounded-xl border-slate-200 font-bold text-slate-700 bg-slate-50/50 focus:bg-white transition-all"
                                        placeholder="Vd: Lọc nhớt máy..."
                                        value={globalSearchName}
                                        onChange={(e) => setGlobalSearchName(e.target.value)}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Mã vật tư hiện tại</label>
                                    <Input
                                        className="h-12 rounded-xl border-slate-200 font-bold text-slate-700 bg-slate-50/50 focus:bg-white transition-all"
                                        placeholder="Vd: 1D-..."
                                        value={globalSearchCode}
                                        onChange={(e) => setGlobalSearchCode(e.target.value)}
                                    />
                                </div>
                                <div className="space-y-2 relative">
                                    <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider flex items-center gap-1.5"><Tractor className="w-3 h-3" /> Lọc theo Model / Mã xe</label>
                                    <Input
                                        className="h-12 rounded-xl border-slate-200 font-bold text-slate-700 bg-slate-50/50 focus:bg-white transition-all shadow-sm"
                                        placeholder="Vd: PC200, 51C-..."
                                        value={globalSearchObject}
                                        onFocus={() => setShowSuggestions(true)}
                                        onChange={(e) => {
                                            setGlobalSearchObject(e.target.value)
                                            setShowSuggestions(true)
                                        }}
                                    />
                                    {showSuggestions && globalSearchObject.length >= 1 && (
                                        <div className="absolute top-[85px] left-0 right-0 max-h-[300px] overflow-auto bg-white border border-slate-200 shadow-[0_20px_50px_rgba(0,0,0,0.2)] rounded-3xl z-[100] p-2 animate-in fade-in slide-in-from-top-4 duration-300">
                                            <div className="flex items-center justify-between px-4 py-2 border-b border-slate-50 mb-1">
                                                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Gợi ý đối tượng ({availableObjects.filter(o => o.toLowerCase().includes(globalSearchObject.toLowerCase())).length})</span>
                                                <button onClick={() => setShowSuggestions(false)} className="text-[10px] font-bold text-blue-600 hover:underline">Đóng</button>
                                            </div>
                                            {availableObjects.filter(o => o.toLowerCase().includes(globalSearchObject.toLowerCase())).length === 0 ? (
                                                <div className="p-8 text-center flex flex-col items-center gap-2">
                                                    <Info className="w-8 h-8 text-slate-200" />
                                                    <p className="text-xs text-slate-400 font-black italic">Không tìm thấy mã này...</p>
                                                </div>
                                            ) : (
                                                availableObjects.filter(o => o.toLowerCase().includes(globalSearchObject.toLowerCase())).slice(0, 30).map(obj => (
                                                    <div 
                                                        key={obj} 
                                                        onClick={() => {
                                                            setGlobalSearchObject(obj)
                                                            setShowSuggestions(false)
                                                        }}
                                                        className="p-3 hover:bg-blue-600 hover:text-white cursor-pointer rounded-2xl transition-all flex items-center justify-between group mx-1"
                                                    >
                                                        <div className="flex items-center gap-3">
                                                            <div className="w-10 h-10 bg-slate-100 text-slate-500 rounded-xl flex items-center justify-center group-hover:bg-white/20 group-hover:text-white transition-colors">
                                                                <Database className="w-5 h-5" />
                                                            </div>
                                                            <span className="font-extrabold text-sm tracking-tight">{obj}</span>
                                                        </div>
                                                        <CheckCircle2 className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity" />
                                                    </div>
                                                ))
                                            )}
                                        </div>
                                    )}
                                </div>
                                <div className="flex flex-col justify-end pb-1.5">
                                    <div className="flex items-center gap-3 bg-slate-50 p-3 rounded-2xl border border-dashed border-slate-200">
                                        <Checkbox
                                            id="filterNonVi"
                                            checked={filterNonVi}
                                            onCheckedChange={(c) => setFilterNonVi(c as boolean)}
                                            className="h-5 w-5 rounded-lg border-slate-300 data-[state=checked]:bg-orange-600 data-[state=checked]:border-orange-600"
                                        />
                                        <label htmlFor="filterNonVi" className="text-xs font-black text-slate-600 cursor-pointer select-none leading-tight">
                                            Chỉ vật tư chưa gắn mã VINCONS
                                            <span className="block text-[10px] text-slate-400 font-bold mt-0.5 normal-case font-medium">Bỏ qua các mã bắt đầu bằng "VI."</span>
                                        </label>
                                    </div>
                                </div>
                            </div>

                            <div className="border-t border-slate-100 pt-6">
                                <div className="flex items-center justify-between mb-4">
                                    <div className="flex items-center gap-4">
                                        <span className="text-sm font-black text-slate-700 flex items-center gap-2">
                                            Kết quả tìm kiếm: 
                                            <span className="text-blue-600 text-lg">{matchedGlobalItems.length}</span> hạng mục
                                        </span>
                                        {globalSelectedKeys.size > 0 && (
                                            <Badge className="bg-emerald-500 text-white font-black rounded-lg h-6">
                                                Đã chọn {globalSelectedKeys.size}
                                            </Badge>
                                        )}
                                    </div>
                                    <div className="flex gap-2">
                                        <Button variant="ghost" size="sm" onClick={() => setGlobalSelectedKeys(new Set(matchedGlobalItems.map(i => i.uniqueKey)))} className="text-xs font-bold text-blue-600 hover:bg-blue-50 rounded-lg">Chọn tất cả</Button>
                                        <Button variant="ghost" size="sm" onClick={() => setGlobalSelectedKeys(new Set())} className="text-xs font-bold text-slate-400 hover:bg-slate-50 rounded-lg">Bỏ chọn</Button>
                                    </div>
                                </div>

                                <div className="rounded-3xl border border-slate-100 bg-white overflow-hidden shadow-sm">
                                    <div className="max-h-[400px] overflow-y-auto overflow-x-auto relative scrollbar-hide">
                                        <table className="w-full text-left border-collapse">
                                            <thead className="bg-[#123788] text-white text-[11px] font-black uppercase tracking-widest sticky top-0 z-10 shadow-sm">
                                                <tr>
                                                    <th className="px-6 py-4 w-12 text-center">STT</th>
                                                    <th className="px-6 py-4">Mã Máy/Model</th>
                                                    <th className="px-6 py-4 text-center">Mức BD</th>
                                                    <th className="px-6 py-4">Tên Vật Tư Hiện Tại</th>
                                                    <th className="px-6 py-4">Mã Hiện Tại</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {matchedGlobalItems.length === 0 ? (
                                                    <tr>
                                                        <td colSpan={5} className="py-20 text-center">
                                                            <div className="flex flex-col items-center gap-2 opacity-30">
                                                                <Search className="w-12 h-12 mb-2" />
                                                                <p className="font-black text-slate-400">Nhập điều kiện để tìm hạng mục cần cập nhật</p>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ) : (
                                                    matchedGlobalItems.map((item, idx) => (
                                                        <tr 
                                                            key={item.uniqueKey} 
                                                            onClick={(e) => {
                                                                // Prevent toggle when clicking text selection
                                                                if (window.getSelection()?.toString()) return;
                                                                const s = new Set(globalSelectedKeys); 
                                                                if (s.has(item.uniqueKey)) s.delete(item.uniqueKey); else s.add(item.uniqueKey); 
                                                                setGlobalSelectedKeys(s)
                                                            }}
                                                            className={cn(
                                                                "border-b border-slate-50 hover:bg-blue-50/50 cursor-pointer transition-colors group h-[72px]",
                                                                globalSelectedKeys.has(item.uniqueKey) ? "bg-blue-50/80" : "bg-white"
                                                            )}
                                                        >
                                                            <td className="px-6 py-4 text-center font-mono text-[11px] font-black text-slate-300 group-hover:text-blue-500">
                                                                {globalSelectedKeys.has(item.uniqueKey) ? <CheckCircle2 className="w-4 h-4 text-blue-600 mx-auto" strokeWidth={3} /> : idx + 1}
                                                            </td>
                                                            <td className="px-6 py-4">
                                                                <div className="flex flex-col">
                                                                    <span className="text-sm font-black text-slate-800 leading-none">{item.objId}</span>
                                                                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter mt-1">{item.objType === 'machine' ? 'Máy' : 'Model gốc'}</span>
                                                                </div>
                                                            </td>
                                                            <td className="px-6 py-4 text-center">
                                                                <Badge variant="outline" className="font-mono text-[11px] font-black tracking-tight text-blue-600 bg-blue-50 border-blue-100 rounded-md py-0.5 px-2">{item.intervalHours}H</Badge>
                                                            </td>
                                                            <td className="px-6 py-4 font-bold text-slate-700 text-sm whitespace-normal min-w-[250px]">{item.name}</td>
                                                            <td className="px-6 py-4 w-[160px]">
                                                                <span className={cn(
                                                                    "px-3 py-1 rounded-xl font-mono font-black text-[11px] h-7 items-center justify-center flex w-fit min-w-[80px]",
                                                                    item.idCode ? "bg-slate-800 text-white shadow-sm" : "bg-slate-100 text-slate-300 border border-dashed border-slate-200"
                                                                )}>
                                                                    {item.idCode || 'TRỐNG'}
                                                                </span>
                                                            </td>
                                                        </tr>
                                                    ))
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Left Bottom: Target Value */}
                    <div className="lg:col-span-12">
                        <div className="bg-[#123788] rounded-3xl p-8 shadow-2xl space-y-8 relative overflow-hidden group">
                            {/* Decorative Elements */}
                            <div className="absolute top-[-100px] right-[-100px] w-80 h-80 bg-blue-500/10 rounded-full blur-3xl transition-transform group-hover:scale-110" />
                            <div className="absolute bottom-[-50px] left-[-50px] w-60 h-60 bg-white/5 rounded-full blur-2xl" />

                            <div className="flex items-center gap-4 relative z-10">
                                <div className="w-16 h-16 bg-white/10 backdrop-blur-md ring-1 ring-white/20 text-white rounded-[24px] flex items-center justify-center shadow-inner">
                                    <Database className="w-8 h-8" />
                                </div>
                                <div>
                                    <h2 className="text-2xl font-black text-white leading-tight">2. Dữ liệu chuẩn hóa mới</h2>
                                    <p className="text-blue-100 text-sm font-bold opacity-70 tracking-tight mt-0.5 uppercase">Giá trị sẽ được áp dụng cho {globalSelectedKeys.size} hạng mục đã chọn</p>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 relative z-10">
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black uppercase text-blue-200 tracking-widest pl-1">Mã Vật tư Mới (VINCONS)</label>
                                    <Input
                                        className="h-14 rounded-2xl border-none bg-white text-slate-900 font-bold px-5 text-lg placeholder:text-slate-300 placeholder:font-medium focus:ring-4 focus:ring-blue-400/30 transition-all uppercase"
                                        placeholder="Vd: VI.D..."
                                        value={globalNewCode}
                                        onChange={(e) => setGlobalNewCode(e.target.value)}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black uppercase text-blue-200 tracking-widest pl-1">Mã Donaldson / OEM</label>
                                    <Input
                                        className="h-14 rounded-2xl border-none bg-white text-slate-900 font-bold px-5 text-lg placeholder:text-slate-300 focus:ring-4 focus:ring-blue-400/30 transition-all uppercase"
                                        placeholder="P550390..."
                                        value={globalNewDonaldson}
                                        onChange={(e) => setGlobalNewDonaldson(e.target.value)}
                                    />
                                </div>
                                <div className="space-y-2 md:col-span-2">
                                    <label className="text-[10px] font-black uppercase text-blue-200 tracking-widest pl-1">Tên vật tư (Sử dụng tên chuẩn)</label>
                                    <Input
                                        className="h-14 rounded-2xl border-none bg-white text-slate-900 font-bold px-5 text-lg placeholder:text-slate-300 focus:ring-4 focus:ring-blue-400/30 transition-all"
                                        placeholder="Tên mới chuẩn hóa..."
                                        value={globalNewName}
                                        onChange={(e) => setGlobalNewName(e.target.value)}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black uppercase text-blue-200 tracking-widest pl-1">Đơn vị tính</label>
                                    <Input
                                        className="h-14 rounded-2xl border-none bg-white text-slate-900 font-bold px-5 text-lg placeholder:text-slate-300 focus:ring-4 focus:ring-blue-400/30 transition-all"
                                        placeholder="Cái/Bộ..."
                                        value={globalNewUnit}
                                        onChange={(e) => setGlobalNewUnit(e.target.value)}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black uppercase text-blue-200 tracking-widest pl-1">Số lượng chuẩn</label>
                                    <Input
                                        className="h-14 rounded-2xl border-none bg-white text-slate-900 font-bold px-5 text-lg placeholder:text-slate-300 focus:ring-4 focus:ring-blue-400/30 transition-all"
                                        placeholder="1..."
                                        type="number"
                                        value={globalNewQuantity}
                                        onChange={(e) => setGlobalNewQuantity(e.target.value)}
                                    />
                                </div>
                                <div className="md:col-span-2 flex items-end">
                                    <Button
                                        onClick={() => {
                                            if (confirm(`⚠️ CẢNH BÁO CỰC QUAN TRỌNG: \n\nHệ thống chuẩn bị ghi đè dữ liệu cho ${globalSelectedKeys.size} hạng mục bảo dưỡng. \n\n- Tên mới: ${globalNewName || '(Giữ nguyên)'} \n- Mã mới: ${globalNewCode || '(Giữ nguyên)'} \n- Số lượng: ${globalNewQuantity || '(Giữ nguyên)'} \n\nThao tác này KHÔNG THỂ HOÀN TÁC. Bạn có chắc chắn muốn thực hiện?`)) {
                                                handleGlobalSave()
                                            }
                                        }}
                                        disabled={globalSelectedKeys.size === 0 || (!globalNewCode && !globalNewName && !globalNewQuantity && !globalNewDonaldson) || isSaving}
                                        className={cn(
                                            "w-full h-14 rounded-2xl font-black text-sm tracking-widest border-none shadow-2xl transition-all transform hover:scale-[1.02] active:scale-[0.98]",
                                            isSaving ? "bg-slate-400" : "bg-emerald-500 hover:bg-emerald-400 text-white"
                                        )}
                                    >
                                        {isSaving ? (
                                            <RefreshCw className="w-5 h-5 animate-spin mr-3" />
                                        ) : (
                                            <CheckCircle2 className="w-6 h-6 mr-3" />
                                        )}
                                        {isSaving ? "ĐANG XỬ LÝ DỮ LIỆU..." : `XÁC NHẬN CẬP NHẬT ${globalSelectedKeys.size} HẠNG MỤC`}
                                    </Button>
                                </div>
                            </div>
                            
                            {matchedGlobalItems.length > 0 && globalSelectedKeys.size === 0 && (
                                <div className="flex items-center gap-2 bg-amber-500/10 border border-amber-500/30 p-4 rounded-2xl animate-pulse backdrop-blur-sm">
                                    <AlertCircle className="w-5 h-5 text-amber-500" />
                                    <p className="text-xs font-black text-amber-500 uppercase tracking-widest">⚠️ Chưa có hạng mục nào được chọn từ danh sách phía trên</p>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}
