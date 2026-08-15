"use client"
import { Plus, Pencil, X, Save } from 'lucide-react'
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent } from "@/components/ui/dialog"

interface Props {
    editingItem: { interval: string, index: number | null, data: any } | null;
    setEditingItem: (val: any) => void;
    handleSaveEdit: () => void;
}

export function EditItemModal({ editingItem, setEditingItem, handleSaveEdit }: Props) {
    if (!editingItem) return null;

    return (
        <Dialog open={!!editingItem} onOpenChange={(open) => !open && setEditingItem(null)}>
            <DialogContent className="max-w-md bg-white rounded-3xl p-6 shadow-2xl border-none">
                <div className="space-y-6">
                    <div className="flex items-center gap-3">
                        <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center">
                            {editingItem.index === null ? <Plus className="w-6 h-6" /> : <Pencil className="w-6 h-6" />}
                        </div>
                        <div>
                            <h2 className="text-xl font-black text-slate-900 leading-tight">
                                {editingItem.index === null ? "Thêm vật tư mới" : "Chỉnh sửa vật tư"}
                            </h2>
                            <p className="text-slate-500 text-sm">
                                {editingItem.index === null ? "Thêm một hạng mục bảo dưỡng mới" : "Cập nhật thông số kỹ thuật cho định mức"}
                            </p>
                        </div>
                    </div>

                    <div className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Mã vật tư (ID)</label>
                                <Input
                                    className="rounded-xl border-slate-200 h-12 font-bold"
                                    value={editingItem.data.idCode || ''}
                                    onChange={(e) => {
                                        const val = e.target.value.toUpperCase();
                                        setEditingItem({ ...editingItem, data: { ...editingItem.data, idCode: val } });
                                    }}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Mã Donaldson</label>
                                <Input
                                    className="rounded-xl border-slate-200 h-12 font-bold"
                                    value={editingItem.data.donaldsonCode || ''}
                                    onChange={(e) => setEditingItem({ ...editingItem, data: { ...editingItem.data, donaldsonCode: e.target.value } })}
                                />
                            </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                            <div className="space-y-1.5 sm:col-span-1">
                                <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider">
                                    Mức (Giờ){editingItem.index === null && <span className="text-red-500 ml-0.5">*</span>}
                                </label>
                                <Input
                                    type="number"
                                    readOnly={editingItem.index !== null}
                                    className={`rounded-xl border-slate-200 h-12 font-bold ${editingItem.index !== null
                                            ? 'text-slate-400 bg-slate-50 cursor-not-allowed'
                                            : 'text-blue-600 bg-blue-50 focus:ring-blue-300'
                                        }`}
                                    value={editingItem.interval || ''}
                                    onChange={(e) => editingItem.index === null && setEditingItem({ ...editingItem, interval: e.target.value })}
                                    placeholder={editingItem.index === null ? 'VD: 250' : ''}
                                />
                            </div>
                            <div className="space-y-1.5 sm:col-span-3">
                                <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Tên vật tư <span className="text-red-500">*</span></label>
                                <Input
                                    className="rounded-xl border-slate-200 h-12 font-bold"
                                    value={editingItem.data.name}
                                    onChange={(e) => setEditingItem({ ...editingItem, data: { ...editingItem.data, name: e.target.value } })}
                                />
                            </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Đơn vị tính</label>
                                <Input
                                    className="rounded-xl border-slate-200 h-12 font-bold"
                                    value={editingItem.data.unit}
                                    onChange={(e) => setEditingItem({ ...editingItem, data: { ...editingItem.data, unit: e.target.value } })}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Số lượng YC</label>
                                <Input
                                    className="rounded-xl border-slate-200 h-12 font-bold"
                                    value={editingItem.data.quantity}
                                    onChange={(e) => setEditingItem({ ...editingItem, data: { ...editingItem.data, quantity: e.target.value } })}
                                />
                            </div>
                        </div>
                        <div className="flex gap-3 pt-2">
                            <Button
                                variant="outline"
                                className="flex-1 rounded-2xl h-12 border-slate-200 font-bold"
                                onClick={() => setEditingItem(null)}
                            >
                                <X className="w-4 h-4 mr-2" />
                                Hủy
                            </Button>
                            <Button
                                className="flex-1 rounded-2xl h-12 bg-blue-600 hover:bg-blue-700 font-bold shadow-lg shadow-blue-200"
                                onClick={handleSaveEdit}
                            >
                                <Save className="w-4 h-4 mr-2" />
                                Lưu thay đổi
                            </Button>
                        </div>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    )
}
