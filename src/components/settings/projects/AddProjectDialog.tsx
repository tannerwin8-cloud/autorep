"use client"

import { Button } from "@/components/ui/button"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { FolderPlus, Save, AlertCircle } from "lucide-react"
import { useState, useEffect } from "react"
import { supabase } from "@/lib/supabaseClient"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import { useToast } from "@/hooks/use-toast"
import { Project } from "@/types"
import { refreshPath } from "@/lib/actions"
import { useRouter } from "next/navigation"

// 1. Define Validation Schema
const projectSchema = z.object({
    name: z.string().min(3, "Tên dự án phải có ít nhất 3 ký tự"),
    code: z.string().min(2, "Mã dự án phải có ít nhất 2 ký tự"),
    start_date: z.string().min(1, "Ngày bắt đầu là bắt buộc"),
    end_date: z.string().min(1, "Ngày kết thúc là bắt buộc"),
    status: z.string().min(1, "Trạng thái là bắt buộc")
}).refine((data) => {
    if (data.start_date && data.end_date) {
        return new Date(data.start_date) <= new Date(data.end_date)
    }
    return true
}, {
    message: "Ngày kết thúc không được trước ngày bắt đầu",
    path: ["end_date"]
})

type ProjectFormValues = z.infer<typeof projectSchema>

interface AddProjectDialogProps {
    project?: Project | null // If provided, acts as Edit mode
    open?: boolean
    onOpenChange?: (open: boolean) => void
    trigger?: React.ReactNode
    onSuccess?: () => void
}

export function AddProjectDialog({ project, open: controlledOpen, onOpenChange: setControlledOpen, trigger, onSuccess }: AddProjectDialogProps) {
    const [uncontrolledOpen, setUncontrolledOpen] = useState(false)
    const [loading, setLoading] = useState(false)
    const { toast } = useToast()
    const router = useRouter()

    const isControlled = controlledOpen !== undefined
    const open = isControlled ? controlledOpen : uncontrolledOpen
    const setOpen = (val: boolean) => {
        if (isControlled && setControlledOpen) setControlledOpen(val)
        else setUncontrolledOpen(val)
    }

    // 2. Initialize Form
    const { register, handleSubmit, setValue, watch, reset, formState: { errors } } = useForm<ProjectFormValues>({
        resolver: zodResolver(projectSchema),
        defaultValues: {
            name: "",
            code: "",
            start_date: "",
            end_date: "",
            status: "active"
        }
    })

    const statusValue = watch("status")

    useEffect(() => {
        if (project && open) {
            reset({
                name: project.name || "",
                code: project.code || "",
                start_date: project.start_date || "",
                end_date: project.end_date || "",
                status: project.status || "active"
            })
        } else if (!project && open) {
            reset({
                name: "",
                code: "",
                start_date: "",
                end_date: "",
                status: "active"
            })
        }
    }, [project, open, reset])

    const onSubmit = async (data: ProjectFormValues) => {
        setLoading(true)
        try {
            let res: Response
            if (project) {
                res = await fetch('/api/projects', {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ id: project.id, ...data })
                })
            } else {
                res = await fetch('/api/projects', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(data)
                })
            }

            const json = await res.json()
            if (!res.ok || json.error) throw new Error(json.error || 'Lỗi không xác định')

            toast({
                title: project ? "Cập nhật thành công!" : "Thành công!",
                description: `Dự án ${data.name} đã được ${project ? 'cập nhật' : 'tạo mới'}.`,
                variant: "success"
            })

            // --- REVALIDATION ---
            await refreshPath('/settings/projects')
            await refreshPath('/vehicles')
            router.refresh()

            setOpen(false)
            if (onSuccess) onSuccess()
        } catch (error: any) {
            toast({
                title: "Lỗi hệ thống",
                description: error.message,
                variant: "destructive"
            })
        } finally {
            setLoading(false)
        }
    }

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
            {!trigger && !isControlled && (
                <DialogTrigger asChild>
                    <Button className="bg-blue-600 hover:bg-blue-700">
                        <FolderPlus className="mr-2 h-4 w-4" /> Thêm dự án
                    </Button>
                </DialogTrigger>
            )}

            <DialogContent className="sm:max-w-[600px]">
                <DialogHeader>
                    <DialogTitle>{project ? "Sửa thông tin dự án" : "Thêm dự án mới"}</DialogTitle>
                    <DialogDescription>
                        {project ? "Cập nhật thông tin chi tiết dự án." : "Tạo mới dự án để quản lý phương tiện và nhân sự."}
                    </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-4">
                    {/* Name */}
                    <div className="col-span-1 sm:col-span-2 space-y-2">
                        <Label htmlFor="name" className={errors.name ? "text-red-500" : ""}>Tên dự án *</Label>
                        <Input
                            id="name"
                            placeholder="Ví dụ: Cao tốc Bắc Nam"
                            {...register("name")}
                            className={errors.name ? "border-red-500 focus-visible:ring-red-500" : ""}
                        />
                        {errors.name && <p className="text-[10px] text-red-500 flex items-center gap-1"><AlertCircle className="w-3 h-3" /> {errors.name.message}</p>}
                    </div>

                    {/* Code */}
                    <div className="space-y-2">
                        <Label htmlFor="code" className={errors.code ? "text-red-500" : ""}>Mã dự án *</Label>
                        <Input
                            id="code"
                            placeholder="CT-BN-01"
                            {...register("code")}
                            className={errors.code ? "border-red-500 focus-visible:ring-red-500" : ""}
                        />
                        {errors.code && <p className="text-[10px] text-red-500 flex items-center gap-1"><AlertCircle className="w-3 h-3" /> {errors.code.message}</p>}
                    </div>

                    {/* Status */}
                    <div className="space-y-2">
                        <Label htmlFor="status">Trạng thái *</Label>
                        <Select
                            value={statusValue}
                            onValueChange={(val) => setValue("status", val)}
                        >
                            <SelectTrigger>
                                <SelectValue placeholder="Chọn trạng thái" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="active">Đang thực hiện</SelectItem>
                                <SelectItem value="completed">Hoàn thành</SelectItem>
                                <SelectItem value="paused">Tạm dừng</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>

                    {/* Dates */}
                    <div className="space-y-2">
                        <Label htmlFor="start_date" className={errors.start_date ? "text-red-500" : ""}>Ngày bắt đầu *</Label>
                        <Input
                            id="start_date"
                            type="date"
                            {...register("start_date")}
                            className={errors.start_date ? "border-red-500 focus-visible:ring-red-500" : ""}
                        />
                        {errors.start_date && <p className="text-[10px] text-red-500 flex items-center gap-1"><AlertCircle className="w-3 h-3" /> {errors.start_date.message}</p>}
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="end_date" className={errors.end_date ? "text-red-500" : ""}>Ngày kết thúc *</Label>
                        <Input
                            id="end_date"
                            type="date"
                            {...register("end_date")}
                            className={errors.end_date ? "border-red-500 focus-visible:ring-red-500" : ""}
                        />
                        {errors.end_date && <p className="text-[10px] text-red-500 flex items-center gap-1"><AlertCircle className="w-3 h-3" /> {errors.end_date.message}</p>}
                    </div>

                    <DialogFooter className="col-span-2 pt-4">
                        <Button type="button" variant="outline" onClick={() => setOpen(false)}>Hủy</Button>
                        <Button type="submit" disabled={loading} className="bg-blue-600 hover:bg-blue-700">
                            <Save className="w-4 h-4 mr-2" />
                            {loading ? "Đang lưu..." : (project ? "Cập nhật" : "Tạo dự án")}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    )
}
