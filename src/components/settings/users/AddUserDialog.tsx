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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import {
    UserPlus,
    Save,
    Eye,
    EyeOff,
    Lock,
    Shield,
    Briefcase,
    Search,
    Info,
    HelpCircle,
    CheckCircle2,
    AlertCircle,
    Loader2,
    Settings,
    ArrowRight
} from "lucide-react"
import { cn } from "@/lib/utils"
import { useState, useEffect } from "react"
import { supabase } from "@/lib/supabaseClient"
import { Badge } from "@/components/ui/badge"
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from "@/components/ui/tooltip"

import { usePermission } from "@/hooks/usePermission"
import { AssetPreview } from "./AssetPreview"
import { ROLE_PERMISSIONS, PERMISSION_LABELS, PERMISSIONS } from "@/constants/permissions"

interface AddUserDialogProps {
    user?: any // If provided, acts as Edit mode
    open?: boolean
    onOpenChange?: (open: boolean) => void
    trigger?: React.ReactNode
    onSuccess?: () => void
    projects: any[]
    departments?: any[]
}

export function AddUserDialog({ user, open: controlledOpen, onOpenChange: setControlledOpen, trigger, onSuccess, projects, departments = [] }: AddUserDialogProps) {
    const [uncontrolledOpen, setUncontrolledOpen] = useState(false)
    const [loading, setLoading] = useState(false)
    const [showPassword, setShowPassword] = useState(false)

    // Centralized Permission Logic
    const { user: currentUser, power: currentPower, isSuperAdmin, ROLE_POWER, PERMISSIONS } = usePermission()

    // Determine if controlled or uncontrolled
    const isControlled = controlledOpen !== undefined
    const open = isControlled ? controlledOpen : uncontrolledOpen
    const setOpen = (val: boolean) => {
        if (isControlled && setControlledOpen) setControlledOpen(val)
        else setUncontrolledOpen(val)
    }

    const [formData, setFormData] = useState({
        username: "",
        password: "",
        name: "",
        role: "ky_thuat_vien", // Default to lower role
        department: "",
        assigned_projects: [] as any[],
        permissions: [] as string[]
    })

    const [fetchedProjects, setFetchedProjects] = useState<any[]>([])
    const [dynamicRoles, setDynamicRoles] = useState<any[]>([])

    const allProjects = fetchedProjects.length > 0 ? fetchedProjects : projects

    useEffect(() => {
        if (open) {
            const fetchData = async () => {
                const [projRes, rolesRes] = await Promise.all([
                    supabase.from('projects').select('id, name, description, department').order('created_at', { ascending: false }),
                    supabase.from('system_roles').select('*').order('created_at', { ascending: true })
                ])
                if (projRes.data) setFetchedProjects(projRes.data)
                if (rolesRes.data) setDynamicRoles(rolesRes.data)
            }
            fetchData()
        }
    }, [open])

    useEffect(() => {
        const initForm = async () => {
            if (user) {
                let assignedIds: any[] = [];
                const { data: members, error: memberError } = await supabase.from('project_members').select('project_id').eq('user_id', user.id);

                if (memberError) {
                    assignedIds = user.assigned_projects || [];
                } else if (members && members.length > 0) {
                    assignedIds = members.map(m => m.project_id);
                } else {
                    assignedIds = [];
                }

                setFormData({
                    username: user.username || "",
                    password: user.password || "",
                    name: user.name || "",
                    role: user.role || "ky_thuat_vien",
                    department: user.department || "",
                    assigned_projects: assignedIds,
                    permissions: user.custom_permissions || []
                })
            } else {
                const isHighLevel = currentPower >= 50;
                const defaultProjects = !isHighLevel && currentUser?.assigned_projects ? currentUser.assigned_projects : [];

                setFormData({
                    username: "",
                    password: "",
                    name: "",
                    role: dynamicRoles[1]?.role_code || "ky_thuat_vien",
                    department: "",
                    assigned_projects: defaultProjects,
                    permissions: [] // default empty for new user
                })
            }
        }

        if (open) initForm();

    }, [user, open, currentUser, currentPower, dynamicRoles])

    const toggleProject = (projectId: number) => {
        setFormData(prev => {
            const current = prev.assigned_projects || [];
            const numProjectId = Number(projectId);
            const currentNums = current.map(id => Number(id));

            if (currentNums.includes(numProjectId)) {
                return { ...prev, assigned_projects: currentNums.filter(id => id !== numProjectId) }
            } else {
                return { ...prev, assigned_projects: [...currentNums, numProjectId] }
            }
        })
    }

    const isSuperCreator = isSuperAdmin();

    // Filter out super_admin unless the creator is a super admin
    const availableRoles = dynamicRoles.filter(r => {
        if (r.role_code === 'super_admin' && !isSuperCreator) return false;
        return true;
    })

    const sourceProjects = allProjects.length > 0 ? allProjects : projects;

    const assignableProjects = isSuperCreator
        ? sourceProjects
        : sourceProjects.filter(p => currentUser?.assigned_projects?.includes(p.id));

    // Guess if the target role is an admin level (like super_admin, admin)
    const isTargetAdmin = formData.role.includes('admin') || formData.role === 'super_admin';

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setLoading(true)

        try {
            const finalProjects = isTargetAdmin ? [] : formData.assigned_projects;

            const response = await fetch('/api/users', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    id: user?.id,
                    username: formData.username,
                    password: formData.password,
                    name: formData.name,
                    role: formData.role,
                    department: formData.department,
                    assigned_projects: finalProjects
                }),
            })

            const result = await response.json()

            if (!response.ok) {
                throw new Error(result.error || 'Lỗi khi xử lý thông tin nhân sự')
            }

            setOpen(false)
            if (onSuccess) onSuccess()
        } catch (error: any) {
            alert('Lỗi: ' + error.message)
        } finally {
            setLoading(false)
        }
    }

    return (
        <TooltipProvider>
            <Dialog open={open} onOpenChange={setOpen}>
                {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}

                <DialogContent className="sm:max-w-[750px] max-h-[90vh] overflow-y-auto rounded-3xl p-0 border-none shadow-2xl">
                    <div className="bg-gradient-to-br from-blue-700 to-indigo-800 p-8 text-white">
                        <DialogHeader>
                            <div className="flex items-center gap-4">
                                <div className="w-12 h-12 bg-white/10 rounded-2xl flex items-center justify-center backdrop-blur-md border border-white/20">
                                    {user ? <Settings className="w-6 h-6" /> : <UserPlus className="w-6 h-6" />}
                                </div>
                                <div>
                                    <DialogTitle className="text-2xl font-black tracking-tight">{user ? "Cập nhật hồ sơ nhân sự" : "Khai báo nhân sự mới"}</DialogTitle>
                                    <DialogDescription className="text-blue-100/70 font-medium">
                                        Thiết lập tài khoản truy cập và phân phối quyền hạn trong Vincons Core.
                                    </DialogDescription>
                                </div>
                            </div>
                        </DialogHeader>
                    </div>

                    <form onSubmit={handleSubmit} className="p-8 space-y-8 bg-white">
                        {/* Basic Info Section */}
                        <div className="space-y-6">
                            <div className="flex items-center gap-2 px-1">
                                <span className="text-[10px] font-black text-blue-600 uppercase tracking-[0.2em]">Thông tin định danh</span>
                                <div className="h-px flex-1 bg-slate-100"></div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="space-y-2">
                                    <Label htmlFor="username" className="text-xs font-black text-slate-500 uppercase tracking-widest pl-1">Tên đăng nhập (ID)</Label>
                                    <Input
                                        id="username"
                                        placeholder="ví dụ: nva.vincons"
                                        className="rounded-2xl border-slate-200 h-12 font-bold shadow-sm focus:ring-4 focus:ring-blue-500/10 transition-all"
                                        value={formData.username}
                                        onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                                        required
                                        disabled={!!user}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="password" className="text-xs font-black text-slate-500 uppercase tracking-widest pl-1">Mật khẩu truy cập</Label>
                                    <div className="relative">
                                        <Input
                                            id="password"
                                            type={showPassword ? "text" : "password"}
                                            value={formData.password}
                                            onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                                            required={!user}
                                            className="rounded-2xl border-slate-200 h-12 font-bold shadow-sm pr-12"
                                            placeholder={user ? "Nhập mới nếu cần thay đổi" : "Tối thiểu 6 ký tự"}
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowPassword(!showPassword)}
                                            className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-blue-600 transition-colors"
                                        >
                                            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                        </button>
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="name" className="text-xs font-black text-slate-500 uppercase tracking-widest pl-1">Họ và tên nhân sự</Label>
                                    <Input
                                        id="name"
                                        placeholder="ví dụ: Nguyễn Văn A"
                                        className="rounded-2xl border-slate-200 h-12 font-bold shadow-sm"
                                        value={formData.name}
                                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                        required
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="role" className="text-xs font-black text-slate-500 uppercase tracking-widest pl-1 flex items-center justify-between">
                                        Chức danh nhiệm vụ (Vai trò)
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <HelpCircle className="w-3.5 h-3.5 text-slate-300 cursor-help" />
                                            </TooltipTrigger>
                                            <TooltipContent className="bg-slate-900 border-none rounded-xl p-3 max-w-xs shadow-2xl">
                                                <p className="text-[10px] text-white leading-relaxed font-medium">Bạn có thể tạo thêm các vai trò mới như "Ban Chỉ Huy", "Kế toán" trong mục Bảo mật & Phân quyền.</p>
                                            </TooltipContent>
                                        </Tooltip>
                                    </Label>
                                    <Select
                                        value={formData.role}
                                        onValueChange={(val) => setFormData({ ...formData, role: val })}
                                        disabled={availableRoles.length === 0}
                                    >
                                        <SelectTrigger className="rounded-2xl border-slate-200 h-12 font-bold shadow-sm">
                                            <SelectValue placeholder="Chọn vai trò từ danh sách" />
                                        </SelectTrigger>
                                        <SelectContent className="rounded-2xl border-none shadow-2xl p-2 max-h-56">
                                            {availableRoles.map(r => (
                                                <SelectItem key={r.role_code} value={r.role_code} className="rounded-xl py-3 px-4 focus:bg-blue-50">
                                                    <div className="flex flex-col">
                                                        <span className="font-black text-slate-900">{r.label}</span>
                                                        <span className="text-[10px] text-slate-400 font-medium italic mt-0.5">{r.description || `Mã định danh: ${r.role_code}`}</span>
                                                    </div>
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>

                            {/* Note about Roles */}
                            {availableRoles.find(r => r.role_code === formData.role) && (
                                <div className="bg-blue-50/50 rounded-[2rem] p-6 border border-blue-100 flex items-start gap-4 animate-in slide-in-from-top-2">
                                    <div className="w-10 h-10 bg-white rounded-2xl flex items-center justify-center shadow-md border-2 border-blue-100 shrink-0">
                                        <Shield className="w-5 h-5 text-blue-600" />
                                    </div>
                                    <div>
                                        <h5 className="font-black text-blue-900 text-sm uppercase tracking-tight mb-1">
                                            Nhóm: {availableRoles.find(r => r.role_code === formData.role)?.label}
                                        </h5>
                                        <p className="text-[11px] text-blue-700/80 font-bold leading-relaxed mb-2">
                                            {availableRoles.find(r => r.role_code === formData.role)?.description || "Chưa có mô tả chi tiết của nhóm quyền này."}
                                        </p>
                                        <p className="text-[10px] font-black text-blue-400/80 uppercase tracking-widest italic flex items-center gap-1.5">
                                            Để cấp thêm/rút bớt quyền, hãy vào menu Bảo mật & Phân quyền <ArrowRight className="w-3 h-3" />
                                        </p>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Project & Department Section */}
                        <div className="space-y-6 pt-6 border-t border-slate-100">
                            <div className="flex items-center gap-2 px-1">
                                <span className="text-[10px] font-black text-blue-600 uppercase tracking-[0.2em]">Phạm vi hoạt động (Dự án giao phó)</span>
                                <div className="h-px flex-1 bg-slate-100"></div>
                            </div>

                            {isTargetAdmin ? (
                                <div className="bg-slate-900 rounded-[2rem] p-8 text-white relative overflow-hidden group">
                                    <Lock className="absolute -right-4 -bottom-4 w-24 h-24 text-white/5 rotate-12 transition-transform group-hover:rotate-0 duration-700" />
                                    <div className="flex items-start gap-6 relative z-10">
                                        <div className="w-14 h-14 bg-blue-600 rounded-3xl flex items-center justify-center shadow-2xl shadow-blue-500/20 shrink-0 border-4 border-blue-800">
                                            <CheckCircle2 className="w-8 h-8 text-white" />
                                        </div>
                                        <div>
                                            <h4 className="text-xl font-black tracking-tight mb-2 uppercase">Quyền hạn Quản trị viên (Trưởng hệ thống)</h4>
                                            <p className="text-sm text-slate-400 leading-relaxed font-medium">
                                                Với vai trò này, tài khoản sẽ được **cấp quyền đọc toàn bộ dữ liệu máy móc và nhật ký trên tất cả dự án hiện tại của Vincons**, không cần và không thể gán từng dự án.
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <div className="space-y-5">
                                    <div className="flex items-center justify-between px-2">
                                        <Label className="text-sm font-black text-slate-800 tracking-tight">Gán tài khoản vào Ban Chỉ Huy các dự án sau:</Label>
                                        <div className="flex gap-4">
                                            <button type="button" onClick={() => setFormData(prev => ({ ...prev, assigned_projects: [] }))} className="text-[10px] font-black text-slate-400 uppercase tracking-widest hover:text-red-500 transition-colors">Bỏ chọn</button>
                                            <button type="button" onClick={() => setFormData(prev => ({ ...prev, assigned_projects: assignableProjects.map(p => p.id) }))} className="text-[10px] font-black text-blue-600 uppercase tracking-widest hover:underline">Tích chọn tất cả</button>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-56 overflow-y-auto px-1 custom-scrollbar">
                                        {assignableProjects.length === 0 && (
                                            <div className="col-span-full py-12 text-center rounded-2xl bg-slate-50 border-2 border-dashed border-slate-200">
                                                <div className="mx-auto w-12 h-12 bg-white rounded-full flex items-center justify-center shadow-sm text-slate-400 mb-3">
                                                    <Briefcase className="w-5 h-5" />
                                                </div>
                                                <p className="text-sm font-black text-slate-600 tracking-tight">Chưa có dự án nào khả dụng</p>
                                            </div>
                                        )}
                                        {assignableProjects.map(p => {
                                            const isSelected = formData.assigned_projects.includes(p.id);
                                            return (
                                                <div
                                                    key={p.id}
                                                    className={cn(
                                                        "flex items-center gap-3 p-4 rounded-2xl border-2 transition-all cursor-pointer group",
                                                        isSelected ? "bg-blue-50/50 border-blue-600 shadow-lg shadow-blue-500/5" : "bg-white border-slate-50 hover:bg-slate-50 hover:border-slate-200"
                                                    )}
                                                    onClick={() => toggleProject(p.id)}
                                                >
                                                    <div className={cn(
                                                        "w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-sm border border-slate-100",
                                                        isSelected ? "bg-blue-600 text-white border-blue-600" : "bg-white text-slate-400"
                                                    )}>
                                                        <Briefcase className="w-5 h-5" />
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <p className={cn("text-xs font-black truncate", isSelected ? "text-blue-900" : "text-slate-700")}>{p.name}</p>
                                                        <p className="text-[9px] text-slate-400 font-bold uppercase tracking-widest mt-0.5">{p.department || 'Dự án Vincons'}</p>
                                                    </div>
                                                    {isSelected && <CheckCircle2 className="w-4 h-4 text-blue-600" />}
                                                </div>
                                            )
                                        })}
                                    </div>

                                    <div className="space-y-4 pt-4 border-t border-slate-50">
                                        <div className="space-y-2">
                                            <Label htmlFor="department" className="text-[10px] font-black text-slate-500 uppercase tracking-widest pl-1">Phân cụm tài sản vào đúng phòng ban / tổ / đội (Nếu có)</Label>
                                            <Input
                                                id="department"
                                                placeholder="Chọn Đội Điện Nước, Tổ Vận Hành..."
                                                className="rounded-2xl border-slate-200 h-12 font-bold shadow-sm"
                                                value={formData.department}
                                                onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                                                list="dept-suggestions"
                                            />
                                            <datalist id="dept-suggestions">
                                                {departments.map((dept: any) => <option key={dept.id} value={dept.name} />)}
                                            </datalist>
                                        </div>

                                        {formData.assigned_projects.length > 0 && formData.department && (
                                            <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-100 animate-in fade-in zoom-in-95 mt-4">
                                                <div className="flex items-center gap-2 mb-2 text-emerald-800 text-xs font-black uppercase tracking-widest">
                                                    <CheckCircle2 className="w-4 h-4" /> Bản xem trước tài sản tự động tiếp nhận
                                                </div>
                                                <AssetPreview
                                                    projectIds={formData.assigned_projects}
                                                    departmentName={formData.department}
                                                    departmentsList={departments}
                                                />
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Custom Permissions Section */}
                        {isSuperCreator && (
                            <div className="space-y-6 pt-6 border-t border-slate-100">
                                <div className="flex items-center gap-2 px-1">
                                    <span className="text-[10px] font-black text-purple-600 uppercase tracking-[0.2em]">Cấp Quyền Bổ Sung (Ngoại Lệ)</span>
                                    <div className="h-px flex-1 bg-slate-100"></div>
                                </div>

                                <div className="bg-purple-50/50 rounded-2xl p-6 border-2 border-purple-100 flex items-start gap-4">
                                    <div className="w-10 h-10 bg-white rounded-2xl flex items-center justify-center shadow-md border-2 border-purple-100 shrink-0">
                                        <Shield className="w-5 h-5 text-purple-600" />
                                    </div>
                                    <div className="flex-1">
                                        <h5 className="font-black text-purple-900 text-sm tracking-tight mb-1">
                                            Quyền hạn chỉ dành riêng cho tài khoản này
                                        </h5>
                                        <p className="text-[11px] text-purple-700/80 font-bold leading-relaxed">
                                            Nếu bật, tài khoản sẽ có những quyền này bất kể đang ở chức danh nào.
                                            Lưu ý: Bạn không thể rút bớt quyền mặc định của chức danh tại đây.
                                        </p>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 px-1 max-h-60 overflow-y-auto custom-scrollbar">
                                    {(Object.entries(PERMISSIONS)).map(([permKey, actualCode]) => {
                                        const hasRoleDefault = availableRoles
                                            .find(r => r.role_code === formData.role)
                                            ? (ROLE_PERMISSIONS[formData.role as keyof typeof ROLE_PERMISSIONS] || []).includes(actualCode as any)
                                            : false;

                                        const isCustomEnabled = formData.permissions.includes(actualCode);
                                        const labelInfo = PERMISSION_LABELS[actualCode];

                                        return (
                                            <div key={permKey} className="flex items-start justify-between gap-4 p-4 rounded-2xl border-2 border-slate-100 bg-white hover:border-purple-200 hover:bg-purple-50/30 transition-all">
                                                <div className="flex-1">
                                                    <Label className="text-xs font-black text-slate-800 leading-tight block mb-1">
                                                        {labelInfo?.label || permKey}
                                                    </Label>
                                                    <span className="text-[10px] font-medium text-slate-500 block break-words leading-relaxed">
                                                        {labelInfo?.desc || actualCode}
                                                    </span>
                                                </div>
                                                <Switch
                                                    disabled={hasRoleDefault}
                                                    checked={hasRoleDefault || isCustomEnabled}
                                                    onCheckedChange={(checked) => {
                                                        setFormData(prev => ({
                                                            ...prev,
                                                            permissions: checked
                                                                ? [...prev.permissions, actualCode]
                                                                : prev.permissions.filter(p => p !== actualCode)
                                                        }))
                                                    }}
                                                    className="data-[state=checked]:bg-purple-600 shadow-sm disabled:opacity-50 mt-0.5"
                                                />
                                            </div>
                                        )
                                    })}
                                </div>
                            </div>
                        )}

                        <DialogFooter className="p-0 flex flex-col sm:flex-row justify-between gap-3 pt-6 border-t border-slate-100">
                            <Button type="button" variant="ghost" onClick={() => setOpen(false)} className="rounded-2xl h-12 px-8 font-black text-slate-400 uppercase tracking-widest hover:bg-slate-50">Bỏ qua</Button>
                            <Button type="submit" disabled={loading} className="rounded-2xl h-12 px-12 bg-blue-600 hover:bg-blue-700 shadow-xl shadow-blue-500/20 font-black text-white gap-2 active:scale-95 transition-all text-sm uppercase tracking-widest">
                                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                                {user ? "Cập nhật Hồ sơ" : "Lưu Nhân sự"}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </TooltipProvider>
    )
}
