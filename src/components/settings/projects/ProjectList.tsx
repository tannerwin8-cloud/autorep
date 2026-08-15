"use client"

import { useEffect, useState, useRef, useMemo, useCallback } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { supabase } from "@/lib/supabaseClient"
import { Edit2, Trash2, Truck, ChevronDown, ChevronUp, FolderPlus, Circle, CheckCircle, Clock, Upload, User, UserPlus, Search, GitBranch, Building2, LayoutGrid, List, Zap, X, Check, Loader2 } from "lucide-react"
import { AddProjectDialog } from "./AddProjectDialog"
import { AssignUsersDialog } from "./AssignUsersDialog"
import * as XLSX from "xlsx"
import { usePermission } from "@/hooks/usePermission"
import { Project, Machine } from "@/types"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

export function ProjectList() {
    const { can, isSuperAdmin, PERMISSIONS } = usePermission()
    const [projects, setProjects] = useState<any[]>([])
    const [machines, setMachines] = useState<Machine[]>([])
    const [loading, setLoading] = useState(true)
    const [expandedProject, setExpandedProject] = useState<number | null>(null)
    const [editingProject, setEditingProject] = useState<Project | null>(null)
    const [assigningProject, setAssigningProject] = useState<Project | null>(null)
    const [isAdding, setIsAdding] = useState(false)
    const [searchTerm, setSearchTerm] = useState("")
    const [viewMode, setViewMode] = useState<'tree' | 'flat'>('tree')
    const fileInputRef = useRef<HTMLInputElement>(null)
    // Quick assign parent state
    const [quickAssignId, setQuickAssignId] = useState<number | null>(null) // which card is open
    const [quickParentVal, setQuickParentVal] = useState<string>("none")
    const [quickSaving, setQuickSaving] = useState(false)

    const totalAllMachines = useMemo(() => {
        return projects.reduce((sum, proj) => sum + (proj.total_machines || 0), 0)
    }, [projects])

    // Separate roots and branches
    const rootProjects = useMemo(() =>
        projects.filter(p => !p.parent_id), [projects])

    const branchMap = useMemo(() => {
        const map: Record<number, any[]> = {}
        projects.forEach(p => {
            if (p.parent_id) {
                if (!map[p.parent_id]) map[p.parent_id] = []
                map[p.parent_id].push(p)
            }
        })
        return map
    }, [projects])

    // Filtered results for search
    const filteredProjects = useMemo(() => {
        if (!searchTerm) return projects
        const lower = searchTerm.toLowerCase()
        return projects.filter(p =>
            (p.name?.toLowerCase().includes(lower)) ||
            (p.code?.toLowerCase().includes(lower)) ||
            (p.parent?.name?.toLowerCase().includes(lower))
        )
    }, [projects, searchTerm])

    const fetchAll = async () => {
        setLoading(true)
        try {
            const res = await fetch('/api/projects')
            const json = await res.json()
            setProjects(json.data || [])
            setMachines([])
        } catch (error) {
            console.error("Error fetching project data:", error)
        } finally {
            setLoading(false)
        }
    }

    const loadMachinesForProject = async (projectId: number) => {
        try {
            const { data } = await supabase
                .from('machines')
                .select('id, code, status, project_id')
                .eq('project_id', projectId)
            if (data) {
                setMachines(prev => {
                    const others = prev.filter(m => Number(m.project_id) !== Number(projectId))
                    return [...others, ...data] as Machine[]
                })
            }
        } catch (e) { console.error(e) }
    }

    const handleExpand = (projectId: number) => {
        if (expandedProject === projectId) {
            setExpandedProject(null)
        } else {
            setExpandedProject(projectId)
            loadMachinesForProject(projectId)
        }
    }

    useEffect(() => { fetchAll() }, [])

    const handleDelete = async (id: number) => {
        const proj = projects.find(p => p.id === id)
        if (proj && (proj.total_machines > 0)) {
            alert(`Không thể xóa! Có ${proj.total_machines} thiết bị đang gán cho dự án này.`)
            return
        }
        if (confirm("Bạn có chắc muốn xóa dự án này?")) {
            const res = await fetch(`/api/projects?id=${id}`, { method: 'DELETE' })
            const json = await res.json()
            if (!res.ok || json.error) {
                alert("Lỗi xóa: " + (json.error || 'Lỗi không xác định'))
            } else {
                fetchAll()
            }
        }
    }

    const handleQuickAssignSave = async (projectId: number) => {
        setQuickSaving(true)
        try {
            const res = await fetch('/api/projects', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id: projectId,
                    parent_id: quickParentVal !== 'none' ? parseInt(quickParentVal) : null
                })
            })
            const json = await res.json()
            if (!res.ok || json.error) throw new Error(json.error)
            setQuickAssignId(null)
            fetchAll()
        } catch (e: any) {
            alert('Lỗi: ' + e.message)
        } finally {
            setQuickSaving(false)
        }
    }

    const getVehicleList = (projectId: number) => {
        return machines.filter(m => Number(m.project_id) === Number(projectId))
    }

    const getStatusBadge = (status: string) => {
        switch (status) {
            case 'completed':
                return <Badge className="bg-blue-100 text-blue-700 hover:bg-blue-200 border-none"><CheckCircle className="w-3 h-3 mr-1" /> Hoàn thành</Badge>
            case 'paused':
                return <Badge className="bg-yellow-100 text-yellow-700 hover:bg-yellow-200 border-none"><Circle className="w-3 h-3 mr-1" /> Tạm dừng</Badge>
            default:
                return <Badge className="bg-green-100 text-green-700 hover:bg-green-200 border-none"><Circle className="w-3 h-3 mr-1" /> Đang thực hiện</Badge>
        }
    }

    const handleImportClick = () => fileInputRef.current?.click()

    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (!isSuperAdmin() && !can(PERMISSIONS.PROJECTS_MANAGE)) {
            alert("Bạn không có quyền thực hiện hành động này!")
            return
        }
        const file = e.target.files?.[0]
        if (!file) return
        const reader = new FileReader()
        reader.onload = async (evt) => {
            try {
                setLoading(true)
                const bstr = evt.target?.result
                const wb = XLSX.read(bstr, { type: 'binary' })
                const wsname = wb.SheetNames[0]
                const ws = wb.Sheets[wsname]
                const data = XLSX.utils.sheet_to_json(ws)
                if (!data || data.length === 0) { alert("File không có dữ liệu!"); setLoading(false); return }
                const uniqueProjects = new Map()
                data.forEach((row: any) => {
                    const projName = row['Dự Án'] || row['Project'] || row['Tên dự án']
                    if (projName) {
                        const trimmedName = String(projName).trim()
                        if (!uniqueProjects.has(trimmedName)) {
                            uniqueProjects.set(trimmedName, { name: trimmedName, description: row['Bộ Phận Sử dụng'] || row['Mô tả'] || '', status: 'active', code: row['Mã dự án'] || `P-${trimmedName.substring(0, 3).toUpperCase()}-${Math.floor(Math.random() * 1000)}` })
                        }
                    }
                })
                const { data: existingProjs } = await supabase.from('projects').select('id, name')
                const projectMap = new Map(existingProjs?.map(p => [p.name.trim().toLowerCase(), p.id]))
                const newProjects = Array.from(uniqueProjects.values()).filter(p => !projectMap.has(p.name.trim().toLowerCase()))
                if (newProjects.length > 0) {
                    const res = await fetch('/api/projects', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(newProjects[0]) })
                    // For simplicity, import one by one
                    for (const proj of newProjects) {
                        await fetch('/api/projects', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(proj) })
                    }
                }
                alert(`Thành công! Đã cập nhật ${uniqueProjects.size} dự án.`)
                fetchAll()
            } catch (err: any) {
                console.error(err); alert("Lỗi nhập liệu: " + err.message); setLoading(false)
            } finally {
                if (fileInputRef.current) fileInputRef.current.value = ''
            }
        }
        reader.readAsBinaryString(file)
    }

    // Render a single project card
    const renderProjectCard = (project: any, isBranch: boolean = false) => {
        const vehicleCount = project.total_machines || 0
        const machineList = getVehicleList(project.id)
        const members = project.members_preview || []
        const totalMembers = project.total_members || 0
        const branches = branchMap[project.id] || []

        return (
            <div key={project.id} className={`bg-white rounded-xl border p-5 hover:shadow-lg transition-all duration-200 group ${isBranch ? 'border-indigo-100 border-l-4 border-l-indigo-400 ml-4' : 'border-slate-200'}`}>
                <div className="flex justify-between items-start mb-3">
                    <div className="flex-1 min-w-0">
                        {/* Root / Branch Badge */}
                        {isBranch ? (
                            <div className="flex items-center gap-1.5 mb-1.5">
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-indigo-50 text-indigo-600 border border-indigo-200 px-1.5 py-0.5 rounded-full">
                                    <GitBranch className="w-2.5 h-2.5" /> NHÁNH
                                </span>
                                {project.parent && (
                                    <span className="text-[10px] text-slate-400">của <span className="font-semibold text-slate-600">{project.parent.name}</span></span>
                                )}
                            </div>
                        ) : (
                            branches.length > 0 && (
                                <div className="flex items-center gap-1.5 mb-1.5">
                                    <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200 px-1.5 py-0.5 rounded-full">
                                        <Building2 className="w-2.5 h-2.5" /> DỰ ÁN GỐC · {branches.length} nhánh
                                    </span>
                                </div>
                            )
                        )}
                        <h3 className="text-lg font-bold text-slate-900 truncate" title={project.name}>{project.name}</h3>
                        <p className="text-sm text-slate-500 font-mono mt-0.5">{project.code}</p>
                    </div>
                    <div className="flex gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity flex-col items-end">
                        {(isSuperAdmin || can(PERMISSIONS.PROJECTS_MANAGE)) && (
                            <div className="flex gap-1">
                                {/* ⚡ Quick assign parent button */}
                                <Button
                                    size="icon" variant="ghost"
                                    className="h-8 w-8 text-amber-500 hover:bg-amber-50"
                                    title="Gán dự án gốc nhanh"
                                    onClick={() => {
                                        setQuickAssignId(project.id)
                                        setQuickParentVal(project.parent_id ? String(project.parent_id) : 'none')
                                    }}
                                >
                                    <Zap className="w-4 h-4" />
                                </Button>
                                <Button size="icon" variant="ghost" className="h-8 w-8 text-blue-600 hover:bg-blue-50" onClick={() => setEditingProject(project)}>
                                    <Edit2 className="w-4 h-4" />
                                </Button>
                                <Button size="icon" variant="ghost" className="h-8 w-8 text-indigo-600 hover:bg-indigo-50" onClick={() => setAssigningProject(project)} title="Phân bổ nhân sự">
                                    <UserPlus className="w-4 h-4" />
                                </Button>
                                <Button size="icon" variant="ghost" className="h-8 w-8 text-red-600 hover:bg-red-50" onClick={() => handleDelete(project.id)}>
                                    <Trash2 className="w-4 h-4" />
                                </Button>
                            </div>
                        )}

                        {/* Inline quick-assign popover */}
                        {quickAssignId === project.id && (
                            <div className="mt-1 w-full bg-amber-50 border border-amber-200 rounded-xl p-2.5 shadow-lg animate-in slide-in-from-top-1">
                                <p className="text-[10px] font-bold text-amber-700 mb-1.5 flex items-center gap-1">
                                    <Zap className="w-3 h-3" /> Gán dự án gốc
                                </p>
                                <Select value={quickParentVal} onValueChange={setQuickParentVal}>
                                    <SelectTrigger className="h-8 text-xs bg-white border-amber-200">
                                        <SelectValue placeholder="Chọn dự án gốc..." />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="none">🏭 Không có (Đây là Dự án Gốc)</SelectItem>
                                        {rootProjects
                                            .filter(r => r.id !== project.id)
                                            .map(r => (
                                                <SelectItem key={r.id} value={String(r.id)}>
                                                    🔀 {r.name}
                                                </SelectItem>
                                            ))
                                        }
                                    </SelectContent>
                                </Select>
                                <div className="flex gap-1.5 mt-2">
                                    <Button
                                        size="sm" className="h-7 flex-1 bg-amber-500 hover:bg-amber-600 text-white text-xs"
                                        onClick={() => handleQuickAssignSave(project.id)}
                                        disabled={quickSaving}
                                    >
                                        {quickSaving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                                        {quickSaving ? 'Đang lưu...' : 'Lưu'}
                                    </Button>
                                    <Button
                                        size="sm" variant="outline" className="h-7 px-2 text-xs"
                                        onClick={() => setQuickAssignId(null)}
                                    >
                                        <X className="w-3 h-3" />
                                    </Button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                <div className="space-y-3 text-sm">
                    <div className="flex justify-between items-center text-slate-600 bg-slate-50 p-2 rounded-lg">
                        <span className="flex items-center gap-1.5 text-xs"><Clock className="w-3.5 h-3.5" /> Thời gian:</span>
                        <div className="font-medium text-xs text-right">
                            <div>{project.start_date ? new Date(project.start_date).toLocaleDateString('vi-VN') : 'N/A'}</div>
                            {project.end_date && <div className="text-slate-400">{'→'} {new Date(project.end_date).toLocaleDateString('vi-VN')}</div>}
                        </div>
                    </div>

                    <div className="flex justify-between items-center pt-1">
                        <span className="text-slate-500 text-xs uppercase font-semibold tracking-wider">Trạng thái</span>
                        {getStatusBadge(project.status)}
                    </div>

                    <div className="flex justify-between items-center pt-2 mt-2 border-t border-slate-50">
                        <span className="text-slate-500 text-xs font-semibold flex items-center gap-1.5"><User className="w-3.5 h-3.5" /> NHÂN SỰ</span>
                        <div className="flex -space-x-1.5 hover:space-x-1 transition-all">
                            {members.length > 0 ? members.map((u: any) => (
                                <div key={u.id} className="w-6 h-6 rounded-full bg-slate-200 border-[1.5px] border-white flex items-center justify-center text-[9px] font-bold text-slate-600 uppercase shadow-sm cursor-pointer hover:scale-110 transition-transform hover:z-10" title={u.name}>
                                    {u.name ? u.name.charAt(0) : '?'}
                                </div>
                            )) : <span className="text-xs text-slate-400 italic">--</span>}
                            {totalMembers > members.length && <div className="w-6 h-6 rounded-full bg-slate-100 border-[1.5px] border-white flex items-center justify-center text-[9px] text-slate-500 shadow-sm">+{totalMembers - members.length}</div>}
                        </div>
                    </div>

                    <div
                        className={`flex justify-between items-center pt-3 border-t border-slate-100 cursor-pointer hover:bg-slate-50 -mx-2 px-2 py-1.5 rounded transition-colors ${expandedProject === project.id ? 'bg-slate-50' : ''}`}
                        onClick={() => handleExpand(project.id)}
                    >
                        <span className="text-slate-500 flex items-center gap-1.5 text-xs font-semibold">
                            {expandedProject === project.id ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                            DANH SÁCH THIẾT BỊ
                        </span>
                        <span className="font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded text-xs">{vehicleCount} xe</span>
                    </div>

                    {expandedProject === project.id && (
                        <div className="pt-0 mt-0 max-h-48 overflow-y-auto animate-in slide-in-from-top-2">
                            {machineList.length > 0 ? (
                                <div className="flex flex-wrap gap-1.5 p-1">
                                    {machineList.map(vehicle => (
                                        <span key={vehicle.id} className="inline-flex items-center px-2 py-1 bg-white border border-slate-200 text-slate-700 text-xs rounded hover:border-blue-300 transition-colors">
                                            <Truck className="w-3 h-3 mr-1.5 text-slate-400" />
                                            <span className="font-mono">{vehicle.code}</span>
                                        </span>
                                    ))}
                                </div>
                            ) : (
                                <p className="text-xs text-slate-400 italic text-center py-2">
                                    {vehicleCount > 0 ? 'Đang tải...' : 'Chưa có thiết bị nào'}
                                </p>
                            )}
                        </div>
                    )}
                </div>
            </div>
        )
    }

    return (
        <div className="space-y-6">
            {/* Toolbar */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center bg-white p-4 rounded-xl border border-slate-100 shadow-sm gap-4">
                <div className="flex items-center gap-3">
                    <div className="text-sm text-slate-500">
                        Dự án: <span className="font-bold text-slate-700">{projects.length}</span>
                    </div>
                    <div className="h-4 w-px bg-slate-300" />
                    <div className="text-sm text-slate-500">
                        Thiết bị: <span className="font-bold text-slate-700">{totalAllMachines}</span>
                    </div>
                    <div className="h-4 w-px bg-slate-300" />
                    <div className="text-sm text-slate-500">
                        Gốc: <span className="font-bold text-amber-600">{rootProjects.length}</span>
                        {' '}· Nhánh: <span className="font-bold text-indigo-600">{projects.length - rootProjects.length}</span>
                    </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto items-center flex-1 sm:ml-4 justify-end">
                    <div className="relative w-full sm:w-64">
                        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
                        <Input
                            placeholder="Tìm kiếm dự án..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="pl-9 h-9 w-full rounded-md border-slate-200"
                        />
                    </div>

                    {/* View toggle */}
                    <div className="flex rounded-lg border border-slate-200 overflow-hidden h-9">
                        <button
                            onClick={() => setViewMode('tree')}
                            className={`px-3 flex items-center gap-1.5 text-xs font-medium transition-colors ${viewMode === 'tree' ? 'bg-slate-800 text-white' : 'bg-white text-slate-500 hover:bg-slate-50'}`}
                        >
                            <List className="w-3.5 h-3.5" /> Cây
                        </button>
                        <button
                            onClick={() => setViewMode('flat')}
                            className={`px-3 flex items-center gap-1.5 text-xs font-medium transition-colors ${viewMode === 'flat' ? 'bg-slate-800 text-white' : 'bg-white text-slate-500 hover:bg-slate-50'}`}
                        >
                            <LayoutGrid className="w-3.5 h-3.5" /> Phẳng
                        </button>
                    </div>

                    {(isSuperAdmin() || can(PERMISSIONS.PROJECTS_MANAGE)) && (
                        <div className="flex gap-2 w-full sm:w-auto">
                            <input type="file" ref={fileInputRef} className="hidden" accept=".xlsx, .xls" onChange={handleFileUpload} />
                            <Button variant="outline" onClick={handleImportClick} className="h-9 w-full sm:w-auto">
                                <Upload className="w-4 h-4 mr-2" /> Import Excel
                            </Button>
                            <Button onClick={() => setIsAdding(true)} className="h-9 bg-blue-600 hover:bg-blue-700 w-full sm:w-auto">
                                <FolderPlus className="w-4 h-4 mr-2" /> Thêm dự án
                            </Button>
                        </div>
                    )}
                </div>
            </div>

            {/* Content */}
            {loading ? (
                <div className="text-center py-16 text-slate-400">Đang tải...</div>
            ) : searchTerm ? (
                /* Search results - flat view */
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredProjects.length === 0 ? (
                        <div className="col-span-full text-center py-16 bg-white rounded-xl border border-dashed border-slate-300">
                            <Search className="w-10 h-10 mx-auto mb-2 text-slate-300" />
                            <p className="text-slate-500">Không tìm thấy dự án phù hợp</p>
                        </div>
                    ) : (
                        filteredProjects.map(p => renderProjectCard(p, !!p.parent_id))
                    )}
                </div>
            ) : viewMode === 'flat' ? (
                /* Flat view */
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {projects.map(p => renderProjectCard(p, !!p.parent_id))}
                    {projects.length === 0 && (
                        <div className="col-span-full text-center py-16 bg-white rounded-xl border border-dashed border-slate-300">
                            <FolderPlus className="w-12 h-12 mx-auto mb-3 text-slate-300" />
                            <h3 className="text-lg font-medium text-slate-900">Chưa có dự án nào</h3>
                        </div>
                    )}
                </div>
            ) : (
                /* Tree view - root + branches */
                <div className="space-y-6">
                    {rootProjects.length === 0 && (
                        <div className="text-center py-16 bg-white rounded-xl border border-dashed border-slate-300">
                            <FolderPlus className="w-12 h-12 mx-auto mb-3 text-slate-300" />
                            <h3 className="text-lg font-medium text-slate-900">Chưa có dự án nào</h3>
                            <p className="text-slate-500 mb-4 max-w-sm mx-auto">Tạo dự án mới để bắt đầu quản lý thiết bị và nhân sự theo công trường.</p>
                        </div>
                    )}

                    {rootProjects.map(root => {
                        const branches = branchMap[root.id] || []
                        return (
                            <div key={root.id} className="space-y-3">
                                {/* Root project - full width */}
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                    {renderProjectCard(root, false)}
                                </div>

                                {/* Branch projects - indented grid */}
                                {branches.length > 0 && (
                                    <div className="ml-4 pl-4 border-l-2 border-indigo-100 space-y-2">
                                        <p className="text-xs text-indigo-400 font-semibold flex items-center gap-1.5 mb-2">
                                            <GitBranch className="w-3 h-3" /> {branches.length} DỰ ÁN NHÁNH
                                        </p>
                                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                                            {branches.map(branch => renderProjectCard(branch, true))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )
                    })}

                    {/* Orphan branches (parent deleted) - show at bottom */}
                    {projects.filter(p => p.parent_id && !rootProjects.find(r => r.id === p.parent_id)).length > 0 && (
                        <div className="space-y-2">
                            <p className="text-xs text-slate-400 font-semibold">CÁC NHÁNH KHÁC</p>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                {projects.filter(p => p.parent_id && !rootProjects.find(r => r.id === p.parent_id)).map(p => renderProjectCard(p, true))}
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* Edit Dialog */}
            <AddProjectDialog
                open={!!editingProject}
                onOpenChange={(open) => !open && setEditingProject(null)}
                project={editingProject}
                onSuccess={() => { setEditingProject(null); fetchAll() }}
            />
            {/* Add Dialog */}
            <AddProjectDialog
                open={isAdding}
                onOpenChange={setIsAdding}
                onSuccess={() => { setIsAdding(false); fetchAll() }}
            />
            {/* Assign Users Dialog */}
            <AssignUsersDialog
                open={!!assigningProject}
                onOpenChange={(open) => !open && setAssigningProject(null)}
                project={assigningProject}
                onSuccess={() => { setAssigningProject(null); fetchAll() }}
            />
        </div>
    )
}
