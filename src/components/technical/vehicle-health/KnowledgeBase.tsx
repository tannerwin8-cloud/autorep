"use client"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Users, Info, ArrowUpRight, MessageSquareCode } from "lucide-react"

export function KnowledgeBase() {
    return (
        <div className="p-10 bg-white border border-slate-100 rounded-[56px] space-y-8 shadow-[0_30px_60px_-10px_rgba(0,0,0,0.03)] transition-all hover:shadow-[0_45px_100px_-20px_rgba(0,0,0,0.08)] hover:scale-[1.01] duration-700 group relative overflow-hidden group/card">
            {/* Soft Background Accent */}
            <div className="absolute bottom-0 left-0 w-64 h-64 bg-slate-50 rounded-full blur-[100px] -ml-32 -mb-32 z-0 opacity-40 group-hover/card:bg-indigo-50 transition-colors" />

            <div className="flex items-center justify-between relative z-10">
                <div className="flex items-center gap-5">
                    <div className="w-16 h-16 bg-slate-50 rounded-[28px] flex items-center justify-center border border-slate-100 group-hover/card:bg-indigo-600 group-hover/card:text-white transition-all duration-700 shadow-sm">
                        <Users className="w-8 h-8" />
                    </div>
                    <div>
                        <h5 className="font-black text-2xl tracking-tighter uppercase italic text-slate-800">Cộng đồng thợ (KMS)</h5>
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1">Knowledge Management System</p>
                    </div>
                </div>
                <Badge className="bg-indigo-500/10 text-indigo-600 border-none px-4 py-1.5 h-auto font-black text-[10px] uppercase tracking-widest animate-in fade-in zoom-in duration-1000">KMS Hub / Vincons</Badge>
            </div>

            <div className="space-y-5 relative z-10">
                <div className="p-6 bg-slate-50/50 rounded-[32px] border border-slate-100/50 hover:bg-white transition-all duration-500 hover:shadow-xl group/item">
                    <div className="flex items-center gap-3 mb-3">
                        <div className="w-2.5 h-2.5 rounded-full bg-indigo-500" />
                        <span className="text-[10px] font-black text-indigo-600 uppercase">Thợ Sơn • 1h trước</span>
                    </div>
                    <p className="text-sm text-slate-600 font-bold italic leading-relaxed group-hover/item:text-slate-900 transition-colors">
                        "Máy 4C0020: Đã vệ sinh giắc cắm hộp đen, không thay đồ. Đề xuất bác thợ ca sau kiểm tra dây điện sườn nếu còn lỗi giật."
                    </p>
                </div>

                <div className="p-6 bg-slate-50/50 rounded-[32px] border border-slate-100/50 hover:bg-white transition-all duration-500 hover:shadow-xl group/item">
                    <div className="flex items-center gap-3 mb-3">
                        <div className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                        <span className="text-[10px] font-black text-emerald-600 uppercase">Tài xế Hùng • 23/03</span>
                    </div>
                    <p className="text-sm text-slate-600 font-bold italic leading-relaxed group-hover/item:text-slate-900 transition-colors">
                        "Phản hồi tài xế: Máy chạy đã êm hơn sau khi thay lọc nhiên liệu. Không còn hiện tượng khói đen."
                    </p>
                </div>
            </div>

            <Button className="w-full h-14 rounded-[28px] bg-slate-900 hover:bg-black font-black text-sm uppercase tracking-[0.2em] shadow-2xl relative z-10 transition-all hover:scale-[1.02] flex items-center justify-center gap-3">
                 Mở Nhật ký Tri thức (KMS) <ArrowUpRight className="w-5 h-5 opacity-40" />
            </Button>
        </div>
    )
}
