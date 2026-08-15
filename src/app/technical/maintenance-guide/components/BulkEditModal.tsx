"use client"
import { RefreshCw, X, Save, Pencil } from 'lucide-react'
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent } from "@/components/ui/dialog"

interface Props {
    isBulkEditing: boolean;
    setIsBulkEditing: (val: boolean) => void;
    selectedItems: any[];
    bulkCode: { idCode: string, donaldsonCode: string, name: string, unit: string, quantity: string };
    setBulkCode: (val: any) => void;
    handleBulkSave: () => void;
}

export function BulkEditModal({ isBulkEditing, setIsBulkEditing, selectedItems, bulkCode, setBulkCode, handleBulkSave }: Props) {
    return (
        <Dialog open={isBulkEditing} onOpenChange={setIsBulkEditing}>
            <DialogContent className="max-w-md bg-white rounded-3xl p-6 shadow-2xl border-none">
                <div className="space-y-6">
                    <div className="flex items-center gap-3">
                        <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center">
                            <RefreshCw className="w-6 h-6" />
                        </div>
                        <div>
                            <h2 className="text-xl font-black text-slate-900 leading-tight">
                                Cập nhật hàng loạt
                            </h2>
                            <p className="text-slate-500 text-sm">
                                Áp dụng mã vật tư cho {selectedItems.length} hạng mục đã chọn
                            </p>
                        </div>
                    </div>

                    <div className="space-y-4">
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Mã vật tư mới</label>
                            <Input
                                className="rounded-xl border-slate-200 h-12 font-bold"
                                placeholder="Nhập mã..."
                                value={bulkCode.idCode}
                                onChange={(e) => {
                                    const val = e.target.value.toUpperCase();
                                    setBulkCode((prev: any) => ({ ...prev, idCode: val }));
                                }}
                            />
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Mã Donaldson (nếu có)</label>
                            <Input
                                className="rounded-xl border-slate-200 h-12 font-bold"
                                placeholder="Nhập mã Donaldson..."
                                value={bulkCode.donaldsonCode}
                                onChange={(e) => setBulkCode((prev: any) => ({ ...prev, donaldsonCode: e.target.value }))}
                            />
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Tên vật tư</label>
                            <Input
                                className="rounded-xl border-slate-200 h-12 font-bold"
                                placeholder="Tên vật tư..."
                                value={bulkCode.name}
                                onChange={(e) => setBulkCode((prev: any) => ({ ...prev, name: e.target.value }))}
                            />
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Đơn vị tính</label>
                            <Input
                                className="rounded-xl border-slate-200 h-12 font-bold"
                                placeholder="Đơn vị tính..."
                                value={bulkCode.unit}
                                onChange={(e) => setBulkCode((prev: any) => ({ ...prev, unit: e.target.value }))}
                            />
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Số lượng</label>
                            <Input
                                className="rounded-xl border-slate-200 h-12 font-bold"
                                placeholder="Số lượng..."
                                type="number"
                                value={bulkCode.quantity}
                                onChange={(e) => setBulkCode((prev: any) => ({ ...prev, quantity: e.target.value }))}
                            />
                        </div>

                        <div className="flex gap-3 pt-2">
                            <Button
                                variant="outline"
                                className="flex-1 rounded-2xl h-12 border-slate-200 font-bold"
                                onClick={() => setIsBulkEditing(false)}
                            >
                                <X className="w-4 h-4 mr-2" />
                                Hủy
                            </Button>
                            <Button
                                className="flex-1 rounded-2xl h-12 bg-blue-600 hover:bg-blue-700 font-bold shadow-lg shadow-blue-200"
                                onClick={handleBulkSave}
                            >
                                <Save className="w-4 h-4 mr-2" />
                                Áp dụng
                            </Button>
                        </div>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    )
}
