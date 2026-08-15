"use client"

import { useState } from "react"
import Link from "next/link"
import { Building2, BarChart, Calendar, Database, Settings as SettingsIcon, AlertTriangle, BookOpen, GraduationCap, Wrench, ClipboardList, PenTool, FilePlus } from "lucide-react"
import { cn } from "@/lib/utils"

interface Project {
    id: string
    name: string
}

export function ProjectFilter({ projects }: { projects: Project[] }) {
    const [selectedProject, setSelectedProject] = useState('all')

    return (
        <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-blue-200" />
            <select
                value={selectedProject}
                onChange={(e) => setSelectedProject(e.target.value)}
                className="bg-white/20 backdrop-blur-sm border border-white/30 text-white rounded-lg px-3 py-1.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-white/50 cursor-pointer"
            >
                <option value="all" className="text-gray-900">Tất cả dự án</option>
                {projects.map((p) => (
                    <option key={p.id} value={p.id} className="text-gray-900">
                        {p.name || `Dự án ${p.id}`}
                    </option>
                ))}
            </select>
        </div>
    )
}

interface QuickAction {
    title: string
    iconName: 'BarChart' | 'Calendar' | 'Database' | 'Settings' | 'AlertTriangle' | 'BookOpen' | 'GraduationCap' | 'Wrench' | 'ClipboardList' | 'FilePlus'
    href: string
    color: string
}

const iconMap = {
    BarChart: BarChart,
    Calendar: Calendar,
    Database: Database,
    Settings: SettingsIcon,
    AlertTriangle: AlertTriangle,
    BookOpen: BookOpen,
    GraduationCap: GraduationCap,
    Wrench: Wrench,
    ClipboardList: ClipboardList,
    FilePlus: FilePlus
}

export function QuickActionsGrid({ actions }: { actions: QuickAction[] }) {
    return (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {actions.map((action, idx) => {
                const Icon = iconMap[action.iconName] || Database
                return (
                    <Link
                        key={idx}
                        href={action.href}
                        prefetch={false}
                        className="group relative bg-white p-6 rounded-[2rem] border border-slate-100 shadow-lg shadow-slate-200/50 hover:shadow-blue-200/50 hover:-translate-y-1 transition-all active:scale-95 flex flex-col items-center text-center gap-4 overflow-hidden"
                    >
                        {/* Hover Background Accent */}
                        <div className="absolute inset-0 bg-gradient-to-br from-blue-50/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>

                        <div className={cn(
                            "p-4 rounded-2xl transition-all duration-300 relative z-10",
                            "bg-slate-50 group-hover:scale-110",
                            action.color?.replace('text-', 'bg-').replace('600', '100').replace('500', '100') || "bg-slate-100"
                        )}>
                            <Icon className={`w-8 h-8 ${action.color || "text-slate-600"}`} />
                        </div>
                        <span className="font-bold text-sm text-slate-800 relative z-10 group-hover:text-blue-700 transition-colors uppercase tracking-tight">{action.title}</span>
                    </Link>
                )
            })}
        </div>
    )
}
