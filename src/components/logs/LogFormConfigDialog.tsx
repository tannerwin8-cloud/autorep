"use client"

import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Input } from "@/components/ui/input"
import { Settings2, Save, Eye, EyeOff, Layout, ListTodo, Info } from "lucide-react"
import { toast } from "@/hooks/use-toast"

export interface FormFieldConfig {
    id: string
    label: string
    enabled: boolean
    required: boolean
    placeholder?: string
}

interface LogFormConfigDialogProps {
    open: boolean
    onOpenChange: (open: boolean) => void
}

const DEFAULT_CONFIG: FormFieldConfig[] = [
    { id: "date", label: "Ngày báo cáo", enabled: true, required: true },
    { id: "machine_code", label: "Mã thiết bị", enabled: true, required: true },
    { id: "hours_added", label: "Số giờ chạy", enabled: true, required: true, placeholder: "Nhập số giờ chạy..." },
    { id: "odo_km", label: "Số Km (ODO)", enabled: true, required: false, placeholder: "Nhập số km..." },
    { id: "fuel_consumed", label: "Nhiên liệu (Lít)", enabled: true, required: false, placeholder: "Nhập lượng dầu..." },
    { id: "operator_name", label: "Người vận hành", enabled: false, required: false, placeholder: "Tên nhân viên..." },
    { id: "notes", label: "Ghi chú công việc", enabled: true, required: false, placeholder: "Mô tả công việc..." },
]

export function LogFormConfigDialog({ open, onOpenChange }: LogFormConfigDialogProps) {
    const [config, setConfig] = useState<FormFieldConfig[]>(DEFAULT_CONFIG)
    const [loading, setLoading] = useState(false)

    // Load from localStorage on mount
    useEffect(() => {
        const saved = localStorage.getItem("vincons_log_form_config")
        if (saved) {
            try {
                const parsed = JSON.parse(saved)
                // Merge with default to handle new fields
                const merged = DEFAULT_CONFIG.map(def => {
                    const found = parsed.find((p: any) => p.id === def.id)
                    return found ? { ...def, ...found } : def
                })
                setConfig(merged)
            } catch (e) {
                console.error("Failed to parse form config", e)
            }
        }
    }, [open])

    const handleToggle = (id: string) => {
        // Don't disable essential fields
        if (id === "date" || id === "machine_code" || id === "hours_added") return

        setConfig(prev => prev.map(field => 
            field.id === id ? { ...field, enabled: !field.enabled } : field
        ))
    }

    const handleLabelChange = (id: string, newLabel: string) => {
        setConfig(prev => prev.map(field => 
            field.id === id ? { ...field, label: newLabel } : field
        ))
    }

    const handleSave = () => {
        setLoading(true)
        localStorage.setItem("vincons_log_form_config", JSON.stringify(config))
        
        // Broadcast event for other components to update
        window.dispatchEvent(new Event("log_form_config_updated"))
        
        setTimeout(() => {
            setLoading(false)
            toast({ title: "Đã lưu cấu trúc biểu mẫu", description: "Các thay đổi sẽ áp dụng ngay lập tức." })
            onOpenChange(false)
        }, 800)
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[550px] p-0 rounded-[32px] overflow-hidden border-none shadow-2xl">
                <div className="bg-[#123788] px-8 py-10 text-white relative overflow-hidden">
                    <div className="relative z-10 flex items-center gap-4">
                        <div className="h-12 w-12 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center border border-white/20 shadow-xl">
                            <Settings2 className="w-6 h-6 text-blue-200" />
                        </div>
                        <div>
                            <DialogTitle className="text-2xl font-black tracking-tight">Cấu Trúc Biểu Mẫu</DialogTitle>
                            <DialogDescription className="text-blue-100/70 font-medium italic">
                                Tùy chỉnh các trường dữ liệu hiển thị trên biểu mẫu nhật trình.
                            </DialogDescription>
                        </div>
                    </div>
                    {/* Decorative */}
                    <div className="absolute -right-12 -top-12 w-48 h-48 bg-white/10 rounded-full blur-3xl"></div>
                </div>

                <div className="p-8 max-h-[60vh] overflow-y-auto bg-slate-50/50">
                    <div className="space-y-4">
                        <div className="flex items-center gap-2 mb-2 p-3 bg-blue-50 rounded-2xl border border-blue-100 text-blue-800 text-[11px] font-bold uppercase tracking-wider">
                            <Layout className="w-4 h-4" /> Danh sách trường dữ liệu
                        </div>
                        
                        {config.map((field) => (
                            <div 
                                key={field.id} 
                                className={`flex items-center gap-4 p-4 rounded-3xl transition-all duration-300 border-2
                                    ${field.enabled ? 'bg-white border-white shadow-sm' : 'bg-slate-100/50 border-transparent opacity-60'}`}
                            >
                                <div className={`h-10 w-10 rounded-2xl flex items-center justify-center shrink-0
                                    ${field.enabled ? 'bg-blue-100 text-blue-600' : 'bg-slate-200 text-slate-400'}`}>
                                    {field.enabled ? <Eye className="w-5 h-5" /> : <EyeOff className="w-5 h-5" />}
                                </div>
                                
                                <div className="flex-grow space-y-1">
                                    <Input 
                                        value={field.label}
                                        onChange={(e) => handleLabelChange(field.id, e.target.value)}
                                        className="h-8 p-0 border-none bg-transparent font-black text-slate-900 focus-visible:ring-0 text-sm"
                                        disabled={!field.enabled}
                                    />
                                    <div className="flex items-center gap-2">
                                        <span className={`text-[10px] font-bold uppercase tracking-widest
                                            ${field.required ? 'text-red-500' : 'text-slate-400'}`}>
                                            {field.required ? 'Bắt buộc' : 'Tùy chọn'}
                                        </span>
                                        <span className="text-[10px] text-slate-300">•</span>
                                        <span className="text-[10px] font-medium text-slate-400 font-mono">ID: {field.id}</span>
                                    </div>
                                </div>

                                <Switch 
                                    checked={field.enabled}
                                    onCheckedChange={() => handleToggle(field.id)}
                                    disabled={field.required} // Cannot toggle essential fields
                                    className="data-[state=checked]:bg-blue-600"
                                />
                            </div>
                        ))}
                    </div>

                    <div className="mt-8 p-5 bg-amber-50 rounded-3xl border border-amber-100 flex gap-4">
                        <div className="h-10 w-10 rounded-2xl bg-amber-100 flex items-center justify-center shrink-0">
                            <Info className="w-5 h-5 text-amber-600" />
                        </div>
                        <p className="text-xs text-amber-800 leading-relaxed font-medium">
                            <span className="font-black">Lưu ý:</span> Việc ẩn một trường sẽ chỉ ẩn nó trên biểu mẫu nhập liệu. Dữ liệu cũ trong cơ sở dữ liệu sẽ không bị ảnh hưởng.
                        </p>
                    </div>
                </div>

                <div className="p-8 pt-4 bg-white border-t border-slate-100">
                    <Button 
                        onClick={handleSave}
                        disabled={loading}
                        className="w-full h-14 rounded-2xl bg-[#123788] hover:bg-[#0d2a6a] text-white font-black text-lg shadow-xl shadow-blue-900/10 active:scale-95 transition-all flex items-center justify-center gap-3"
                    >
                        {loading ? <div className="h-6 w-6 border-3 border-white/30 border-t-white rounded-full animate-spin" /> : <Save className="w-6 h-6" />}
                        LƯU CẤU TRÚC BIỂU MẪU
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    )
}
