"use client"
import { Database, RefreshCw, X, Search } from 'lucide-react'
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent } from "@/components/ui/dialog"
import { cn } from "@/lib/utils"

interface Props {
    isGlobalEditing: boolean;
    setIsGlobalEditing: (val: boolean) => void;

    globalSearchName: string;
    setGlobalSearchName: (val: string) => void;
    globalSearchCode: string;
    setGlobalSearchCode: (val: string) => void;
    filterNonVi: boolean;
    setFilterNonVi: (val: boolean) => void;

    globalNewCode: string;
    setGlobalNewCode: (val: string) => void;
    globalNewDonaldson: string;
    setGlobalNewDonaldson: (val: string) => void;
    globalNewName: string;
    setGlobalNewName: (val: string) => void;
    globalNewUnit: string;
    setGlobalNewUnit: (val: string) => void;
    globalNewQuantity: string;
    setGlobalNewQuantity: (val: string) => void;

    matchedGlobalItems: any[];
    globalSelectedKeys: Set<string>;
    setGlobalSelectedKeys: (val: Set<string>) => void;

    globalIsLoading: boolean;
    handleGlobalSave: () => void;
}

export function GlobalEditModal({
    isGlobalEditing, setIsGlobalEditing,
    globalSearchName, setGlobalSearchName,
    globalSearchCode, setGlobalSearchCode,
    filterNonVi, setFilterNonVi,
    globalNewCode, setGlobalNewCode,
    globalNewDonaldson, setGlobalNewDonaldson,
    globalNewName, setGlobalNewName,
    globalNewUnit, setGlobalNewUnit,
    globalNewQuantity, setGlobalNewQuantity,
    matchedGlobalItems,
    globalSelectedKeys, setGlobalSelectedKeys,
    globalIsLoading, handleGlobalSave
}: Props) {
    return (
        <Dialog open={isGlobalEditing} onOpenChange={setIsGlobalEditing}>
            <DialogContent className="max-w-xl bg-white rounded-3xl p-8 shadow-2xl border-none">
                <div className="space-y-6">
                    <div className="flex items-center gap-4">
                        <div className="w-14 h-14 bg-orange-50 text-orange-600 rounded-2xl flex items-center justify-center">
                            <Database className="w-7 h-7" />
                        </div>
                        <div>
                            <h2 className="text-2xl font-black text-slate-900 leading-tight">
                                Quản lý Mã Vật tư
                            </h2>
                            <p className="text-slate-500 font-medium">
                                Tìm kiếm và thay thế mã hàng loạt trên toàn hệ thống
                            </p>
                        </div>
                    </div>

                    <div className="bg-slate-50 p-6 rounded-2xl border border-slate-100 space-y-4">
                        <h3 className="font-black text-xs uppercase text-slate-400 tracking-wider">1. Điều kiện tìm kiếm</h3>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-bold uppercase text-slate-500">Tên vật tư (chứa)</label>
                                <Input
                                    className="bg-white border-slate-200 h-10 font-bold"
                                    placeholder="vd: Lọc nhớt"
                                    value={globalSearchName}
                                    onChange={(e) => setGlobalSearchName(e.target.value)}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-bold uppercase text-slate-500">Mã hiện tại (chứa)</label>
                                <Input
                                    className="bg-white border-slate-200 h-10 font-bold"
                                    placeholder="vd: 123-ABC"
                                    value={globalSearchCode}
                                    onChange={(e) => setGlobalSearchCode(e.target.value)}
                                />
                            </div>
                        </div>

                        <div className="flex items-center gap-2">
                            <Checkbox
                                id="filterNonVi"
                                checked={filterNonVi}
                                onCheckedChange={(c) => setFilterNonVi(c as boolean)}
                                className="data-[state=checked]:bg-orange-500 border-orange-200"
                            />
                            <label htmlFor="filterNonVi" className="text-xs font-bold text-slate-700 cursor-pointer select-none">
                                Chỉ hiện vật tư chưa chuẩn hóa (Không có mã VI...)
                            </label>
                        </div>

                        <div className="flex items-center gap-2 text-sm text-slate-600 font-medium bg-white px-3 py-2 rounded-lg border border-slate-100 justify-between">
                            <div className="flex items-center gap-2">
                                <Search className="w-4 h-4 text-blue-500" />
                                Tìm thấy <span className="font-black text-blue-600">{matchedGlobalItems.length}</span> hạng mục
                            </div>
                            {matchedGlobalItems.length > 500 && <span className="text-[10px] text-orange-500 font-bold">(Chỉ hiển thị 100)</span>}
                        </div>

                        {matchedGlobalItems.length > 0 && (
                            <div className="max-h-[150px] overflow-y-auto border border-slate-100 rounded-xl bg-white text-xs">
                                <table className="w-full text-left">
                                    <thead className="bg-slate-50 text-[10px] uppercase text-slate-400 font-black sticky top-0 z-10">
                                        <tr>
                                            <th className="px-3 py-2 w-10">
                                                <Checkbox
                                                    checked={matchedGlobalItems.length > 0 && globalSelectedKeys.size === matchedGlobalItems.length}
                                                    onCheckedChange={(checked) => {
                                                        if (checked) setGlobalSelectedKeys(new Set(matchedGlobalItems.map(i => i.uniqueKey)))
                                                        else setGlobalSelectedKeys(new Set())
                                                    }}
                                                />
                                            </th>
                                            <th className="px-3 py-2">Máy/Model</th>
                                            <th className="px-3 py-2">Mức</th>
                                            <th className="px-3 py-2">Tên vật tư</th>
                                            <th className="px-3 py-2">Mã hiện tại</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {matchedGlobalItems.slice(0, 500).map((item) => (
                                            <tr key={item.uniqueKey} className={cn(
                                                "border-t border-slate-50 hover:bg-blue-50/50 cursor-pointer",
                                                globalSelectedKeys.has(item.uniqueKey) ? "bg-blue-50/30" : ""
                                            )}
                                                onClick={() => {
                                                    const newSet = new Set(globalSelectedKeys)
                                                    if (newSet.has(item.uniqueKey)) newSet.delete(item.uniqueKey)
                                                    else newSet.add(item.uniqueKey)
                                                    setGlobalSelectedKeys(newSet)
                                                }}>
                                                <td className="px-3 py-1.5" onClick={(e) => e.stopPropagation()}>
                                                    <Checkbox
                                                        checked={globalSelectedKeys.has(item.uniqueKey)}
                                                        onCheckedChange={(checked) => {
                                                            const newSet = new Set(globalSelectedKeys)
                                                            if (checked) newSet.add(item.uniqueKey)
                                                            else newSet.delete(item.uniqueKey)
                                                            setGlobalSelectedKeys(newSet)
                                                        }}
                                                    />
                                                </td>
                                                <td className="px-3 py-1.5 font-bold text-slate-700">{item.objId}</td>
                                                <td className="px-3 py-1.5 text-slate-500">{item.intervalHours}h</td>
                                                <td className="px-3 py-1.5 font-medium">{item.name}</td>
                                                <td className="px-3 py-1.5 font-mono text-slate-500">{item.idCode || '-'}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>

                    <div className="bg-blue-50/50 p-6 rounded-2xl border border-blue-100 space-y-4">
                        <div className="flex items-center justify-between">
                            <h3 className="font-black text-xs uppercase text-blue-400 tracking-wider">2. Giá trị thay thế</h3>
                            <span className="text-[10px] bg-blue-100 text-blue-600 px-2 py-0.5 rounded font-bold">APPLY ALL</span>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-bold uppercase text-slate-500">Mã vật tư MỚI</label>
                                <Input
                                    className="bg-white border-slate-200 h-10 font-bold text-blue-600"
                                    placeholder="Nhập mã mới..."
                                    value={globalNewCode}
                                    onChange={(e) => setGlobalNewCode(e.target.value.toUpperCase())}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-bold uppercase text-slate-500">Mã Donaldson (nếu có)</label>
                                <Input
                                    className="bg-white border-slate-200 h-10 font-bold text-blue-600"
                                    placeholder="Nhập mã Donaldson..."
                                    value={globalNewDonaldson}
                                    onChange={(e) => setGlobalNewDonaldson(e.target.value.toUpperCase())}
                                />
                            </div>
                            <div className="space-y-1.5 col-span-2">
                                <label className="text-[10px] font-bold uppercase text-slate-500">Tên vật tư</label>
                                <Input
                                    className="bg-white border-slate-200 h-10 font-bold text-slate-700"
                                    placeholder="Tên vật tư..."
                                    value={globalNewName}
                                    onChange={(e) => setGlobalNewName(e.target.value)}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-bold uppercase text-slate-500">Đơn vị tính</label>
                                <Input
                                    className="bg-white border-slate-200 h-10 font-bold text-slate-700"
                                    placeholder="Cái/Bộ/Lít..."
                                    value={globalNewUnit}
                                    onChange={(e) => setGlobalNewUnit(e.target.value)}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-bold uppercase text-slate-500">Số lượng</label>
                                <Input
                                    className="bg-white border-slate-200 h-10 font-bold text-slate-700"
                                    placeholder="SL..."
                                    type="number"
                                    value={globalNewQuantity}
                                    onChange={(e) => setGlobalNewQuantity(e.target.value)}
                                />
                            </div>
                        </div>
                    </div>

                    <div className="flex gap-3 pt-2">
                        <Button
                            variant="outline"
                            className="flex-1 rounded-2xl h-12 border-slate-200 font-bold"
                            onClick={() => setIsGlobalEditing(false)}
                        >
                            <X className="w-4 h-4 mr-2" />
                            Đóng
                        </Button>
                        <Button
                            className="flex-[2] rounded-2xl h-12 bg-orange-600 hover:bg-orange-700 font-bold shadow-lg shadow-orange-200 text-white"
                            onClick={handleGlobalSave}
                            disabled={globalSelectedKeys.size === 0 || (!globalNewCode && !globalNewDonaldson && !globalNewName) || globalIsLoading}
                        >
                            {globalIsLoading ? <RefreshCw className="w-4 h-4 mr-2 animate-spin" /> : <Database className="w-4 h-4 mr-2" />}
                            Cập nhật {globalSelectedKeys.size} mục
                        </Button>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    )
}
