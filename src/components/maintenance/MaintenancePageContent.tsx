"use client"

import { useState, useMemo } from "react"
import { format } from "date-fns"
import { 
    Search, Wrench, Calendar, Settings, Plus, ArrowLeft, 
    Tractor, History, Package, Clock, CheckCircle2, X 
} from "lucide-react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { RepairHistoryTable } from "./RepairHistoryTable"
import { MaintenanceHistoryTable } from "./MaintenanceHistoryTable"
import { MaintenanceConfig } from "./MaintenanceConfig"
import { RepairMaintenanceImport } from "./RepairMaintenanceImport"
import Link from "next/link"

interface MaintenancePageContentProps {
    initialLogs: any[]
}

export function MaintenancePageContent({ initialLogs }: MaintenancePageContentProps) {
    const [searchTerm, setSearchTerm] = useState("")
    const [selectedAsset, setSelectedAsset] = useState<string | null>(null)

    // 1. Group logs by Asset Code to create a list of machines
    const assetSummary = useMemo(() => {
        const summary = new Map<string, {
            code: string,
            repairCount: number,
            maintCount: number,
            lastDate: string,
            lastTask: string
        }>()

        initialLogs.forEach(log => {
            const code = log.machine_code
            if (!code || code === 'N/A') return

            const existing = summary.get(code)
            const logDate = log.date ? new Date(log.date) : new Date(0)
            
            if (!existing) {
                summary.set(code, {
                    code,
                    repairCount: log.type === 'repair' ? 1 : 0,
                    maintCount: log.type === 'maintenance' ? 1 : 0,
                    lastDate: log.date,
                    lastTask: log.task_name
                })
            } else {
                if (log.type === 'repair') existing.repairCount++
                else existing.maintCount++

                const existingDate = existing.lastDate ? new Date(existing.lastDate) : new Date(0)
                if (logDate > existingDate) {
                    existing.lastDate = log.date
                    existing.lastTask = log.task_name
                }
            }
        })

        return Array.from(summary.values()).sort((a, b) => b.code.localeCompare(a.code))
    }, [initialLogs])

    // 2. Filter assets by search term
    const filteredAssets = useMemo(() => {
        if (!searchTerm) return assetSummary
        const terms = searchTerm.toLowerCase().split(/\s+/).filter(Boolean)
        if (terms.length === 0) return assetSummary
        return assetSummary.filter(a => 
            terms.some(term => a.code.toLowerCase().includes(term))
        )
    }, [assetSummary, searchTerm])

    // 3. Get logs for selected asset
    const selectedAssetLogs = useMemo(() => {
        if (!selectedAsset) return []
        return initialLogs
            .filter(log => log.machine_code === selectedAsset)
            .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    }, [selectedAsset, initialLogs])

    return (
        <div className="space-y-6">
            {/* Header Area */}
            <div>
                <Link href="/" className="flex items-center gap-2 text-sm text-gray-500 mb-2 hover:text-gray-900 transition-colors cursor-pointer w-fit">
                    <ArrowLeft className="h-4 w-4" />
                    <span>Trở về Dashboard</span>
                </Link>
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-gray-900 flex items-center gap-2">
                            <Wrench className="text-blue-600" />
                            Nhật ký Kỹ thuật & Bảo dưỡng
                        </h1>
                        <p className="text-gray-500 text-sm">Tra cứu lịch sử sửa chữa, thay thế vật tư theo từng mã tài sản.</p>
                    </div>
                    <div className="flex gap-2">
                        <RepairMaintenanceImport type="maintenance" />
                        <Button className="bg-blue-600 hover:bg-blue-700 shadow-sm rounded-xl">
                            <Plus className="h-4 w-4 mr-2" />
                            <span>Tạo phiếu mới</span>
                        </Button>
                    </div>
                </div>
            </div>

            {/* Search Area */}
            <div className="relative max-w-md">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input 
                    placeholder="Tìm mã tài sản (VD: 101, 205...)" 
                    className="pl-10 h-12 bg-white border-slate-200 rounded-xl shadow-sm focus:ring-2 focus:ring-blue-500/20 transition-all"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                />
            </div>

            {/* Assets Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {filteredAssets.map((asset) => (
                    <button
                        key={asset.code}
                        onClick={() => setSelectedAsset(asset.code)}
                        className="group flex flex-col p-5 bg-white border border-slate-200 rounded-2xl shadow-sm hover:shadow-md hover:border-blue-200 transition-all text-left relative overflow-hidden"
                    >
                        <div className="absolute top-0 right-0 p-3 opacity-10 group-hover:opacity-20 transition-opacity">
                            <Tractor className="w-12 h-12 text-blue-600" />
                        </div>
                        
                        <div className="flex items-center gap-2 mb-3">
                            <Badge className="bg-blue-50 text-blue-700 border-blue-100 text-sm font-black px-3 py-1 rounded-lg">
                                {asset.code}
                            </Badge>
                            {asset.repairCount > 0 && (
                                <span className="flex items-center gap-1 text-[10px] font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded border border-rose-100">
                                    {asset.repairCount} Sửa chữa
                                </span>
                            )}
                        </div>

                        <div className="space-y-2 flex-1">
                            <div className="text-xs text-slate-400 font-medium uppercase tracking-wider">Lần cuối: {asset.lastDate ? format(new Date(asset.lastDate), 'dd/MM/yyyy') : '---'}</div>
                            <div className="text-sm font-bold text-slate-700 line-clamp-2 leading-tight group-hover:text-blue-700 transition-colors">
                                {asset.lastTask}
                            </div>
                        </div>

                        <div className="mt-4 pt-4 border-t border-slate-50 flex items-center justify-between text-blue-600">
                            <span className="text-xs font-bold flex items-center gap-1">
                                <History className="w-3 h-3" /> Xem chi tiết lịch sử
                            </span>
                            <div className="w-6 h-6 rounded-full bg-blue-50 flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-all">
                                <Plus className="w-3 h-3" />
                            </div>
                        </div>
                    </button>
                ))}

                {filteredAssets.length === 0 && (
                    <div className="col-span-full py-20 text-center bg-slate-50 rounded-2xl border-2 border-dashed border-slate-200">
                        <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
                            <Search className="w-8 h-8 text-slate-300" />
                        </div>
                        <h3 className="text-lg font-bold text-slate-800">Không tìm thấy mã tài sản nào</h3>
                        <p className="text-slate-500">Thử tìm kiếm với mã khác hoặc xóa lọc.</p>
                    </div>
                )}
            </div>

            {/* Detail Modal */}
            <Dialog open={!!selectedAsset} onOpenChange={(open) => !open && setSelectedAsset(null)}>
                <DialogContent className="max-w-6xl max-h-[90vh] overflow-hidden flex flex-col p-0 border-none shadow-2xl rounded-3xl">
                    <DialogHeader className="p-6 bg-gradient-to-br from-blue-600 to-indigo-700 text-white shrink-0">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-4">
                                <div className="w-12 h-12 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center">
                                    <Tractor className="w-7 h-7 text-white" />
                                </div>
                                <div>
                                    <DialogTitle className="text-2xl font-black">Lịch sử thiết bị: {selectedAsset}</DialogTitle>
                                    <p className="text-blue-100 text-sm opacity-80">Tổng cộng {selectedAssetLogs.length} bản ghi sửa chữa & bảo dưỡng</p>
                                </div>
                            </div>
                            <button 
                                onClick={() => setSelectedAsset(null)}
                                className="w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center transition-all"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                    </DialogHeader>

                    <div className="flex-1 overflow-y-auto p-6 bg-slate-50">
                        <Tabs defaultValue="all" className="w-full">
                            <TabsList className="bg-slate-200/50 p-1 rounded-xl mb-6">
                                <TabsTrigger value="all" className="rounded-lg font-bold data-[state=active]:bg-white">Tất cả</TabsTrigger>
                                <TabsTrigger value="repairs" className="rounded-lg font-bold data-[state=active]:bg-white">Sửa chữa</TabsTrigger>
                                <TabsTrigger value="maint" className="rounded-lg font-bold data-[state=active]:bg-white">Bảo dưỡng</TabsTrigger>
                            </TabsList>

                            <TabsContent value="all" className="mt-0">
                                <RepairHistoryTable logs={selectedAssetLogs} />
                            </TabsContent>
                            
                            <TabsContent value="repairs" className="mt-0">
                                <RepairHistoryTable logs={selectedAssetLogs.filter(l => l.type === 'repair')} />
                            </TabsContent>

                            <TabsContent value="maint" className="mt-0">
                                <MaintenanceHistoryTable logs={selectedAssetLogs.filter(l => l.type === 'maintenance')} />
                            </TabsContent>
                        </Tabs>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    )
}
