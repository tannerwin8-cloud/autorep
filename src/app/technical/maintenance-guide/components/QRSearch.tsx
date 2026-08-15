"use client"
import { Search } from 'lucide-react'
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { QRScanner } from "@/components/mobile/QRScanner"
import { useToast } from "@/hooks/use-toast"
import { useMemo, useState, useEffect } from 'react'
import { History, X } from 'lucide-react'
import { cn } from "@/lib/utils"

interface QRSearchProps {
    searchTerm: string;
    setSearchTerm: (val: string) => void;
    data: any;
    handleSelect: (obj: any) => void;
}

export function QRSearch({ searchTerm, setSearchTerm, data, handleSelect }: QRSearchProps) {
    const { toast } = useToast()
    const [history, setHistory] = useState<any[]>([])

    // Load history from localStorage
    useEffect(() => {
        const saved = localStorage.getItem('maintenance_search_history')
        if (saved) {
            try { setHistory(JSON.parse(saved)) } catch (e) { console.error(e) }
        }
    }, [])

    const saveToHistory = (obj: any) => {
        const entry = { type: obj.model ? 'asset' : 'model', label: obj.id, subLabel: obj.model || obj.category, data: obj }
        const newHistory = [entry, ...history.filter(h => h.label !== entry.label)].slice(0, 5)
        setHistory(newHistory)
        localStorage.setItem('maintenance_search_history', JSON.stringify(newHistory))
        handleSelect(obj)
    }

    const clearHistory = (e: React.MouseEvent) => {
        e.stopPropagation()
        setHistory([])
        localStorage.removeItem('maintenance_search_history')
    }

    const filteredResults = useMemo(() => {
        if (!searchTerm) return []
        const term = searchTerm.toLowerCase()
        const res: any[] = []
        const matchedAssets = (data.assets || []).filter((a: any) =>
            a.id.toLowerCase().includes(term)
        ).slice(0, 8)
        matchedAssets.forEach((a: any) => {
            res.push({ type: 'asset', label: a.id, subLabel: a.model, data: a })
        })
        const matchedModels = (data.models || []).filter((m: any) =>
            m.id.toLowerCase().includes(term) || m.category.toLowerCase().includes(term)
        ).slice(0, 5)
        matchedModels.forEach((m: any) => {
            res.push({ type: 'model', label: m.id, subLabel: m.category, data: m })
        })
        return res
    }, [searchTerm, data.assets, data.models])

    return (
        <div className="relative group">
            <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none">
                <Search className="h-5 w-5 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
            </div>
            <div className="flex gap-2">
                <Input
                    className="h-16 pl-12 pr-4 text-lg rounded-2xl shadow-sm border-slate-200 focus:ring-blue-500 focus:border-blue-500 transition-all flex-1"
                    placeholder="Nhập Mã tài sản hoặc Model máy..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                />
                <QRScanner
                    onResult={(code) => {
                        const asset = (data.assets || []).find((a: any) =>
                            a.id.toLowerCase() === code.toLowerCase()
                        )
                        if (asset) {
                            handleSelect(asset)
                        } else {
                            setSearchTerm(code)
                            toast({
                                title: "Đã quét: " + code,
                                description: "Không tìm thấy định mức chuẩn cho máy này. Đang tìm kiếm...",
                            })
                        }
                    }}
                    className="h-16 w-16 rounded-2xl border-slate-200"
                    showText={false}
                />
            </div>

            {filteredResults.length > 0 ? (
                <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-2xl shadow-xl border border-slate-100 overflow-hidden z-20 animate-in fade-in slide-in-from-top-2 duration-200">
                    {filteredResults.map((r, idx) => (
                        <button
                            key={idx}
                            onClick={() => saveToHistory(r.data)}
                            className="w-full text-left px-6 py-4 hover:bg-blue-50 transition-colors border-b border-slate-50 last:border-0 flex justify-between items-center group/item"
                        >
                            <div className="flex flex-col">
                                <span className={cn("font-bold", r.type === 'asset' ? 'text-blue-600' : 'text-slate-800')}>
                                    {r.label}
                                </span>
                                <span className="text-sm text-slate-500">{r.subLabel}</span>
                            </div>
                            {r.type === 'asset' && <Badge variant="outline" className="text-[10px] bg-blue-50 text-blue-600 border-blue-100 px-1.5 h-5 rounded-md">Mã máy</Badge>}
                        </button>
                    ))}
                </div>
            ) : (!searchTerm && history.length > 0) && (
                <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-2xl shadow-xl border border-slate-100 overflow-hidden z-20 animate-in fade-in slide-in-from-top-2 duration-200">
                    <div className="px-6 py-2.5 bg-slate-50/50 border-b border-slate-100 flex items-center justify-between">
                        <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-1.5">
                            <History className="w-3 h-3" /> Lịch sử tìm kiếm
                        </span>
                        <button onClick={clearHistory} className="text-[10px] font-bold text-slate-400 hover:text-red-500 transition-colors">Xóa hết</button>
                    </div>
                    {history.map((r, idx) => (
                        <button
                            key={idx}
                            onClick={() => saveToHistory(r.data)}
                            className="w-full text-left px-6 py-3.5 hover:bg-slate-50 transition-colors border-b border-slate-50 last:border-0 flex justify-between items-center group/item"
                        >
                            <div className="flex flex-col">
                                <span className="text-sm font-bold text-slate-700">{r.label}</span>
                                <span className="text-[10px] text-slate-400 font-medium uppercase tracking-tight">{r.subLabel}</span>
                            </div>
                            <div className="opacity-0 group-hover/item:opacity-100 transition-opacity">
                                <Badge variant="outline" className="text-[8px] font-black tracking-widest text-slate-300 uppercase h-4 px-1 rounded-sm border-slate-100">CHỌN</Badge>
                            </div>
                        </button>
                    ))}
                </div>
            )}
        </div>
    )
}
