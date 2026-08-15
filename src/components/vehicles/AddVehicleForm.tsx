"use client"

import { useState } from "react"
import { addVehicleAction } from "@/app/actions/vehicleDetailActions"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Loader2, Save, X, Truck, Hash, MapPin, Gauge } from "lucide-react"

interface AddVehicleFormProps {
    projects: string[]
    categories: string[]
    departmentDescriptions?: { id: string, code: string, name: string }[]
    onSuccess: () => void
    onCancel: () => void
}

export function AddVehicleForm({ projects, categories, departmentDescriptions = [], onSuccess, onCancel }: AddVehicleFormProps) {
    const [isLoading, setIsLoading] = useState(false)
    const [formData, setFormData] = useState({
        code: "",
        category: "",
        project_name: "",
        department_id: "", // Normalized ID
        description: "", // Legacy Text / Description
        model: "",
        current_hours: 0,
        maintenance_interval: 500,
        status: "active",
        serial_number: "",
        chassis_number: "",
        engine_number: "",
        type: "",
        supplier: "", // ADDED
        manufacturer: "", // ADDED
        owner: "" // ADDED
    })

    const handleChange = (field: string, value: any) => {
        setFormData(prev => ({ ...prev, [field]: value }))
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!formData.code) {
            alert("Vui lòng nhập mã thiết bị")
            return
        }

        setIsLoading(true)
        try {
            // Gọi Server Action với Zod Validation
            const res = await addVehicleAction(formData)

            if (!res.success) {
                if (res.validationErrors) {
                    // Hiển thị lỗi validation từ Zod
                    const errorMsgs = Object.values(res.validationErrors).flat().join('\n')
                    throw new Error(`Dữ liệu không hợp lệ:\n${errorMsgs}`)
                }
                throw new Error(res.error || "Có lỗi xảy ra khi thêm thiết bị")
            }

            // onSuccess will trigger a refresh in parent
            onSuccess()

        } catch (error: any) {
            console.error(error)
            alert(error.message || "Có lỗi xảy ra khi thêm thiết bị")
        } finally {
            setIsLoading(false)
        }
    }

    return (
        <Card className="border-blue-100 shadow-xl bg-gradient-to-br from-white to-slate-50 overflow-hidden mb-8 animate-in fade-in slide-in-from-top-4 duration-500">
            <CardHeader className="bg-slate-50/50 border-b border-slate-100 pb-4">
                <div className="flex items-center justify-between">
                    <div>
                        <CardTitle className="text-xl font-black text-slate-800 flex items-center gap-2">
                            <span className="p-2 bg-blue-600 rounded-lg text-white shadow-sm">
                                <Truck className="w-5 h-5" />
                            </span>
                            Thêm Thiết Bị Mới
                        </CardTitle>
                        <CardDescription className="mt-1 ml-11 font-medium text-slate-500">
                            Nhập thông tin chi tiết cho máy móc/thiết bị mới
                        </CardDescription>
                    </div>
                    <Button variant="ghost" size="icon" onClick={onCancel} className="text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-full">
                        <X className="w-5 h-5" />
                    </Button>
                </div>
            </CardHeader>

            <form onSubmit={handleSubmit}>
                <CardContent className="p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {/* Basic Info */}
                    <div className="space-y-4">
                        <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-2 border-b border-slate-100 pb-1">Thông tin cơ bản</h3>

                        <div className="space-y-2">
                            <Label htmlFor="code" className="text-slate-700 font-bold">Mã thiết bị <span className="text-red-500">*</span></Label>
                            <div className="relative">
                                <Hash className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                                <Input
                                    id="code"
                                    placeholder="VD: MB-01"
                                    className="pl-9 font-bold uppercase"
                                    value={formData.code}
                                    onChange={e => handleChange('code', e.target.value)}
                                    required
                                />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="category" className="text-slate-700 font-semibold">Chủng loại</Label>
                            <div className="relative">
                                <Input
                                    id="category"
                                    placeholder="VD: Máy Đào"
                                    list="categories-list"
                                    value={formData.category}
                                    onChange={e => handleChange('category', e.target.value)}
                                />
                                <datalist id="categories-list">
                                    {categories.map(c => <option key={c} value={c} />)}
                                </datalist>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="model" className="text-slate-700 font-semibold">Model</Label>
                            <Input
                                id="model"
                                placeholder="VD: PC200-8"
                                value={formData.model}
                                onChange={e => handleChange('model', e.target.value)}
                            />
                        </div>
                    </div>

                    {/* Operational Info */}
                    <div className="space-y-4">
                        <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-2 border-b border-slate-100 pb-1">Vận hành</h3>

                        <div className="space-y-2">
                            <Label htmlFor="project" className="text-slate-700 font-semibold">Dự án</Label>
                            <div className="relative">
                                <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 z-10" />
                                <Select value={formData.project_name} onValueChange={(val) => handleChange('project_name', val)}>
                                    <SelectTrigger className="pl-9">
                                        <SelectValue placeholder="Chọn dự án" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="unassigned">Chưa phân loại</SelectItem>
                                        {projects.map(p => (
                                            <SelectItem key={p} value={p}>{p}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="department" className="text-slate-700 font-semibold">Bộ phận sử dụng</Label>
                            <Select
                                value={formData.department_id}
                                onValueChange={(val) => {
                                    const dept = departmentDescriptions.find(d => d.id === val);
                                    setFormData(prev => ({
                                        ...prev,
                                        department_id: val,
                                        description: dept ? dept.code : prev.description
                                    }))
                                }}
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="Chọn bộ phận" />
                                </SelectTrigger>
                                <SelectContent>
                                    {departmentDescriptions.map(d => (
                                        <SelectItem key={d.id} value={d.id}>{d.name} ({d.code})</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="status" className="text-slate-700 font-semibold">Trạng thái</Label>
                            <Select value={formData.status} onValueChange={(val) => handleChange('status', val)}>
                                <SelectTrigger>
                                    <SelectValue placeholder="Trạng thái" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="active">Hoạt động (Active)</SelectItem>
                                    <SelectItem value="maintenance">Bảo dưỡng (Maintenance)</SelectItem>
                                    <SelectItem value="standby">Chờ việc (Standby)</SelectItem>
                                    <SelectItem value="broken">Hỏng (Broken)</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="supplier" className="text-slate-700 font-semibold">Nhà cung cấp</Label>
                            <Input
                                id="supplier"
                                placeholder="VD: Vincons"
                                value={formData.supplier}
                                onChange={e => handleChange('supplier', e.target.value)}
                            />
                        </div>
                    </div>

                    {/* Technical Info */}
                    <div className="space-y-4">
                        <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-2 border-b border-slate-100 pb-1">Kỹ thuật</h3>

                        <div className="space-y-2">
                            <Label htmlFor="hours" className="text-slate-700 font-semibold">Giờ máy hiện tại</Label>
                            <div className="relative">
                                <Gauge className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                                <Input
                                    id="hours"
                                    type="number"
                                    min="0"
                                    className="pl-9 font-mono font-bold text-blue-600"
                                    value={formData.current_hours}
                                    onChange={e => handleChange('current_hours', e.target.value)}
                                />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="interval" className="text-slate-700 font-semibold">Chu kỳ bảo dưỡng</Label>
                            <div className="flex items-center gap-2">
                                <Input
                                    id="interval"
                                    type="number"
                                    step="50"
                                    value={formData.maintenance_interval}
                                    onChange={e => handleChange('maintenance_interval', e.target.value)}
                                />
                                <span className="text-xs font-bold text-slate-400 whitespace-nowrap">Giờ</span>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="serial" className="text-slate-700 font-semibold">Số khung / Số máy</Label>
                            <Input
                                id="serial"
                                placeholder="Số khung..."
                                className="mb-2 text-xs"
                                value={formData.chassis_number}
                                onChange={e => handleChange('chassis_number', e.target.value)}
                            />
                            <Input
                                placeholder="Số máy..."
                                className="text-xs"
                                value={formData.engine_number}
                                onChange={e => handleChange('engine_number', e.target.value)}
                            />
                        </div>
                    </div>
                </CardContent>

                <div className="bg-slate-50 border-t border-slate-100 p-4 flex justify-end gap-3">
                    <Button type="button" variant="outline" onClick={onCancel} className="font-semibold text-slate-600">
                        Hủy bỏ
                    </Button>
                    <Button type="submit" disabled={isLoading} className="bg-blue-600 hover:bg-blue-700 font-bold shadow-lg shadow-blue-200">
                        {isLoading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
                        Lưu thiết bị
                    </Button>
                </div>
            </form>
        </Card>
    )
}
