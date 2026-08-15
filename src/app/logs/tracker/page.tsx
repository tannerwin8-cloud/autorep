import { WeeklyLogTracker } from "@/components/logs/WeeklyLogTracker"
import Link from "next/link"
import { ArrowLeft, LayoutDashboard } from "lucide-react"

export default function TrackerPage() {
    return (
        <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div className="space-y-2">
                    <Link href="/logs" className="flex items-center gap-2 text-xs font-black text-slate-400 uppercase tracking-widest hover:text-blue-600 transition-colors">
                        <ArrowLeft className="w-3 h-3" /> Trở về Nhật trình
                    </Link>
                    <div className="flex items-center gap-4">
                        <div className="h-12 w-12 rounded-2xl bg-slate-900 flex items-center justify-center text-white shadow-xl shadow-slate-200">
                            <LayoutDashboard className="w-6 h-6" />
                        </div>
                        <div>
                            <h1 className="text-3xl font-black text-slate-900 tracking-tighter uppercase leading-none">Theo dõi cập nhật</h1>
                            <p className="text-sm text-slate-500 font-bold mt-1">Rà soát thiết bị chưa cập nhật số giờ trong 7 ngày gần nhất.</p>
                        </div>
                    </div>
                </div>
            </div>
            
            <WeeklyLogTracker />
        </div>
    )
}
