"use client"

import * as React from "react"
import { Crosshair, Gauge, HelpCircle, TrendingDown, Zap, Activity } from "lucide-react"
import * as ProgressPrimitive from "@radix-ui/react-progress"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

// Local Progress component - Glassmorphism style
const LocalProgress = React.forwardRef<
  React.ElementRef<typeof ProgressPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof ProgressPrimitive.Root>
>(({ className, value, ...props }, ref) => (
  <ProgressPrimitive.Root
    ref={ref}
    className={cn(
      "relative h-3 w-full overflow-hidden rounded-full bg-slate-100/10 border border-white/5",
      className
    )}
    {...props}
  >
    <ProgressPrimitive.Indicator
      className="h-full w-full flex-1 bg-gradient-to-r from-indigo-500 to-indigo-300 transition-all duration-1000 shadow-[0_0_15px_rgba(99,102,241,0.5)]"
      style={{ transform: `translateX(-${100 - (value || 0)}%)` }}
    />
  </ProgressPrimitive.Root>
))
LocalProgress.displayName = "LocalProgress"

export function HealthStats({ availability = 0, chronicCount = 0, loading = false }: { availability?: number, chronicCount?: number, loading?: boolean }) {
    if (loading) return (
        <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-4 gap-8">
            {[1, 2, 3].map(i => <div key={i} className="h-52 bg-slate-100 animate-pulse rounded-[44px]" />)}
        </div>
    )

    return (
        <TooltipProvider>
            <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-4 gap-8 animate-in fade-in slide-in-from-bottom-6 duration-700">
                {/* Golden Snapshot Card - Dark & Neon */}
                <div className="p-8 bg-slate-900 rounded-[44px] text-white flex flex-col justify-between h-52 shadow-[0_30px_60px_-15px_rgba(0,0,0,0.3)] relative overflow-hidden group border border-slate-800 transition-all hover:border-indigo-500/50">
                    <div className="absolute -top-10 -right-10 bg-indigo-600/20 w-40 h-40 rounded-full blur-[60px] group-hover:bg-indigo-600/40 transition-all duration-700" />
                    
                    <div className="flex justify-between items-start relative z-10">
                        <div>
                            <h5 className="text-[11px] font-black text-indigo-400 uppercase tracking-[0.2em] mb-2 flex items-center gap-2">
                                <Activity className="w-3.5 h-3.5" /> Golden Drift 
                                <Tooltip><TooltipTrigger><HelpCircle className="w-3.5 h-3.5 cursor-help opacity-40 hover:opacity-100"/></TooltipTrigger><TooltipContent className="bg-slate-900 border-slate-800 text-xs p-3 rounded-2xl">Độ lệch thông số so với trạng thái mới (Baseline).</TooltipContent></Tooltip>
                            </h5>
                            <div className="flex items-baseline gap-2">
                                <p className="text-4xl font-black italic tracking-tighter text-white peer">-8.4%</p>
                                <span className="text-[10px] font-black text-rose-500 uppercase">Warning</span>
                            </div>
                        </div>
                        <div className="bg-rose-500/10 p-3 rounded-2xl border border-rose-500/20 group-hover:scale-110 transition-transform">
                            <TrendingDown className="text-rose-400 w-6 h-6" />
                        </div>
                    </div>

                    <div className="space-y-3 relative z-10">
                        <div className="flex justify-between text-[10px] font-black text-slate-500 uppercase tracking-widest">
                            <span className="flex items-center gap-1.5"><div className="w-1.5 h-1.5 rounded-full bg-slate-700" /> Factory State</span>
                            <span className="flex items-center gap-1.5"><div className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse" /> Real-time</span>
                        </div>
                        <LocalProgress value={91} />
                    </div>
                </div>

                {/* Availability Card - Clean & Glass */}
                <div className="p-8 bg-white rounded-[44px] border border-slate-100 shadow-[0_20px_50px_rgba(0,0,0,0.03)] flex flex-col justify-between h-52 group hover:shadow-[0_40px_80px_rgba(0,0,0,0.09)] transition-all duration-500 hover:-translate-y-2 cursor-pointer border-indigo-50/50">
                    <div className="flex justify-between items-start">
                        <div>
                            <p className="text-[11px] font-black text-slate-400 uppercase tracking-[0.2em] leading-tight mb-2">Fleet Availability</p>
                            <h4 className="text-4xl font-black text-slate-900 tracking-tighter italic">{availability.toFixed(1)}%</h4>
                        </div>
                        <div className="p-3 bg-emerald-50 rounded-2xl text-emerald-600 group-hover:bg-emerald-500 group-hover:text-white transition-all duration-500 shadow-xl shadow-emerald-100/50">
                            <Zap className="w-6 h-6" />
                        </div>
                    </div>
                    <div className="pt-4 border-t border-slate-50 flex items-center justify-between">
                         <div className="flex items-center gap-2">
                             <div className="relative flex h-2 w-2">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                             </div>
                             <span className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">Optimal Performance</span>
                         </div>
                         <div className="text-[10px] font-black text-slate-300 uppercase tracking-widest underline decoration-indigo-200 cursor-help">LIVE SCORE</div>
                    </div>
                </div>

                {/* Chronic Disease Card */}
                <div className="p-8 bg-white rounded-[44px] border border-slate-100 shadow-[0_20px_50px_rgba(0,0,0,0.03)] flex flex-col justify-between h-52 group hover:shadow-[0_40px_80px_rgba(0,0,0,0.09)] transition-all duration-500 hover:-translate-y-2 cursor-pointer border-indigo-50/50">
                    <div className="flex justify-between items-start">
                        <div>
                            <p className="text-[11px] font-black text-slate-400 uppercase tracking-[0.2em] leading-tight mb-2">Chronic Issues</p>
                            <h4 className="text-4xl font-black text-slate-900 tracking-tighter italic">{chronicCount} <small className="text-lg font-bold opacity-30">Units</small></h4>
                        </div>
                        <div className="p-3 bg-indigo-50 rounded-2xl text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white transition-all duration-500 shadow-xl shadow-indigo-100/50">
                            <Crosshair className="w-6 h-6" />
                        </div>
                    </div>
                    <div className="bg-slate-50 p-3 rounded-2xl flex items-center gap-3">
                         <div className="p-1 bg-white rounded-lg shadow-sm"><ShieldAlert className="w-3 h-3 text-indigo-500" /></div>
                         <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest leading-none">High Priority maintenance required</span>
                    </div>
                </div>
            </div>
        </TooltipProvider>
    )
}

function ShieldAlert({ className }: { className?: string }) {
    return (
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" /><path d="M12 8v4" /><path d="M12 16h.01" />
        </svg>
    )
}
