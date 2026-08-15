"use client"

import { ChevronLeft, LayoutGrid, RotateCcw, ShieldCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useRouter } from "next/navigation"
import { useProjectStore } from "@/store/useProjectStore"

export function HealthHeader() {
    const router = useRouter()
    const { selectedProject } = useProjectStore()

    const getProjectNameText = () => {
        if (!selectedProject || selectedProject === 'all') return 'TẤT CẢ DỰ ÁN'
        if (selectedProject === '4') return 'DỰ ÁN HN- CỔ LOA'
        return `DỰ ÁN ${selectedProject}`
    }

    return (
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-8 animate-in fade-in slide-in-from-top-4 duration-500">
            <div className="flex items-center gap-6">
                <Button 
                    variant="outline" 
                    size="icon" 
                    onClick={() => router.back()}
                    className="rounded-full w-14 h-14 border-slate-200 bg-white hover:bg-slate-50 shadow-xl shrink-0"
                >
                    <ChevronLeft className="w-8 h-8 text-slate-600" />
                </Button>
                <div>
                    <div className="flex items-center gap-3 mb-2">
                        <div className="bg-indigo-600 p-1.5 rounded-lg shadow-lg">
                            <ShieldCheck className="w-6 h-6 text-white" />
                        </div>
                        <h1 className="text-4xl font-black text-slate-900 tracking-tighter uppercase italic">Engineering Hub</h1>
                    </div>
                    <p className="text-sm text-slate-400 font-black uppercase tracking-[0.25em] text-[10px] flex items-center gap-2 px-1">
                        Giám sát Độ tin cậy Thiết bị <span className="text-slate-200">/</span> {getProjectNameText()}
                    </p>
                </div>
            </div>

            <div className="flex items-center gap-3">
                <Button variant="ghost" size="sm" className="h-12 rounded-2xl font-black text-slate-500 hover:bg-white hover:shadow-sm flex items-center gap-2 group">
                    <RotateCcw className="w-5 h-5 group-hover:rotate-180 transition-all duration-500" /> Làm mới
                </Button>
                <Button size="sm" className="h-12 rounded-2xl font-black text-white bg-slate-900 hover:bg-black shadow-2xl px-8 flex items-center gap-2">
                    <LayoutGrid className="w-5 h-5" /> Ma trận chẩn đoán
                </Button>
            </div>
        </div>
    )
}
