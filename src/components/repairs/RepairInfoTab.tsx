import React from 'react'
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { cn } from "@/lib/utils"
import { Camera, Eye, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import Image from "next/image"

const HOURS = Array.from({ length: 24 }, (_, i) => i.toString().padStart(2, '0'));
const MINUTES = Array.from({ length: 60 }, (_, i) => i.toString().padStart(2, '0'));

interface RepairInfoTabProps {
    editInfo: {
        entry_date: string;
        entry_time: string;
        machineCode: string;
        operator_name: string;
        hours: number;
        km: number;
        issue: string;
        image_url?: string;
    };
    setEditInfo: (info: any) => void;
    serviceType: string;
    setServiceType: (v: string) => void;
    status: string;
    setStatus: (v: string) => void;
    odoImagePreview: string | null;
    setNewOdoImage: (file: File | null) => void;
    entity: string;
    setEntity: (v: string) => void;
}

export const RepairInfoTab: React.FC<RepairInfoTabProps> = ({
    editInfo,
    setEditInfo,
    serviceType,
    setServiceType,
    status,
    setStatus,
    odoImagePreview,
    setNewOdoImage,
    entity,
    setEntity
}) => {
    const fileInputRef = React.useRef<HTMLInputElement>(null);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            setNewOdoImage(e.target.files[0]);
        }
    };

    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="space-y-4">
                {/* Entry Time */}
                <div className="space-y-1">
                    <Label className="text-xs font-bold text-slate-500 uppercase">Thời gian vào xưởng</Label>
                    <div className="flex flex-col sm:flex-row gap-2">
                        <Input
                            type="date"
                            value={editInfo.entry_date}
                            onChange={e => setEditInfo({ ...editInfo, entry_date: e.target.value })}
                            className="bg-white rounded-xl h-11 border-slate-200"
                        />
                        <div className="flex items-center gap-1 w-full sm:w-auto">
                            <Select
                                value={editInfo.entry_time?.split(':')[0] || '00'}
                                onValueChange={(v) => {
                                    const m = editInfo.entry_time?.split(':')[1] || '00';
                                    setEditInfo({ ...editInfo, entry_time: `${v}:${m}` });
                                }}
                            >
                                <SelectTrigger className="w-[72px] bg-white rounded-xl h-11 border-slate-200 px-2 font-bold">
                                    <SelectValue placeholder="HH" />
                                </SelectTrigger>
                                <SelectContent className="h-[200px]">
                                    {HOURS.map(h => (
                                        <SelectItem key={h} value={h}>{h}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <span className="font-bold text-slate-400">:</span>
                            <Select
                                value={editInfo.entry_time?.split(':')[1] || '00'}
                                onValueChange={(v) => {
                                    const h = editInfo.entry_time?.split(':')[0] || '00';
                                    setEditInfo({ ...editInfo, entry_time: `${h}:${v}` });
                                }}
                            >
                                <SelectTrigger className="w-[72px] bg-white rounded-xl h-11 border-slate-200 px-2 font-bold">
                                    <SelectValue placeholder="MM" />
                                </SelectTrigger>
                                <SelectContent className="h-[200px]">
                                    {MINUTES.map(m => (
                                        <SelectItem key={m} value={m}>{m}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                        <Label className="text-xs font-bold text-slate-500 uppercase">Loại yêu cầu</Label>
                        <Select value={serviceType} onValueChange={setServiceType}>
                            <SelectTrigger className="bg-white rounded-xl h-11 border-slate-200">
                                <SelectValue placeholder="Chọn loại..." />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="repair">Sửa chữa</SelectItem>
                                <SelectItem value="maintenance">Bảo dưỡng</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="space-y-1">
                        <Label className="text-xs font-bold text-slate-500 uppercase">Pháp nhân (Công ty)</Label>
                        <Select value={entity} onValueChange={setEntity}>
                            <SelectTrigger className={cn(
                                "rounded-xl h-11 border-slate-200 font-bold",
                                entity === 'VINALPHA' ? "text-orange-600 bg-orange-50 border-orange-100" :
                                entity === 'VINCONS' ? "text-blue-600 bg-blue-50 border-blue-100" : ""
                            )}>
                                <SelectValue placeholder="Chọn pháp nhân..." />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="VINCONS">VINCONS</SelectItem>
                                <SelectItem value="VINALPHA">VINALPHA</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                </div>

                {/* Asset & Operator */}
                <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                        <Label className="text-xs font-bold text-slate-500 uppercase">Mã tài sản</Label>
                        <Input
                            value={editInfo.machineCode}
                            onChange={e => setEditInfo({ ...editInfo, machineCode: e.target.value.toUpperCase() })}
                            className="bg-white font-bold rounded-xl h-11 border-slate-200"
                        />
                    </div>
                    <div className="space-y-1">
                        <Label className="text-xs font-bold text-slate-500 uppercase">Số giờ</Label>
                        <Input
                            type="number"
                            value={editInfo.hours}
                            onChange={e => setEditInfo({ ...editInfo, hours: Number(e.target.value) })}
                            className="bg-white font-medium rounded-xl h-11 border-slate-200"
                        />
                    </div>
                </div>

                <div className="space-y-1">
                    <Label className="text-xs font-bold text-slate-500 uppercase">Người báo hỏng / Vận hành</Label>
                    <Input
                        value={editInfo.operator_name}
                        onChange={e => setEditInfo({ ...editInfo, operator_name: e.target.value })}
                        className="bg-white rounded-xl h-11 border-slate-200"
                        placeholder="Nhập họ tên..."
                    />
                </div>

                {/* Issue Description */}
                <div className="space-y-1">
                    <Label className="text-xs font-bold text-slate-500 uppercase">Nội dung báo hỏng</Label>
                    <textarea
                        className="flex min-h-[100px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm ring-offset-white placeholder:text-slate-500 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 font-medium"
                        value={editInfo.issue}
                        onChange={e => setEditInfo({ ...editInfo, issue: e.target.value })}
                    />
                </div>
            </div>

            <div className="space-y-4">
                {/* Photo & Signature */}
                <div className="grid grid-cols-1 gap-4">
                    <div className="space-y-2">
                        <Label className="text-xs font-bold text-slate-500 uppercase flex items-center gap-2">
                            <Camera className="w-4 h-4" /> Ảnh đồng hồ ODO / Hiện trường
                        </Label>
                        <div className="relative aspect-video rounded-xl bg-slate-100 border-2 border-dashed border-slate-200 overflow-hidden group">
                            {odoImagePreview ? (
                                <>
                                    <Image
                                        src={odoImagePreview}
                                        alt="ODO"
                                        fill
                                        sizes="(max-width: 768px) 100vw, 33vw"
                                        className="object-contain"
                                    />
                                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                                        <Button variant="secondary" size="sm" className="rounded-full" onClick={() => window.open(odoImagePreview!, '_blank')}>
                                            <Eye className="w-4 h-4 mr-1" /> Xem
                                        </Button>
                                        <Button variant="secondary" size="sm" className="rounded-full" onClick={() => fileInputRef.current?.click()}>
                                            <Camera className="w-4 h-4 mr-1" /> Thay đổi
                                        </Button>
                                    </div>
                                </>
                            ) : (
                                <button
                                    onClick={() => fileInputRef.current?.click()}
                                    className="w-full h-full flex flex-col items-center justify-center gap-2 text-slate-400 hover:text-blue-500 transition-colors"
                                >
                                    <Camera className="w-8 h-8" />
                                    <span className="text-xs font-medium">Chưa có ảnh. Bấm để tải lên</span>
                                </button>
                            )}
                            <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handleFileChange} />
                        </div>
                    </div>

                    {/* Management Info */}
                    <div className="pt-4 border-t border-slate-100">
                        <Label className="text-xs font-bold text-slate-500 uppercase">Trạng thái xử lý</Label>
                        <select
                            value={status}
                            onChange={(e) => setStatus(e.target.value)}
                            className={cn(
                                "w-full h-11 rounded-xl border text-sm font-bold px-3 outline-none transition-all mt-1",
                                status === 'completed' ? "bg-emerald-50 text-emerald-700 border-emerald-200" :
                                    status === 'pending' ? "bg-slate-50 text-slate-700 border-slate-200" :
                                        "bg-blue-50 text-blue-700 border-blue-200"
                            )}
                        >
                            <option value="pending">Chờ xử lý</option>
                            <option value="in_progress">Đang xử lý</option>
                            <option value="waiting_materials">Chờ vật tư</option>
                            <option value="repairing">Đang sửa chữa</option>
                            <option value="completed">Đã hoàn thành</option>
                            <option value="broken">Dừng máy</option>
                        </select>
                    </div>
                </div>
            </div>
        </div>
    );
}
