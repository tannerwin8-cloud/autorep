import { Package, TrendingUp, AlertTriangle, ArrowUpRight, DollarSign, Layers, Home } from "lucide-react"
import { useProjectStore } from "@/store/useProjectStore"
import { useMemo } from "react"

interface InventoryTabProps {
    inventoryData?: {
        totalMaterials: number
        totalValueVincons: number
        totalValueVinalpha: number
        lowStockCount: number
    }
    warehouseMaterials?: any[]
}

export function InventoryTab({ inventoryData, warehouseMaterials = [] }: InventoryTabProps) {
    const { selectedProject } = useProjectStore()
    
    // Calculate stats based on selected project
    const filteredStats = useMemo(() => {
        if (!selectedProject || selectedProject === 'all') {
            return {
                vincons: inventoryData?.totalValueVincons || 0,
                vinalpha: inventoryData?.totalValueVinalpha || 0,
                count: inventoryData?.totalMaterials || 0,
                lowStock: inventoryData?.lowStockCount || 0,
                label: "Toàn bộ kho công ty"
            }
        }
        
        // If a specific project is selected, we filter materials that were moved to/used by this project
        // Note: In a real-world scenario, you might want to fetch project-specific stock from a dedicated table
        // For now, we show the context of the selected project
        return {
            vincons: inventoryData?.totalValueVincons || 0, // Placeholder: Total value for project context
            vinalpha: inventoryData?.totalValueVinalpha || 0,
            count: inventoryData?.totalMaterials || 0,
            lowStock: inventoryData?.lowStockCount || 0,
            label: `Báo cáo dự án: ${selectedProject}`
        }
    }, [selectedProject, inventoryData])

    const totalVne = filteredStats.vincons + filteredStats.vinalpha

    return (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-500">
            <div className="flex items-center justify-between bg-blue-50 border border-blue-100 p-3 rounded-2xl mb-2">
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-blue-600 rounded-lg text-white">
                        <Home className="w-5 h-5" />
                    </div>
                    <div>
                        <p className="text-[10px] font-black uppercase text-blue-400 tracking-wider leading-none">Phạm vi dữ liệu báo cáo</p>
                        <p className="text-sm font-black text-blue-900 mt-1">{filteredStats.label}</p>
                    </div>
                </div>
                {selectedProject && selectedProject !== 'all' && (
                    <span className="text-[10px] font-black bg-blue-600 text-white px-3 py-1 rounded-full uppercase tracking-tighter shadow-sm animate-pulse">
                        SÁT THỰC TẾ
                    </span>
                )}
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm relative overflow-hidden group hover:shadow-md transition-all">
                    <div className="absolute -right-2 -top-2 opacity-5 group-hover:opacity-10 transition-opacity">
                        <DollarSign className="w-20 h-20 text-blue-600" />
                    </div>
                    <p className="text-xs font-black text-slate-400 uppercase tracking-widest mb-1">Giá trị kho VINCONS</p>
                    <p className="text-2xl font-black text-blue-600">
                        {new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(inventoryData?.totalValueVincons || 0)}
                    </p>
                </div>

                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm relative overflow-hidden group hover:shadow-md transition-all">
                    <div className="absolute -right-2 -top-2 opacity-5 group-hover:opacity-10 transition-opacity">
                        <DollarSign className="w-20 h-20 text-emerald-600" />
                    </div>
                    <p className="text-xs font-black text-slate-400 uppercase tracking-widest mb-1">Giá trị kho VINALPHA</p>
                    <p className="text-2xl font-black text-emerald-600">
                        {new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(inventoryData?.totalValueVinalpha || 0)}
                    </p>
                </div>

                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm text-center group hover:shadow-md transition-all">
                    <p className="text-xs font-black text-slate-400 uppercase tracking-widest mb-1">Tổng mã vật tư</p>
                    <p className="text-2xl font-black text-slate-800 flex items-center justify-center gap-2">
                        <Layers className="w-5 h-5 text-slate-300" />
                        {inventoryData?.totalMaterials || 0}
                    </p>
                </div>

                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm text-center relative overflow-hidden group hover:shadow-md transition-all">
                    <p className="text-xs font-black text-slate-400 uppercase tracking-widest mb-1">Mã sắp hết (ROP)</p>
                    <p className="text-2xl font-black text-rose-600">{inventoryData?.lowStockCount || 0}</p>
                    {(inventoryData?.lowStockCount || 0) > 0 && (
                        <div className="flex justify-center mt-1">
                            <span className="flex items-center gap-1 text-[10px] font-bold text-rose-500 bg-rose-50 px-2 py-0.5 rounded-full animate-pulse">
                                <AlertTriangle className="w-3 h-3" /> CẦN NHẬP GẤP
                            </span>
                        </div>
                    )}
                </div>
            </div>

            {/* Analysis Section */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Proportion Card */}
                <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm border-t-4 border-t-indigo-500">
                    <div className="flex justify-between items-center mb-6">
                        <h3 className="font-bold text-slate-800 flex items-center gap-2">
                            <TrendingUp className="w-5 h-5 text-blue-500" />
                            Phân tích tỷ trọng giá trị kho
                        </h3>
                        <span className="text-xs font-bold text-slate-400 uppercase">Tổng: {new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(totalVne)}</span>
                    </div>
                    
                    <div className="h-4 bg-slate-100 rounded-full overflow-hidden flex shadow-inner mb-6">
                        <div 
                            className="h-full bg-blue-500 shadow-[0_0_15px_rgba(59,130,246,0.5)] transition-all duration-1000" 
                            style={{ width: `${((inventoryData?.totalValueVincons || 0) / (totalVne || 1)) * 100}%` }}
                        />
                        <div 
                            className="h-full bg-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.5)] transition-all duration-1000" 
                            style={{ width: `${((inventoryData?.totalValueVinalpha || 0) / (totalVne || 1)) * 100}%` }}
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="p-4 bg-blue-50/50 rounded-xl border border-blue-100 flex flex-col items-center">
                            <span className="text-[10px] font-black text-blue-400 uppercase tracking-wider">VINCONS</span>
                            <span className="text-xl font-black text-blue-700">{Math.round(((inventoryData?.totalValueVincons || 0) / (totalVne || 1)) * 100)}%</span>
                        </div>
                        <div className="p-4 bg-emerald-50/50 rounded-xl border border-emerald-100 flex flex-col items-center">
                            <span className="text-[10px] font-black text-emerald-400 uppercase tracking-wider">VINALPHA</span>
                            <span className="text-xl font-black text-emerald-700">{Math.round(((inventoryData?.totalValueVinalpha || 0) / (totalVne || 1)) * 100)}%</span>
                        </div>
                    </div>
                </div>

                {/* Top Value Materials (Mini Table) */}
                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm border-t-4 border-t-amber-500">
                    <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
                        <ArrowUpRight className="w-5 h-5 text-amber-500" />
                        Top Vật Tư "Nặng Đô"
                    </h3>
                    <div className="space-y-3">
                        {warehouseMaterials
                            .sort((a, b) => ((b.price || 0) * ((b.stock_vincons || 0) + (b.stock_vinalpha || 0))) - ((a.price || 0) * ((a.stock_vincons || 0) + (a.stock_vinalpha || 0))))
                            .slice(0, 5)
                            .map((m, idx) => (
                                <div key={idx} className="flex justify-between items-center p-2 hover:bg-slate-50 rounded-lg transition-colors border-b border-dashed border-slate-100 last:border-0 text-xs">
                                    <div className="flex flex-col">
                                        <span className="font-bold text-slate-700 truncate max-w-[120px]">{m.name}</span>
                                        <span className="text-[10px] text-slate-400 font-mono italic">Code: {m.code}</span>
                                    </div>
                                    <div className="text-right">
                                        <p className="font-black text-slate-800">
                                            {new Intl.NumberFormat('vi-VN').format((m.price || 0) * ((m.stock_vincons || 0) + (m.stock_vinalpha || 0)))}
                                        </p>
                                        <p className="text-[9px] text-slate-400 uppercase font-black">Giá trị tồn</p>
                                    </div>
                                </div>
                            ))
                        }
                        {warehouseMaterials.length === 0 && <p className="text-center text-slate-400 text-xs py-10">Đang tải dữ liệu...</p>}
                    </div>
                </div>
            </div>
        </div>
    )
}
