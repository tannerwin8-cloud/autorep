"use client"

import { useCreateRepairForm } from "@/hooks/useCreateRepairForm"
import dynamic from "next/dynamic"
const SignatureCanvas: any = dynamic(() => import("react-signature-canvas"), { ssr: false })
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Loader2, Save, CheckCircle2, Camera, X, AlertCircle } from "lucide-react"
import Image from "next/image"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { cn } from "@/lib/utils"
import { useForm, Controller } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { repairRequestSchema, RepairRequestValues } from "@/lib/schemas/repair"
import { useEffect } from "react"

export function RepairRequestForm() {
    const { state, actions, refs } = useCreateRepairForm()
    const { machine, manualCode, searching, loading, odoImagePreview, submitted, selectedProject, projects } = state
    const { setManualCode, handleImageChange, removeImage, submitRequest, reset, setSelectedProject } = actions
    const { sigCanvas, fileInputRef } = refs

    const {
        register,
        handleSubmit,
        control,
        setValue,
        formState: { errors },
        reset: resetForm
    } = useForm<RepairRequestValues>({
        resolver: zodResolver(repairRequestSchema),
        defaultValues: {
            entry_date: new Date().toISOString().split('T')[0],
            entry_hour: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false }),
            service_type: "repair",
            odo_hours: "",
            odo_km: "",
            description: "",
            operator_name: "",
            manual_code: ""
        }
    })

    // Sync machine selection with form
    useEffect(() => {
        if (machine) {
            setValue("machine_id", machine.id)
            setValue("manual_code", machine.code)
        } else {
            setValue("machine_id", "")
        }
    }, [machine, setValue])

    const onFormSubmit = async (values: RepairRequestValues) => {
        const result = await submitRequest(values)
        if (result?.error) {
            alert(result.error)
        }
    }

    const handleReset = () => {
        reset()
        resetForm()
    }

    if (submitted) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[60vh] p-6 text-center animate-in fade-in zoom-in duration-300">
                <div className="w-20 h-20 bg-green-100 text-green-600 rounded-full flex items-center justify-center mb-6 shadow-sm border border-green-200">
                    <CheckCircle2 className="w-12 h-12" />
                </div>
                <h2 className="text-2xl font-bold text-slate-900 mb-2">Đã gửi thành công!</h2>
                <p className="text-slate-500 mb-8 max-w-xs">
                    Phiếu yêu cầu sửa chữa cho máy <span className="font-bold text-slate-800">{machine?.code}</span> đã được ghi nhận.
                </p>
                <Button className="rounded-xl px-8 h-12 font-bold" onClick={handleReset}>
                    Tạo phiếu mới
                </Button>
            </div>
        )
    }

    return (
        <div className="max-w-md mx-auto pb-20">
            <Card className="border-0 shadow-none sm:border sm:shadow">
                <CardHeader>
                    <CardTitle className="text-xl text-center uppercase text-blue-700">
                        Phiếu Sửa Chữa & Bảo Dưỡng
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <form onSubmit={handleSubmit(onFormSubmit)} className="space-y-6">


                        {/* Machine Selector */}
                        <div className="space-y-2">
                            <Label className="text-base font-semibold italic text-blue-900">Mã tài sản (Ghi mã máy) <span className="text-red-500">*</span></Label>
                            <div className="relative">
                                <Input
                                    placeholder="Nhập mã máy (Vd: 4C0001)..."
                                    className={cn(
                                        "h-12 rounded-xl border-slate-200 font-bold uppercase text-lg",
                                        machine ? "border-green-300 bg-green-50/30 text-green-700" : "bg-white",
                                        errors.manual_code && "border-red-500"
                                    )}
                                    value={manualCode}
                                    onChange={(e) => {
                                        const code = e.target.value.toUpperCase()
                                        setManualCode(code)
                                        setValue("manual_code", code)
                                    }}
                                />
                                {searching && <div className="absolute right-3 top-3"><Loader2 className="w-6 h-6 animate-spin text-slate-300" /></div>}
                                {machine && !searching && <div className="absolute right-3 top-3"><CheckCircle2 className="w-6 h-6 text-green-500" /></div>}
                            </div>

                            {errors.manual_code && (
                                <p className="text-xs text-red-500 flex items-center gap-1 mt-1 font-medium">
                                    <AlertCircle className="w-3 h-3" /> {errors.manual_code.message}
                                </p>
                            )}

                            {machine ? (
                                <div className="p-3 bg-blue-50/50 rounded-xl border border-blue-100 flex justify-between items-center">
                                    <div className="flex flex-col">
                                        <span className="text-xs font-bold text-blue-700">{machine.name}</span>
                                        <span className="text-[10px] text-slate-500 uppercase">{machine.project_name || "Chưa phân dự án"}</span>
                                    </div>
                                    <div className="text-[10px] font-mono bg-white px-2 py-1 rounded border border-blue-100">
                                        {machine.current_hours || 0}h
                                    </div>
                                </div>
                            ) : manualCode.length >= 3 && !searching && (
                                <div className="px-1 py-1 text-[10px] text-red-500 font-medium italic animate-pulse">
                                    ⚠️ Mã tài sản chưa được khai báo
                                </div>
                            )}
                            <input type="hidden" {...register("machine_id")} />
                            {errors.machine_id && !errors.manual_code && (
                                <p className="text-xs text-red-500 mt-1">{errors.machine_id.message}</p>
                            )}
                        </div>

                        {/* Service Type */}
                        <div className="space-y-2">
                            <Label className="text-base font-semibold">Loại yêu cầu <span className="text-red-500">*</span></Label>
                            <Controller
                                name="service_type"
                                control={control}
                                render={({ field }) => (
                                    <Select onValueChange={field.onChange} value={field.value}>
                                        <SelectTrigger className={cn("h-12 rounded-xl border-slate-200", errors.service_type && "border-red-500")}>
                                            <SelectValue placeholder="Chọn loại yêu cầu" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="repair">Sửa chữa</SelectItem>
                                            <SelectItem value="maintenance">Bảo dưỡng</SelectItem>
                                        </SelectContent>
                                    </Select>
                                )}
                            />
                            {errors.service_type && <p className="text-xs text-red-500">{errors.service_type.message}</p>}
                        </div>

                        {/* Form Fields */}
                        <div className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label>Ngày vào xưởng</Label>
                                    <Input type="date" {...register("entry_date")} className={cn(errors.entry_date && "border-red-500")} />
                                    {errors.entry_date && <p className="text-xs text-red-500">{errors.entry_date.message}</p>}
                                </div>
                                <div className="space-y-2">
                                    <Label>Giờ vào xưởng</Label>
                                    <Input type="time" {...register("entry_hour")} className={cn(errors.entry_hour && "border-red-500")} />
                                    {errors.entry_hour && <p className="text-xs text-red-500">{errors.entry_hour.message}</p>}
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label>Số Giờ (H)</Label>
                                    <Input type="number" step="0.1" placeholder="0" {...register("odo_hours")} className={cn(errors.odo_hours && "border-red-500")} />
                                    {errors.odo_hours && <p className="text-xs text-red-500">{errors.odo_hours.message}</p>}
                                </div>
                                <div className="space-y-2">
                                    <Label>Số Km</Label>
                                    <Input type="number" placeholder="0" {...register("odo_km")} />
                                </div>
                            </div>



                            <div className="space-y-2">
                                <Label className="text-base font-semibold">Nội dung đề xuất <span className="text-red-500">*</span></Label>
                                <Textarea
                                    placeholder="Mô tả hư hỏng..."
                                    className={cn("min-h-[100px]", errors.description && "border-red-500")}
                                    {...register("description")}
                                />
                                {errors.description && <p className="text-xs text-red-500">{errors.description.message}</p>}
                            </div>

                            <div className="space-y-2">
                                <Label className="text-base font-semibold">Họ tên người vận hành <span className="text-red-500">*</span></Label>
                                <Input
                                    placeholder="Nhập tên..."
                                    className={cn("h-12 rounded-xl", errors.operator_name && "border-red-500")}
                                    {...register("operator_name")}
                                />
                                {errors.operator_name && <p className="text-xs text-red-500">{errors.operator_name.message}</p>}
                            </div>

                            <div className="space-y-2">
                                <div className="flex justify-between items-center">
                                    <Label className="text-base font-semibold">Chữ ký <span className="text-red-500">*</span></Label>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        type="button"
                                        onClick={() => sigCanvas.current?.clear()}
                                        className="text-xs text-red-500 h-8 font-medium"
                                    >
                                        Xóa ký lại
                                    </Button>
                                </div>
                                <div className="border border-slate-200 rounded-xl overflow-hidden bg-white h-40 shadow-inner">
                                    <SignatureCanvas ref={sigCanvas} canvasProps={{ className: "w-full h-full cursor-crosshair" }} backgroundColor="white" />
                                </div>
                            </div>
                        </div>

                        <Button className="w-full h-12 text-lg mt-6 bg-blue-600 hover:bg-blue-700 shadow-md font-bold" type="submit" disabled={loading}>
                            {loading ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : <Save className="mr-2 h-5 w-5" />}
                            Gửi Đề Nghi
                        </Button>
                    </form>
                </CardContent>
            </Card>
        </div>
    )
}
