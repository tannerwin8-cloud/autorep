"use client"

import { ShieldCheck, Stethoscope, Lightbulb, Zap, ArrowRightCircle } from "lucide-react"

export function ExpertAdvisory() {
    return (
        <div className="p-10 bg-slate-900 rounded-[56px] text-white space-y-6 shadow-[0_40px_100px_-20px_rgba(0,0,0,0.5)] relative overflow-hidden group border border-slate-800 transition-all hover:border-indigo-500/50">
            {/* Background Glow */}
            <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-indigo-600/10 rounded-full blur-[120px] -mr-64 -mt-64 group-hover:bg-indigo-600/20 transition-all duration-1000" />
            
            <div className="flex items-center gap-6 relative z-10">
                <div className="w-20 h-20 bg-gradient-to-br from-indigo-500 to-indigo-700 rounded-[32px] flex items-center justify-center border border-white/20 shadow-2xl group-hover:scale-110 transition-transform duration-500">
                    <Stethoscope className="w-10 h-10 text-white" />
                </div>
                <div>
                    <div className="flex items-center gap-2 mb-1">
                        <Zap className="w-4 h-4 text-amber-400 fill-amber-400" />
                        <h5 className="font-black text-3xl tracking-tighter italic uppercase text-white shadow-sm">Tư duy Kỹ sư trưởng</h5>
                    </div>
                    <p className="text-[11px] text-indigo-400 uppercase font-black tracking-[0.3em] leading-relaxed">Advanced Root Cause Analysis System</p>
                </div>
            </div>

            <div className="space-y-4 relative z-10 max-w-xl">
                <p className="text-sm leading-relaxed text-slate-300 font-bold italic border-l-4 border-indigo-500 pl-6 py-2 bg-indigo-500/5 rounded-r-2xl">
                    "Hệ thống tự động phát hiện các ca bệnh vào xưởng quá **3 lần/tháng**. Khi xử lý, kỹ sư cần thực hiện **RCA** thay vì thay linh kiện rời. Hãy sử dụng Ma trận chẩn đoán để đối soát thông số."
                </p>
                <div className="flex gap-3">
                    <div className="px-4 py-2 bg-slate-800 rounded-full border border-slate-700 text-[10px] font-black uppercase text-slate-400 tracking-widest flex items-center gap-2 group-hover:text-white transition-colors">
                        <div className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse" /> AI Engine v2.4
                    </div>
                    <div className="px-4 py-2 bg-slate-800 rounded-full border border-slate-700 text-[10px] font-black uppercase text-slate-400 tracking-widest flex items-center gap-2 group-hover:text-white transition-colors">
                        ISO 9001:2015
                    </div>
                </div>
            </div>
        </div>
    )
}
