"use client"

import { useEffect, useState } from "react"
import { Check, Folder, Loader2, LayoutGrid, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select"
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover"
import { checkIsSuperAdmin } from "@/constants/roleDefinitions"
import { useProjectContext } from "@/contexts/ProjectContext"
import { getProjectsAction } from "@/app/actions/settingsActions"

interface Project {
    id: number | string
    name: string
    parent_id?: number | null
}

export function ProjectSelector() {
    const { currentProjectId, isGroupView, setCurrentProjectId } = useProjectContext()
    const [projects, setProjects] = useState<Project[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [isAdmin, setIsAdmin] = useState(false)
    const [quickOpen, setQuickOpen] = useState(false)

    useEffect(() => {
        let isMounted = true

        const fetchProjects = async () => {
            try {
                setLoading(true)
                setError(null)

                const result = await getProjectsAction()
                
                if (!result.success || !result.data) {
                    throw new Error(result.error || 'Failed to load projects')
                }

                const data = result.data

                if (isMounted && data) {
                    const userStr = localStorage.getItem('vincons_user');
                    const user = userStr ? JSON.parse(userStr) : null;
                    const isSuper = checkIsSuperAdmin(user?.role, user?.username);
                    setIsAdmin(isSuper);

                    setProjects(data);

                    // Auto-select logic if current selection is invalid
                    if (data.length > 0) {
                        const saved = localStorage.getItem('vincons_current_project');
                        const cleanSaved = saved ? saved.replace('-group', '') : null;
                        const isValid = saved && (saved === 'all' ? isSuper : data.some(p => p.id.toString() === cleanSaved));

                        if (!isValid) {
                            const coLoaProject = data.find(p => p.name.includes('Cổ Loa'));
                            if (coLoaProject) {
                                setCurrentProjectId(coLoaProject.id.toString());
                            } else {
                                const defaultProj = isSuper ? 'all' : data[0].id.toString();
                                setCurrentProjectId(defaultProj);
                            }
                        }
                    }
                }
            } catch (err: any) {
                console.error('ProjectSelector: Error fetching projects:', err)
                if (isMounted) {
                    setError(err.message || 'Failed to load projects')
                }
            } finally {
                if (isMounted) {
                    setLoading(false)
                }
            }
        }

        fetchProjects()
        return () => { isMounted = false }
    }, [setCurrentProjectId])

    const handleSelect = (value: string) => {
        setCurrentProjectId(value)
        setQuickOpen(false)
    }

    const currentProjectObj = projects.find(p => p.id.toString() === currentProjectId)
    const activeRootId = currentProjectObj?.parent_id ? currentProjectObj.parent_id.toString() : (currentProjectId || 'all')

    const getSelectedLabel = () => {
        if (loading) return "Đang tải..."
        if (activeRootId === "all") return "Tất cả dự án"
        const project = projects.find(p => p.id.toString() === activeRootId)
        return project?.name || "Chọn dự án"
    }

    // Short name for quick grid display (trim long names)
    const shortName = (name: string) => {
        if (name.length <= 14) return name
        // Try to get project code part (e.g. "HN-Cổ Loa" from "Vinalpha HN-Cổ Loa")
        const parts = name.split(/[-–—]/)
        if (parts.length > 1) return parts.slice(-1)[0].trim().slice(0, 14)
        return name.slice(0, 14) + '…'
    }

    if (error) {
        return (
            <div className="flex items-center gap-2 px-3 py-1 bg-red-50 text-red-600 rounded-md text-sm">
                <span>Lỗi tải dự án</span>
            </div>
        )
    }

    return (
        <div className="flex items-center gap-1.5">
            {/* Main project dropdown */}
            <Select value={activeRootId} onValueChange={handleSelect} disabled={loading}>
                <SelectTrigger className="w-full h-9 bg-blue-600 text-white border-blue-500 hover:bg-blue-700/90 focus:ring-blue-500 transition-colors disabled:opacity-70">
                    <div className="flex items-center gap-2 truncate">
                        {loading ? (
                            <Loader2 className="w-4 h-4 text-blue-200 animate-spin" />
                        ) : (
                            <Folder className="w-4 h-4 text-blue-200" />
                        )}
                        <span className="font-medium truncate">
                            {getSelectedLabel()}
                        </span>
                    </div>
                </SelectTrigger>
                <SelectContent>
                    {isAdmin && (
                        <SelectItem value="all" className="font-semibold text-blue-600">
                            <div className="flex items-center gap-2">
                                <Folder className="w-4 h-4" />
                                Tất cả dự án
                            </div>
                        </SelectItem>
                    )}
                    {projects.map((p) => (
                        <SelectItem key={p.id} value={p.id.toString()}>
                            {p.name}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>

            {/* Quick project picker popover */}
            <Popover open={quickOpen} onOpenChange={setQuickOpen}>
                <PopoverTrigger asChild>
                    <Button
                        size="icon"
                        variant="ghost"
                        className="h-9 w-9 bg-blue-700 hover:bg-blue-800 text-white border border-blue-500 rounded-lg flex-shrink-0"
                        title="Chọn dự án nhanh"
                    >
                        <LayoutGrid className="w-4 h-4" />
                    </Button>
                </PopoverTrigger>
                <PopoverContent
                    align="end"
                    className="w-72 p-3 shadow-2xl border border-slate-200 rounded-2xl"
                >
                    <div className="flex items-center justify-between mb-2.5">
                        <p className="text-xs font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
                            <LayoutGrid className="w-3.5 h-3.5 text-blue-500" />
                            Chọn dự án nhanh
                        </p>
                        <button onClick={() => setQuickOpen(false)} className="text-slate-400 hover:text-slate-600">
                            <X className="w-3.5 h-3.5" />
                        </button>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5 max-h-64 overflow-y-auto pr-0.5">
                        {isAdmin && (
                            <button
                                onClick={() => handleSelect(`${activeRootId}-group`)}
                                className={`flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-left text-xs font-medium transition-all border col-span-2
                                    ${isGroupView && currentProjectId === activeRootId
                                        ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-blue-50 hover:border-blue-300 hover:text-blue-700'
                                    }`}
                            >
                                <Folder className="w-3.5 h-3.5 flex-shrink-0" />
                                <span>Tất cả dự án được gán</span>
                                {isGroupView && currentProjectId === activeRootId && <Check className="w-3.5 h-3.5 ml-auto flex-shrink-0" />}
                            </button>
                        )}

                        {projects.filter(p => {
                            if (activeRootId === 'all') return !!p.parent_id;
                            return p.parent_id?.toString() === activeRootId || p.id.toString() === activeRootId;
                        }).sort((a, b) => {
                            if (a.id.toString() === activeRootId) return -1;
                            if (b.id.toString() === activeRootId) return 1;
                            return a.name.localeCompare(b.name);
                        }).map((p) => {
                            const isActive = !isGroupView && currentProjectId === p.id.toString()
                            return (
                                <button
                                    key={p.id}
                                    onClick={() => handleSelect(p.id.toString())}
                                    className={`relative flex items-start gap-1.5 px-2.5 py-2 rounded-lg text-left text-xs font-medium transition-all border group
                                        ${isActive
                                            ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-blue-50 hover:border-blue-300 hover:text-blue-700'
                                        }`}
                                    title={p.name}
                                >
                                    <Folder className={`w-3.5 h-3.5 flex-shrink-0 mt-0.5 ${isActive ? 'text-blue-200' : 'text-slate-400 group-hover:text-blue-500'}`} />
                                    <span className="leading-tight line-clamp-2">{shortName(p.name)}</span>
                                    {isActive && <Check className="w-3 h-3 absolute top-1.5 right-1.5 flex-shrink-0" />}
                                </button>
                            )
                        })}
                    </div>

                    {loading && (
                        <div className="flex items-center justify-center py-6 text-slate-400">
                            <Loader2 className="w-5 h-5 animate-spin mr-2" />
                            <span className="text-xs">Đang tải...</span>
                        </div>
                    )}
                </PopoverContent>
            </Popover>
        </div>
    )
}
