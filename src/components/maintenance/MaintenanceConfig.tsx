"use client"

import { useState, useEffect } from "react"
import { supabase } from "@/lib/supabaseClient"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Search, Save, Settings, RefreshCw, CheckCircle, ArrowLeft, Pencil } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"

export function MaintenanceConfig() {
    const [machines, setMachines] = useState<any[]>([])
    const [standards, setStandards] = useState<Map<string, { id: string, interval: number }>>(new Map())
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [searchTerm, setSearchTerm] = useState("")
    const [defaultInterval, setDefaultInterval] = useState(500)
    const [defaultSupplier, setDefaultSupplier] = useState("")
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
    const [allProjects, setAllProjects] = useState<any[]>([])
    const [isBulkDialogOpen, setIsBulkDialogOpen] = useState(false)
    const [bulkData, setBulkData] = useState({
        supplier: "",
        projectId: "keep" as string | number,
        interval: "" as string | number
    })
    const [editingMachine, setEditingMachine] = useState<any>(null)
    const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
    const [editData, setEditData] = useState({
        supplier: "",
        projectId: "none" as string | number,
        interval: "" as string | number
    })

    // Fetch data
    const fetchConfig = async () => {
        setLoading(true)
        try {
            // 1. Fetch Standards
            const { data: stdData } = await supabase
                .from('maintenance_standards')
                .select('*')

            const stdMap = new Map()
            if (stdData) {
                stdData.forEach((s: any) => stdMap.set(s.machine_code, { id: s.id, interval: s.interval_hours }))
            }
            setStandards(stdMap)

            // 1.5 Fetch All Projects for selection
            const { data: projData } = await supabase.from('projects').select('id, name').order('name')
            setAllProjects(projData || [])

            // 2. Fetch Machines (Using client-side loop for unlimited)
            let allMachines: any[] = []
            let hasMore = true
            let page = 0
            const pageSize = 1000

            while (hasMore) {
                const { data, error } = await supabase
                    .from('machines')
                    .select('id, code, name, status, current_hours, odo_gio_thuc_hien_bd, projects(name), supplier, project_id')
                    .range(page * pageSize, (page + 1) * pageSize - 1)
                    .order('code', { ascending: true })

                if (error || !data || data.length === 0) {
                    hasMore = false
                } else {
                    const formattedData = data.map((m: any) => ({
                        ...m,
                        project_name: m.projects?.name || "Unassigned"
                    }))
                    allMachines = [...allMachines, ...formattedData]
                    if (data.length < pageSize) hasMore = false
                    page++
                }
            }
            setMachines(allMachines)

        } catch (error) {
            console.error("Error loading config:", error)
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        fetchConfig()
    }, [])

    const handleSaveSingle = async (code: string, interval: number) => {
        try {
            const currentStd = standards.get(code)

            // Omit ID to let DB handle defaults and use onConflict for updates
            const payload: any = {
                machine_code: code,
                interval_hours: interval,
                task_name: 'Bảo dưỡng định kỳ',
                model_ref: code,      // Cho schema cũ
                part_name: 'Bảo dưỡng' // Cho schema cũ
            }

            const { data, error } = await supabase
                .from('maintenance_standards')
                .upsert(payload, { onConflict: 'machine_code, task_name' })
                .select()
                .single()

            if (error) throw error

            // Update local state
            const newStandards = new Map(standards)
            newStandards.set(code, { id: data.id, interval: interval })
            setStandards(newStandards)

            // 2. Update Machine Table (Sync interval and recalculate next milestone)
            const machine = machines.find(m => m.code === code)
            if (machine) {
                const lastMaint = machine.odo_gio_thuc_hien_bd || 0
                const nextMaint = lastMaint + interval
                const gioConLai = nextMaint - machine.current_hours

                await supabase
                    .from('machines')
                    .update({
                        maintenance_interval: interval,
                        odo_gio_bd_ke_tiep: nextMaint,
                        next_maintenance_hours: nextMaint, // SYNC
                        gio_con_lai: gioConLai
                    })
                    .eq('code', code)
            }

            alert(`Đã lưu định mức cho xe ${code}`)
        } catch (error: any) {
            alert("Lỗi lưu: " + error.message)
        }
    }

    const handleBulkApply = async () => {
        if (selectedIds.size === 0) {
            alert("Vui lòng chọn ít nhất một máy để cấu hình.")
            return
        }
        setBulkData({
            supplier: defaultSupplier,
            projectId: "keep",
            interval: defaultInterval
        })
        setIsBulkDialogOpen(true)
    }

    const handleConfirmBulkUpdate = async () => {
        setSaving(true)
        try {
            const selectedMachines = machines.filter(m => selectedIds.has(m.id))
            const updates = []
            const stdUpdates = []

            for (const machine of selectedMachines) {
                const machineUpdate: any = {}
                if (bulkData.supplier !== "") machineUpdate.supplier = bulkData.supplier
                if (bulkData.projectId !== "keep") {
                    machineUpdate.project_id = bulkData.projectId === "none" ? null : bulkData.projectId
                    machineUpdate.project_name = bulkData.projectId === "none" ? null : allProjects.find(p => p.id === Number(bulkData.projectId))?.name
                }

                if (bulkData.interval !== "") {
                    const interval = Number(bulkData.interval)
                    machineUpdate.maintenance_interval = interval

                    const lastMaint = machine.odo_gio_thuc_hien_bd || 0
                    const nextMaint = lastMaint + interval
                    machineUpdate.odo_gio_bd_ke_tiep = nextMaint
                    machineUpdate.next_maintenance_hours = nextMaint
                    machineUpdate.gio_con_lai = nextMaint - machine.current_hours

                    const stdUpdate: any = {
                        machine_code: machine.code,
                        interval_hours: interval,
                        task_name: 'Bảo dưỡng định kỳ',
                        model_ref: machine.code,
                        part_name: 'Bảo dưỡng'
                    }
                    stdUpdates.push(stdUpdate)
                }

                if (Object.keys(machineUpdate).length > 0) {
                    updates.push({
                        id: machine.id,
                        code: machine.code, // Đảm bảo luôn có code khi upsert
                        ...machineUpdate
                    })
                }
            }

            // Execute Updates
            if (updates.length > 0) {
                // Ensure all machines have a code field (required NOT NULL)
                const validUpdates = updates.filter(u => u.code)
                if (validUpdates.length !== updates.length) {
                    console.warn(`Skipped ${updates.length - validUpdates.length} machine updates due to missing code`)
                }
                if (validUpdates.length > 0) {
                    const { error } = await supabase.from('machines').upsert(validUpdates, { onConflict: 'id' })
                    if (error) throw error
                }
            }

            if (stdUpdates.length > 0) {
                const { error } = await supabase.from('maintenance_standards').upsert(stdUpdates, { onConflict: 'machine_code, task_name' })
                if (error) throw error
            }

            alert("Cập nhật thành công!")
            setIsBulkDialogOpen(false)
            setSelectedIds(new Set())
            fetchConfig()
        } catch (error: any) {
            console.error(error)
            alert("Lỗi cập nhật: " + error.message)
        } finally {
            setSaving(false)
        }
    }

    const toggleSelectAll = () => {
        if (selectedIds.size === paginatedMachines.length) {
            setSelectedIds(new Set())
        } else {
            setSelectedIds(new Set(paginatedMachines.map(m => m.id)))
        }
    }

    const toggleSelectOne = (id: string) => {
        const next = new Set(selectedIds)
        if (next.has(id)) next.delete(id)
        else next.add(id)
        setSelectedIds(next)
    }

    const handleEditMachine = (machine: any) => {
        const currentStd = standards.get(machine.code)
        setEditingMachine(machine)
        setEditData({
            supplier: machine.supplier || "",
            projectId: machine.project_id || "none",
            interval: currentStd?.interval || 500
        })
        setIsEditDialogOpen(true)
    }

    const handleConfirmSingleUpdate = async () => {
        setSaving(true)
        try {
            const machineUpdate: any = {
                id: editingMachine.id,
                code: editingMachine.code, // Đảm bảo luôn có code khi upsert
                supplier: editData.supplier,
                project_id: editData.projectId === "none" ? null : editData.projectId,
                project_name: editData.projectId === "none" ? null : allProjects.find(p => p.id === Number(editData.projectId))?.name,
                maintenance_interval: Number(editData.interval)
            }

            // Recalculate maintenance fields
            const lastMaint = editingMachine.odo_gio_thuc_hien_bd || 0
            const nextMaint = lastMaint + Number(editData.interval)
            machineUpdate.odo_gio_bd_ke_tiep = nextMaint
            machineUpdate.next_maintenance_hours = nextMaint
            machineUpdate.gio_con_lai = nextMaint - editingMachine.current_hours

            // Update Machine
            // Ensure code is present (required NOT NULL)
            if (!editingMachine.code) {
                throw new Error('Machine code is required')
            }
            const { error: machineError } = await supabase.from('machines').upsert(machineUpdate, { onConflict: 'id' })
            if (machineError) throw machineError

            // Update Standard
            // Update Standard - Omit ID to rely on unique constraint (machine_code, task_name)
            const stdPayload: any = {
                machine_code: editingMachine.code,
                interval_hours: Number(editData.interval),
                task_name: 'Bảo dưỡng định kỳ',
                model_ref: editingMachine.code,
                part_name: 'Bảo dưỡng'
            }

            const { error: stdError } = await supabase.from('maintenance_standards').upsert(stdPayload, { onConflict: 'machine_code, task_name' })

            if (stdError) throw stdError

            alert("Cập nhật thành công!")
            setIsEditDialogOpen(false)
            fetchConfig()
        } catch (error: any) {
            console.error(error)
            alert("Lỗi cập nhật: " + error.message)
        } finally {
            setSaving(false)
        }
    }

    const [currentPage, setCurrentPage] = useState(1)
    const itemsPerPage = 50

    const [selectedProject, setSelectedProject] = useState("all")

    // Extract Unique Projects
    const projects = Array.from(new Set(machines.map(m => m.project_name || "Unassigned"))).sort()

    // Filter Logic
    const filteredMachines = machines.filter(m => {
        // Multi-term search support (split by spaces or commas)
        const searchTerms = searchTerm.split(/[\s,]+/).filter(t => t.trim() !== "")

        let matchesSearch = true
        if (searchTerms.length > 0) {
            matchesSearch = searchTerms.some(term => {
                const lowerTerm = term.toLowerCase()
                return m.code.toLowerCase().includes(lowerTerm) ||
                    (m.name && m.name.toLowerCase().includes(lowerTerm))
            })
        }

        const matchesProject = selectedProject === "all" || (m.project_name || "Unassigned") === selectedProject

        return matchesSearch && matchesProject
    })

    // Pagination Logic
    const totalPages = Math.ceil(filteredMachines.length / itemsPerPage)
    const paginatedMachines = filteredMachines.slice(
        (currentPage - 1) * itemsPerPage,
        currentPage * itemsPerPage
    )

    // Reset pagination when filters change
    useEffect(() => {
        setCurrentPage(1)
    }, [searchTerm, selectedProject])

    return (
        <div className="space-y-6">
            {/* Control Panel */}
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                <div className="flex flex-col md:flex-row justify-between items-end md:items-center gap-4">
                    {/* ... Header ... */}
                    <div>
                        <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                            <Settings className="w-5 h-5 text-blue-600" />
                            Cấu hình máy
                        </h3>
                        <p className="text-sm text-slate-500 mt-1">Thiết lập chu kỳ bảo dưỡng (giờ máy) cho thiết bị.</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 bg-slate-50 p-2 rounded-lg border border-slate-100">
                        <span className="text-sm font-medium text-slate-700 whitespace-nowrap">Mặc định:</span>
                        <Input
                            placeholder="Nhà cung cấp..."
                            className="w-32 h-9 bg-white"
                            value={defaultSupplier}
                            onChange={(e) => setDefaultSupplier(e.target.value)}
                        />
                        <Input
                            type="number"
                            className="w-20 h-9 bg-white"
                            value={defaultInterval}
                            onChange={(e) => setDefaultInterval(Number(e.target.value))}
                        />
                        <span className="text-sm text-slate-500">giờ</span>
                        <Button
                            onClick={handleBulkApply}
                            disabled={saving || selectedIds.size === 0}
                            className="ml-2 bg-indigo-600 hover:bg-indigo-700"
                            size="sm"
                        >
                            {saving ? "Đang lưu..." : `Cấu hình nhanh (${selectedIds.size} xe)`}
                        </Button>
                    </div>
                </div>

                <div className="mt-4 flex items-center h-4 text-xs text-slate-500 font-medium px-1">
                    {selectedIds.size > 0 && (
                        <span>Đang chọn {selectedIds.size} thiết bị để thay đổi hàng loạt.</span>
                    )}
                </div>

                <div className="mt-6 flex flex-col md:flex-row gap-4">
                    {/* Project Filter */}
                    <div className="w-full md:w-64">
                        <Select value={selectedProject} onValueChange={setSelectedProject}>
                            <SelectTrigger className="w-full bg-white border-slate-200">
                                <SelectValue placeholder="Chọn dự án" />
                            </SelectTrigger>
                            <SelectContent className="max-h-[300px]">
                                <SelectItem value="all">📁 Tất cả dự án</SelectItem>
                                {projects.map(p => (
                                    <SelectItem key={p} value={p}>{p}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="relative flex-1">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                        <Input
                            placeholder="Tìm nhiều mã xe (cách nhau bằng dấu phẩy hoặc dấu cách)..."
                            className="pl-9"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                    <Button variant="outline" onClick={fetchConfig} disabled={loading}>
                        <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
                        Làm mới
                    </Button>
                </div>
            </div>

            {/* List */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                        <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                            <tr>
                                <th className="px-6 py-4 w-12">
                                    <Checkbox
                                        checked={selectedIds.size > 0 && selectedIds.size === paginatedMachines.length}
                                        onCheckedChange={toggleSelectAll}
                                    />
                                </th>
                                <th className="px-6 py-4 w-28">Mã xe</th>
                                <th className="px-6 py-4">Tên thiết bị</th>
                                <th className="px-6 py-4">Nhà cung cấp</th>
                                <th className="px-6 py-4">Bộ phận sử dụng</th>
                                <th className="px-6 py-4 w-32">Giờ hiện tại</th>
                                <th className="px-6 py-4 w-40 text-center">Định mức (Giờ)</th>
                                <th className="px-6 py-4 w-32 text-right">Thao tác</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {loading ? (
                                <tr>
                                    <td colSpan={8} className="px-6 py-12 text-center text-slate-400">
                                        Đang tải dữ liệu...
                                    </td>
                                </tr>
                            ) : filteredMachines.length === 0 ? (
                                <tr>
                                    <td colSpan={8} className="px-6 py-12 text-center text-slate-400">
                                        Không tìm thấy thiết bị nào.
                                    </td>
                                </tr>
                            ) : (
                                paginatedMachines.map((machine) => {
                                    const currentStd = standards.get(machine.code)
                                    const currentInterval = currentStd?.interval || 500
                                    return (
                                        <ConfigRow
                                            key={machine.id}
                                            machine={machine}
                                            currentInterval={currentInterval}
                                            onSave={handleSaveSingle}
                                            isSelected={selectedIds.has(machine.id)}
                                            onSelect={() => toggleSelectOne(machine.id)}
                                            onEdit={() => handleEditMachine(machine)}
                                        />
                                    )
                                })
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Pagination Controls */}
                {!loading && filteredMachines.length > 0 && (
                    <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 flex flex-col md:flex-row justify-between items-center gap-4">
                        <div className="text-xs text-slate-500">
                            Hiển thị {paginatedMachines.length > 0 ? (currentPage - 1) * itemsPerPage + 1 : 0} - {Math.min(currentPage * itemsPerPage, filteredMachines.length)} / {filteredMachines.length} thiết bị
                        </div>

                        <div className="flex items-center gap-2">
                            <Button
                                variant="outline"
                                size="sm"
                                disabled={currentPage === 1}
                                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                            >
                                Trước
                            </Button>
                            <span className="text-xs font-medium px-2">
                                Trang {currentPage} / {totalPages || 1}
                            </span>
                            <Button
                                variant="outline"
                                size="sm"
                                disabled={currentPage >= totalPages}
                                onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                            >
                                Sau
                            </Button>
                        </div>
                    </div>
                )}
            </div>

            {/* Bulk Edit Dialog */}
            <Dialog open={isBulkDialogOpen} onOpenChange={setIsBulkDialogOpen}>
                <DialogContent className="sm:max-w-[425px] bg-white rounded-2xl">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <Settings className="w-5 h-5 text-indigo-600" />
                            Cấu hình hàng loạt ({selectedIds.size} xe)
                        </DialogTitle>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                        <div className="space-y-2">
                            <Label htmlFor="bulk-supplier" className="text-sm font-bold">Nhà cung cấp mới</Label>
                            <Input
                                id="bulk-supplier"
                                placeholder="Để trống nếu không muốn đổi"
                                value={bulkData.supplier}
                                onChange={(e) => setBulkData({ ...bulkData, supplier: e.target.value })}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="bulk-project" className="text-sm font-bold">Bộ phận/Dự án mới</Label>
                            <Select
                                value={bulkData.projectId.toString()}
                                onValueChange={(v) => setBulkData({ ...bulkData, projectId: v })}
                            >
                                <SelectTrigger id="bulk-project" className="bg-white">
                                    <SelectValue placeholder="Chọn bộ phận" />
                                </SelectTrigger>
                                <SelectContent className="bg-white max-h-[200px]">
                                    <SelectItem value="keep" className="font-bold text-slate-500 italic">Giữ nguyên bộ phận cũ</SelectItem>
                                    <SelectItem value="none">Chưa phân loại</SelectItem>
                                    {allProjects.map(p => (
                                        <SelectItem key={p.id} value={p.id.toString()}>{p.name}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="bulk-interval" className="text-sm font-bold">Định mức giờ mới</Label>
                            <div className="flex items-center gap-2">
                                <Input
                                    id="bulk-interval"
                                    type="number"
                                    placeholder="500"
                                    value={bulkData.interval}
                                    onChange={(e) => setBulkData({ ...bulkData, interval: e.target.value })}
                                />
                                <span className="text-sm text-slate-500">giờ</span>
                            </div>
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setIsBulkDialogOpen(false)} className="rounded-xl">Hủy</Button>
                        <Button
                            onClick={handleConfirmBulkUpdate}
                            disabled={saving}
                            className="bg-indigo-600 hover:bg-indigo-700 rounded-xl"
                        >
                            {saving ? "Đang xử lý..." : "Cập nhật dữ liệu"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Individual Edit Dialog */}
            <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
                <DialogContent className="sm:max-w-[425px] bg-white rounded-2xl">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <Pencil className="w-5 h-5 text-blue-600" />
                            Chỉnh sửa máy {editingMachine?.code}
                        </DialogTitle>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                        <div className="space-y-2">
                            <Label htmlFor="edit-supplier" className="text-sm font-bold">Nhà cung cấp</Label>
                            <Input
                                id="edit-supplier"
                                value={editData.supplier}
                                onChange={(e) => setEditData({ ...editData, supplier: e.target.value })}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="edit-project" className="text-sm font-bold">Bộ phận/Dự án</Label>
                            <Select
                                value={editData.projectId.toString()}
                                onValueChange={(v) => setEditData({ ...editData, projectId: v })}
                            >
                                <SelectTrigger id="edit-project" className="bg-white">
                                    <SelectValue placeholder="Chọn bộ phận" />
                                </SelectTrigger>
                                <SelectContent className="bg-white max-h-[200px]">
                                    <SelectItem value="none">Chưa phân loại</SelectItem>
                                    {allProjects.map(p => (
                                        <SelectItem key={p.id} value={p.id.toString()}>{p.name}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="edit-interval" className="text-sm font-bold">Định mức bảo dưỡng</Label>
                            <div className="flex items-center gap-2">
                                <Input
                                    id="edit-interval"
                                    type="number"
                                    value={editData.interval}
                                    onChange={(e) => setEditData({ ...editData, interval: e.target.value })}
                                />
                                <span className="text-sm text-slate-500">giờ</span>
                            </div>
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setIsEditDialogOpen(false)} className="rounded-xl">Hủy</Button>
                        <Button
                            onClick={handleConfirmSingleUpdate}
                            disabled={saving}
                            className="bg-blue-600 hover:bg-blue-700 rounded-xl"
                        >
                            {saving ? "Đang xử lý..." : "Lưu thay đổi"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    )
}

function ConfigRow({ machine, currentInterval, onSave, isSelected, onSelect, onEdit }: {
    machine: any,
    currentInterval: number,
    onSave: (c: string, v: number) => void,
    isSelected: boolean,
    onSelect: () => void,
    onEdit: () => void
}) {
    const [val, setVal] = useState(currentInterval.toString())
    const [changed, setChanged] = useState(false)

    useEffect(() => {
        setVal(currentInterval.toString())
        setChanged(false)
    }, [currentInterval])

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setVal(e.target.value)
        setChanged(Number(e.target.value) !== currentInterval)
    }

    const handleSave = () => {
        onSave(machine.code, Number(val))
        setChanged(false)
    }

    return (
        <tr className={`hover:bg-slate-50 group transition-colors ${isSelected ? 'bg-indigo-50/50' : ''}`}>
            <td className="px-6 py-3">
                <Checkbox checked={isSelected} onCheckedChange={onSelect} />
            </td>
            <td className="px-6 py-3 font-mono font-medium text-slate-900">{machine.code}</td>
            <td className="px-6 py-3 text-slate-600">{machine.name || '--'}</td>
            <td className="px-6 py-3 text-slate-500">{machine.supplier || '--'}</td>
            <td className="px-6 py-3 text-slate-500">
                <Badge variant="outline" className="font-normal border-slate-200">
                    {machine.project_name || '--'}
                </Badge>
            </td>
            <td className="px-6 py-3 text-slate-500 font-mono text-center">{machine.current_hours}h</td>
            <td className="px-6 py-3">
                <div className="flex justify-center">
                    <Input
                        type="number"
                        className={`w-24 h-8 text-center font-bold ${changed ? 'border-orange-400 bg-orange-50 text-orange-700' : 'border-slate-200'}`}
                        value={val}
                        onChange={handleChange}
                    />
                </div>
            </td>
            <td className="px-6 py-3">
                <div className="flex justify-end items-center gap-1">
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={onEdit}
                        className="h-8 w-8 p-0 text-slate-400 hover:text-blue-600 hover:bg-blue-50"
                    >
                        <Pencil className="w-4 h-4" />
                    </Button>
                    {changed && (
                        <Button size="sm" onClick={handleSave} className="bg-emerald-600 hover:bg-emerald-700 text-white h-8">
                            <Save className="w-3.5 h-3.5 mr-1.5" /> Lưu
                        </Button>
                    )}
                </div>
            </td>
        </tr>
    )
}
