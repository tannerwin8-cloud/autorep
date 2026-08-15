import React from 'react'
import { cn } from "@/lib/utils"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Plus, Package, Pencil, Trash2, Clock } from "lucide-react"
import { MaterialItem, WarehouseMaterial } from '@/types'
import { Badge } from "@/components/ui/badge"
import { MaintenanceIntervalSelector } from './MaintenanceIntervalSelector'

interface RepairMaterialsTabProps {
    ticketCode: string;
    setTicketCode: (v: string) => void;
    materials: MaterialItem[];
    warehouseMaterials: WarehouseMaterial[];
    newItem: MaterialItem;
    setNewItem: (item: MaterialItem) => void;
    editingIndex: number | null;
    handleMaterialInput: (e: React.ChangeEvent<HTMLInputElement>) => void;
    handleQuantityChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
    handleAddItem: () => void;
    handleEditItem: (idx: number) => void;
    handleRemoveItem: (idx: number) => void;
    handleCancelEdit: () => void;
    machineCode?: string;
    currentProjectId?: number | null;
    activeProjectIds?: string[];
    projectName?: string; // Tên dự án để xác định Vinalpha hay Vincons
    serviceType?: string;
    onAddBulkMaterials?: (items: any[]) => void;
}

export const RepairMaterialsTab: React.FC<RepairMaterialsTabProps> = ({
    ticketCode,
    setTicketCode,
    materials,
    warehouseMaterials,
    newItem,
    setNewItem,
    editingIndex,
    handleMaterialInput,
    handleQuantityChange,
    handleAddItem,
    handleEditItem,
    handleRemoveItem,
    handleCancelEdit,
    machineCode,
    currentProjectId,
    activeProjectIds,
    projectName,
    serviceType,
    onAddBulkMaterials
}) => {
    // Xác định công ty từ tên dự án: có "vinalpha" → VINALPHA (prefix VAP), còn lại → VINCONS (prefix VI)
    const isVinalpha = React.useMemo(() =>
        (projectName || "").toLowerCase().includes("vinalpha")
    , [projectName]);
    const companyLabel = isVinalpha ? "VINALPHA" : "VINCONS";
    const codePrefix = isVinalpha ? "VAP" : "VI";
    const [showSuggestions, setShowSuggestions] = React.useState(false);
    const [searchQuery, setSearchQuery] = React.useState("");

    // Sync search query với giá trị đang nhập (nếu thợ gõ nhanh)
    React.useEffect(() => {
        if (newItem.material_name !== searchQuery) {
            setSearchQuery(newItem.material_name || "");
        }
    }, [newItem.material_name]);

    // Hàm chuẩn hóa tiếng Việt để tìm kiếm chính xác
    const normalizeString = (str: string) => {
        return str.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    };

    // Filter logic: Tìm theo Tên hoặc Mã + lọc theo prefix công ty + Sắp xếp theo dự án
    const filteredMaterials = React.useMemo(() => {
        const q = normalizeString(searchQuery.trim());
        if (!q) return [];
        
        let matches = warehouseMaterials.filter(m => {
            // Lọc theo prefix mã vật tư theo công ty của dự án
            const code = (m.code || "").toUpperCase();
            const matchesCompany = code.startsWith(codePrefix);
            if (!matchesCompany) return false;

            return (
                normalizeString(m.name).includes(q) ||
                normalizeString(code).includes(normalizeString(q))
            );
        });

        // Sắp xếp: Ưu tiên vật tư thuộc dự án hiện tại (hoặc các dự án nhánh của nó)
        if (activeProjectIds && activeProjectIds.length > 0) {
            matches.sort((a, b) => {
                const aMatch = activeProjectIds.includes(String(a.project_id)) ? 0 : 1;
                const bMatch = activeProjectIds.includes(String(b.project_id)) ? 0 : 1;
                return aMatch - bMatch;
            });
        } else if (currentProjectId) {
            matches.sort((a, b) => {
                const aMatch = a.project_id === currentProjectId ? 0 : 1;
                const bMatch = b.project_id === currentProjectId ? 0 : 1;
                return aMatch - bMatch;
            });
        }

        return matches.slice(0, 15);
    }, [searchQuery, warehouseMaterials, currentProjectId, activeProjectIds, codePrefix]);
    return (
        <div className="space-y-4">
            {serviceType === 'maintenance' && machineCode && (
                <div className="bg-blue-50/50 p-4 rounded-2xl border border-blue-100/50 space-y-3">
                    <div className="flex items-center justify-between">
                        <Label className="text-[10px] font-black text-blue-600 uppercase tracking-widest leading-none flex items-center gap-1.5">
                            <Clock className="w-3 h-3" /> Lấy vật tư từ định mức chuẩn
                        </Label>
                        <Badge variant="outline" className="text-[9px] bg-white border-blue-200 text-blue-600 font-bold uppercase py-0 px-2 h-4">Mới</Badge>
                    </div>
                    <MaintenanceIntervalSelector
                        machineCode={machineCode}
                        currentMaterials={materials}
                        onAddItems={(items) => onAddBulkMaterials?.(items)}
                    />
                </div>
            )}
            <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm space-y-2">
                <Label className="text-xs font-bold text-slate-500 uppercase">Mã phiếu VT (Thủ kho điền)</Label>
                <Input
                    value={ticketCode}
                    onChange={(e) => setTicketCode(e.target.value)}
                    placeholder="Nhập mã phiếu vật tư..."
                    className="font-mono text-sm font-bold text-blue-700 bg-blue-50 border-blue-100 focus-visible:ring-blue-500"
                />
            </div>

            <div className="bg-slate-50 p-4 rounded-xl space-y-3">
                <h4 className="font-semibold flex items-center gap-2">
                    <Plus className="w-4 h-4 text-blue-600" /> Thêm vật tư mới
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                    <div className="col-span-1 sm:col-span-2 lg:col-span-2 relative">
                        <Label className="text-xs font-bold text-slate-500 uppercase">Tên vật tư (hoặc Mã VI)</Label>
                        <div className="relative group">
                            <Input
                                value={newItem.material_name}
                                onChange={(e) => {
                                    handleMaterialInput(e);
                                    setSearchQuery(e.target.value);
                                    setShowSuggestions(true);
                                }}
                                onFocus={() => setShowSuggestions(true)}
                                onBlur={() => {
                                    // Delay một chút để cho phép click vào menu rồi mới đóng
                                    setTimeout(() => setShowSuggestions(false), 200);
                                }}
                                name="material_name"
                                placeholder="Nhập tên hoặc mã..."
                                className="h-11 rounded-xl bg-white border-slate-200 relative z-[95]"
                                autoComplete="off"
                            />
                            
                            {/* Custom Suggestions Dropdown */}
                            {showSuggestions && filteredMaterials.length > 0 && (
                                <div className="absolute z-[1000] left-0 right-0 mt-2 bg-white border-2 border-blue-100 rounded-2xl shadow-2xl max-h-[70vh] overflow-y-auto ring-8 ring-blue-500/5 animate-in fade-in zoom-in-95 duration-200">
                                    <div className="p-3 border-b bg-blue-50/50 flex justify-between items-center sticky top-0 z-10">
                                        <span className="text-[10px] font-black text-blue-400 tracking-widest uppercase">GỢI Ý VẬT TƯ TỒN KHO</span>
                                        <Badge
                                            variant="outline"
                                            className={cn(
                                                "text-[9px] font-black px-2 border",
                                                isVinalpha
                                                    ? "bg-purple-50 text-purple-700 border-purple-200"
                                                    : "bg-blue-50 text-blue-700 border-blue-200"
                                            )}
                                        >
                                            {companyLabel} · Mã {codePrefix}*
                                        </Badge>
                                    </div>
                                    {filteredMaterials.map((m) => {
                                        const stock = (m.stock_vincons || 0) + (m.stock_vinalpha || 0) || m.stock || 0;

                                        return (
                                            <div
                                                key={m.id}
                                                className="p-4 hover:bg-blue-50 cursor-pointer border-b border-slate-50 last:border-0 transition-colors active:bg-blue-100"
                                                onMouseDown={(e) => {
                                                    e.preventDefault();
                                                    const updatedItem = {
                                                        ...newItem,
                                                        material_name: m.name,
                                                        material_code: m.code || newItem.material_code,
                                                        unit: m.unit || newItem.unit
                                                    };
                                                    setNewItem(updatedItem);
                                                    setSearchQuery(m.name);
                                                    setShowSuggestions(false);
                                                }}
                                            >
                                                <div className="flex justify-between items-center gap-3">
                                                    <div className="flex-1 min-w-0">
                                                        <div className="font-bold text-sm sm:text-base text-slate-900 leading-tight truncate">{m.name}</div>
                                                        <div className="text-[10px] sm:text-xs text-slate-400 font-mono italic mt-0.5">Mã: {m.code || 'N/A'}</div>
                                                    </div>
                                                    <div className="flex flex-col items-end shrink-0">
                                                        <Badge 
                                                            variant={stock > 0 ? "outline" : "destructive"} 
                                                            className={cn(
                                                                "text-[10px] h-6 px-2 font-black", 
                                                                stock > 0 ? "border-blue-200 text-blue-600 bg-blue-50/50" : ""
                                                            )}
                                                        >
                                                            {stock} {m.unit || 'Bản'}
                                                        </Badge>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3 col-span-1 sm:col-span-2 lg:col-span-2">
                        <div className="space-y-1">
                            <Label className="text-xs font-bold text-slate-500 uppercase">Mã VT (Nếu có)</Label>
                            <Input
                                value={newItem.material_code}
                                onChange={handleMaterialInput}
                                name="material_code"
                                placeholder="Mã..."
                                className="h-11 rounded-xl bg-slate-50 border-slate-200"
                            />
                        </div>
                        <div className="space-y-1">
                            <Label className="text-xs font-bold text-slate-500 uppercase">Đơn vị</Label>
                            <Input
                                value={newItem.unit}
                                onChange={e => setNewItem({ ...newItem, unit: e.target.value })}
                                className="h-11 rounded-xl bg-white border-slate-200"
                            />
                        </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2 col-span-1 sm:col-span-2 lg:col-span-2">
                        <div className="space-y-1">
                            <Label className="text-[10px] font-black text-slate-400 uppercase truncate">Đề nghị</Label>
                            <Input
                                type="number"
                                value={newItem.quantity_requested}
                                name="quantity_requested"
                                onChange={handleQuantityChange}
                                className="h-11 rounded-xl bg-white border-slate-300 px-2 text-center font-bold"
                            />
                        </div>
                        <div className="space-y-1">
                            <Label className="text-[10px] font-black text-slate-400 uppercase truncate">Thực xuất</Label>
                            <Input
                                type="number"
                                value={newItem.quantity_issued || 0}
                                name="quantity_issued"
                                onChange={handleQuantityChange}
                                className="h-11 rounded-xl bg-blue-50 border-blue-200 px-2 text-center font-bold text-blue-700"
                            />
                        </div>
                        <div className="space-y-1">
                            <Label className="text-[10px] font-black text-slate-400 uppercase truncate">Thu hồi</Label>
                            <Input
                                type="number"
                                value={newItem.quantity_returned || 0}
                                name="quantity_returned"
                                onChange={handleQuantityChange}
                                className="h-11 rounded-xl bg-orange-50 border-orange-200 px-2 text-center font-bold text-orange-700"
                            />
                        </div>
                    </div>
                    <div className="col-span-1 sm:col-span-2 lg:col-span-3">
                        <Label className="text-xs font-bold text-slate-500 uppercase">Ghi chú</Label>
                        <Input
                            value={newItem.notes}
                            onChange={e => setNewItem({ ...newItem, notes: e.target.value })}
                            className="h-11 rounded-xl bg-white border-slate-200"
                            placeholder="..."
                        />
                    </div>
                    <div className="col-span-1 sm:col-span-2 lg:col-span-1 flex items-end">
                        <div className="flex gap-2 w-full">
                            {editingIndex !== null && (
                                <Button onClick={handleCancelEdit} variant="outline" size="sm" className="flex-1 h-11 rounded-xl border-red-200 text-red-600 hover:bg-red-50 text-xs font-bold">Hủy</Button>
                            )}
                            <Button onClick={handleAddItem} disabled={!newItem.material_name} size="sm" className={`flex-1 h-11 rounded-xl text-white text-xs font-bold shadow-md transition-all active:scale-95 ${editingIndex !== null ? 'bg-orange-500 hover:bg-orange-600' : 'bg-blue-600 hover:bg-blue-700'}`}>
                                {editingIndex !== null ? 'CẬP NHẬT VT' : 'THÊM VẬT TƯ'}
                            </Button>
                        </div>
                    </div>
                </div>
            </div>

            <div className="border rounded-2xl sm:rounded-xl overflow-hidden shadow-sm sm:shadow-none bg-white">
                <div className="bg-slate-100 p-3 sm:p-3 font-bold text-xs sm:text-sm flex justify-between items-center border-b">
                    <span className="text-slate-700 uppercase tracking-wider">Danh sách vật tư</span>
                    <Badge variant="secondary" className="bg-white text-slate-500 font-bold">{materials.length} mục</Badge>
                </div>

                {materials.length === 0 ? (
                    <div className="p-12 text-center text-slate-400 text-sm italic bg-slate-50/30">
                        Chưa có vật tư nào được thêm vào phiếu
                    </div>
                ) : (
                    <>
                        {/* PC Table View */}
                        <div className="hidden sm:block overflow-x-auto max-h-[400px]">
                            <table className="w-full text-xs text-left border-collapse">
                                <thead className="sticky top-0 bg-slate-100 z-10 shadow-sm">
                                    <tr>
                                        <th className="p-3 border-b border-r border-slate-200 text-center w-8">STT</th>
                                        <th className="p-3 border-b border-r border-slate-200">Tên phụ tùng / Vật tư</th>
                                        <th className="p-3 border-b border-r border-slate-200 w-16 text-center">ĐVT</th>
                                        <th className="p-3 border-b border-r border-slate-200 text-center w-16">Định mức</th>
                                        <th className="p-3 border-b border-r border-slate-200 text-center w-16 bg-blue-100/50">Thực xuất</th>
                                        <th className="p-3 border-b border-r border-slate-200 text-center w-16 bg-orange-100/50">Thu hồi</th>
                                        <th className="p-3 border-b border-slate-200">Ghi chú</th>
                                        <th className="p-3 border-b border-slate-200 text-center w-20">Thao tác</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {materials.map((item, idx) => (
                                        <tr key={idx} className="hover:bg-blue-50/30 group transition-colors">
                                            <td className="p-3 border-r border-slate-100 text-center font-bold text-slate-400">{idx + 1}</td>
                                            <td className="p-3 border-r border-slate-100">
                                                <div className="font-bold text-slate-900 leading-tight">{item.material_name}</div>
                                                {item.material_code && <div className="text-[10px] text-slate-400 font-mono mt-0.5">{item.material_code}</div>}
                                            </td>
                                            <td className="p-3 border-r border-slate-100 text-center font-medium">{item.unit || 'Bản'}</td>
                                            <td className="p-3 border-r border-slate-100 text-center font-black">{item.quantity_requested}</td>
                                            <td className="p-3 border-r border-slate-100 text-center font-black text-blue-700 bg-blue-50/30">{item.quantity_issued || 0}</td>
                                            <td className="p-3 border-r border-slate-100 text-center font-black text-orange-700 bg-orange-50/30">{item.quantity_returned || 0}</td>
                                            <td className="p-3 border-r border-slate-100 text-slate-500 italic text-[11px] truncate max-w-[150px]">{item.notes}</td>
                                            <td className="p-3">
                                                <div className="flex justify-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                                    <Button size="icon" variant="ghost" className="h-8 w-8 text-blue-500 hover:bg-blue-50" onClick={() => handleEditItem(idx)}>
                                                        <Pencil className="w-4 h-4" />
                                                    </Button>
                                                    <Button size="icon" variant="ghost" className="h-8 w-8 text-red-500 hover:bg-red-50" onClick={() => handleRemoveItem(idx)}>
                                                        <Trash2 className="w-4 h-4" />
                                                    </Button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {/* Mobile Card View */}
                        <div className="sm:hidden divide-y divide-slate-100">
                            {materials.map((item, idx) => (
                                <div key={idx} className="p-4 space-y-3 active:bg-slate-50 transition-colors">
                                    <div className="flex justify-between items-start">
                                        <div className="flex gap-3">
                                            <span className="flex items-center justify-center w-6 h-6 rounded-full bg-slate-100 text-[10px] font-black text-slate-500 shrink-0 mt-1">{idx + 1}</span>
                                            <div>
                                                <div className="font-black text-slate-900 leading-tight text-sm uppercase">{item.material_name}</div>
                                                <div className="text-[10px] text-slate-400 font-mono mt-0.5">{item.material_code || 'Chưa có mã'}</div>
                                            </div>
                                        </div>
                                        <div className="flex gap-1">
                                            <Button size="icon" variant="secondary" className="h-9 w-9 rounded-xl bg-blue-50 text-blue-600 border-0" onClick={() => handleEditItem(idx)}>
                                                <Pencil className="w-4 h-4" />
                                            </Button>
                                            <Button size="icon" variant="secondary" className="h-9 w-9 rounded-xl bg-red-50 text-red-600 border-0" onClick={() => handleRemoveItem(idx)}>
                                                <Trash2 className="w-4 h-4" />
                                            </Button>
                                        </div>
                                    </div>
                                    
                                    <div className="grid grid-cols-3 gap-2">
                                        <div className="bg-slate-50 rounded-xl p-2 text-center border border-slate-100">
                                            <div className="text-[9px] font-black text-slate-400 uppercase leading-none mb-1">Đ.Mức</div>
                                            <div className="font-black text-slate-900">{item.quantity_requested} <span className="text-[9px] font-normal text-slate-500 uppercase">{item.unit || 'Bản'}</span></div>
                                        </div>
                                        <div className="bg-blue-50 rounded-xl p-2 text-center border border-blue-100">
                                            <div className="text-[9px] font-black text-blue-400 uppercase leading-none mb-1">Xuất</div>
                                            <div className="font-black text-blue-700">{item.quantity_issued || 0}</div>
                                        </div>
                                        <div className="bg-orange-50 rounded-xl p-2 text-center border border-orange-100">
                                            <div className="text-[9px] font-black text-orange-400 uppercase leading-none mb-1">Hồi</div>
                                            <div className="font-black text-orange-700">{item.quantity_returned || 0}</div>
                                        </div>
                                    </div>

                                    {item.notes && (
                                        <div className="flex gap-2 p-2 bg-slate-50 rounded-lg border border-dashed border-slate-200">
                                            <span className="text-[9px] font-black text-slate-400 uppercase shrink-0">Ghi chú:</span>
                                            <span className="text-[10px] text-slate-500 italic leading-tight">{item.notes}</span>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </>
                )}
            </div>
        </div>
    )
}
