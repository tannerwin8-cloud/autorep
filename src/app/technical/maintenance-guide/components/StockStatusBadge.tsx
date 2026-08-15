"use client"
import { useState, useEffect } from 'react'
import { supabase } from "@/lib/supabaseClient"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import { ArrowRightLeft } from 'lucide-react'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"

interface Props {
    code: string;
    showFull?: boolean;
}

export function StockStatusBadge({ code, showFull = false }: Props) {
    const [stock, setStock] = useState<{ vincons: number, vinalpha: number, oem_code?: string, code?: string } | null>(null)
    const [substitute, setSubstitute] = useState<{ code: string, name: string, total: number } | null>(null)
    const [loading, setLoading] = useState(false)

    useEffect(() => {
        if (!code || code.length < 3) return
        setLoading(true)
        const fetchStock = async () => {
            try {
                // 1. Fetch main part info
                const { data, error } = await supabase
                    .from('warehouse_materials')
                    .select('code, stock_vincons, stock_vinalpha, oem_code')
                    .ilike('code', code.trim())
                    .maybeSingle()
                
                if (!error && data) {
                    const total = (data.stock_vincons || 0) + (data.stock_vinalpha || 0)
                    setStock({ 
                        vincons: data.stock_vincons || 0, 
                        vinalpha: data.stock_vinalpha || 0, 
                        oem_code: data.oem_code,
                        code: data.code
                    })

                    // 2. If out of stock, look for substitutes
                    if (total <= 0) {
                        const { data: subs, error: subError } = await supabase
                            .from('warehouse_materials')
                            .select('code, name, stock_vincons, stock_vinalpha')
                            .or(`code.eq."${data.oem_code}",oem_code.eq."${data.code}"`)
                            .limit(1)
                        
                        if (!subError && subs && subs.length > 0) {
                            const sub = subs[0]
                            const subTotal = (sub.stock_vincons || 0) + (sub.stock_vinalpha || 0)
                            if (subTotal > 0) {
                                setSubstitute({ 
                                    code: sub.code, 
                                    name: sub.name, 
                                    total: subTotal 
                                })
                            }
                        }
                    }
                }
            } catch (e) { console.error(e) }
            finally { setLoading(false) }
        }
        fetchStock()
    }, [code])

    if (loading) return <div className="w-12 h-4 bg-slate-100 animate-pulse rounded-md" />
    if (!stock) return null

    const total = stock.vincons + stock.vinalpha

    if (!showFull) {
        return (
            <div className="flex items-center gap-1">
                <Badge className={cn(
                    "px-1.5 py-0 h-4 text-[8px] font-black border-none uppercase tracking-tighter",
                    total > 0 ? "bg-emerald-500/10 text-emerald-600" : "bg-red-500/10 text-red-500"
                )}>
                    {total > 0 ? `Sẵn hàng (${total})` : "Hết hàng"}
                </Badge>

                {substitute && total <= 0 && (
                    <TooltipProvider>
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Badge className="px-1.5 py-0 h-4 text-[8px] font-black border-none uppercase tracking-tighter bg-amber-500 text-white animate-pulse cursor-help flex items-center gap-0.5">
                                    <ArrowRightLeft className="w-2 h-2" /> Thay thế: {substitute.code}
                                </Badge>
                            </TooltipTrigger>
                            <TooltipContent side="top" className="bg-slate-900 text-white border-slate-800 p-2 rounded-xl shadow-2xl">
                                <div className="flex flex-col gap-1">
                                    <span className="text-[10px] font-black text-amber-400 uppercase tracking-widest flex items-center gap-1">
                                        <ArrowRightLeft className="w-3 h-3" /> Gợi ý dùng mã tương đương:
                                    </span>
                                    <span className="text-sm font-black">{substitute.code}</span>
                                    <span className="text-[11px] text-slate-400 font-medium leading-tight">{substitute.name}</span>
                                    <div className="mt-1 pt-1 border-t border-slate-800 flex justify-between items-center text-[10px] uppercase font-bold text-emerald-400">
                                        <span>Trạng thái kho:</span>
                                        <span>CÒN {substitute.total} CÁI</span>
                                    </div>
                                </div>
                            </TooltipContent>
                        </Tooltip>
                    </TooltipProvider>
                )}
            </div>
        )
    }

    return (
        <div className="flex flex-col gap-0.5 mt-1">
            <div className="flex items-center gap-2">
                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-tight">Tồn kho:</span>
                <div className="flex gap-1.5 font-mono">
                    <span className="text-[10px] bg-blue-50 text-blue-600 font-black px-1.5 py-0.5 rounded shadow-sm border border-blue-100/50">
                        {stock.vincons}
                    </span>
                    <span className="text-[10px] bg-emerald-50 text-emerald-600 font-black px-1.5 py-0.5 rounded shadow-sm border border-emerald-100/50">
                        {stock.vinalpha}
                    </span>
                </div>
            </div>
        </div>
    )
}
