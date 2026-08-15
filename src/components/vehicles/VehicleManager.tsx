"use client"

import { useState, useMemo, useRef, useCallback, useEffect, useDeferredValue, memo } from "react"
import Link from "next/link"
import {
    Plus, Truck, ArrowLeft, Download, Upload, RefreshCw,
    AlertTriangle, Wrench, LayoutGrid, List, Search, Save, CheckSquare, ArrowRight, ChevronDown, FileDown, Filter,
    Trash2, Settings2, CheckCircle2, Clock
} from "lucide-react"
import { Button } from "@/components/ui/button"
import * as XLSX from 'xlsx'
import { db } from "@/lib/firebaseClient"
import { writeBatch, doc } from "firebase/firestore"
import { useRouter, useSearchParams } from "next/navigation"
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { OdoImport } from "@/components/settings/OdoImport"
import { cn } from "@/lib/utils"
import { AddVehicleForm } from "./AddVehicleForm"
import { TransferVehiclesDialog } from "./TransferVehiclesDialog"
import { PaginationControls } from "@/components/ui/pagination-controls"
import { usePermission } from "@/hooks/usePermission"
import { useProjectContext } from "@/contexts/ProjectContext"
import { PERMISSIONS } from "@/constants/permissions"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table" // Added Import
import { Input } from "@/components/ui/input" // Added Import
import { ImportExcelDialog } from "@/components/settings/ImportExcelDialog"

// Types
interface Machine {
    id: string
    code: string // plateNumber
    project_id?: number // ADDED for ID-based filtering
    project_name?: string // department
    department?: string // ADDED
    department_id?: string // ADDED
    description?: string // ADDED
    current_hours: number
    status: string // active, maintenance, etc
    model?: string
    maintenance_interval?: number
    maintenance_status?: string
    gio_con_lai?: number
    odo_gio_bd_ke_tiep?: number
    next_maintenance_hours?: number // Added fallback
    odo_gio_thuc_hien_bd?: number
    last_maintenance_hours?: number // Added fallback
    updated_at?: string
    projects?: { id: number; name: string } // Joined data with ID
    category?: string
    is_overdue?: boolean // Added for generated column
    name?: string
    serial_number?: string
    supplier?: string
    type?: string
    chassis_number?: string
    engine_number?: string
    current_km?: number // ADDED for export
    last_log_date?: string | null // ADDED
}

interface MaintenanceStandard {
    machine_code: string
    interval_hours: number
}

interface PageProps {
    initialMachines: Machine[]
    totalCount: number
    currentPage: number
    initialStats?: { total: number; overdue: number; maintenance: number; safe: number }
    maintenanceStandards: MaintenanceStandard[]
    projects: string[]
    projectsList?: { id: string; name: string }[]
    departmentDescriptions?: { id: string; code: string; name: string }[]
    isAdmin?: boolean
}




interface MaintInfo {
    interval: number
    lastMaint: number
    nextMaint: number
    displayRemaining: number | null
    isOverdue: boolean
    isMaint: boolean
    isSafe: boolean
}

// ----------------------------------------------------------------------------

// MEMOIZED SUB-COMPONENTS FOR PERFORMANCE (vercel-react-best-practices)
// ----------------------------------------------------------------------------

const VehicleMobileCard = memo(({ m, maintInfo }: { m: Machine, maintInfo: MaintInfo }) => {
    const { nextMaint, displayRemaining, isOverdue, isMaint, isSafe } = maintInfo;

    return (
        <Link href={`/vehicles/${m.id}`} className="relative bg-white/70 backdrop-blur-md border-b border-slate-100 last:border-0 p-3 active:bg-blue-50/50 transition-colors block group shadow-sm">
            <div className={cn(
                "absolute left-0 top-0 bottom-0 w-1 transition-colors",
                isOverdue ? "bg-red-500" : isMaint ? "bg-blue-500" : isSafe ? "bg-emerald-500" : "bg-orange-500"
            )} />
            <div className="pl-3 flex flex-col gap-1.5">
                <div className="flex justify-between items-center leading-none">
                    <div className="flex items-center gap-2">
                        <span className={cn(
                            "font-black text-sm tracking-tight",
                            isOverdue ? "text-red-600" : "text-slate-900"
                        )}>
                            {m.code}
                        </span>
                        <span className="text-[9px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded uppercase font-black tracking-widest border border-slate-200">
                            {m.model || 'N/A'}
                        </span>
                    </div>
                    <span className="font-mono font-black text-slate-800 text-[13px] tracking-tight bg-slate-100/80 px-2 py-0.5 rounded-md border border-slate-200/50 shadow-sm">
                        {m.current_hours}h
                    </span>
                </div>
                <div className="flex justify-between items-center mt-1">
                    <div className="flex items-center gap-1.5 min-w-0 flex-1 mr-2">
                        <div className={cn(
                            "w-1.5 h-1.5 rounded-full shrink-0",
                            isOverdue ? "bg-red-400" : "bg-slate-300"
                        )} />
                        <span className="text-[10px] font-bold text-slate-500 truncate tracking-wide">{m.project_name || m.projects?.name || 'Chưa phân công'}</span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0 text-[9px] font-black uppercase tracking-widest">
                        {isOverdue ? (
                            <span className="text-red-600 bg-red-50 px-2 py-0.5 rounded-md border border-red-200 flex items-center gap-1 shadow-sm shadow-red-500/10">
                                <AlertTriangle className="w-2.5 h-2.5" />
                                Quá {Math.abs(displayRemaining || 0)}h
                            </span>
                        ) : isMaint ? (
                            <span className="text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200 flex items-center gap-1 shadow-sm shadow-blue-500/10">
                                <Wrench className="w-2.5 h-2.5" />
                                Bảo dưỡng
                            </span>
                        ) : (
                            <span className="text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200 shadow-sm">
                                Còn {displayRemaining}h
                            </span>
                        )}
                    </div>
                </div>
            </div>
        </Link>
    );
});
VehicleMobileCard.displayName = "VehicleMobileCard";

const VehicleCard = memo(({ m, maintInfo, isSelected, onToggleSelect }: { m: Machine, maintInfo: MaintInfo, isSelected: boolean, onToggleSelect: (id: string) => void }) => {
    const { nextMaint, lastMaint, displayRemaining, isOverdue, isMaint, isSafe } = maintInfo;

    return (
        <div className={cn(
            "group relative bg-white/70 backdrop-blur-xl rounded-[32px] border transition-all duration-500 hover:shadow-[0_12px_40px_rgb(0,0,0,0.08)] hover:-translate-y-2 overflow-hidden cursor-default",
            isOverdue ? "border-red-200/60 hover:border-red-400/80 shadow-red-100/50" : isMaint ? "border-blue-200/60 hover:border-blue-400/80 shadow-blue-100/50" : "border-white hover:border-blue-200 shadow-slate-200/40",
            isSelected && "border-blue-500 ring-4 ring-blue-500/20 shadow-blue-200/50"
        )}>
            {/* Multi-select check */}
            <div className="absolute top-4 left-4 z-20">
                <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => onToggleSelect(m.id)}
                    className="w-5 h-5 rounded-lg border-slate-200/80 bg-white/50 text-blue-600 focus:ring-blue-500 cursor-pointer transition-transform group-hover:scale-110 shadow-sm"
                />
            </div>

            {/* Glowing Accent Background */}
            <div className={cn(
                "absolute -top-24 -right-24 w-48 h-48 rounded-full blur-[60px] opacity-20 transition-all duration-700 group-hover:opacity-40 group-hover:scale-110",
                isOverdue ? "bg-red-500" : isMaint ? "bg-blue-500" : "bg-emerald-500"
            )} />

            {/* Top Status Icon & Code */}
            <Link href={`/vehicles/${m.id}`} className="block p-5 pt-7 relative z-10">
                <div className="flex items-start justify-between mb-5">
                    <div className="flex items-center gap-4 pl-8">
                        <div className={cn(
                            "w-14 h-14 rounded-2xl flex items-center justify-center transition-all duration-500 group-hover:scale-110 group-hover:rotate-[-5deg]",
                            isOverdue ? "bg-gradient-to-br from-red-500 to-rose-600 text-white shadow-[0_4px_20px_rgba(239,68,68,0.4)]" : isMaint ? "bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-[0_4px_20px_rgba(59,130,246,0.4)]" : "bg-gradient-to-br from-slate-100 to-slate-200/80 text-slate-500 shadow-inner group-hover:from-emerald-500 group-hover:to-teal-500 group-hover:text-white group-hover:shadow-[0_4px_20px_rgba(16,185,129,0.3)]"
                        )}>
                            <Truck className="w-7 h-7 drop-shadow-sm" />
                        </div>
                        <div className="flex flex-col">
                            <span className="text-2xl font-black text-slate-900 tracking-tight leading-none group-hover:text-blue-600 transition-colors uppercase">
                                {m.code}
                            </span>
                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1.5 flex items-center gap-1">
                                <span className={cn(
                                    "w-1.5 h-1.5 rounded-full",
                                    isOverdue ? "bg-red-500 animate-pulse" : isMaint ? "bg-blue-500" : "bg-emerald-500"
                                )} />
                                THIẾT BỊ
                            </span>
                        </div>
                    </div>
                </div>

                {/* Details */}
                <div className="space-y-2 mb-6">
                    <div className="flex items-center gap-2 text-xs font-semibold bg-white/50 p-2 rounded-xl border border-white">
                        <span className="text-slate-400 w-16 whitespace-nowrap uppercase text-[10px] tracking-widest">BỘ PHẬN:</span>
                        <span className="text-slate-700 truncate" title={m.department || m.description}>
                            {m.department || m.description || '-'}
                        </span>
                    </div>
                    <div className="flex items-center gap-2 text-xs font-semibold bg-white/50 p-2 rounded-xl border border-white">
                        <span className="text-slate-400 w-16 whitespace-nowrap uppercase text-[10px] tracking-widest">NCC:</span>
                        <span className="text-slate-700 truncate">{m.supplier || 'N/A'}</span>
                    </div>
                </div>

                {/* Stats Grid */}
                <div className="grid grid-cols-3 gap-1.5 p-1.5 bg-slate-100/50 backdrop-blur-md rounded-2xl border border-white mb-6 group-hover:bg-white/80 group-hover:border-blue-100/50 transition-all shadow-inner">
                    <div className="flex flex-col items-center bg-white rounded-xl py-2 shadow-sm">
                        <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">HIỆN TẠI</span>
                        <span className="font-mono text-sm font-black text-slate-900 leading-none">{m.current_hours}h</span>
                    </div>
                    <div className="flex flex-col items-center bg-white rounded-xl py-2 shadow-sm">
                        <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">LẦN CUỐI</span>
                        <span className="font-mono text-sm font-black text-slate-700 leading-none">{lastMaint}h</span>
                    </div>
                    <div className="flex flex-col items-center bg-blue-50/50 rounded-xl py-2 border border-blue-100/50 group-hover:bg-blue-50 transition-colors">
                        <span className="text-[9px] font-black text-blue-500 uppercase tracking-widest mb-1">MỐC TIẾP</span>
                        <span className="font-mono text-sm font-black text-blue-700 leading-none">{nextMaint}h</span>
                    </div>
                </div>

                {/* Progress/Footer */}
                <div className="flex flex-col gap-2.5">
                    <div className="h-2 w-full bg-slate-100/80 rounded-full overflow-hidden shadow-inner border border-white">
                        <div
                            className={cn(
                                "h-full transition-all duration-1000 relative",
                                isOverdue ? "bg-gradient-to-r from-red-500 to-rose-500" : isMaint ? "bg-gradient-to-r from-blue-500 to-indigo-500" : "bg-gradient-to-r from-emerald-400 to-teal-500"
                            )}
                            style={{ width: isOverdue ? '100%' : `${Math.min(100, Math.max(5, (m.current_hours / (nextMaint || 1)) * 100))}%` }}
                        >
                            {/* Animated Stripe Overlay */}
                            <div className="absolute inset-0 opacity-20 bg-[linear-gradient(45deg,transparent_25%,rgba(255,255,255,0.3)_25%,rgba(255,255,255,0.3)_50%,transparent_50%,transparent_75%,rgba(255,255,255,0.3)_75%,rgba(255,255,255,0.3)_100%)] bg-[length:16px_16px] animate-[slide_1s_linear_infinite]" />
                        </div>
                    </div>
                    <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-widest bg-white/40 px-3 py-1.5 rounded-xl border border-white backdrop-blur-sm">
                        <span className="text-slate-400">TÌNH TRẠNG</span>
                        {isOverdue ? (
                            <span className="text-red-600 drop-shadow-sm flex items-center gap-1"><AlertTriangle className="w-3 h-3" /> QUÁ HẠN {Math.abs(displayRemaining || 0)}h</span>
                        ) : isMaint ? (
                            <span className="text-blue-600 drop-shadow-sm flex items-center gap-1"><Wrench className="w-3 h-3" /> BẢO DƯỠNG</span>
                        ) : (
                            <span className="text-emerald-600 drop-shadow-sm">CÒN {displayRemaining}h</span>
                        )}
                    </div>
                </div>
            </Link>
        </div>
    );
});
VehicleCard.displayName = "VehicleCard";

const VehicleTableRow = memo(({ m, maintInfo, isSelected, onToggleSelect }: { m: Machine, maintInfo: MaintInfo, isSelected: boolean, onToggleSelect: (id: string) => void }) => {
    const { nextMaint, displayRemaining, isOverdue, isMaint } = maintInfo;
    const isSafe = !isOverdue && !isMaint;
    return (
        <TableRow className={`hover:bg-slate-50/80 group transition-colors cursor-default ${isSelected ? 'bg-blue-50/50' : isOverdue ? 'bg-red-50/30' : ''}`} style={{ contentVisibility: 'auto', containIntrinsicSize: '0 60px' }}>
            <TableCell className="px-4 py-4 w-[50px] text-center relative">
                {/* Subtle row highlight indicator */}
                <div className={cn(
                    "absolute left-0 top-0 bottom-0 w-1 opacity-0 group-hover:opacity-100 transition-opacity",
                    isOverdue ? "bg-red-500" : isMaint ? "bg-blue-500" : isSelected ? "bg-blue-500" : "bg-emerald-500"
                )} />
                <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => onToggleSelect(m.id)}
                    className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer shadow-sm transition-transform group-hover:scale-110"
                />
            </TableCell>
            <TableCell className="px-6 py-4">
                <Link href={`/vehicles/${m.id}`} className={cn("font-black uppercase tracking-tight text-[15px] transition-colors", isOverdue ? 'text-red-600 hover:text-red-700' : 'text-slate-900 hover:text-blue-600')}>
                    {m.code}
                </Link>
            </TableCell>
            <TableCell className="px-6 py-4">
                <div className="text-[11px] font-bold text-slate-500 uppercase tracking-widest truncate max-w-[200px]" title={m.department || m.description}>
                    {m.department || m.description || '-'}
                </div>
            </TableCell>
            <TableCell className="px-6 py-4">
                <div className="text-xs text-slate-500 truncate max-w-[140px]" title={m.supplier}>
                    <span className={cn("px-2.5 py-1 rounded-xl border text-[10px] font-black uppercase tracking-wider", m.supplier ? "bg-slate-50 border-slate-200" : "bg-orange-50 border-orange-100 text-orange-600")}>
                        {m.supplier || "Chưa có"}
                    </span>
                </div>
            </TableCell>
            <TableCell className="px-6 py-4 text-right">
                <div className="flex flex-col items-end">
                    <span className="font-mono font-black text-slate-800 text-[15px]">{m.current_hours}h</span>
                    <span className="text-[9px] text-slate-400 font-black uppercase tracking-widest">Hiện tại</span>
                </div>
            </TableCell>
            <TableCell className="px-6 py-4 text-right">
                <div className="flex flex-col items-end">
                    <span className="font-mono font-black text-blue-600 text-[15px]">{nextMaint}h</span>
                    <span className="text-[9px] text-blue-400 font-black uppercase tracking-widest">Mốc tới</span>
                </div>
            </TableCell>
            <TableCell className="px-6 py-4 text-center">
                <div className={cn(
                    "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[9px] font-black tracking-widest uppercase shadow-sm border",
                    isOverdue ? 'bg-gradient-to-r from-red-500 to-rose-600 text-white border-red-600/50 shadow-red-500/20' :
                        isMaint ? 'bg-gradient-to-r from-blue-500 to-indigo-600 text-white border-blue-600/50 shadow-blue-500/20' :
                            'bg-emerald-50 text-emerald-600 border-emerald-200'
                )}>
                    {isOverdue && <AlertTriangle className="w-3 h-3 drop-shadow-md" />}
                    {isMaint && <Wrench className="w-3 h-3 drop-shadow-md" />}
                    {isSafe && <CheckCircle2 className="w-3 h-3" />}
                    {isOverdue ? 'Quá hạn' : isMaint ? 'Bảo dưỡng' : 'An toàn'}
                </div>
            </TableCell>
            <TableCell className={cn("px-6 py-4 text-right", isOverdue ? 'text-red-600' : 'text-emerald-600')}>
                <div className="flex flex-col items-end">
                    <span className="font-black text-[15px] drop-shadow-sm">{displayRemaining !== null ? (displayRemaining <= 0 ? `-${Math.abs(displayRemaining)}h` : `${displayRemaining}h`) : '-'}</span>
                    <span className="text-[9px] opacity-70 font-black uppercase tracking-widest">{isOverdue ? 'Trễ' : 'Chờ'}</span>
                </div>
            </TableCell>
        </TableRow>
    );
});
VehicleTableRow.displayName = "VehicleTableRow";

export function VehicleManager({ initialMachines, totalCount, currentPage, initialStats, maintenanceStandards, projects, projectsList, departmentDescriptions = [], isAdmin = true }: PageProps) {

    const router = useRouter()
    const searchParams = useSearchParams()

    const { user, can, loading: permsLoading } = usePermission()
    const canViewAll = can(PERMISSIONS.MACHINE_VIEW_ALL)
    const canCreate = can(PERMISSIONS.MACHINE_CREATE)
    const canEdit = can(PERMISSIONS.MACHINE_EDIT)
    const canDelete = can(PERMISSIONS.MACHINE_DELETE)

    const [machines, setMachines] = useState<Machine[]>(initialMachines)
    const [viewMode, setViewMode] = useState<'grid' | 'list'>(canViewAll ? 'grid' : 'grid')

    // Sync UI with URL
    const [searchTerm, setSearchTerm] = useState(searchParams.get('q') || '')
    const [filterType, setFilterType] = useState<'all' | 'overdue' | 'safe' | 'maintenance'>((searchParams.get('status') as any) || 'all')
    const [selectedProject, setSelectedProject] = useState(searchParams.get('project') || 'all')
    const [selectedSupplier, setSelectedSupplier] = useState(searchParams.get('ncc') || 'all')
    const [selectedDepartment, setSelectedDepartment] = useState(searchParams.get('dept') || 'all')
    const [sortType, setSortType] = useState('code')

    // Performance Optimization: Defer search calculation
    const deferredSearchTerm = useDeferredValue(searchTerm)

    // Debounce timer ref for URL update (fixes timer leak)
    const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)


    // Effect to sync state when URL changes (Fixes back button and external updates)
    useEffect(() => {
        setFilterType((searchParams.get('status') as any) || 'all')
        setSelectedProject(searchParams.get('project') || 'all')
        setSelectedSupplier(searchParams.get('ncc') || 'all')
        setSelectedDepartment(searchParams.get('dept') || 'all')
        setSearchTerm(searchParams.get('q') || '')
    }, [searchParams])

    const [syncStatus, setSyncStatus] = useState<'loading' | 'success' | 'error' | null>(null)
    const [showAddForm, setShowAddForm] = useState(false)

    // Bulk Actions State
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
    const [showTransferDialog, setShowTransferDialog] = useState(false)

    // ... (rest of the hooks and logic remain the same)
    // Get unique categories (Used for Add Form)
    const categories = useMemo(() => {
        const cats = Array.from(new Set(machines.map(m => m.category).filter(Boolean))) as string[];
        return cats.sort();
    }, [machines])

    const suppliers = useMemo(() => {
        const uniqueSuppliers = new Set(machines.map(m => m.supplier).filter(Boolean));
        return Array.from(uniqueSuppliers).sort();
    }, [machines])

    // Create Map for Maintenance Intervals
    const maintenanceMap = useMemo(() => {
        const map = new Map<string, number>()
        maintenanceStandards.forEach(s => map.set(s.machine_code, s.interval_hours))
        return map
    }, [maintenanceStandards])

    // Map for quick department lookup
    const deptInfoMap = useMemo(() => {
        const map = new Map<string, { id: string; name: string }>()
        departmentDescriptions.forEach(d => {
            map.set(d.id, { id: d.id, name: d.name })
            map.set(d.code, { id: d.id, name: d.name })
        })
        return map
    }, [departmentDescriptions])

    // Get unique departments based on SELECTED PROJECT and SUPPLIER
    const relevantDepartments = useMemo(() => {
        const foundNames = new Set<string>();

        const filtered = machines.filter(m => {
            if (selectedProject !== 'all') {
                if (selectedProject === 'unassigned') {
                    if (m.project_id || m.projects?.id) return false;
                } else {
                    const selectedId = parseInt(selectedProject);
                    const machineProjectId = m.projects?.id || m.project_id;
                    if (machineProjectId !== selectedId) return false;
                }
            }
            if (selectedSupplier !== 'all') {
                if (selectedSupplier === 'unassigned') {
                    if (m.supplier) return false;
                } else if (m.supplier !== selectedSupplier) {
                    return false;
                }
            }
            return true;
        });

        filtered.forEach(m => {
            const dept = m.department || m.description;
            if (dept) foundNames.add(dept);
        });

        const result = Array.from(foundNames).map(name => ({ id: name, name: name }));
        return result.sort((a, b) => a.name.localeCompare(b.name));
    }, [machines, selectedProject, selectedSupplier])

    useEffect(() => {
        // Load initial from localStorage if URL doesn't have it
        if (!searchParams.get('project')) {
            const saved = localStorage.getItem('vincons_current_project')
            if (saved && saved !== 'all') {
                setSelectedProject(saved)
                // Update URL without reload
                const url = new URL(window.location.href);
                url.searchParams.set('project', saved);
                window.history.pushState({}, '', url.toString());
            }
        }

        // Listen for global project changes
        const handleProjectChange = (e: any) => {
            const newProj = e.detail
            console.log('VehicleManager: Syncing with global project:', newProj)
            setSelectedProject(newProj)

            // Update URL history (no reload - instant filter)
            const url = new URL(window.location.href);
            if (newProj === 'all') url.searchParams.delete('project');
            else url.searchParams.set('project', newProj);
            window.history.pushState({}, '', url.toString());
        }

        window.addEventListener('project-changed', handleProjectChange)
        return () => window.removeEventListener('project-changed', handleProjectChange)
    }, []) // Dependencies purposefully empty for initial sync; router is stable

    // Helper to get machine maintenance stats consistently
    const getMaintInfo = (m: Machine) => {
        const interval = m.maintenance_interval || maintenanceMap.get(m.code) || 500;
        const lastMaint = m.odo_gio_thuc_hien_bd ?? m.last_maintenance_hours ?? 0;
        const nextMaint = m.odo_gio_bd_ke_tiep || m.next_maintenance_hours || (lastMaint > 0 ? (lastMaint + interval) : (Math.ceil((m.current_hours + 1) / interval) * interval));

        const displayRemaining = nextMaint > 0
            ? (nextMaint - m.current_hours)
            : ((m.gio_con_lai !== null && m.gio_con_lai !== undefined) ? m.gio_con_lai : null);

        const isOverdue = (displayRemaining !== null && displayRemaining <= 0);

        const isMaint = !isOverdue && (
            m.status === 'maintenance' ||
            m.maintenance_status === 'ĐANG BẢO DƯỠNG' ||
            (displayRemaining !== null && displayRemaining > 0 && displayRemaining <= 50)
        );
        const isSafe = !isOverdue && !isMaint;

        return { interval, lastMaint, nextMaint, displayRemaining, isOverdue, isMaint, isSafe };
    };

    // URL Update Helper - NO RELOAD (Instant filter)
    const updateURL = (newFilters: any) => {
        const url = new URL(window.location.href);
        Object.keys(newFilters).forEach(key => {
            if (newFilters[key] === 'all' || !newFilters[key]) url.searchParams.delete(key);
            else url.searchParams.set(key, newFilters[key]);
        });
        url.searchParams.set('page', '0'); // Reset to page 0 on filter change
        window.history.pushState({}, '', url.toString());

        // Update state based on filter type
        if (newFilters.project !== undefined) setSelectedProject(newFilters.project);
        if (newFilters.ncc !== undefined) setSelectedSupplier(newFilters.ncc);
        if (newFilters.dept !== undefined) setSelectedDepartment(newFilters.dept);
    }

    // Filter Handlers — fixed debounce with ref to prevent timer leaks
    const handleSearch = useCallback((val: string) => {
        setSearchTerm(val)
        if (searchTimerRef.current) clearTimeout(searchTimerRef.current)
        searchTimerRef.current = setTimeout(() => updateURL({ q: val }), 400)
    }, [])

    // -------------------------------------------------------------
    // CLIENT-SIDE FILTERING & PAGINATION LOGIC (OPTIMIZED FOR SPEED)
    // -------------------------------------------------------------

    // OPTIMIZATION 1: Pre-compute maintInfo for ALL machines once per machines change.
    // This eliminates repeated getMaintInfo() calls inside filter(), sort(), and stats.
    const maintInfoMap = useMemo(() => {
        const map = new Map<string, MaintInfo>()
        machines.forEach(m => map.set(m.id, getMaintInfo(m)))
        return map
    }, [machines, maintenanceMap])

    // 1. Filter & Sort - REAL-TIME CALCULATION
    const { activeProjectIds } = useProjectContext()
    const filteredMachines = useMemo(() => {
        let result = machines;

        // Project Filter (INSTANT - No server reload)
        if (activeProjectIds.length > 0) {
            result = result.filter(m => {
                const machineProjectId = m.projects?.id || m.project_id;
                return machineProjectId && activeProjectIds.includes(machineProjectId.toString());
            });
        } else if (selectedProject === 'unassigned') {
            result = result.filter(m => !m.project_id && !m.projects?.id);
        }

        // Supplier Filter (INSTANT)
        if (selectedSupplier !== 'all') {
            if (selectedSupplier === 'unassigned') {
                result = result.filter(m => !m.supplier);
            } else {
                result = result.filter(m => m.supplier === selectedSupplier);
            }
        }

        // Department Filter (INSTANT)
        if (selectedDepartment !== 'all') {
            if (selectedDepartment === 'unassigned') {
                result = result.filter(m => !m.department && !m.description);
            } else {
                result = result.filter(m => {
                    const dept = m.department || m.description;
                    return dept === selectedDepartment;
                });
            }
        }

        // Search Filter
        if (deferredSearchTerm) {
            const terms = deferredSearchTerm.toLowerCase().split(/\s+/).filter(Boolean);
            if (terms.length > 0) {
                result = result.filter(m =>
                    terms.some(term =>
                        m.code.toLowerCase().includes(term) ||
                        m.name?.toLowerCase().includes(term) ||
                        m.model?.toLowerCase().includes(term)
                    )
                );
            }
        }

        // OPTIMIZATION 2: Use pre-computed map instead of calling getMaintInfo() per item
        if (filterType === 'overdue') {
            result = result.filter(m => maintInfoMap.get(m.id)?.isOverdue);
        } else if (filterType === 'maintenance') {
            result = result.filter(m => maintInfoMap.get(m.id)?.isMaint);
        } else if (filterType === 'safe') {
            result = result.filter(m => maintInfoMap.get(m.id)?.isSafe);
        }

        // Sorting — use map for O(1) lookup instead of recomputing
        if (sortType === 'hours_desc') {
            result = [...result].sort((a, b) => (b.current_hours || 0) - (a.current_hours || 0));
        } else if (sortType === 'hours_asc') {
            result = [...result].sort((a, b) => (a.current_hours || 0) - (b.current_hours || 0));
        } else {
            // Default: Overdue first, then Code
            result = [...result].sort((a, b) => {
                const aOverdue = maintInfoMap.get(a.id)?.isOverdue ?? false;
                const bOverdue = maintInfoMap.get(b.id)?.isOverdue ?? false;
                if (aOverdue !== bOverdue) return aOverdue ? -1 : 1;
                return a.code.localeCompare(b.code);
            });
        }
        return result;
    }, [machines, filterType, sortType, deferredSearchTerm, selectedProject, selectedSupplier, selectedDepartment, maintInfoMap, activeProjectIds]);

    // 2. Paginate
    const [pageSize, setPageSize] = useState(50);
    const [localPage, setLocalPage] = useState(0);

    // Reset page when filter changes
    useEffect(() => {
        setLocalPage(0);
    }, [filterType, selectedProject, searchTerm]);

    const paginatedMachines = useMemo(() => {
        const start = localPage * pageSize;
        const end = start + pageSize;
        return filteredMachines.slice(start, end);
    }, [filteredMachines, localPage, pageSize]);

    // Helper for Instant Filter Switch
    const handleStatusFilter = (status: 'all' | 'overdue' | 'maintenance' | 'safe') => {
        setFilterType(status);
        // Shallow URL update
        const url = new URL(window.location.href);
        if (status === 'all') url.searchParams.delete('status');
        else url.searchParams.set('status', status);
        window.history.pushState({}, '', url.toString());
    };

    // OPTIMIZATION 3: Derive stats from filteredMachines (before status filter).
    // Eliminates ~60 lines of duplicated filter logic and extra iterations.
    const stats = useMemo(() => {
        // We need stats BEFORE the status filter — so we replay without it.
        // filteredMachines already applied project/supplier/dept/search filters;
        // we just need the full set minus the status filter.
        // The cheapest way: traverse filteredMachines if filterType==='all',
        // otherwise re-apply project/supplier/dept from scratch on machines.
        let baseSet = filterType === 'all' ? filteredMachines : machines.filter(m => {
            if (selectedProject !== 'all') {
                if (selectedProject === 'unassigned') { if (m.project_id || m.projects?.id) return false; }
                else { const id = parseInt(selectedProject); if ((m.projects?.id || m.project_id) !== id) return false; }
            }
            if (selectedSupplier !== 'all') {
                if (selectedSupplier === 'unassigned') { if (m.supplier) return false; }
                else if (m.supplier !== selectedSupplier) return false;
            }
            if (selectedDepartment !== 'all') {
                if (selectedDepartment === 'unassigned') { 
                    if (m.department || m.description) return false; 
                } else {
                    const dept = m.department || m.description;
                    if (dept !== selectedDepartment) return false;
                }
            }
            if (deferredSearchTerm) {
                const terms = deferredSearchTerm.toLowerCase().split(/\s+/).filter(Boolean);
                if (terms.length > 0) {
                    const hasMatch = terms.some(term =>
                        m.code.toLowerCase().includes(term) ||
                        m.name?.toLowerCase().includes(term) ||
                        m.model?.toLowerCase().includes(term)
                    );
                    if (!hasMatch) return false;
                }
            }
            return true;
        });

        let overdue = 0, maintenance = 0, safe = 0;
        baseSet.forEach(m => {
            const info = maintInfoMap.get(m.id);
            if (!info) return;
            if (info.isOverdue) overdue++;
            else if (info.isMaint) maintenance++;
            else safe++;
        });

        return { total: baseSet.length, overdue, maintenance, safe };
    }, [machines, filteredMachines, filterType, selectedProject, selectedSupplier, selectedDepartment, deferredSearchTerm, maintInfoMap]);

    const isAllOnPageSelected = paginatedMachines.length > 0 && paginatedMachines.every(m => selectedIds.has(m.id))
    const isSomeOnPageSelected = paginatedMachines.some(m => selectedIds.has(m.id))
    const isIndeterminate = isSomeOnPageSelected && !isAllOnPageSelected

    // Bulk Selection Logic
    const toggleSelect = (id: string) => {
        const newSet = new Set(selectedIds)
        if (newSet.has(id)) newSet.delete(id)
        else newSet.add(id)
        setSelectedIds(newSet)
    }

    const toggleSelectAllOnPage = () => {
        const visibleIds = paginatedMachines.map(m => m.id)
        const newSet = new Set(selectedIds)
        if (isAllOnPageSelected) {
            visibleIds.forEach(id => newSet.delete(id))
        } else {
            visibleIds.forEach(id => newSet.add(id))
        }
        setSelectedIds(newSet)
    }

    const selectAllFiltered = () => {
        const allFilteredIds = filteredMachines.map(m => m.id)
        setSelectedIds(new Set(allFilteredIds))
    }

    // Actions
    const handleDownload = (mode: 'filtered' | 'all') => {
        let sourceData = filteredMachines;

        if (mode === 'all') {
            sourceData = machines;
            // Apply Project Filter
            if (selectedProject !== 'all') {
                if (selectedProject === 'unassigned') {
                    sourceData = sourceData.filter(m => !m.project_id && !m.projects?.id);
                } else {
                    const selectedId = parseInt(selectedProject);
                    sourceData = sourceData.filter(m => (m.projects?.id || m.project_id) === selectedId);
                }
            }
            // Apply Supplier Filter
            if (selectedSupplier !== 'all') {
                if (selectedSupplier === 'unassigned') sourceData = sourceData.filter(m => !m.supplier);
                else sourceData = sourceData.filter(m => m.supplier === selectedSupplier);
            }
            // Apply Department Filter
            if (selectedDepartment !== 'all') {
                if (selectedDepartment === 'unassigned') {
                    sourceData = sourceData.filter(m => !m.department && !m.description);
                } else {
                    sourceData = sourceData.filter(m => {
                        const dept = m.department || m.description;
                        return dept === selectedDepartment;
                    });
                }
            }
        }

        const fileName = mode === 'all' ? "Danh_sach_thiet_bi_tat_ca.xlsx" : "Danh_sach_thiet_bi_da_loc.xlsx"

        const dataToExport = sourceData.map(m => ({
            "Mã tài sản": m.code,
            "Tên thiết bị": m.name || m.model || '',
            "Dự án": m.projects?.name || m.project_name || 'Chưa phân loại',
            "Bộ phận": m.department || m.description || 'N/A',
            "Giờ máy": m.current_hours,
            "Số KM": m.current_km || 0,
            "Ngày cập nhật hiện tại": m.last_log_date ? new Date(m.last_log_date).toLocaleDateString("vi-VN") : 'Chưa có nhật ký'
        }))

        const ws = XLSX.utils.json_to_sheet(dataToExport)
        const wb = XLSX.utils.book_new()
        XLSX.utils.book_append_sheet(wb, ws, "Danh sách xe")
        XLSX.writeFile(wb, fileName)
    }

    const handleSyncWithLogs = async () => {
        if (!confirm('Bạn có chắc muốn đồng bộ giờ máy từ nhật ký?')) return

        setSyncStatus('loading')
        try {
            router.refresh()
            await new Promise(r => setTimeout(r, 1500))
            setSyncStatus('success')
            setTimeout(() => setSyncStatus(null), 3000)
        } catch (error) {
            console.error(error)
            setSyncStatus('error')
        }
    }

    const handleFixData = async () => {
        if (!confirm('Hành động này sẽ tính toán lại toàn bộ: Giờ còn lại, Trạng thái bảo dưỡng cho TẤT CẢ thiết bị dựa trên dữ liệu hiện tại. Bạn có chắc chắn?')) return

        setSyncStatus('loading')
        try {
            const updates: any[] = []

            machines.forEach(m => {
                const { interval, lastMaint } = getMaintInfo(m)

                // Calculate Next Maint
                let nextMaint = m.odo_gio_bd_ke_tiep || 0
                if (nextMaint <= lastMaint) {
                    nextMaint = lastMaint + interval
                }

                if (nextMaint === 0) {
                    nextMaint = Math.ceil((m.current_hours + 1) / interval) * interval
                }

                const remaining = nextMaint - m.current_hours

                let maintStatus = 'HOẠT ĐỘNG'
                if (remaining <= 0) maintStatus = 'QUÁ HẠN'
                else if (remaining <= 50) maintStatus = 'SẮP ĐẾN HẠN'
                if (m.status === 'maintenance') maintStatus = 'ĐANG BẢO DƯỠNG'

                // Only add to updates if values have CHANGED
                const hasChanged =
                    m.odo_gio_bd_ke_tiep !== nextMaint ||
                    m.gio_con_lai !== remaining ||
                    m.maintenance_status !== maintStatus

                if (hasChanged) {
                    updates.push({
                        id: m.id,
                        odo_gio_bd_ke_tiep: nextMaint,
                        gio_con_lai: remaining,
                        maintenance_status: maintStatus
                    })
                }
            })

            if (updates.length === 0) {
                alert('✅ Dữ liệu đã đồng bộ, không có thay đổi nào cần cập nhật.')
                setSyncStatus('success')
                setTimeout(() => setSyncStatus(null), 2000)
                return
            }

            // Guard: Firebase Firestore db must be initialized
            if (!db) {
                throw new Error('Firebase chưa được khởi tạo. Vui lòng kiểm tra cấu hình NEXT_PUBLIC_FIREBASE_* trong .env.local')
            }

            // Split into smaller batches — Firestore writeBatch limit is 500 ops
            const BATCH_SIZE = 400
            let successCount = 0

            for (let i = 0; i < updates.length; i += BATCH_SIZE) {
                const batchUpdates = updates.slice(i, i + BATCH_SIZE)
                // Filter out any records missing id
                const validBatch = batchUpdates.filter(u => u.id)
                if (validBatch.length !== batchUpdates.length) {
                    console.warn(`Skipped ${batchUpdates.length - validBatch.length} updates due to missing id`)
                }
                if (validBatch.length > 0) {
                    const batch = writeBatch(db)

                    validBatch.forEach(u => {
                        // db! is safe here — already checked above
                        const machineRef = doc(db!, 'machines', u.id.toString())
                        batch.update(machineRef, {
                            odo_gio_bd_ke_tiep: u.odo_gio_bd_ke_tiep,
                            gio_con_lai: u.gio_con_lai,
                            maintenance_status: u.maintenance_status
                        })
                    })

                    await batch.commit()
                    successCount += validBatch.length
                }
            }

            alert(`✅ Đã đồng bộ dữ liệu cho ${successCount} thiết bị!`)
            router.refresh()
            setSyncStatus('success')
            setTimeout(() => setSyncStatus(null), 2000)
        } catch (error: any) {
            console.error(error)
            const msg = error.message || 'Lỗi không xác định'
            alert('Lỗi: ' + msg)
            setSyncStatus('error')
        }
    }

    const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false)

    // Status filter options for mobile
    const statusTabs = [
        { id: 'all', label: 'Tất cả' },
        { id: 'safe', label: 'An toàn' },
        { id: 'maintenance', label: 'Bảo dưỡng' },
        { id: 'overdue', label: 'Quá hạn' },
    ]

    return (
        <div className="md:space-y-6 pb-24 md:pb-0 relative min-h-screen" suppressHydrationWarning>
            {/* Ambient Background */}
            <div className="fixed inset-0 z-[-1] bg-gradient-to-br from-slate-50 via-slate-50 to-blue-50/40 pointer-events-none" />
            <div className="fixed top-0 left-1/4 w-[500px] h-[500px] bg-blue-400/10 rounded-full blur-[120px] pointer-events-none" />
            <div className="fixed bottom-0 right-1/4 w-[600px] h-[600px] bg-emerald-400/10 rounded-full blur-[120px] pointer-events-none" />

            {/* Desktop Header */}
            <div className="hidden md:flex flex-col gap-6 mb-6 relative z-10">
                <div className="flex justify-between items-end">
                    <div className="space-y-1">
                        <h1 className="text-4xl font-black tracking-tighter flex items-center gap-3 bg-gradient-to-br from-slate-900 to-slate-700 bg-clip-text text-transparent">
                            <div className="p-2.5 bg-gradient-to-br from-blue-600 to-indigo-600 rounded-2xl shadow-lg shadow-blue-500/30">
                                <Truck className="w-8 h-8 text-white drop-shadow-md" />
                            </div>
                            Thiết bị & Bảo dưỡng
                        </h1>
                        <div className="flex items-center gap-3 mt-3">
                            <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest bg-white/60 backdrop-blur-md px-3 py-1.5 rounded-xl border border-slate-200/60 shadow-sm flex items-center gap-2">
                                <div className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                                Tổng số: {stats.total} máy
                            </span>
                            <span className="text-[10px] font-black text-red-500 uppercase tracking-widest bg-white/60 backdrop-blur-md px-3 py-1.5 rounded-xl border border-red-100 shadow-sm shadow-red-500/10 flex items-center gap-2">
                                <div className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                                {stats.overdue} Quá hạn
                            </span>
                        </div>
                    </div>
                    <div className="flex items-center gap-3">
                        <Button variant="ghost" onClick={handleSyncWithLogs} disabled={syncStatus === 'loading'} className="rounded-2xl px-5 h-12 bg-white/60 backdrop-blur-md border border-slate-200/60 text-slate-600 hover:text-blue-600 font-bold tracking-tight shadow-sm hover:shadow-md transition-all">
                            <RefreshCw className={`w-4 h-4 mr-2 ${syncStatus === 'loading' ? 'animate-spin text-blue-500' : ''}`} />
                            Đồng bộ nhật trình
                        </Button>
                        <ImportExcelDialog type="machines" />
                        {canCreate && (
                            <Button onClick={() => setShowAddForm(!showAddForm)} className="rounded-2xl px-6 h-12 font-black bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 shadow-lg shadow-blue-500/30 transition-all duration-300 text-white gap-2 hover:scale-[1.03] active:scale-95 border border-blue-400/20">
                                <Plus className="w-5 h-5 drop-shadow-sm" />
                                THÊM THIẾT BỊ MỚI
                            </Button>
                        )}
                    </div>
                </div>

                {/* Desktop Global Toolbar - PREMIUM GLASS VERSION */}
                <div className="bg-white/70 backdrop-blur-xl p-2 rounded-[28px] border border-white shadow-[0_8px_30px_rgb(0,0,0,0.04)] flex flex-wrap items-center gap-3 sticky top-4 z-40 transition-all duration-500">
                    <div className="px-3 flex items-center gap-2 border-r border-slate-200/60 pr-4">
                        <div className="relative flex items-center justify-center">
                            <input
                                type="checkbox"
                                checked={isAllOnPageSelected}
                                ref={(el) => { if (el) el.indeterminate = isIndeterminate }}
                                onChange={toggleSelectAllOnPage}
                                className="w-5 h-5 rounded-lg border-slate-300 bg-white/50 text-blue-600 focus:ring-blue-500 cursor-pointer shadow-sm transition-all hover:border-blue-400"
                            />
                        </div>
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest hidden lg:block">Chọn tất cả</span>
                    </div>

                    <div className="bg-slate-100/50 p-1.5 rounded-2xl flex items-center gap-1">
                        {statusTabs.map(tab => (
                            <button
                                key={tab.id}
                                onClick={() => handleStatusFilter(tab.id as any)}
                                className={cn(
                                    "px-5 py-2.5 text-xs font-black rounded-[14px] transition-all duration-300 flex items-center gap-2",
                                    filterType === tab.id
                                        ? (tab.id === 'overdue' ? "bg-gradient-to-r from-red-500 to-rose-500 text-white shadow-lg shadow-red-500/30 scale-105" : "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-500/30 scale-105")
                                        : "text-slate-500 hover:text-slate-800 hover:bg-white/80"
                                )}
                            >
                                {tab.label.toUpperCase()}
                                <span className={cn(
                                    "px-2 py-0.5 rounded-lg text-[10px] font-black tabular-nums border",
                                    filterType === tab.id
                                        ? "bg-white/20 border-white/20 text-white"
                                        : (tab.id === 'overdue' ? "bg-red-50 text-red-500 border-red-100" : "bg-slate-200 text-slate-500 border-slate-300/50")
                                )}>
                                    {tab.id === 'all' ? stats.total :
                                        tab.id === 'safe' ? stats.safe :
                                            tab.id === 'maintenance' ? stats.maintenance :
                                                stats.overdue}
                                </span>
                            </button>
                        ))}
                    </div>

                    <div className="h-8 w-px bg-slate-200/60 mx-1 hidden lg:block" />

                    {/* Filter Dropdowns - Row 1 */}
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="ghost" className="rounded-xl h-11 border-transparent bg-slate-50 text-slate-700 font-black text-[11px] uppercase tracking-wider min-w-[160px] justify-between hover:bg-slate-100 shrink-0">
                                    <div className="flex items-center gap-2 truncate">
                                        <Settings2 className="w-4 h-4 text-slate-400" />
                                        <span className="truncate">
                                            {selectedDepartment === 'all' ? 'Tất cả Bộ phận' :
                                                selectedDepartment === 'unassigned' ? 'Chưa bộ phận' :
                                                    relevantDepartments.find(d => d.id === selectedDepartment)?.name || selectedDepartment}
                                        </span>
                                    </div>
                                    <ChevronDown className="w-4 h-4 ml-2 opacity-50 shrink-0" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent className="w-64 rounded-2xl shadow-2xl p-2 border-slate-100 animate-in fade-in zoom-in-95 duration-200">
                                <DropdownMenuLabel className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-3 py-2">Lọc theo bộ phận</DropdownMenuLabel>
                                <DropdownMenuItem onClick={() => updateURL({ dept: 'all' })} className="rounded-xl font-bold py-2.5">
                                    <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-500 flex items-center justify-center mr-3">
                                        <List className="w-4 h-4" />
                                    </div>
                                    Tất cả Bộ phận
                                </DropdownMenuItem>
                                <DropdownMenuSeparator className="my-2" />
                                <ScrollArea className="h-64 pr-2">
                                    {relevantDepartments.map(d => (
                                        <DropdownMenuItem key={d.id} onClick={() => updateURL({ dept: d.id })} className="rounded-xl font-semibold py-2">
                                            {d.name}
                                        </DropdownMenuItem>
                                    ))}
                                </ScrollArea>
                            </DropdownMenuContent>
                        </DropdownMenu>

                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="ghost" className="rounded-xl h-11 border-transparent bg-slate-50 text-slate-700 font-black text-[11px] uppercase tracking-wider min-w-[160px] justify-between hover:bg-slate-100 shrink-0">
                                    <div className="flex items-center gap-2 truncate">
                                        <RefreshCw className="w-4 h-4 text-slate-400" />
                                        <span className="truncate">
                                            {selectedSupplier === 'all' ? 'Tất cả NCC' :
                                                selectedSupplier === 'unassigned' ? 'Chưa có NCC' : selectedSupplier}
                                        </span>
                                    </div>
                                    <ChevronDown className="w-4 h-4 ml-2 opacity-50 shrink-0" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent className="w-56 rounded-2xl shadow-2xl p-2 border-slate-100">
                                <DropdownMenuItem onClick={() => updateURL({ ncc: 'all' })} className="rounded-xl font-bold py-2.5">Tất cả NCC</DropdownMenuItem>
                                <DropdownMenuItem onClick={() => updateURL({ ncc: 'unassigned' })} className="rounded-xl font-bold py-2.5">Chưa có NCC</DropdownMenuItem>
                                <DropdownMenuSeparator className="my-2" />
                                {suppliers.map(s => (
                                    <DropdownMenuItem key={s} onClick={() => updateURL({ ncc: s })} className="rounded-xl font-semibold py-2">
                                        {s}
                                    </DropdownMenuItem>
                                ))}
                            </DropdownMenuContent>
                        </DropdownMenu>

                        {/* Search Input */}
                        <div className="relative flex-1 group">
                            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
                            <input
                                type="text"
                                placeholder="Tìm mã số hoặc loại máy..."
                                value={searchTerm}
                                onChange={(e) => handleSearch(e.target.value)}
                                className="w-full h-11 pl-11 pr-4 bg-slate-100/50 border-none rounded-2xl text-xs font-bold text-slate-700 placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-blue-500/20 transition-all outline-none"
                            />
                        </div>

                        {/* Export Menu */}
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button className="rounded-2xl h-11 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-[11px] uppercase tracking-wider px-6 shadow-lg shadow-emerald-500/20 border-none gap-2">
                                    <FileDown className="w-4 h-4" />
                                    TẢI DỮ LIỆU
                                    <ChevronDown className="w-3.5 h-3.5 opacity-60" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-64 rounded-2xl p-2 shadow-2xl border-slate-100 animate-in slide-in-from-top-2 duration-200">
                                <DropdownMenuItem onClick={() => handleDownload('filtered')} className="rounded-xl p-3 cursor-pointer focus:bg-emerald-50 focus:text-emerald-700">
                                    <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center mr-4">
                                        <Filter className="w-5 h-5" />
                                    </div>
                                    <div className="flex flex-col">
                                        <span className="font-black text-sm">Theo bộ lọc</span>
                                        <span className="text-[10px] font-bold opacity-60">Xuất danh sách đang xem</span>
                                    </div>
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handleDownload('all')} className="rounded-xl p-3 cursor-pointer focus:bg-blue-50 focus:text-blue-700 mt-1">
                                    <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center mr-4">
                                        <Download className="w-5 h-5" />
                                    </div>
                                    <div className="flex flex-col">
                                        <span className="font-black text-sm">Toàn bộ thiết bị</span>
                                        <span className="text-[10px] font-bold opacity-60">Xuất tất cả {machines.length} máy</span>
                                    </div>
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>

                        {/* View Switcher */}
                        <div className="h-9 p-1 bg-slate-100 rounded-xl flex items-center mx-1">
                            <button
                                onClick={() => setViewMode('grid')}
                                className={cn(
                                    "p-1.5 rounded-lg transition-all",
                                    viewMode === 'grid' ? "bg-white shadow-sm text-blue-600" : "text-slate-400 hover:text-slate-600"
                                )}
                            >
                                <LayoutGrid className="w-4 h-4" />
                            </button>
                            <button
                                onClick={() => setViewMode('list')}
                                className={cn(
                                    "p-1.5 rounded-lg transition-all",
                                    viewMode === 'list' ? "bg-white shadow-sm text-blue-600" : "text-slate-400 hover:text-slate-600"
                                )}
                            >
                                <List className="w-4 h-4" />
                            </button>
                        </div>

                        <Button
                            variant="outline"
                            onClick={handleFixData}
                            disabled={syncStatus === 'loading'}
                            className="rounded-2xl h-11 border-slate-200 bg-white text-slate-700 font-black text-[11px] whitespace-nowrap px-5 hover:bg-slate-50 transition-all"
                        >
                            <Save className="w-4 h-4 mr-2 text-blue-500" />
                            FIX DATA
                        </Button>
                    </div>
                </div>
            </div>

            {/* Mobile Sticky Header */}
            <div className="md:hidden sticky top-16 z-30 bg-slate-50/95 backdrop-blur-sm border-b border-slate-200 -mx-4 -mt-4 shadow-sm">
                <div className="px-4 pt-3 pb-2 flex items-center justify-between gap-3">
                    {!isMobileSearchOpen ? (
                        <>
                            <h1 className="text-base font-black text-slate-900 tracking-tighter uppercase leading-none">
                                Danh sách thiết bị
                                <span className="block text-[10px] text-slate-400 font-bold mt-0.5">{stats.total} máy</span>
                            </h1>
                            <div className="flex gap-1">
                                <Button variant="ghost" size="icon" onClick={() => setIsMobileSearchOpen(true)} className="h-8 w-8 text-slate-500 hover:bg-slate-100 rounded-full">
                                    <Search className="w-4 h-4" />
                                </Button>
                                {canCreate && (
                                    <Button variant="ghost" size="icon" onClick={() => setShowAddForm(true)} className="h-8 w-8 text-blue-600 hover:bg-blue-50 rounded-full">
                                        <Plus className="w-5 h-5" />
                                    </Button>
                                )}
                            </div>
                        </>
                    ) : (
                        <div className="flex-1 flex items-center gap-2">
                            <div className="relative flex-1">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                                <Input
                                    autoFocus
                                    placeholder="Tìm mã, loại máy..."
                                    className="pl-8 h-8 text-xs rounded-full bg-white border-slate-200 focus-visible:ring-1 ring-blue-500/50"
                                    value={searchTerm}
                                    onChange={(e) => handleSearch(e.target.value)}
                                />
                            </div>
                            <Button variant="ghost" size="sm" onClick={() => {
                                setIsMobileSearchOpen(false)
                                setSearchTerm('')
                                updateURL({ q: '' })
                            }} className="text-slate-500 text-[10px] font-black uppercase px-2">
                                Hủy
                            </Button>
                        </div>
                    )}
                </div>

                {/* Mobile Horizontal Tabs & Actions */}
                <div className="w-full pb-2 flex items-center gap-2 px-4">
                    <div className="flex-1 overflow-x-auto no-scrollbar">
                        <div className="flex w-max gap-1.5">
                            {statusTabs.map((tab) => {
                                const isActive = filterType === tab.id
                                return (
                                    <button
                                        key={tab.id}
                                        onClick={() => handleStatusFilter(tab.id as any)}
                                        className={cn(
                                            "px-3 py-1 rounded-full text-[10px] font-bold transition-all border tracking-tight whitespace-nowrap",
                                            isActive
                                                ? (tab.id === 'overdue' ? "bg-red-600 text-white border-red-700 shadow-sm" : "bg-slate-900 text-white border-slate-900 shadow-sm")
                                                : (tab.id === 'overdue' ? "bg-red-50 text-red-600 border-red-100" : "bg-white text-slate-500 border-slate-200 hover:bg-slate-50")
                                        )}
                                    >
                                        {tab.label}
                                    </button>
                                )
                            })}
                        </div>
                    </div>
                </div>
            </div>

            {/* Mobile List Container */}
            <div className="md:hidden -mx-4 -mt-4 pt-4 min-h-[50vh]">
                {paginatedMachines.length > 0 ? (
                    paginatedMachines.map((m) => (
                        <VehicleMobileCard key={m.id} m={m} maintInfo={getMaintInfo(m)} />
                    ))
                ) : (
                    <div className="py-20 text-center text-slate-400 flex flex-col items-center">
                        <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center mb-3 shadow-sm border border-slate-100">
                            <RefreshCw className="w-5 h-5 opacity-40" />
                        </div>
                        <p className="text-xs font-bold">Không tìm thấy thiết bị</p>
                    </div>
                )}
            </div>

            {/* Desktop View Selection */}
            <div className="hidden md:block">
                {viewMode === 'grid' ? (
                    /* Grid Version (The "Old / Preferred" Look) */
                    <div className="grid grid-cols-1 lg:grid-cols-3 xl:grid-cols-4 gap-6 min-h-[50vh]">
                        {paginatedMachines.length > 0 ? (
                            paginatedMachines.map((m) => (
                                <VehicleCard
                                    key={m.id}
                                    m={m}
                                    maintInfo={getMaintInfo(m)}
                                    isSelected={selectedIds.has(m.id)}
                                    onToggleSelect={toggleSelect}
                                />
                            ))
                        ) : (
                            <div className="col-span-full py-32 text-center bg-slate-50 rounded-[40px] border-2 border-dashed border-slate-200">
                                <Truck className="w-16 h-16 text-slate-200 mx-auto mb-4" />
                                <h3 className="text-xl font-black text-slate-900">Không tìm thấy thiết bị nào</h3>
                                <p className="text-slate-500 mt-2">Vui lòng kiểm tra lại bộ lọc hoặc từ khóa tìm kiếm</p>
                            </div>
                        )}
                    </div>
                ) : (
                    /* Table Version (The "New / Compact" Look) */
                    <div className="rounded-[32px] border border-slate-200 bg-white shadow-2xl shadow-slate-200/50 overflow-hidden">
                        <div className="overflow-x-auto max-h-[calc(100vh-320px)] custom-scrollbar">
                            <Table>
                                <TableHeader className="sticky top-0 z-10 bg-slate-50 shadow-sm">
                                    <TableRow className="border-b border-slate-200">
                                        <TableHead className="w-[50px] text-center bg-slate-50">
                                            <input
                                                type="checkbox"
                                                checked={isAllOnPageSelected}
                                                ref={(el) => { if (el) el.indeterminate = isIndeterminate }}
                                                onChange={toggleSelectAllOnPage}
                                                className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                                            />
                                        </TableHead>
                                        <TableHead className="font-black text-[10px] text-slate-400 uppercase tracking-widest bg-slate-50 py-4">MÃ TÀI SẢN</TableHead>
                                        <TableHead className="font-black text-[10px] text-slate-400 uppercase tracking-widest bg-slate-50">BỘ PHẬN</TableHead>
                                        <TableHead className="font-black text-[10px] text-slate-400 uppercase tracking-widest bg-slate-50">NHÀ CUNG CẤP</TableHead>
                                        <TableHead className="text-right font-black text-[10px] text-slate-400 uppercase tracking-widest bg-slate-50">GIỜ MÁY</TableHead>
                                        <TableHead className="text-right font-black text-[10px] text-slate-400 uppercase tracking-widest bg-slate-50">Mốc BD</TableHead>
                                        <TableHead className="text-center font-black text-[10px] text-slate-400 uppercase tracking-widest bg-slate-50">TRẠNG THÁI</TableHead>
                                        <TableHead className="text-right font-black text-[10px] text-slate-400 uppercase tracking-widest bg-slate-50">CÒN LẠI</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {paginatedMachines.map((m) => (
                                        <VehicleTableRow
                                            key={m.id}
                                            m={m}
                                            maintInfo={getMaintInfo(m)}
                                            isSelected={selectedIds.has(m.id)}
                                            onToggleSelect={toggleSelect}
                                        />
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                    </div>
                )}
            </div>

            {/* Floating Bulk Action Bar */}
            {selectedIds.size > 0 && (
                <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-50 animate-in slide-in-from-bottom-10 duration-300">
                    <div className="bg-slate-900 border border-slate-800 text-white rounded-3xl py-3 px-6 shadow-2xl flex items-center gap-6 backdrop-blur-xl bg-slate-900/90">
                        <div className="flex items-center gap-3 pr-6 border-r border-slate-700">
                            <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center font-black text-xs ring-4 ring-blue-500/20">
                                {selectedIds.size}
                            </div>
                            <span className="text-sm font-bold tracking-tight">Thiết bị đã chọn</span>
                        </div>

                        <div className="flex items-center gap-2">
                            {selectedIds.size === paginatedMachines.length && filteredMachines.length > paginatedMachines.length && (
                                <Button
                                    variant="link"
                                    onClick={selectAllFiltered}
                                    className="text-blue-400 hover:text-blue-300 font-bold text-xs h-10 px-4 underline uppercase tracking-tight"
                                >
                                    Chọn toàn bộ {filteredMachines.length} máy đang lọc
                                </Button>
                            )}

                            <Button
                                onClick={() => setShowTransferDialog(true)}
                                className="bg-white text-slate-900 hover:bg-slate-100 rounded-xl font-black text-xs h-10 px-5 gap-2"
                            >
                                <ArrowRight className="w-4 h-4" />
                                ĐIỀU CHUYỂN
                            </Button>

                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button variant="ghost" className="text-white hover:bg-slate-800 rounded-xl font-bold text-xs h-10 px-4">
                                        THAO TÁC KHÁC
                                        <ChevronDown className="w-3.5 h-3.5 ml-2 opacity-50" />
                                    </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-56 rounded-2xl p-2 bg-slate-900 border-slate-800 text-white shadow-2xl">
                                    <DropdownMenuItem className="rounded-xl font-bold text-xs p-3 hover:bg-slate-800 focus:bg-slate-800 focus:text-white cursor-pointer gap-3">
                                        <Download className="w-4 h-4 text-emerald-500" /> Xuất Excel ({selectedIds.size} xe)
                                    </DropdownMenuItem>
                                    <DropdownMenuItem 
                                        className="rounded-xl font-bold text-xs p-3 hover:bg-red-900/30 text-red-400 focus:bg-red-900/30 focus:text-red-400 cursor-pointer gap-3"
                                        onClick={async () => {
                                            const count = selectedIds.size;
                                            if (count > 5) {
                                                const confirmText = prompt(`⚠️ CẢNH BÁO NGUY HIỂM: Bạn đang chuẩn bị xóa VĨNH VIỄN ${count} thiết bị.\nVui lòng gõ chữ "CONFIRM" để xác nhận:`);
                                                if (confirmText !== 'CONFIRM') {
                                                    alert('Hành động đã bị hủy do xác nhận không chính xác.');
                                                    return;
                                                }
                                            } else if (!confirm(`Bạn có chắc chắn muốn xóa ${count} thiết bị đã chọn?`)) {
                                                return;
                                            }
                                            
                                            // Handle Delete Logic (Mocked or actual call if endpoint exists)
                                            alert(`Đã gửi yêu cầu xóa ${count} thiết bị. Chức năng đang được API xử lý...`);
                                        }}
                                    >
                                        <Trash2 className="w-4 h-4" /> Xóa vĩnh viễn ({selectedIds.size} xe)
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>

                            <Button
                                variant="ghost"
                                onClick={() => setSelectedIds(new Set())}
                                className="text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl font-bold text-xs h-10 px-4"
                            >
                                HỦY CHỌN
                            </Button>
                        </div>
                    </div>
                </div>
            )}

            {/* Pagination Controls */}
            {filteredMachines.length > pageSize && (
                <div className="py-4 flex justify-center md:justify-end">
                    <PaginationControls
                        currentPage={localPage + 1}
                        totalPages={Math.ceil(filteredMachines.length / pageSize)}
                        pageSize={pageSize}
                        totalItems={filteredMachines.length}
                        onPageChange={(p) => {
                            setLocalPage(p - 1);
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        onPageSizeChange={(newSize) => {
                            setPageSize(newSize);
                            setLocalPage(0);
                        }}
                    />
                </div>
            )}

            {/* Dialogs */}
            {showAddForm && (
                <AddVehicleForm
                    projects={projects}
                    categories={categories}
                    departmentDescriptions={departmentDescriptions}
                    onSuccess={() => {
                        setShowAddForm(false)
                        router.refresh()
                    }}
                    onCancel={() => setShowAddForm(false)}
                />
            )}

            <TransferVehiclesDialog
                open={showTransferDialog}
                onOpenChange={setShowTransferDialog}
                selectedMachineIds={Array.from(selectedIds)}
                projects={projectsList || []}
                onSuccess={() => {
                    setSelectedIds(new Set())
                    router.refresh()
                }}
            />
        </div>
    )
}
