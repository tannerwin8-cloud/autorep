"use client"

import { useEffect, useState } from "react"
import { supabase } from "@/lib/supabaseClient"
import { Edit2, Trash2, UserPlus, Shield, Briefcase, Search, BadgeCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { AddUserDialog } from "./AddUserDialog"
import { usePermission } from "@/hooks/usePermission"

const ROLES_MAP: Record<string, { label: string, color: string }> = {
    'super_admin': { label: 'Admin Tổng', color: 'bg-purple-100 text-purple-700 border-purple-200' },
    'admin': { label: 'Admin Tổng', color: 'bg-purple-100 text-purple-700 border-purple-200' },
    'admin_tong': { label: 'Admin Tổng', color: 'bg-purple-100 text-purple-700 border-purple-200' },
    'project_admin': { label: 'Admin Dự án', color: 'bg-blue-100 text-blue-700 border-blue-200' },
    'site_manager': { label: 'Ban chỉ huy', color: 'bg-orange-100 text-orange-700 border-orange-200' },
    'warehouse_keeper': { label: 'Thủ kho', color: 'bg-emerald-100 text-emerald-700 border-emerald-200' },
    'technician': { label: 'Kỹ thuật viên', color: 'bg-slate-100 text-slate-700 border-slate-200' },
    'observer': { label: 'Xem (Read-Only)', color: 'bg-gray-100 text-gray-600 border-gray-200' }
}

interface UserListProps {
    initialUsers?: any[]
    initialProjects?: any[]
    initialDepartments?: any[]
}

import { useRouter } from "next/navigation"

// ... imports

export function UserList({ initialUsers = [], initialProjects = [], initialDepartments = [] }: UserListProps) {
    const router = useRouter()

    // Use props directly or sync state if we want local filtering
    // Actually, simpler to just use initialUsers as the source of truth, 
    // but the filter logic relies on 'users' state currently.
    // Let's useEffect to update state when props change (on router.refresh)
    const [users, setUsers] = useState<any[]>(initialUsers)
    const [projects, setProjects] = useState<any[]>(initialProjects)
    const [departments, setDepartments] = useState<any[]>(initialDepartments)

    useEffect(() => {
        setUsers(initialUsers)
    }, [initialUsers])

    useEffect(() => {
        setProjects(initialProjects)
    }, [initialProjects])

    useEffect(() => {
        setDepartments(initialDepartments)
    }, [initialDepartments])

    // ... states
    const [loading, setLoading] = useState(false)
    const [search, setSearch] = useState("")
    const [editingUser, setEditingUser] = useState<any>(null)
    const [isAdding, setIsAdding] = useState(false)
    // Centralized Permission
    const { user: currentUser, power: myPower, ROLE_POWER, isSuperAdmin, can, canManageUser, PERMISSIONS } = usePermission()

    const handleSuccess = () => {
        setIsAdding(false)
        setEditingUser(null)
        router.refresh() // Trigger Server Refetch
        // We can't set status immediately, props will update.
    }

    const handleDelete = async (id: number) => {
        if (!confirm("Bạn có chắc chắn muốn xóa người dùng này? Hành động này không thể hoàn tác.")) return

        try {
            const { error } = await supabase.from('users').delete().eq('id', id)
            if (error) throw error
            router.refresh()
        } catch (error: any) {
            alert("Lỗi xóa: " + error.message)
        }
    }

    const [selectedRole, setSelectedRole] = useState<string>("all")
    const [selectedProjectFilter, setSelectedProjectFilter] = useState<string>("all")

    const filteredUsers = users.filter(u => {
        const matchesSearch = u.name.toLowerCase().includes(search.toLowerCase()) ||
            u.username.toLowerCase().includes(search.toLowerCase())

        if (!matchesSearch) return false

        // Filter Role
        if (selectedRole !== 'all' && u.role !== selectedRole) return false

        // Filter Project
        if (selectedProjectFilter !== 'all') {
            const hasProject = u.assigned_projects && u.assigned_projects.includes(Number(selectedProjectFilter))
            const isHighPower = u.role === 'super_admin' || u.role === 'admin' || u.role === 'admin_tong';
            if (!hasProject && !isHighPower) return false
        }

        // 1. Super Admin (or no user) sees all
        // myPower is from hook
        const uPower = ROLE_POWER[u.role] || 0
        if (myPower >= 100) return true

        // 2. Always see self
        if (currentUser && u.id === currentUser.id) return true

        // 3. Project Overlap Check
        const myProjects = Array.isArray(currentUser?.assigned_projects) ? currentUser.assigned_projects : []
        const theirProjects = Array.isArray(u.assigned_projects) ? u.assigned_projects : []
        // Convert to numbers for safe comparison
        const myProjIds = myProjects.map((p: any) => Number(p));
        const theirProjIds = theirProjects.map((p: any) => Number(p));

        const isHighPower = u.role === 'super_admin' || u.role === 'admin' || u.role === 'admin_tong';
        const hasOverlap = myProjIds.some((pid: number) => theirProjIds.includes(pid)) || isHighPower;

        if (!hasOverlap) return false

        // 4. Specific Role Constraints
        if (myPower === 50) {
            // Project Admin: Sees everyone in their projects (<= 50)
            return uPower <= 50
        }

        if (myPower === 20) {
            // Site Manager: "chỉ coi được kỹ thuật viên của mình" -> Power <= 10 (Technician, Observer)
            return uPower <= 10
        }

        // Technician (10) -> Sees nobody else
        return false
    })

    const getRoleBadge = (role: string) => {
        const conf = ROLES_MAP[role] || { label: role, color: 'bg-gray-100 text-gray-700' }
        return <span className={`px-2 py-0.5 rounded text-xs font-semibold border ${conf.color}`}>{conf.label}</span>
    }

    return (
        <div className="space-y-6">
            {/* Header Actions */}
            <div className="flex flex-col gap-4 bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
                <div className="flex flex-col md:flex-row justify-between items-center gap-4">
                    <div className="relative w-full md:w-64">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                        <Input
                            placeholder="Tìm kiếm nhân sự..."
                            className="pl-9"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>
                    <div className="flex gap-2 w-full md:w-auto overflow-x-auto">
                        <select
                            className="h-10 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
                            value={selectedRole}
                            onChange={(e) => setSelectedRole(e.target.value)}
                        >
                            <option value="all">Tất cả vai trò</option>
                            {Object.entries(ROLES_MAP).map(([key, val]) => (
                                <option key={key} value={key}>{val.label}</option>
                            ))}
                        </select>

                        <select
                            className="h-10 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 max-w-[200px]"
                            value={selectedProjectFilter}
                            onChange={(e) => setSelectedProjectFilter(e.target.value)}
                        >
                            <option value="all">Tất cả dự án</option>
                            {projects.map(p => (
                                <option key={p.id} value={p.id}>{p.name}</option>
                            ))}
                        </select>
                    </div>
                </div>

                {(isSuperAdmin() || can(PERMISSIONS.USERS_MANAGE)) && (
                    <div className="flex justify-end border-t pt-4">
                        <Button onClick={() => setIsAdding(true)} className="bg-blue-600 hover:bg-blue-700 w-full sm:w-auto">
                            <UserPlus className="w-4 h-4 mr-2" /> Thêm nhân sự
                        </Button>
                    </div>
                )}
            </div>

            {/* Desktop Table View */}
            <div className="hidden md:block bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
                <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-slate-500 font-semibold uppercase text-xs tracking-wider">
                        <tr>
                            <th className="p-4">Nhân viên</th>
                            <th className="p-4">Vai trò</th>
                            <th className="p-4">Dự án phụ trách</th>
                            <th className="p-4 text-right">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {loading ? (
                            <tr><td colSpan={4} className="p-8 text-center text-slate-400">Đang tải dữ liệu...</td></tr>
                        ) : filteredUsers.length === 0 ? (
                            <tr><td colSpan={4} className="p-8 text-center text-slate-400">Không tìm thấy nhân sự phù hợp</td></tr>
                        ) : (
                            filteredUsers.map(user => (
                                <tr key={user.id} className="hover:bg-slate-50 transition-colors group">
                                    <td className="p-4">
                                        <div className="font-bold text-slate-900 flex items-center gap-2">
                                            {user.name}
                                            {user.username === 'admin' && <BadgeCheck className="w-4 h-4 text-blue-500" />}
                                        </div>
                                        <div className="text-xs text-slate-500 font-mono">@{user.username}</div>
                                        {/* Use department from first project if available, or legacy */}
                                        {((user.project_details && user.project_details[0]?.department_name) || user.department) && (
                                            <div className="text-xs text-slate-400 mt-0.5 max-w-[200px] truncate" title={user.project_details?.[0]?.department_name || user.department}>
                                                <Briefcase className="w-3 h-3 text-slate-400 inline mr-1" />
                                                {user.project_details?.[0]?.department_name || user.department}
                                            </div>
                                        )}
                                    </td>
                                    <td className="p-4">
                                        {getRoleBadge(user.role)}
                                    </td>
                                    <td className="p-4">
                                        <div className="flex flex-col gap-1 max-w-xs">
                                            {(user.role === 'super_admin' || user.role === 'admin' || user.role === 'admin_tong') ? (
                                                <span className="text-xs text-slate-400 italic">Toàn quyền hệ thống</span>
                                            ) : (user.assigned_projects && user.assigned_projects.length > 0) ? (
                                                user.assigned_projects.map((pid: any) => {
                                                    const detail = user.project_details?.find((d: any) => d.project_id === pid);
                                                    const pName = detail?.project_name || projects.find(prj => prj.id === pid)?.name;
                                                    const deptName = detail?.department_name;
                                                    const count = detail?.machine_count;

                                                    return pName ? (
                                                        <div key={pid} className="flex items-center justify-between px-2 py-1 rounded text-[10px] bg-slate-50 border border-slate-100 min-w-fit gap-2">
                                                            <span className="font-medium text-slate-700">{pName}</span>
                                                            <div className="flex items-center gap-1">
                                                                {deptName && <span className="text-xs text-gray-500 bg-white px-1.5 py-0.5 rounded border border-gray-100 shadow-sm">{deptName}</span>}
                                                                {typeof count === 'number' && (
                                                                    <span className="text-[10px] font-mono text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-100" title="Số lượng xe được giao">
                                                                        {count} xe
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                    ) : null
                                                })
                                            ) : (
                                                <span className="text-xs text-slate-300 italic">Chưa gán dự án</span>
                                            )}
                                        </div>
                                    </td>
                                    <td className="p-4 text-right">
                                        <div className="flex justify-end gap-1 opacity-100 sm:opacity-50 sm:group-hover:opacity-100 transition-all">
                                            {canManageUser(user) && (
                                                <>
                                                    <Button size="icon" variant="ghost" className="h-8 w-8 text-blue-600 hover:bg-blue-50" onClick={() => setEditingUser(user)}>
                                                        <Edit2 className="w-4 h-4" />
                                                    </Button>
                                                    {user.username !== 'admin' && (
                                                        <Button size="icon" variant="ghost" className="h-8 w-8 text-red-600 hover:bg-red-50" onClick={() => handleDelete(user.id)}>
                                                            <Trash2 className="w-4 h-4" />
                                                        </Button>
                                                    )}
                                                </>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            {/* Mobile Card View */}
            <div className="md:hidden space-y-3">
                {filteredUsers.map(user => (
                    <div key={user.id} className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col gap-3">
                        <div className="flex justify-between items-start">
                            <div>
                                <h3 className="font-bold text-slate-900 flex items-center gap-1">
                                    {user.name}
                                    {user.username === 'admin' && <BadgeCheck className="w-4 h-4 text-blue-500" />}
                                </h3>
                                <div className="text-xs text-slate-500 font-mono">@{user.username}</div>
                            </div>
                            {getRoleBadge(user.role)}
                        </div>

                        {/* Use department from first project if available, or legacy */}
                        {((user.project_details && user.project_details[0]?.department_name) || user.department) && (
                            <div className="text-xs text-slate-600 flex items-center gap-2 bg-slate-50 p-2 rounded">
                                <Briefcase className="w-3 h-3 text-slate-400" />
                                {user.project_details?.[0]?.department_name || user.department}
                            </div>
                        )}

                        {user.role !== 'super_admin' && user.assigned_projects && user.assigned_projects.length > 0 && (
                            <div className="space-y-1">
                                <p className="text-[10px] uppercase text-slate-400 font-bold">Dự án</p>
                                <div className="flex flex-col gap-1">
                                    {user.assigned_projects.map((pid: any) => {
                                        const detail = user.project_details?.find((d: any) => d.project_id === pid);
                                        const pName = detail?.project_name || projects.find(prj => prj.id === pid)?.name;
                                        const deptName = detail?.department_name;
                                        const count = detail?.machine_count;

                                        return pName ? (
                                            <div key={pid} className="flex items-center justify-between px-2 py-1.5 rounded text-[10px] bg-slate-50 text-slate-600 font-medium border border-slate-200">
                                                <span>{pName}</span>
                                                <div className="flex items-center gap-1">
                                                    {deptName && <span className="text-[9px] text-gray-500 bg-white px-1 rounded border border-gray-100">{deptName}</span>}
                                                    {typeof count === 'number' && <span className="text-[9px] font-mono text-blue-600">{count} xe</span>}
                                                </div>
                                            </div>
                                        ) : null
                                    })}
                                </div>
                            </div>
                        )}

                        {canManageUser(user) && (
                            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                                {user.username !== 'admin' && (
                                    <Button size="sm" variant="ghost" onClick={() => handleDelete(user.id)} className="text-red-600 h-8 px-2 hover:bg-red-50">
                                        <Trash2 className="w-4 h-4 mr-1" /> Xóa
                                    </Button>
                                )}
                                <Button size="sm" variant="ghost" onClick={() => setEditingUser(user)} className="text-blue-600 h-8 px-2 hover:bg-blue-50">
                                    <Edit2 className="w-4 h-4 mr-1" /> Sửa
                                </Button>
                            </div>
                        )}
                    </div>
                ))}
            </div>

            {/* Dialogs */}
            <AddUserDialog
                open={isAdding}
                onOpenChange={setIsAdding}
                onSuccess={handleSuccess}
                projects={projects}
                departments={departments}
            />

            <AddUserDialog
                open={!!editingUser}
                onOpenChange={(op) => !op && setEditingUser(null)}
                user={editingUser}
                onSuccess={handleSuccess}
                projects={projects}
                departments={departments}
            />
        </div>
    )
}
