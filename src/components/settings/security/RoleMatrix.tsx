"use client"

import React, { useState, useEffect } from 'react'
import { 
    Shield, 
    Check, 
    X, 
    ShieldAlert, 
    Settings, 
    Info, 
    Search, 
    ListFilter, 
    Save, 
    Edit2, 
    RotateCcw,
    AlertTriangle,
    Loader2,
    Lock,
    ExternalLink,
    Zap,
    HelpCircle,
    UserCheck,
    Key,
    Plus,
    Trash2,
    Type,
    Cpu,
    ArrowRight,
    Users
} from 'lucide-react'
import { PERMISSIONS, ROLE_LABELS, PERMISSION_LABELS } from '@/constants/permissions'
import { checkIsSuperAdmin } from '@/constants/roleDefinitions'
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { 
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table"
import { 
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from "@/components/ui/tooltip"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { createClient } from '@/utils/supabase/client'
import { useRouter } from 'next/navigation'
import { cn } from '@/lib/utils'
import { useToast } from "@/hooks/use-toast"

const supabase = createClient()

export function RoleMatrix({ currentUser }: { currentUser: any }) {
    const router = useRouter()
    const [search, setSearch] = useState('')
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const { toast } = useToast()
    
    // Dialog States
    const [showRoleDialog, setShowRoleDialog] = useState(false)
    const [newRole, setNewRole] = useState({ code: '', label: '', desc: '' })

    // Role Editor State
    const [showEditor, setShowEditor] = useState(false)
    const [selectedRoleCode, setSelectedRoleCode] = useState<string>('')
    const [tempPermissions, setTempPermissions] = useState<string[]>([])

    // DB Data
    const [roles, setRoles] = useState<any[]>([])
    const [rolePermissions, setRolePermissions] = useState<Record<string, string[]>>({})
    const [originalPermissions, setOriginalPermissions] = useState<Record<string, string[]>>({})

    useEffect(() => {
        fetchData()
    }, [])

    const fetchData = async () => {
        setLoading(true)
        try {
            const [rolesRes, permsRes] = await Promise.all([
                supabase.from('system_roles').select('*').order('created_at', { ascending: true }),
                supabase.from('role_permissions').select('role_code, permission_code')
            ])

            let currentRoles = rolesRes.data || []
            
            // AUTO-SEED DEFAULT ROLES IF MISSING
            const defaultSystemRoles = [
                { role_code: 'super_admin', label: 'Admin Tổng (Master)', description: 'Toàn quyền quyết định trên màng lưới hệ thống.', is_system: true },
                { role_code: 'admin', label: 'Quản trị viên', description: 'Có quyền quản lý đa dạng dữ liệu chung.', is_system: true },
                { role_code: 'project_admin', label: 'Admin Dự án', description: 'Quản lý thông tin và thành viên trong một dự án.', is_system: true },
                { role_code: 'site_manager', label: 'Ban chỉ huy (BCH)', description: 'Chỉ huy công trường, xem và nghiệm thu báo cáo.', is_system: true },
                { role_code: 'technician', label: 'Kỹ thuật viên', description: 'Người thi công trực tiếp, làm các phiếu sửa chữa.', is_system: true },
                { role_code: 'observer', label: 'Chỉ xem', description: 'Tài khoản Read-Only, không tham gia tương tác trực tiếp.', is_system: true }
            ]

            const missingRoles = defaultSystemRoles.filter(
                def => !currentRoles.some(cr => cr.role_code === def.role_code)
            )

            if (missingRoles.length > 0) {
                const { data: insertedRoles, error: insErr } = await supabase
                    .from('system_roles')
                    .insert(missingRoles)
                    .select()
                
                if (!insErr && insertedRoles) {
                    currentRoles = [...currentRoles, ...insertedRoles]
                    // Sort again to be safe
                    currentRoles.sort((a,b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
                }
            }

            setRoles(currentRoles)

            if (permsRes.data) {
                const mapping: Record<string, string[]> = {}
                permsRes.data.forEach(p => {
                    if (!mapping[p.role_code]) mapping[p.role_code] = []
                    mapping[p.role_code].push(p.permission_code)
                })
                setRolePermissions(mapping)
                setOriginalPermissions(JSON.parse(JSON.stringify(mapping)))
            }
        } catch (e) {
            console.error(e)
        } finally {
            setLoading(false)
        }
    }

    const handleAddRole = async () => {
        if (!newRole.code || !newRole.label) return
        
        setSaving(true)
        try { // Keep it simple by auto lowercasing and replacing spaces
            const safeCode = newRole.code.toLowerCase().trim().replace(/[^a-z0-9_]/g, '_')
            const { error } = await supabase.from('system_roles').insert([
                { 
                    role_code: safeCode, 
                    label: newRole.label, 
                    description: newRole.desc,
                    is_system: false 
                }
            ])
            if (error) throw error
            
            toast({
                title: "Thành công",
                description: `Đã thêm nhóm quyền "${newRole.label}" mới.`,
            })
            
            // Auto open the newly created role in the editor
            setSelectedRoleCode(safeCode)
            setTempPermissions([])
            setShowEditor(true)
        } catch (e: any) {
            toast({
                title: "Lỗi",
                description: e.message,
                variant: "destructive"
            })
        } finally {
            setSaving(false)
        }
    }

    const handleDeleteRole = async (roleCode: string) => {
        if (roleCode === 'super_admin') return
        if (!confirm('Bạn có chắc chắn muốn xóa nhóm này? Toàn bộ phân quyền của nhóm sẽ bị mất.')) return

        setSaving(true)
        try {
            const { error } = await supabase.from('system_roles').delete().eq('role_code', roleCode)
            if (error) throw error
            
            toast({
                title: "Đã xóa",
                description: "Nhóm quyền đã được loại bỏ khỏi hệ thống.",
            })
            fetchData()
        } catch (e: any) {
            toast({
                title: "Lỗi",
                description: e.message,
                variant: "destructive"
            })
        } finally {
            setSaving(false)
        }
    }

    // Role Editor Functions
    const openEditor = (roleCode?: string) => {
        const targetCode = roleCode || (roles.find(r => r.role_code !== 'super_admin')?.role_code || '')
        if (!targetCode) {
            toast({
                title: "Thông báo",
                description: "Chưa có nhóm tài khoản nào để chỉnh sửa.",
            })
            return
        }
        
        setSelectedRoleCode(targetCode)
        setTempPermissions([...(rolePermissions[targetCode] || [])])
        setShowEditor(true)
    }

    const toggleTempPermission = (pCode: string) => {
        setTempPermissions(prev => 
            prev.includes(pCode) ? prev.filter(p => p !== pCode) : [...prev, pCode]
        )
    }

    const saveRolePermissions = async () => {
        if (!selectedRoleCode || selectedRoleCode === 'super_admin') return
        
        setSaving(true)
        try {
            // First delete existing perms for this role
            const { error: delError } = await supabase
                .from('role_permissions')
                .delete()
                .eq('role_code', selectedRoleCode)

            if (delError) throw delError

            // Then insert new perms
            if (tempPermissions.length > 0) {
                const insertData = tempPermissions.map(pCode => ({
                    role_code: selectedRoleCode,
                    permission_code: pCode
                }))
                
                const { error: insError } = await supabase
                    .from('role_permissions')
                    .insert(insertData)
                if (insError) throw insError
            }

            // Update local state smoothly
            setRolePermissions(prev => ({
                ...prev,
                [selectedRoleCode]: [...tempPermissions]
            }))
            
            toast({
                title: "Cập nhật thành công",
                description: `Quyền hạn của nhóm "${roles.find(r => r.role_code === selectedRoleCode)?.label}" đã được lưu.`,
            })
            setShowEditor(false)
        } catch (e: any) {
            toast({
                title: "Lỗi khi lưu",
                description: e.message,
                variant: "destructive"
            })
        } finally {
            setSaving(false)
        }
    }

    const categories = [
        { label: 'Quản lý Thiết bị', prefix: 'machine:', color: 'blue' },
        { label: 'Báo cáo & Nhật ký', prefixes: ['repair:', 'logs:', 'reports:'], color: 'indigo' },
        { label: 'Kỹ thuật & Đào tạo', prefixes: ['technical:', 'training:'], color: 'emerald' },
        { label: 'Quản trị Hệ thống', prefixes: ['users:', 'settings:', 'projects:', 'roles:'], color: 'purple' }
    ]

    const allPermKeys = Object.keys(PERMISSIONS) as Array<keyof typeof PERMISSIONS>
    const filteredPerms = allPermKeys.filter(key => {
        const pCode = PERMISSIONS[key]
        const labelInfo = PERMISSION_LABELS[pCode] || { label: pCode, desc: '' }
        return (
            pCode.toLowerCase().includes(search.toLowerCase()) ||
            labelInfo.label.toLowerCase().includes(search.toLowerCase())
        )
    })

    if (loading) {
        return (
            <div className="bg-white rounded-3xl border border-slate-200 p-20 flex flex-col items-center justify-center gap-4">
                <Loader2 className="w-10 h-10 text-blue-600 animate-spin" />
                <p className="text-slate-500 font-bold uppercase tracking-widest text-[10px]">Loading Vincons System...</p>
            </div>
        )
    }

    const isOwner = currentUser?.role === 'super_admin' || currentUser?.username === 'admin' || currentUser?.role === 'admin_tong';
    const editableRoles = roles.filter(r => r.role_code !== 'super_admin')

    return (
      <TooltipProvider>
        <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl flex flex-col h-full animate-in fade-in duration-700 w-full overflow-hidden">
            {/* Extended Header with Group Management */}
            <div className="p-6 lg:p-8 border-b border-slate-100 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6 bg-gradient-to-br from-slate-50 via-white to-blue-50/20">
                <div className="space-y-3">
                    <div className="flex items-center gap-4">
                        <div className="w-12 h-12 lg:w-14 lg:h-14 bg-gradient-to-br from-blue-700 to-blue-600 rounded-3xl flex items-center justify-center shadow-2xl shadow-blue-200">
                            <Shield className="w-6 h-6 lg:w-8 lg:h-8 text-white" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2 mb-1">
                                <h3 className="text-xl lg:text-2xl font-black text-slate-900 tracking-tight">
                                    Thiết lập Nhóm & Phân quyền
                                </h3>
                                {isOwner && <Badge className="bg-emerald-500 text-white border-none font-black px-2 py-0.5 text-[8px] uppercase tracking-widest animate-pulse">Master</Badge>}
                            </div>
                            <p className="text-xs lg:text-sm text-slate-400 font-medium leading-none">
                                Quản lý danh sách nhóm tài khoản và chi tiết từng tính năng của hệ thống.
                            </p>
                        </div>
                    </div>
                </div>
                
                <div className="flex flex-col sm:flex-row items-center gap-4 w-full lg:w-auto overflow-x-auto pb-2 lg:pb-0">
                    <div className="relative flex-1 sm:w-56 lg:w-64 shrink-0">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                        <Input 
                            placeholder="Tìm nhanh quyền hạn..." 
                            className="pl-12 rounded-2xl bg-white border-slate-200 h-10 lg:h-12 shadow-sm focus:ring-4 focus:ring-blue-500/10 transition-all text-xs lg:text-sm font-medium" 
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>
                    
                    <div className="flex items-center gap-3 w-full sm:w-auto shrink-0">
                        {isOwner && (
                            <>
                                <Button 
                                    onClick={() => { setNewRole({ code: '', label: '', desc: '' }); setShowRoleDialog(true); }}
                                    variant="outline"
                                    className="rounded-2xl h-10 lg:h-12 px-4 lg:px-5 border-blue-100 text-blue-600 font-black gap-2 hover:bg-blue-50 active:scale-95 shadow-lg shadow-blue-500/5 transition-all bg-white text-xs lg:text-sm"
                                >
                                    <Plus className="w-4 h-4" />
                                    Thêm Nhóm Từ Khóa
                                </Button>
                                
                                <Button 
                                    onClick={() => openEditor()} 
                                    className="rounded-2xl h-10 lg:h-12 px-5 lg:px-8 bg-blue-600 hover:bg-blue-700 shadow-xl shadow-blue-500/30 transition-all font-black gap-2 active:scale-95 text-white text-xs lg:text-sm"
                                >
                                    <Edit2 className="w-4 h-4" />
                                    Bộ công cụ Phân quyền
                                </Button>
                            </>
                        )}
                    </div>
                </div>
            </div>

            {/* Read-Only Matrix Table */}
            <div className="overflow-x-auto relative min-h-[400px] w-full custom-scrollbar">
                <Table className="border-collapse w-full">
                    <TableHeader className="bg-slate-50/90 backdrop-blur-md sticky top-0 z-10 border-b-2 border-slate-100">
                        <TableRow className="hover:bg-transparent">
                            <TableHead className="min-w-[260px] w-[260px] lg:min-w-[300px] lg:w-[300px] font-black text-slate-400 uppercase text-[9px] lg:text-[10px] tracking-widest pl-4 lg:pl-8 py-4 lg:py-6 shrink-0 z-20">
                                Danh mục & Kho Tính năng
                            </TableHead>
                            {roles.map(role => {
                                const isSuper = role.role_code === 'super_admin'
                                return (
                                    <TableHead key={role.role_code} className="min-w-[100px] lg:min-w-[130px] text-center p-2 lg:p-4">
                                        <div className="flex flex-col items-center gap-1.5 lg:gap-2 group/h relative">
                                            <div className={`w-10 h-10 lg:w-12 lg:h-12 rounded-xl lg:rounded-2xl flex items-center justify-center shadow-lg border-2 ${isSuper ? 'bg-gradient-to-br from-blue-700 to-indigo-700 text-white border-blue-400' : 'bg-white text-slate-400 border-slate-100'}`}>
                                                {isSuper ? <UserCheck className="w-5 h-5 lg:w-6 lg:h-6" /> : <Users className="w-5 h-5 lg:w-6 lg:h-6" />}
                                            </div>
                                            <div className={`font-black uppercase text-[8px] lg:text-[9px] tracking-widest pt-1 leading-tight px-1 break-words ${isSuper ? 'text-blue-700' : 'text-slate-600'}`}>
                                                {role.label}
                                            </div>
                                            
                                            {/* Action Overlay for Role Management */}
                                            {isOwner && !isSuper && (
                                                <div className="absolute -top-3 -right-3 flex gap-1 opacity-0 group-hover/h:opacity-100 transition-all z-30">
                                                    <button 
                                                        onClick={() => openEditor(role.role_code)}
                                                        className="w-6 h-6 lg:w-7 lg:h-7 bg-blue-50 text-blue-600 rounded-full hover:bg-blue-600 hover:text-white shadow-lg flex items-center justify-center transition-colors border border-blue-100"
                                                        title="Sửa quyền"
                                                    >
                                                        <Edit2 className="w-3 h-3" />
                                                    </button>
                                                    <button 
                                                        onClick={() => handleDeleteRole(role.role_code)}
                                                        className="w-6 h-6 lg:w-7 lg:h-7 bg-red-50 text-red-600 rounded-full hover:bg-red-600 hover:text-white shadow-lg flex items-center justify-center transition-colors border border-red-100"
                                                        title="Xóa nhóm"
                                                    >
                                                        <Trash2 className="w-3 h-3" />
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    </TableHead>
                                )
                            })}
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {categories.map((cat, catIdx) => {
                            const catPerms = filteredPerms.filter(key => {
                                const val = PERMISSIONS[key]
                                if (cat.prefix) return val.startsWith(cat.prefix)
                                if (cat.prefixes) return cat.prefixes.some(p => val.startsWith(p))
                                return false
                            })

                            if (catPerms.length === 0) return null

                            const colorMap: Record<string, string> = {
                                blue: 'bg-blue-600',
                                indigo: 'bg-indigo-600',
                                emerald: 'bg-emerald-600',
                                purple: 'bg-purple-600'
                            }

                            return (
                                <React.Fragment key={catIdx}>
                                    <TableRow className="bg-slate-50/30 hover:bg-slate-50/30">
                                        <TableCell colSpan={roles.length + 1} className="py-2.5 px-4 lg:px-8">
                                            <div className="flex items-center gap-2">
                                                <div className={`w-1 h-3 rounded-full ${colorMap[cat.color] || 'bg-slate-400'}`}></div>
                                                <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">
                                                    {cat.label}
                                                </span>
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                    
                                    {catPerms.map(key => {
                                        const pCode = PERMISSIONS[key]
                                        const info = PERMISSION_LABELS[pCode] || { label: pCode, desc: '' }
                                        const isDangerous = pCode.includes('delete') || pCode.includes('manage') || pCode.includes('settings')

                                        return (
                                            <TableRow key={key} className="group transition-colors h-14 hover:bg-slate-50/20">
                                                <TableCell className="pl-4 lg:pl-8 min-w-[260px] w-[260px] lg:min-w-[300px] lg:w-[300px]">
                                                    <div className="flex flex-col pr-2">
                                                        <div className="flex items-center gap-1.5 leading-none mb-1">
                                                            <span className="font-black text-[12px] lg:text-sm tracking-tight text-slate-800 break-words whitespace-normal line-clamp-1">
                                                                {info.label}
                                                            </span>
                                                            {isDangerous && <div className="w-1.5 h-1.5 rounded-full bg-red-400 animate-pulse"></div>}
                                                        </div>
                                                        <span className="text-[9px] lg:text-[10px] text-slate-400 font-medium italic leading-snug line-clamp-2">
                                                            {info.desc}
                                                        </span>
                                                    </div>
                                                </TableCell>

                                                {roles.map(role => {
                                                    const isSuper = role.role_code === 'super_admin'
                                                    const hasPermission = (rolePermissions[role.role_code] || []).includes(pCode)
                                                    
                                                    return (
                                                        <TableCell key={role.role_code} className="text-center p-0 transition-all border-l border-slate-50 min-w-[100px] lg:min-w-[130px]">
                                                            <div className="flex justify-center items-center h-full min-h-[50px] relative">
                                                                {hasPermission ? (
                                                                    <div className={`p-1.5 rounded-lg shadow-sm transition-all ${isSuper ? 'bg-slate-900 text-blue-400 border border-blue-900/50' : 'bg-emerald-500 text-white'}`}>
                                                                        <Check className="w-3.5 h-3.5 lg:w-4 lg:h-4" strokeWidth={4} />
                                                                    </div>
                                                                ) : (
                                                                    <div className="p-1.5 rounded-xl border-dashed opacity-0">
                                                                        <X className="w-3.5 h-3.5" strokeWidth={3} />
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </TableCell>
                                                    )
                                                })}
                                            </TableRow>
                                        )
                                    })}
                                </React.Fragment>
                            )
                        })}
                    </TableBody>
                </Table>
            </div>
            
            {/* Dark Footer Legend */}
            <div className="p-10 bg-slate-950 text-white flex flex-col md:flex-row items-center justify-between gap-10">
                <div className="flex items-start gap-8">
                    <div className="w-16 h-16 rounded-3xl bg-blue-600 flex items-center justify-center shadow-2xl shadow-blue-500/20 shrink-0">
                      <Key className="w-8 h-8 text-white" />
                    </div>
                    <div>
                        <h4 className="font-black text-xl tracking-tight mb-2 uppercase">Giao thức Bản Đồ Quyền Hạn</h4>
                        <p className="text-sm text-slate-400 font-medium max-w-2xl leading-relaxed">
                            Bảng trên hiển thị ma trận quyền hiện tại. Để cấu hình lại cách mà một nhóm (ví dụ: Kế toán, BCH) sử dụng phần mềm, 
                            hãy nhấn vào nút **Bộ công cụ Phân quyền** màu xanh phía trên.
                        </p>
                    </div>
                </div>
            </div>

            {/* SEPARATE FEATURE: Role Configurator Dialog */}
            <Dialog open={showEditor} onOpenChange={setShowEditor}>
                <DialogContent className="rounded-3xl border-none shadow-2xl p-0 overflow-hidden max-w-5xl h-[90vh] flex flex-col bg-slate-50">
                    <div className="bg-white px-8 py-6 border-b border-slate-100 flex items-center justify-between shrink-0 z-10">
                        <div className="flex items-center gap-4">
                            <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center">
                                <Settings className="w-6 h-6 animate-spin-slow" />
                            </div>
                            <div>
                                <DialogTitle className="text-2xl font-black text-slate-900 tracking-tight">Bộ Công Cụ Phân Quyền</DialogTitle>
                                <DialogDescription className="text-slate-500 mt-1 font-medium">Bật/tắt các tính năng hệ thống cho từng chức danh cụ thể.</DialogDescription>
                            </div>
                        </div>

                        {/* Role Selector */}
                        <div className="flex items-center gap-4 bg-slate-50 p-2 rounded-2xl border border-slate-100">
                            <span className="text-xs font-black text-slate-500 uppercase tracking-widest pl-3">Đang cấu hình:</span>
                            <Select value={selectedRoleCode} onValueChange={(val) => {
                                setSelectedRoleCode(val);
                                setTempPermissions([...(rolePermissions[val] || [])]);
                            }}>
                                <SelectTrigger className="w-[240px] border-none bg-white shadow-sm h-12 rounded-xl font-black text-blue-700">
                                    <SelectValue placeholder="Chọn vai trò" />
                                </SelectTrigger>
                                <SelectContent className="rounded-2xl border-none shadow-2xl">
                                    {editableRoles.map(r => (
                                        <SelectItem key={r.role_code} value={r.role_code} className="font-bold py-3 focus:bg-blue-50 cursor-pointer">
                                            {r.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    {/* Permissions Configurator Body */}
                    <div className="flex-1 overflow-y-auto p-8">
                        <div className="max-w-4xl mx-auto space-y-8">
                            {categories.map((cat, idx) => {
                                const catPerms = allPermKeys.filter(key => {
                                    const val = PERMISSIONS[key]
                                    if (cat.prefix) return val.startsWith(cat.prefix)
                                    if (cat.prefixes) return cat.prefixes.some(p => val.startsWith(p))
                                    return false
                                })

                                if (catPerms.length === 0) return null

                                const colorMap: Record<string, string> = {
                                    blue: 'text-blue-600 bg-blue-50',
                                    indigo: 'text-indigo-600 bg-indigo-50',
                                    emerald: 'text-emerald-600 bg-emerald-50',
                                    purple: 'text-purple-600 bg-purple-50'
                                }

                                return (
                                    <div key={idx} className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100">
                                        <div className="flex items-center gap-3 mb-6">
                                            <div className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest ${colorMap[cat.color] || 'bg-slate-100 text-slate-600'}`}>
                                                Khu vực: {cat.label}
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                                            {catPerms.map(key => {
                                                const pCode = PERMISSIONS[key]
                                                const info = PERMISSION_LABELS[pCode] || { label: pCode, desc: '' }
                                                const isEnabled = tempPermissions.includes(pCode)
                                                const isDangerous = pCode.includes('delete') || pCode.includes('manage')

                                                return (
                                                    <div 
                                                        key={pCode} 
                                                        onClick={() => toggleTempPermission(pCode)}
                                                        className={cn(
                                                            "flex items-start gap-4 p-4 rounded-2xl border-2 cursor-pointer transition-all duration-200 group",
                                                            isEnabled ? "border-blue-600 bg-blue-50/30 shadow-md shadow-blue-500/5 group-hover:bg-blue-50" : "border-slate-100 hover:border-slate-300"
                                                        )}
                                                    >
                                                        {/* Custom Switch visually */}
                                                        <div className={cn(
                                                            "w-12 h-6 rounded-full flex items-center p-1 transition-all shrink-0 mt-0.5",
                                                            isEnabled ? "bg-blue-600" : "bg-slate-200"
                                                        )}>
                                                            <div className={cn(
                                                                "w-4 h-4 bg-white rounded-full shadow-sm transition-all",
                                                                isEnabled ? "translate-x-6" : "translate-x-0"
                                                            )}></div>
                                                        </div>

                                                        <div className="flex-1 min-w-0">
                                                            <h5 className={cn("font-black text-sm tracking-tight mb-0.5 flex items-center gap-2", isEnabled ? "text-blue-900" : "text-slate-700")}>
                                                                {info.label}
                                                                {isDangerous && <AlertTriangle className="w-3.5 h-3.5 text-red-500 shrink-0" />}
                                                            </h5>
                                                            <p className="text-[11px] text-slate-500 font-medium leading-relaxed">
                                                                {info.desc}
                                                            </p>
                                                        </div>
                                                    </div>
                                                )
                                            })}
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                    </div>

                    <div className="bg-white px-8 py-5 border-t border-slate-100 flex items-center justify-between shrink-0">
                        <div className="flex items-center gap-2 text-[11px] font-black uppercase text-slate-400">
                            <Info className="w-4 h-4" />
                            <p>Đang chọn: {roles.find(r => r.role_code === selectedRoleCode)?.label || ''} ({tempPermissions.length} quyền)</p>
                        </div>
                        <div className="flex gap-4">
                            <Button variant="ghost" onClick={() => setShowEditor(false)} className="rounded-xl h-12 px-8 font-black uppercase tracking-widest text-[11px] text-slate-500 hover:bg-slate-100">
                                Hủy Bỏ
                            </Button>
                            <Button 
                                onClick={saveRolePermissions} 
                                disabled={saving}
                                className="rounded-xl h-12 px-10 bg-emerald-600 hover:bg-emerald-700 shadow-xl shadow-emerald-500/20 text-white font-black uppercase tracking-widest text-[11px] gap-2 active:scale-95 transition-all"
                            >
                                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                                Lưu Cấu Hình
                            </Button>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>

            {/* SEPARATE FEATURE: Create New Role Dialog */}
            <Dialog open={showRoleDialog} onOpenChange={setShowRoleDialog}>
                <DialogContent className="rounded-3xl border-none shadow-2xl p-0 overflow-hidden max-w-lg">
                    <div className="bg-gradient-to-br from-blue-700 to-indigo-800 p-10 text-white relative">
                        <DialogHeader>
                            <DialogTitle className="text-3xl font-black flex items-center gap-4">
                                <Plus className="w-8 h-8" />
                                Tạo Nhóm Tài khoản Mới
                            </DialogTitle>
                            <DialogDescription className="text-blue-100 text-[13px] mt-2 font-medium">
                                Định nghĩa một nhóm người dùng mới (ví dụ: Kế toán, Quản kho...) để bắt đầu phân phối quyền hạn.
                            </DialogDescription>
                        </DialogHeader>
                    </div>
                    
                    <div className="p-10 space-y-8 bg-white">
                        <div className="space-y-4">
                            <div className="flex items-center gap-3">
                                <label className="text-sm font-black text-slate-400 uppercase tracking-widest">Tên Nhóm (Người dùng sẽ thấy)</label>
                            </div>
                            <div className="relative">
                                <Type className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-300" />
                                <Input 
                                    placeholder="ví dụ: Quản lý Kế toán"
                                    className="pl-12 rounded-2xl border-slate-200 h-14 text-base font-bold shadow-sm focus:ring-4 focus:ring-blue-500/10 transition-all"
                                    value={newRole.label}
                                    onChange={e => setNewRole({...newRole, label: e.target.value})}
                                />
                            </div>
                        </div>

                        <div className="space-y-4">
                            <div className="flex items-center gap-3">
                                <label className="text-sm font-black text-slate-400 uppercase tracking-widest">Mã Nhóm (Role ID)</label>
                            </div>
                            <div className="relative">
                                <Settings className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-300" />
                                <Input 
                                    placeholder="ví dụ: accountant_manager"
                                    className="pl-12 rounded-2xl border-slate-200 h-14 text-base font-black text-slate-700 shadow-sm transition-all focus:ring-4 focus:ring-blue-500/10"
                                    value={newRole.code}
                                    onChange={e => setNewRole({...newRole, code: e.target.value.toLowerCase().replace(/\s+/g, '_')})}
                                />
                            </div>
                            <p className="text-[11px] text-slate-400 font-bold">* Mẹo: Nên viết liền không dấu, dùng gạch dưới.</p>
                        </div>

                        <div className="space-y-3 pt-2">
                            <label className="text-sm font-black text-slate-400 uppercase tracking-widest">Mô tả ngắn</label>
                            <Input 
                                placeholder="Mô tả chức năng của nhóm này..."
                                className="rounded-2xl border-slate-200 h-14 text-sm px-4"
                                value={newRole.desc}
                                onChange={e => setNewRole({...newRole, desc: e.target.value})}
                            />
                        </div>
                    </div>

                    <DialogFooter className="p-8 bg-slate-50 border-t border-slate-100 flex flex-col sm:flex-row gap-4">
                        <Button variant="ghost" onClick={() => setShowRoleDialog(false)} className="rounded-2xl h-14 px-8 text-slate-400 font-black uppercase text-[11px] tracking-widest">Hủy Bỏ</Button>
                        <Button 
                            onClick={handleAddRole} 
                            disabled={saving || !newRole.code || !newRole.label}
                            className="rounded-2xl h-14 px-10 bg-blue-500 hover:bg-blue-600 shadow-xl shadow-blue-500/20 transition-all font-black text-white gap-3 group active:scale-95"
                        >
                            {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Plus className="w-5 h-5 group-hover:rotate-90 transition-transform" />}
                            {saving ? "Đang xử lý..." : "Tạo Nhóm Ngay"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
      </TooltipProvider>
    )
}
