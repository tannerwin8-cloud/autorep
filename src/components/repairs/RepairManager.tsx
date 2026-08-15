"use client"

import { useState, useMemo, useEffect } from "react"

import html2canvas from 'html2canvas'
import JSZip from 'jszip'
import { BM01Template } from "./templates/BM01Template"
import { BM02Template } from "./templates/BM02Template"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog"
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { CreateRepairDialog } from "./CreateRepairDialog"
import { EditRepairDialog } from "./EditRepairDialog"
import { Plus, Trash2, Truck, Search, Download, AlertCircle, Wrench, Clock, CheckCircle2, Pencil, Image as ImageIcon, QrCode, Printer, FileText, FileSpreadsheet, Loader2, Settings2, Package, LayoutDashboard, UploadCloud } from "lucide-react"
import { ReportSettingsDialog } from "./ReportSettingsDialog"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import * as XLSX from 'xlsx'
import { Badge } from "@/components/ui/badge"
import { createClient } from "@/utils/supabase/client"
import { deleteRepairAction, updateRepairTicketCodeAction, getFilteredSignersAction } from "@/app/actions/repairActions"
import { exportRepairToTaskAssignmentExcel, exportExternalPurchaseExcel } from "@/lib/utils/excel"
import { useRouter } from "next/navigation"
import QRCode from "react-qr-code"
import { ImportExcelDialog } from "@/components/settings/ImportExcelDialog"
import { RepairImageUploader } from "./RepairImageUploader"

import { useIsMobile } from "@/hooks/use-mobile"
import { MobileRepairList } from "./MobileRepairList"

import { useRepairFilters } from "@/hooks/useRepairFilters"
import { useRepairExport } from "@/hooks/useRepairExport"
import { PaginationControls } from "@/components/ui/pagination-controls"
import { useReportConfig } from "@/hooks/useReportConfig"
import { useProjectContext } from "@/contexts/ProjectContext"

// Wrapper: resolves config by project name at render time
function BM01WithConfig({ machine, ...rest }: any) {
    const projectName = machine?.project_name || machine?.department || ''
    const { config } = useReportConfig(projectName)
    return <BM01Template machine={machine} {...rest} config={config} />
}
function BM02WithConfig({ machine, ...rest }: any) {
    const projectName = machine?.project_name || machine?.department || ''
    const { config } = useReportConfig(projectName)
    return <BM02Template machine={machine} {...rest} config={config} />
}

interface Repair {
    id: string
    date: string
    description: string
    issue?: string
    cause?: string
    status: string
    machine_code: string
    hours_at_repair?: number
    completed_date?: string
    repair_team?: string
    image_url?: string
    image_urls?: string[]
    signature_url?: string
    operator_name?: string
    is_digital?: boolean
    created_at?: string
    completion_time?: string
    service_type?: string
    notes?: string
    type?: string
    ticket_code?: string
    machines?: {
        id: string
        code: string
        name?: string
        project_name?: string
        project_id?: string | number
        department?: string
        department_id?: string
    }
}

interface RepairManagerProps {
    initialRepairs: Repair[]
    projects: string[]
    departments: string[]
    departmentDescriptions?: { id: string, code: string, name: string }[]
    machinesList: any[]
    serverParams?: {
        from?: string
        to?: string
        status?: string
        project?: string
        search?: string
        department?: string
        company?: string
    }
}

export function RepairManager({ initialRepairs, projects, departments, departmentDescriptions = [], machinesList, serverParams }: RepairManagerProps) {
    const router = useRouter()
    const supabase = createClient()
    const { currentProjectId, activeProjectIds } = useProjectContext()

    // Mobile Check
    const isMobile = useIsMobile()

    // 1. Hooks
    const { filters, updateFilters } = useRepairFilters(serverParams)

    const {
        isExporting,
        exportProgress,
        exportItem,
        handleExportExcel: doExportExcel,
        handleExportZip: doExportZip,
        handleExportImage: doExportImage,
        handleExportPdf: doExportPdf
    } = useRepairExport()

    // 2. Local State
    const [repairs, setRepairs] = useState(initialRepairs)
    const [isCreateOpen, setIsCreateOpen] = useState(false)
    const [isExternalPurchaseOpen, setIsExternalPurchaseOpen] = useState(false)
    const [editingRepair, setEditingRepair] = useState<Repair | null>(null)
    const [isEditOpen, setIsEditOpen] = useState(false)

    const [machines, setMachines] = useState<any[]>(machinesList || [])

    // Sync state when server data changes (after router.refresh)
    useEffect(() => {
        setRepairs(initialRepairs)
    }, [initialRepairs])

    // Load machines client-side in background to keep initial page load instant
    useEffect(() => {
        if (!machinesList || machinesList.length === 0) {
            const fetchMachines = async () => {
                try {
                    let allData: any[] = [];
                    let from = 0;
                    const step = 1000;
                    while (true) {
                        const { data, error } = await supabase
                            .from('machines')
                            .select('id, code, name, current_hours, status, project_name, department, department_id, current_km, project_id, maintenance_interval, next_maintenance_hours, odo_gio_bd_ke_tiep, maintenance_status')
                            .order('code', { ascending: true })
                            .range(from, from + step - 1);
                        if (error) throw error;
                        if (data && data.length > 0) {
                            allData = [...allData, ...data];
                            if (data.length < step) break;
                        } else {
                            break;
                        }
                        from += step;
                    }
                    setMachines(allData);
                } catch (err) {
                    console.error("Error loading machines client-side:", err);
                }
            };
            fetchMachines();
        } else {
            setMachines(machinesList);
        }
    }, [machinesList, supabase]);
    const [deleteRepairId, setDeleteRepairId] = useState<string | null>(null)
    const [selectedIds, setSelectedIds] = useState<string[]>([])
    const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false)
    const [isGlobalQROpen, setIsGlobalQROpen] = useState(false)
    const [isSettingsOpen, setIsSettingsOpen] = useState(false)
    const [isWorkshopOpen, setIsWorkshopOpen] = useState(false)
    const [dbSigners, setDbSigners] = useState<any[]>([])
    const [viewMode, setViewMode] = useState<'table' | 'cards'>('cards')
    const [isQRScannerOpen, setIsQRScannerOpen] = useState(false)
    const [qrScanResult, setQrScanResult] = useState<string | null>(null)
    const [isScanning, setIsScanning] = useState(false)

    // Inline edit state

    const [editingTicketId, setEditingTicketId] = useState<string | null>(null)
    const [tempTicketCode, setTempTicketCode] = useState("")
    const [isSavingCode, setIsSavingCode] = useState(false)

    // Upload image state
    const [uploadImageRepair, setUploadImageRepair] = useState<Repair | null>(null)

    // Pagination state
    const [currentPage, setCurrentPage] = useState(1)
    const [pageSize, setPageSize] = useState(50)

    // 3. Effects
    // GHI CHÚ: Không dùng useEffect để sync initialRepairs vì router.refresh() 
    // có thể trả về data cũ do trễ commit ở server, gây ghi đè local state.
    
    useEffect(() => {
        setSelectedIds([])
    }, [filters])

    useEffect(() => {
        const fetchSettings = async () => {
            const result = await getFilteredSignersAction();
            if (result.success && result.data) {
                setDbSigners(result.data)
            }
        }
        fetchSettings()
    }, [])

    useEffect(() => {
        const editId = new URLSearchParams(window.location.search).get('edit')
        if (editId) {
            const repairToEdit = initialRepairs.find(r => r.id === editId)
            if (repairToEdit) {
                setEditingRepair(repairToEdit)
                setIsEditOpen(true)
                // Clean up URL without reload
                window.history.replaceState({}, '', '/repairs')
            }
        }
    }, [initialRepairs])

    const filteredRepairs = useMemo(() => {
        return repairs.filter(repair => {
            // 1. Search Filter
            const searchTerm = (filters.search || "").toLowerCase()
            const matchesSearch = !searchTerm ||
                repair.machine_code?.toLowerCase().includes(searchTerm) ||
                (repair.description || "").toLowerCase().includes(searchTerm) ||
                (repair.issue || "").toLowerCase().includes(searchTerm) ||
                (repair.machines?.name || "").toLowerCase().includes(searchTerm) ||
                (repair.operator_name || "").toLowerCase().includes(searchTerm) ||
                (repair.ticket_code || "").toLowerCase().includes(searchTerm)

            // 2. Date Filter
            let matchesDate = true
            if (repair.date) {
                try {
                    // Fix timezone shifting issue by taking local date string if possible
                    const repairDateStr = repair.date.split('T')[0].split(' ')[0]
                    if (filters.from && repairDateStr < filters.from) matchesDate = false
                    if (filters.to && repairDateStr > filters.to) matchesDate = false
                } catch (e) {
                    // Ignore invalid dates
                }
            }

            // 3. Status Filter
            const matchesStatus = filters.status === 'all' || repair.status === filters.status

            // 4. Project Filter
            const matchesProject = filters.project === 'all' || repair.machines?.project_name === filters.project

            // 5. Department Filter
            const matchesDepartment = filters.department === 'all' ||
                repair.machines?.department === filters.department ||
                repair.machines?.department_id === filters.department

            // 6. Company Filter (Standardized)
            let matchesCompany = true
            if (filters.company !== 'all') {
                const rawProject = (repair as any).project_name || repair.machines?.project_name || "";
                const rawDept = repair.machines?.department || "";
                
                const isVinalpha = 
                    rawProject.toUpperCase().includes("VINALPHA") || 
                    rawDept.toUpperCase().includes("VINALPHA");
                
                const detected = isVinalpha ? 'vinalpha' : 'vincons';
                matchesCompany = detected === filters.company.toLowerCase();
            }

            // 7. Global Project Context Filter
            const repairProjId = String((repair as any).project_id || repair.machines?.project_id || '')
            const matchesGlobalProject = activeProjectIds.length === 0 || activeProjectIds.includes(repairProjId)

            return matchesSearch && matchesDate && matchesStatus && matchesProject && matchesDepartment && matchesCompany && matchesGlobalProject
        })
    }, [repairs, filters, activeProjectIds])

    const deptMap = useMemo(() => {
        const map: Record<string, string> = {}
        departmentDescriptions.forEach(d => {
            map[d.id] = d.name
            map[d.code] = d.name
        })
        return map
    }, [departmentDescriptions])

    // Pagination logic
    const totalItems = filteredRepairs.length
    const totalPages = Math.ceil(totalItems / pageSize)
    const paginatedRepairs = useMemo(() => {
        const startIndex = (currentPage - 1) * pageSize
        return filteredRepairs.slice(startIndex, startIndex + pageSize)
    }, [filteredRepairs, currentPage, pageSize])

    // Reset to page 1 when filters change
    useEffect(() => {
        setCurrentPage(1)
    }, [filters.status, filters.search, filters.from, filters.to, filters.project, filters.department])

    // 4. Helpers
    const getSigner = (dept: string, role: string, entity?: string) => {
        let signersPool = dbSigners;
        
        // If entity is specified, try to find an exact match first
        if (entity) {
            const matches = dbSigners.filter(s => 
                (dept || "").includes(s.department) && 
                s.role === role && 
                s.company_name === entity
            )
            if (matches.length > 0) return { id: matches[0].id, name: matches[0].name, sign: matches[0].signature_url || "" }
            
            // Try Global with exact entity match
            const globalMatches = dbSigners.filter(s => s.department === "GLOBAL" && s.role === role && s.company_name === entity)
            if (globalMatches.length > 0) return { id: globalMatches[0].id, name: globalMatches[0].name, sign: globalMatches[0].signature_url || "" }
            
            // Otherwise, filter OUT those belonging to OTHER companies
            signersPool = dbSigners.filter(s => !s.company_name || s.company_name === entity || s.company_name === "Chung")
        }

        let signer = signersPool.find(s => (dept || "").includes(s.department) && s.role === role)
        if (!signer) {
            signer = signersPool.find(s => s.department === "GLOBAL" && s.role === role)
        }
        return signer ? { id: signer.id, name: signer.name, sign: signer.signature_url || "" } : null
    }

    const handleExportExcel = () => doExportExcel(selectedIds, filteredRepairs)
    const handleExportImage = () => doExportImage(selectedIds, filteredRepairs, getSigner)
    const handleExportPdf = () => doExportPdf(selectedIds, filteredRepairs, getSigner)

    const handleEditClick = (repair: Repair) => {
        setEditingRepair(repair)
        setIsEditOpen(true)
    }

    const handleDeleteClick = (id: string) => {
        setDeleteRepairId(id)
        setIsDeleteConfirmOpen(true)
    }

    const confirmDelete = async () => {
        if (!deleteRepairId) return

        const result = await deleteRepairAction(deleteRepairId);
        if (!result.success) {
            console.error('Error deleting repair:', result.error)
            alert('Lỗi khi xóa phiếu: ' + result.error)
        } else {
            setRepairs(prev => prev.filter(r => r.id !== deleteRepairId))
            setIsDeleteConfirmOpen(false)
            setDeleteRepairId(null)
        }
    }

    const handleTicketCodeBlur = async (repairId: string) => {
        if (!editingTicketId || isSavingCode) return

        setIsSavingCode(true)
        try {
            const result = await updateRepairTicketCodeAction(repairId, tempTicketCode);
            if (!result.success) {
                throw new Error(result.error);
            }

            // Update local state
            setRepairs(prev => prev.map(r => r.id === repairId ? { ...r, ticket_code: tempTicketCode } : r))
        } catch (err: any) {
            console.error("Error saving ticket code:", err)
            alert("Lỗi khi lưu mã phiếu: " + err.message)
        } finally {
            setIsSavingCode(false)
            setEditingTicketId(null)
        }
    }

    const handleSelectAll = (checked: boolean) => {
        if (checked) {
            setSelectedIds(filteredRepairs.map(r => r.id))
        } else {
            setSelectedIds([])
        }
    }

    const handleSelect = (id: string, checked: boolean) => {
        if (checked) {
            setSelectedIds(prev => [...prev, id])
        } else {
            setSelectedIds(prev => prev.filter(item => item !== id))
        }
    }

    const getStatusBadge = (status: string) => {
        const s = (status || "").toLowerCase()
        switch (s) {
            case 'completed':
                return <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100 flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5" /> Hoàn thành</Badge>
            case 'pending':
                return <Badge className="bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100 flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" /> Chờ xử lý</Badge>
            case 'repairing':
            case 'in_progress':
                return <Badge className="bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100 flex items-center gap-1.5"><Wrench className="w-3.5 h-3.5" /> Đang sửa</Badge>
            case 'broken':
                return <Badge className="bg-red-50 text-red-700 border-red-200 hover:bg-red-100 flex items-center gap-1.5"><AlertCircle className="w-3.5 h-3.5" /> Dừng máy</Badge>
            case 'waiting_materials':
                return <Badge className="bg-orange-50 text-orange-700 border-orange-200 hover:bg-orange-100 flex items-center gap-1.5"><Package className="w-3.5 h-3.5" /> Chờ vật tư</Badge>
            default:
                return <Badge variant="outline">{status}</Badge>
        }
    }

    const handleExportExternalPurchase = async (repair: Repair) => {
        try {
            // In a real Firebase implementation, we'd fetch this from the material_tickets collection
            // For now, let's keep it as is or refactor if needed when purchase module is migrated
            // material_tickets are now in Supabase
            const { data: mtData } = await supabase.from('material_tickets')
                .select('id')
                .eq('repair_ticket_id', repair.id)
                .limit(1)
            
            let materials: any[] = []
            if (mtData && mtData.length > 0) {
                const mtId = mtData[0].id;
                const { data: items } = await supabase.from('material_ticket_items')
                    .select('*')
                    .eq('material_ticket_id', mtId)
                materials = items || []
            }

            exportExternalPurchaseExcel(repair, materials)
        } catch (error) {
            console.error("Error exporting external purchase:", error)
            alert("Có lỗi xảy ra khi xuất phiếu mua ngoài.")
        }
    }

    const handleSnapshotSingle = async (repairId: string) => {
        const element = document.getElementById(`repair-card-${repairId}`)
        if (!element) return
        try {
            const canvas = await html2canvas(element, { useCORS: true })
            const dataUrl = canvas.toDataURL('image/png')
            const link = document.createElement('a')
            link.download = `Phieu-${repairId}.png`
            link.href = dataUrl
            link.click()
        } catch (e) {
            console.error("Lỗi chụp snapshot:", e)
            alert("Không thể tạo snapshot. Vui lòng thử lại.")
        }
    }

    const handleScanQRSuccess = (machineCode: string) => {
        setIsScanning(true)
        setQrScanResult(machineCode)
        setTimeout(() => {
            setIsScanning(false)
            setIsQRScannerOpen(false)
            updateFilters({ search: machineCode })
            setQrScanResult(null)
        }, 1500)
    }

    // 5. Render

    if (isMobile) {
        return (
            <>
                <ReportSettingsDialog
                    open={isSettingsOpen}
                    onOpenChange={setIsSettingsOpen}
                    onUpdate={async () => {
                        const { data } = await supabase.from('report_signers').select('*')
                        if (data) setDbSigners(data)
                    }}
                />

                <CreateRepairDialog
                    open={isCreateOpen}
                    onOpenChange={setIsCreateOpen}
                    machines={machines}
                    onSuccess={(newRepair) => setRepairs([newRepair, ...repairs])}
                />

                {editingRepair && (
                    <EditRepairDialog
                        open={isEditOpen}
                        onOpenChange={setIsEditOpen}
                        repair={editingRepair}
                        machines={machines}
                        onSuccess={(updatedRepair) => {
                            console.log('[RepairManager] Update Success:', updatedRepair.id, updatedRepair.status);
                            setRepairs(prev => {
                                const newRepairs = prev.map(r => r.id === updatedRepair.id ? { ...r, ...updatedRepair } : r);
                                return [...newRepairs]; // Force new reference
                            });
                            setIsEditOpen(false);
                            setEditingRepair(null);
                            router.refresh();
                        }}
                    />
                )}

                <MobileRepairList
                    repairs={filteredRepairs} // Use full filtered list for mobile scrolling
                    totalCount={totalItems}
                    filters={filters}
                    updateFilters={updateFilters}
                    onEdit={handleEditClick}
                    onDelete={handleDeleteClick}
                    onCreate={() => setIsCreateOpen(true)}
                    onWorkshopCreate={() => setIsWorkshopOpen(true)}
                    onExternalPurchaseCreate={() => setIsExternalPurchaseOpen(true)}
                />
            </>
        )
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex flex-col gap-1">
                    <h1 className="text-xl md:text-2xl font-black text-slate-900 tracking-tight">Phiếu sửa chữa</h1>
                    <p className="text-slate-500 text-xs md:text-sm font-medium">Theo dõi chi tiết các phiếu sửa chữa và tình trạng thiết bị.</p>
                </div>
                <div className="flex items-center gap-2">
                    <Button
                        variant="outline"
                        onClick={() => setIsSettingsOpen(true)}
                        className="flex-1 md:flex-none gap-2 border-slate-200 text-slate-600 hover:bg-slate-50 rounded-xl h-11 px-4 transition-all text-xs font-bold"
                    >
                        <Settings2 className="h-4 w-4" /> <span className="hidden sm:inline">Cài đặt báo cáo</span><span className="sm:hidden">Cài đặt</span>
                    </Button>
                    <Button
                        onClick={() => setIsWorkshopOpen(true)}
                        className="flex-1 md:flex-none gap-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl h-11 px-5 transition-all shadow-md hover:shadow-lg text-xs font-bold"
                    >
                        <Package className="h-4 w-4" /> Xuất VT xưởng
                    </Button>
                    <Button
                        onClick={() => setIsExternalPurchaseOpen(true)}
                        className="flex-1 md:flex-none gap-2 bg-pink-600 hover:bg-pink-700 text-white rounded-xl h-11 px-5 transition-all shadow-md hover:shadow-lg text-xs font-bold"
                    >
                        <Package className="h-4 w-4" /> Mua VT ngoài
                    </Button>
                    <Button
                        onClick={() => setIsCreateOpen(true)}
                        className="flex-1 md:flex-none gap-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl h-11 px-5 transition-all shadow-md hover:shadow-lg text-xs font-bold"
                    >
                        <Plus className="h-4 w-4" /> Tạo phiếu mới
                    </Button>
                    <ImportExcelDialog type="repairs" />
                </div>
            </div>

            <ReportSettingsDialog
                open={isSettingsOpen}
                onOpenChange={setIsSettingsOpen}
                onUpdate={async () => {
                    const { data } = await supabase.from('report_signers').select('*')
                    if (data) setDbSigners(data)
                }}
            />

            <CreateRepairDialog
                open={isCreateOpen}
                onOpenChange={setIsCreateOpen}
                machines={machines}
                onSuccess={(newRepair) => setRepairs([newRepair, ...repairs])}
            />

            <CreateRepairDialog
                open={isWorkshopOpen}
                onOpenChange={setIsWorkshopOpen}
                machines={machines}
                isWorkshopMode={true}
                onSuccess={(newRepair) => setRepairs([newRepair, ...repairs])}
            />

            <CreateRepairDialog
                open={isExternalPurchaseOpen}
                onOpenChange={setIsExternalPurchaseOpen}
                machines={machines}
                isExternalPurchaseMode={true}
                onSuccess={(newRepair) => setRepairs([newRepair, ...repairs])}
            />

            {editingRepair && (
                <EditRepairDialog
                    open={isEditOpen}
                    onOpenChange={setIsEditOpen}
                    repair={editingRepair}
                    machines={machines}
                    onSuccess={(updatedRepair) => {
                        console.log('[RepairManager] Update Success:', updatedRepair.id, updatedRepair.status);
                        setRepairs(prev => {
                            const newRepairs = prev.map(r => r.id === updatedRepair.id ? { ...r, ...updatedRepair } : r);
                            return [...newRepairs]; // Force new reference
                        });
                        setIsEditOpen(false);
                        setEditingRepair(null);
                        router.refresh();
                    }}
                />
            )}

            {/* Toolbar - Redesigned to be flat, minimalist, and functional */}
            <div className="flex flex-col gap-4 bg-white p-4 rounded-2xl border border-slate-200/60">
                {/* Row 1: Primary Filters & Mode Toggle */}
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-3">
                        {/* Date Range Filter */}
                        <div className="flex items-center gap-2 bg-slate-50 border border-slate-200/80 rounded-xl px-3 h-10 transition-all focus-within:border-blue-500">
                            <Clock className="h-4 w-4 text-slate-400" />
                            <div className="flex items-center gap-1">
                                <Input
                                    type="date"
                                    className="border-0 bg-transparent h-8 p-0 text-xs font-bold text-slate-700 focus-visible:ring-0 focus-visible:ring-offset-0 w-[105px]"
                                    value={filters.from}
                                    onChange={(e) => updateFilters({ from: e.target.value })}
                                />
                                <span className="text-slate-300 font-bold px-1">→</span>
                                <Input
                                    type="date"
                                    className="border-0 bg-transparent h-8 p-0 text-xs font-bold text-slate-700 focus-visible:ring-0 focus-visible:ring-offset-0 w-[105px]"
                                    value={filters.to}
                                    onChange={(e) => updateFilters({ to: e.target.value })}
                                />
                            </div>
                        </div>

                        {/* Status Filter Tabs */}
                        <div className="flex items-center p-1 bg-slate-100/50 rounded-xl border border-slate-200/80 h-10">
                            {[
                                { id: 'all', label: 'Tất cả' },
                                { id: 'pending', label: 'Chờ xử lý' },
                                { id: 'in_progress', label: 'Đang xử lý' },
                                { id: 'completed', label: 'Hoàn thành' }
                            ].map((s) => (
                                <button
                                    key={s.id}
                                    onClick={() => updateFilters({ status: s.id })}
                                    className={cn(
                                        "px-3 h-full rounded-lg text-xs font-bold transition-all",
                                        filters.status === s.id
                                            ? "bg-white text-blue-600 shadow-sm border border-slate-200/30"
                                            : "text-slate-500 hover:text-slate-700"
                                    )}
                                >
                                    {s.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* View Mode Toggle */}
                    <div className="flex items-center p-1 bg-slate-100/50 rounded-xl border border-slate-200/80 h-10">
                        <button
                            onClick={() => setViewMode('cards')}
                            className={cn(
                                "px-3 h-full rounded-lg text-xs font-bold transition-all flex items-center gap-1.5",
                                viewMode === 'cards' ? "bg-white text-blue-600 shadow-sm border border-slate-200/30" : "text-slate-500"
                            )}
                        >
                            <LayoutDashboard className="w-3.5 h-3.5" /> Thẻ
                        </button>
                        <button
                            onClick={() => setViewMode('table')}
                            className={cn(
                                "px-3 h-full rounded-lg text-xs font-bold transition-all flex items-center gap-1.5",
                                viewMode === 'table' ? "bg-white text-blue-600 shadow-sm border border-slate-200/30" : "text-slate-500"
                            )}
                        >
                            <FileText className="w-3.5 h-3.5" /> Bảng
                        </button>
                    </div>
                </div>

                {/* Row 2: Company Filter Tabs */}
                <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3">
                    <div className="flex items-center p-0.5 bg-slate-100/50 rounded-lg border border-slate-200/80 h-8">
                        {[
                            { id: 'all', label: 'Tất cả bên' },
                            { id: 'vincons', label: 'Vincons' },
                            { id: 'vinalpha', label: 'Vinalpha' }
                        ].map((c) => (
                            <button
                                key={c.id}
                                onClick={() => updateFilters({ company: c.id })}
                                className={cn(
                                    "px-3 h-full rounded-md text-[9px] font-black uppercase transition-all",
                                    filters.company === c.id
                                        ? "bg-white text-blue-600 shadow-sm border border-slate-200/30"
                                        : "text-slate-400 hover:text-slate-600"
                                )}
                            >
                                {c.label}
                            </button>
                        ))}
                    </div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider hidden sm:inline">
                        · Phân loại theo đơn vị sở hữu thiết bị
                    </span>
                </div>

                {/* Row 3: Search & QR Actions */}
                <div className="flex flex-col md:flex-row gap-3 items-center justify-between border-t border-slate-100 pt-3">
                    <div className="relative w-full md:max-w-md">
                        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                        <Input
                            placeholder="Tìm kiếm mã tài sản, nội dung..."
                            className="pl-10 h-10 w-full rounded-xl border-slate-200 bg-slate-50 focus-visible:ring-2 focus-visible:ring-blue-500/20 focus-visible:border-blue-500 transition-all text-xs font-semibold"
                            value={filters.search}
                            onChange={(e) => updateFilters({ search: e.target.value })}
                        />
                    </div>

                    <div className="flex items-center gap-2 w-full md:w-auto">
                        <Button
                            variant="outline"
                            onClick={() => setIsQRScannerOpen(true)}
                            className="flex-1 md:flex-none gap-1.5 text-blue-600 border-blue-100 hover:bg-blue-50 rounded-xl h-10 text-xs font-bold"
                        >
                            <QrCode className="h-4 w-4" /> Quét QR công trường
                        </Button>
                    <Button
                        variant="outline"
                        onClick={() => setIsGlobalQROpen(true)}
                        className="flex-1 md:flex-none gap-1.5 text-emerald-600 border-emerald-100 hover:bg-emerald-50 rounded-xl h-10 text-xs font-bold"
                    >
                        <QrCode className="h-4 w-4" /> Mã QR Tổng hợp
                    </Button>
                    <Button
                        variant="outline"
                        onClick={handleExportPdf}
                        className="flex-1 md:flex-none gap-1.5 text-red-600 border-red-100 hover:bg-red-50 rounded-xl h-10 text-xs font-bold"
                    >
                        <FileText className="h-4 w-4" /> Xuất PDF
                    </Button>
                    <Button
                        variant="outline"
                        onClick={handleExportExcel}
                        className="flex-1 md:flex-none gap-1.5 text-slate-600 border-slate-200 hover:bg-slate-50 rounded-xl h-10 text-xs font-bold"
                    >
                        <Download className="h-4 w-4" /> Excel
                    </Button>
                </div>
            </div>

            {viewMode === 'cards' ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {paginatedRepairs.map((repair) => (
                        <div 
                            key={repair.id} 
                            id={`repair-card-${repair.id}`}
                            className="bg-white rounded-xl border border-slate-200/60 p-5 flex flex-col justify-between hover:shadow-md transition-all relative overflow-hidden group/card bg-gradient-to-br from-white to-slate-50/10"
                        >
                            {/* Header Card */}
                            <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-100">
                                <div className="space-y-1">
                                    <div className="flex items-center gap-1.5">
                                        <span className="font-mono text-xs font-bold text-slate-700 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded">
                                            {repair.ticket_code || 'CHƯA CÓ MÃ'}
                                        </span>
                                        <span className={cn(
                                            "text-[9px] font-bold uppercase px-1.5 py-0.5 rounded border",
                                            repair.type === 'maintenance' ? "bg-purple-50 text-purple-600 border-purple-100" : "bg-blue-50 text-blue-600 border-blue-100"
                                        )}>
                                            {repair.type === 'maintenance' ? 'Bảo dưỡng' : 'Sửa chữa'}
                                        </span>
                                    </div>
                                    <p className="text-[10px] text-slate-400 font-semibold uppercase">
                                        Ngày tạo: {repair.date ? new Date(repair.date).toLocaleDateString('vi-VN') : '-'}
                                    </p>
                                </div>
                                {/* Status Badge */}
                                <div>
                                    {getStatusBadge(repair.status)}
                                </div>
                            </div>

                            {/* Body Card */}
                            <div className="py-4 space-y-3 flex-1">
                                <div className="flex items-baseline gap-2">
                                    <span className="text-sm font-bold text-blue-600 bg-blue-50/50 px-2 py-0.5 rounded border border-blue-100">
                                        {repair.machine_code}
                                    </span>
                                    <span className="text-[11px] text-slate-400 font-bold uppercase truncate max-w-[150px]">
                                        {
                                            (repair.machines?.department_id && deptMap[repair.machines.department_id]) ||
                                            (repair.machines?.department && deptMap[repair.machines.department]) ||
                                            repair.machines?.department ||
                                            repair.machines?.project_name ||
                                            "N/A"
                                        }
                                    </span>
                                </div>

                                <div className="space-y-1">
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Nội dung hỏng hóc</p>
                                    <p className="text-xs font-semibold text-slate-800 leading-relaxed bg-white p-2.5 rounded-lg border border-slate-100 min-h-[50px]">
                                        {repair.description || 'Chưa rõ nội dung'}
                                    </p>
                                </div>

                                {repair.cause && (
                                    <div className="text-[11px] text-slate-500 flex items-center gap-1">
                                        <AlertCircle className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                        <span className="font-semibold">Nguyên nhân:</span> {repair.cause}
                                    </div>
                                )}

                                {repair.repair_team && (
                                    <div className="text-[11px] text-slate-500 flex items-center gap-1">
                                        <Wrench className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                        <span className="font-semibold">Thợ phụ trách:</span> {repair.repair_team}
                                    </div>
                                )}

                                {repair.completion_time && (
                                    <div className="text-[11px] text-emerald-600 flex items-center gap-1">
                                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                        <span className="font-bold">Ngày hoàn thành:</span> {new Date(repair.completion_time).toLocaleDateString('vi-VN')}
                                    </div>
                                )}
                            </div>

                            {/* Footer Action Card */}
                            <div className="flex items-center justify-between border-t border-slate-100 pt-3 mt-auto">
                                <div className="flex items-center gap-1">
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-8 w-8 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg"
                                        onClick={() => handleEditClick(repair)}
                                        title="Chỉnh sửa"
                                    >
                                        <Pencil className="h-4 w-4" />
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-8 w-8 text-slate-400 hover:text-purple-600 hover:bg-purple-50 rounded-lg"
                                        onClick={() => handleSnapshotSingle(repair.id)}
                                        title="Chụp ảnh snapshot"
                                    >
                                        <ImageIcon className="h-4 w-4" />
                                    </Button>
                                    <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="h-8 w-8 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg"
                                                title="Xem hồ sơ / tài liệu"
                                            >
                                                <FileText className="h-4 w-4" />
                                            </Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent align="start" className="w-56 rounded-xl shadow-xl border border-slate-200">
                                            <DropdownMenuItem
                                                onClick={() => {
                                                    if (repair.image_url) {
                                                        window.open(repair.image_url, '_blank')
                                                    } else {
                                                        alert("Không có ảnh chụp đồng hồ ODO/Hiện trường.")
                                                    }
                                                }}
                                                className="gap-2 py-2 cursor-pointer"
                                            >
                                                <ImageIcon className="h-4 w-4 text-purple-500" />
                                                <span className="font-medium text-xs">Ảnh chụp đồng hồ ODO</span>
                                            </DropdownMenuItem>
                                            <DropdownMenuItem
                                                onClick={() => {
                                                    if (repair.signature_url) {
                                                        window.open(repair.signature_url, '_blank')
                                                    } else {
                                                        alert("Không có dữ liệu chữ ký.")
                                                    }
                                                }}
                                                className="gap-2 py-2 cursor-pointer"
                                            >
                                                <div className="h-4 w-4 flex items-center justify-center text-blue-500 text-[10px] font-bold border border-blue-500 rounded-sm">🖋️</div>
                                                <span className="font-medium text-xs">Chữ ký vận hành</span>
                                            </DropdownMenuItem>
                                            <DropdownMenuItem
                                                onClick={() => window.open(`/repairs/bm02/${repair.id}?is_digital=${repair.is_digital ? 'true' : 'false'}`, '_blank')}
                                                className="gap-2 py-2 cursor-pointer"
                                            >
                                                <FileText className="h-4 w-4 text-blue-500" />
                                                <span className="font-medium text-xs">Đề nghị SC/BD (BM02)</span>
                                            </DropdownMenuItem>
                                            <DropdownMenuItem
                                                onClick={() => window.open(`/repairs/bm01/${repair.id}?is_digital=${repair.is_digital ? 'true' : 'false'}`, '_blank')}
                                                className="gap-2 py-2 cursor-pointer"
                                            >
                                                <FileSpreadsheet className="h-4 w-4 text-emerald-500" />
                                                <span className="font-medium text-xs">Đề nghị vật tư (BM01)</span>
                                            </DropdownMenuItem>
                                            <DropdownMenuItem
                                                onClick={() => exportRepairToTaskAssignmentExcel(repair)}
                                                className="gap-2 py-2 cursor-pointer"
                                            >
                                                <Download className="h-4 w-4 text-orange-500" />
                                                <span className="font-medium text-xs">Xuất Phiếu Giao Việc (Excel)</span>
                                            </DropdownMenuItem>
                                        </DropdownMenuContent>
                                    </DropdownMenu>
                                </div>

                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg"
                                    onClick={() => handleDeleteClick(repair.id)}
                                    title="Xóa phiếu"
                                >
                                    <Trash2 className="h-4 w-4" />
                                </Button>
                            </div>
                        </div>
                    ))}
                </div>
            ) : (
                <div id="repair-table-container" className="rounded-2xl border bg-white shadow-sm overflow-hidden">
                    <Table>
                        <TableHeader>
                            <TableRow className="bg-slate-50/80 hover:bg-slate-50/80 border-b">
                                <TableHead className="w-[50px]">
                                    <Checkbox
                                        checked={selectedIds.length === filteredRepairs.length && filteredRepairs.length > 0}
                                        onCheckedChange={(checked) => handleSelectAll(checked as boolean)}
                                    />
                                </TableHead>
                                <TableHead className="w-[120px] font-bold text-slate-600">NGÀY</TableHead>
                                <TableHead className="w-[150px] font-bold text-slate-600 text-center">MÃ TÀI SẢN</TableHead>
                                <TableHead className="font-bold text-slate-600 text-left pl-4">NỘI DUNG HỎNG</TableHead>
                                <TableHead className="w-[120px] font-bold text-slate-600 text-center">MÃ PHIẾU</TableHead>
                                <TableHead className="w-[110px] font-bold text-slate-600 text-center">TÌNH TRẠNG ẢNH</TableHead>
                                <TableHead className="w-[150px] font-bold text-slate-600">TRẠNG THÁI</TableHead>
                                <TableHead className="w-[150px] text-center font-bold text-slate-600 px-6">THAO TÁC</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {paginatedRepairs.map((repair) => (
                                <TableRow key={repair.id} data-repair-id={repair.id} className="hover:bg-slate-50/50 transition-colors border-b last:border-0">
                                    <TableCell>
                                        <Checkbox
                                            checked={selectedIds.includes(repair.id)}
                                            onCheckedChange={(checked) => handleSelect(repair.id, checked as boolean)}
                                        />
                                    </TableCell>
                                    <TableCell className="font-medium text-slate-600">
                                        <div className="flex flex-col">
                                            <span>{repair.date ? new Date(repair.date).toLocaleDateString('vi-VN') : '-'}</span>
                                            <span className="text-[10px] text-slate-400 font-bold">
                                                {repair.date ? new Date(repair.date).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false }) : ''}
                                            </span>
                                        </div>
                                    </TableCell>
                                    <TableCell>
                                        <div className="flex flex-col items-center">
                                            <span className="font-bold text-blue-600 bg-blue-50 px-2 py-1 rounded-md text-xs">{repair.machine_code}</span>
                                            <span className={cn(
                                                "text-[9px] font-black uppercase px-1.5 py-0.5 rounded mt-0.5 border",
                                                repair.type === 'maintenance' ? "bg-purple-50 text-purple-600 border-purple-100" : "bg-blue-50 text-blue-600 border-blue-100"
                                            )}>
                                                {repair.type === 'maintenance' ? 'Bảo dưỡng' : 'Sửa chữa'}
                                            </span>
                                            <span className="text-[10px] text-slate-400 mt-1 uppercase font-semibold text-center max-w-[150px] truncate">
                                                {
                                                    repair.machines?.department ||
                                                    repair.machines?.project_name ||
                                                    "N/A"
                                                }
                                            </span>
                                        </div>
                                    </TableCell>
                                    <TableCell>
                                        <div className="space-y-1 py-2 flex flex-col items-start text-left pl-2">
                                            <p className="font-medium text-slate-800 leading-tight">{repair.description || 'Chưa rõ nội dung'}</p>
                                            {(repair.cause) && (
                                                <p className="text-xs text-slate-500 flex items-center gap-1">
                                                    <AlertCircle className="w-3 h-3 shrink-0" />
                                                    NN: {repair.cause}
                                                </p>
                                            )}
                                        </div>
                                    </TableCell>
                                    <TableCell>
                                        <div className="flex justify-center group/code cursor-pointer min-w-[120px]">
                                            {editingTicketId === repair.id ? (
                                                <Input
                                                    autoFocus
                                                    value={tempTicketCode}
                                                    onChange={(e) => setTempTicketCode(e.target.value)}
                                                    onBlur={() => handleTicketCodeBlur(repair.id)}
                                                    onKeyDown={(e) => e.key === 'Enter' && handleTicketCodeBlur(repair.id)}
                                                    className="h-8 text-[10px] font-mono font-bold text-center border-blue-400 focus:ring-blue-500 w-full"
                                                />
                                            ) : (
                                                <div
                                                    onClick={() => {
                                                        setEditingTicketId(repair.id)
                                                        setTempTicketCode(repair.ticket_code || "")
                                                    }}
                                                    className="w-full h-full flex justify-center py-2"
                                                >
                                                    {repair.ticket_code ? (
                                                        <Badge variant="outline" className="font-mono text-[10px] text-slate-700 bg-slate-50 border-slate-300 group-hover/code:border-blue-400 group-hover/code:bg-blue-50 transition-colors">
                                                            {repair.ticket_code}
                                                        </Badge>
                                                    ) : (
                                                        <div className="text-[10px] text-slate-300 italic opacity-0 group-hover/code:opacity-100 transition-opacity">
                                                            Thêm mã phiếu...
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </TableCell>
                                    <TableCell className="text-center">
                                        {(() => {
                                            const hasImages = (repair.image_urls && repair.image_urls.length > 0) || repair.image_url;
                                            const count = repair.image_urls?.length || (repair.image_url ? 1 : 0);
                                            return hasImages ? (
                                                <button
                                                    onClick={() => setUploadImageRepair(repair)}
                                                    className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold hover:bg-emerald-100 transition-colors cursor-pointer"
                                                    title="Click để tải thêm ảnh"
                                                >
                                                    <ImageIcon className="w-3 h-3" />
                                                    {count} ảnh
                                                </button>
                                            ) : (
                                                <button
                                                    onClick={() => setUploadImageRepair(repair)}
                                                    className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-slate-100 border border-slate-200 text-slate-400 text-[10px] font-medium hover:bg-blue-50 hover:border-blue-200 hover:text-blue-500 transition-colors cursor-pointer"
                                                    title="Click để tải ảnh lên"
                                                >
                                                    <UploadCloud className="w-3 h-3" />
                                                    Tải ảnh
                                                </button>
                                            );
                                        })()}
                                    </TableCell>
                                    <TableCell>
                                        {getStatusBadge(repair.status)}
                                    </TableCell>
                                    <TableCell className="text-center px-6">
                                        <div className="flex justify-center gap-1">
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="h-8 w-8 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg"
                                                onClick={() => handleEditClick(repair)}
                                            >
                                                <Pencil className="h-4 w-4" />
                                            </Button>
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        className="h-8 w-8 text-slate-400 hover:text-purple-600 hover:bg-purple-50 rounded-lg"
                                                        title="Xem hồ sơ/ảnh"
                                                    >
                                                        <ImageIcon className="h-4 w-4" />
                                                    </Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent align="end" className="w-56 rounded-xl shadow-xl border-slate-200">
                                                    <DropdownMenuItem
                                                        onClick={() => {
                                                            if (repair.image_url) {
                                                                window.open(repair.image_url, '_blank')
                                                            } else {
                                                                alert("Không có ảnh chụp đồng hồ ODO/Hiện trường.")
                                                            }
                                                        }}
                                                        className="gap-2 py-2.5 cursor-pointer"
                                                    >
                                                        <ImageIcon className="h-4 w-4 text-purple-500" />
                                                        <span className="font-medium text-xs">Ảnh chụp đồng hồ ODO</span>
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem
                                                        onClick={() => {
                                                            if (repair.signature_url) {
                                                                window.open(repair.signature_url, '_blank')
                                                            } else {
                                                                alert("Không có dữ liệu chữ ký.")
                                                            }
                                                        }}
                                                        className="gap-2 py-2.5 cursor-pointer"
                                                    >
                                                        <div className="h-4 w-4 flex items-center justify-center text-blue-500 text-[10px] font-bold border border-blue-500 rounded-sm">🖋️</div>
                                                        <span className="font-medium text-xs">Chữ ký vận hành</span>
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem
                                                        onClick={() => window.open(`/repairs/bm02/${repair.id}?is_digital=${repair.is_digital ? 'true' : 'false'}`, '_blank')}
                                                        className="gap-2 py-2.5 cursor-pointer"
                                                    >
                                                        <FileText className="h-4 w-4 text-blue-500" />
                                                        <div className="flex flex-col">
                                                            <span className="font-medium text-xs">Đề nghị SC/BD (BM02)</span>
                                                            <span className="text-[10px] text-slate-400">Phiếu yêu cầu kỹ thuật</span>
                                                        </div>
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem
                                                        onClick={() => window.open(`/repairs/bm01/${repair.id}?is_digital=${repair.is_digital ? 'true' : 'false'}`, '_blank')}
                                                        className="gap-2 py-2.5 cursor-pointer"
                                                    >
                                                        <FileSpreadsheet className="h-4 w-4 text-emerald-500" />
                                                        <div className="flex flex-col">
                                                            <span className="font-medium text-xs">Đề nghị vật tư (BM01)</span>
                                                            <span className="text-[10px] text-slate-400">Phiếu xuất kho vật tư</span>
                                                        </div>
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem
                                                        onClick={() => exportRepairToTaskAssignmentExcel(repair)}
                                                        className="gap-2 py-2.5 cursor-pointer"
                                                    >
                                                        <Download className="h-4 w-4 text-orange-500" />
                                                        <div className="flex flex-col">
                                                            <span className="font-medium text-orange-600 text-xs">Xuất Phiếu Giao Việc</span>
                                                            <span className="text-[10px] text-slate-400">Theo dõi công việc (Excel)</span>
                                                        </div>
                                                    </DropdownMenuItem>
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="h-8 w-8 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg"
                                                onClick={() => handleDeleteClick(repair.id)}
                                                title="Xóa phiếu"
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </Button>
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ))}
                            {filteredRepairs.length === 0 && (
                                <TableRow>
                                    <TableCell colSpan={7} className="h-48 text-center text-slate-500">
                                        <div className="flex flex-col items-center justify-center gap-3">
                                            <div className="w-12 h-12 rounded-full bg-slate-50 flex items-center justify-center">
                                                <Search className="h-6 w-6 text-slate-300" />
                                            </div>
                                            <p className="text-sm font-medium">Không tìm thấy bản ghi sửa chữa nào phù hợp.</p>
                                        </div>
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </div>
            )}



            {/* Pagination Controls */}
            {totalPages > 1 && (
                <PaginationControls
                    currentPage={currentPage}
                    totalPages={totalPages}
                    pageSize={pageSize}
                    totalItems={totalItems}
                    onPageChange={setCurrentPage}
                    onPageSizeChange={(size) => {
                        setPageSize(size)
                        setCurrentPage(1)
                    }}
                    className="mt-4 border-t border-slate-100 pt-4"
                />
            )}

            <Dialog open={isDeleteConfirmOpen} onOpenChange={setIsDeleteConfirmOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Xác nhận xóa phiếu</DialogTitle>
                        <DialogDescription>
                            Bạn có chắc chắn muốn xóa phiếu sửa chữa này không? Hành động này không thể hoàn tác.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setIsDeleteConfirmOpen(false)}>Hủy</Button>
                        <Button variant="destructive" onClick={confirmDelete}>Xóa</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <Dialog open={isGlobalQROpen} onOpenChange={setIsGlobalQROpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Mã QR Sửa Chữa Tổng Hợp</DialogTitle>
                        <DialogDescription>
                            Dán mã này tại xưởng hoặc văn phòng. Lái xe quét mã này và tự chọn thiết bị báo hỏng.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="flex flex-col items-center justify-center py-6 space-y-4 text-center">
                        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
                            {typeof window !== 'undefined' && (
                                <QRCode
                                    id="global-qr-svg"
                                    value={`${window.location.origin}/repairs/request`}
                                    size={250}
                                    level="H"
                                />
                            )}
                        </div>
                        <div className="space-y-1">
                            <p className="text-slate-500 text-sm">Quét mã để báo sửa chữa / hỏng hóc</p>
                        </div>
                        <Button
                            className="w-full gap-2 rounded-xl h-12 text-lg font-bold mt-4"
                            onClick={() => {
                                const qrSvg = document.getElementById('global-qr-svg')?.outerHTML;
                                const printWindow = window.open('', '_blank');
                                if (printWindow && qrSvg) {
                                    printWindow.document.write(`
                                            <html>
                                                <head>
                                                    <title>Mã QR Tổng Hợp </title>
                                                    <style>
                                                        body { display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100vh; font-family: sans-serif; margin: 0; }
                                                        .card { border: 4px solid #2563eb; border-radius: 40px; padding: 60px; text-align: center; max-width: 600px; box-shadow: 0 10px 30px rgba(0,0,0,0.1); }
                                                        .logo { font-size: 60px; font-weight: 900; color: #2563eb; margin-bottom: 20px; }
                                                        .title { font-size: 32px; font-weight: 700; margin-bottom: 40px; color: #1e293b; line-height: 1.2; }
                                                        .qr-target { display: flex; justify-content: center; margin: 20px 0; }
                                                        .qr-target svg { width: 400px; height: 400px; }
                                                        .footer { margin-top: 40px; font-size: 24px; font-weight: 600; color: #64748b; }
                                                        @media print {
                                                            .card { border: none; box-shadow: none; }
                                                        }
                                                    </style>
                                                </head>
                                                <body>
                                                    <div class="card">
                                                        <div class="logo">VNCS</div>
                                                        <div class="title">HỆ THỐNG BÁO HỎNG HÓC</div>
                                                        <div class="qr-target">${qrSvg}</div>
                                                        <div class="footer">Quét mã để gửi đề nghị sửa chữa</div>
                                                    </div>
                                                    <script>
                                                        window.onload = () => {
                                                            window.focus();
                                                            setTimeout(() => {
                                                                window.print();
                                                                window.close();
                                                            }, 500);
                                                        };
                                                    </script>
                                                </body>
                                            </html>
                                        `);
                                    printWindow.document.close();
                                }
                            }}
                        >
                            <Printer className="h-5 w-5" /> In Mã QR Tổng Hợp
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>

            <Dialog open={isQRScannerOpen} onOpenChange={setIsQRScannerOpen}>
                <DialogContent className="sm:max-w-md rounded-2xl border-none">
                    <DialogHeader>
                        <DialogTitle className="text-lg font-bold text-slate-900 flex items-center gap-2">
                            <QrCode className="w-5 h-5 text-blue-600" /> Quét QR thiết bị
                        </DialogTitle>
                        <DialogDescription className="text-xs text-slate-500">
                            Hướng camera điện thoại hoặc máy quét vào mã QR trên thiết bị để tra cứu lịch sử sửa chữa khẩn cấp.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="flex flex-col items-center justify-center py-6 space-y-6">
                        {/* Simulated Camera Viewfinder */}
                        <div className="relative w-64 h-64 bg-slate-950 rounded-2xl border-2 border-blue-500 overflow-hidden flex items-center justify-center shadow-inner group">
                            {isScanning ? (
                                <>
                                    {/* Scanning laser effect */}
                                    <div className="absolute inset-x-0 h-1 bg-emerald-500 shadow-[0_0_15px_#10b981] top-0 animate-[scan_2s_ease-in-out_infinite]"></div>
                                    <div className="text-center p-4">
                                        <Loader2 className="w-8 h-8 text-emerald-400 animate-spin mx-auto mb-2" />
                                        <p className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider">Đang phân tích: {qrScanResult}</p>
                                    </div>
                                </>
                            ) : (
                                <div className="text-center p-6 text-slate-400">
                                    <QrCode className="w-12 h-12 mx-auto mb-3 opacity-30 text-white animate-pulse" />
                                    <p className="text-xs font-semibold text-slate-300">Camera giả lập sẵn sàng</p>
                                    <p className="text-[10px] text-slate-500 mt-1">Bấm nút mô phỏng bên dưới để quét thử</p>
                                </div>
                            )}

                            {/* Viewfinder brackets */}
                            <div className="absolute top-4 left-4 w-4 h-4 border-t-2 border-l-2 border-blue-500"></div>
                            <div className="absolute top-4 right-4 w-4 h-4 border-t-2 border-r-2 border-blue-500"></div>
                            <div className="absolute bottom-4 left-4 w-4 h-4 border-b-2 border-l-2 border-blue-500"></div>
                            <div className="absolute bottom-4 right-4 w-4 h-4 border-b-2 border-r-2 border-blue-500"></div>
                        </div>

                        {/* Simulator controls */}
                        <div className="w-full space-y-3">
                            <p className="text-[10px] font-bold text-slate-400 uppercase text-center">Mô phỏng mã quét thử tại công trường</p>
                            <div className="grid grid-cols-3 gap-2">
                                {['XE-01', 'XE-02', 'XE-05'].map((code) => (
                                    <Button
                                        key={code}
                                        variant="outline"
                                        disabled={isScanning}
                                        onClick={() => handleScanQRSuccess(code)}
                                        className="h-9 text-xs font-bold border-slate-200 hover:bg-slate-50 hover:text-blue-600 rounded-lg"
                                    >
                                        Quét {code}
                                    </Button>
                                ))}
                            </div>

                            <div className="relative flex py-2 items-center">
                                <div className="flex-grow border-t border-slate-100"></div>
                                <span className="flex-shrink mx-4 text-[10px] text-slate-400 font-bold uppercase">Hoặc</span>
                                <div className="flex-grow border-t border-slate-100"></div>
                            </div>

                            {/* Manual entry */}
                            <div className="space-y-1">
                                <Label className="text-[10px] font-bold text-slate-400 uppercase">Nhập mã thiết bị thủ công</Label>
                                <div className="flex gap-2">
                                    <Input
                                        placeholder="Ví dụ: XE-03..."
                                        className="h-10 text-xs font-semibold rounded-lg bg-slate-50 border-slate-200"
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                                const val = (e.target as HTMLInputElement).value.trim();
                                                if (val) handleScanQRSuccess(val);
                                            }
                                        }}
                                    />
                                    <Button 
                                        onClick={(e) => {
                                            const input = e.currentTarget.previousElementSibling as HTMLInputElement;
                                            if (input?.value.trim()) {
                                                handleScanQRSuccess(input.value.trim());
                                            }
                                        }}
                                        className="bg-blue-600 hover:bg-blue-700 text-white rounded-lg h-10 px-4 text-xs font-bold"
                                    >
                                        Tra cứu
                                    </Button>
                                </div>
                            </div>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>

            {/* Custom keyframes for laser animation */}
            <style jsx global>{`
                @keyframes scan {
                    0%, 100% { top: 0%; }
                    50% { top: 100%; }
                }
            `}</style>


            <style jsx global>{`
                .custom-scrollbar::-webkit-scrollbar {
                    width: 6px;
                }
                .custom-scrollbar::-webkit-scrollbar-track {
                    background: transparent;
                }
                .custom-scrollbar::-webkit-scrollbar-thumb {
                    background: #E2E8F0;
                    border-radius: 10px;
                }
            `}</style>

            <div id="hidden-export-container" style={{ position: 'fixed', top: '-10000px', left: '-10000px', width: '300mm', zIndex: -1 }}>
                {exportItem && exportItem.type === 'BM01' && <BM01WithConfig {...exportItem.props} />}
                {exportItem && exportItem.type === 'BM02' && <BM02WithConfig {...exportItem.props} />}
            </div>

            {isExporting && (
                <div className="fixed inset-0 bg-black/50 z-[9999] flex items-center justify-center flex-col text-white">
                    <Loader2 className="w-10 h-10 animate-spin mb-4" />
                    <p className="font-bold text-lg">{exportProgress || 'Đang xử lý và nén ảnh...'}</p>
                    <p className="text-sm opacity-80">Vui lòng không tắt trình duyệt</p>
                </div>
            )}

            {/* Modal tải ảnh lên Google Drive */}
            <Dialog open={!!uploadImageRepair} onOpenChange={(open) => { if (!open) setUploadImageRepair(null) }}>
                <DialogContent className="sm:max-w-[480px] rounded-2xl p-0 overflow-hidden">
                    <DialogHeader className="p-5 pb-3 bg-slate-900 text-white">
                        <div className="flex items-center gap-3">
                            <div className="p-2 bg-blue-500/20 rounded-xl">
                                <ImageIcon className="w-4 h-4 text-blue-400" />
                            </div>
                            <div>
                                <DialogTitle className="text-base">Tải ảnh lên cho phiếu</DialogTitle>
                                <DialogDescription className="text-slate-400 text-xs mt-0.5">
                                    {uploadImageRepair?.ticket_code || uploadImageRepair?.id?.slice(0, 8)} — {uploadImageRepair?.description}
                                </DialogDescription>
                            </div>
                        </div>
                    </DialogHeader>
                    <div className="p-5">
                        {uploadImageRepair && (
                            <RepairImageUploader
                                repairId={uploadImageRepair.id}
                                ticketCode={uploadImageRepair.ticket_code || uploadImageRepair.id.slice(0, 8)}
                                onUploadSuccess={(links) => {
                                    // Cập nhật local state để badge hiển thị số ảnh ngay lập tức
                                    setRepairs(prev => prev.map(r =>
                                        r.id === uploadImageRepair.id
                                            ? { ...r, image_urls: [...(r.image_urls || []), ...links] }
                                            : r
                                    ))
                                    setUploadImageRepair(null)
                                }}
                            />
                        )}
                    </div>
                </DialogContent>
            </Dialog>
        </div>
        </div>
    )
}
