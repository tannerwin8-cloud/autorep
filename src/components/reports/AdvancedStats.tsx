import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Cell, ReferenceLine, LabelList } from 'recharts'
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Zap, ShieldAlert, Cpu, Sparkles } from "lucide-react"

interface RunwayData {
    name: string
    fullName: string
    remaining: number
    status: 'overdue' | 'upcoming' | 'normal'
}

interface MaintenanceRunwayChartProps {
    data: RunwayData[]
}

export function MaintenanceRunwayChart({ data }: MaintenanceRunwayChartProps) {
    const sortedData = useMemo(() => {
        return [...data].sort((a, b) => a.remaining - b.remaining).slice(0, 10)
    }, [data])

    // Custom renderer for labels at the end of each bar
    const renderCustomLabel = (props: any) => {
        const { x, y, width, height, value } = props
        const isOverdue = value < 0
        const absValue = Math.abs(value)
        const text = isOverdue ? `Quá hạn ${absValue}h` : `Còn ${value}h`
        const fill = isOverdue ? '#ef4444' : value <= 50 ? '#d97706' : '#2563eb'
        
        // Position: if overdue (negative, bar goes left of 0), place text to the left of the bar.
        // If positive (bar goes right of 0), place text to the right of the bar.
        const posX = isOverdue ? x - 8 : x + width + 8
        const textAnchor = isOverdue ? 'end' : 'start'
        
        return (
            <text 
                x={posX} 
                y={y + height / 2 + 4} 
                fill={fill} 
                fontSize={10} 
                fontWeight={800}
                textAnchor={textAnchor}
                className="font-mono"
            >
                {text}
            </text>
        )
    }

    return (
        <Card className="border border-slate-100 shadow-sm rounded-2xl overflow-hidden bg-white hover:shadow-md transition-shadow">
            <CardHeader className="border-b bg-slate-50/50 py-4">
                <CardTitle className="text-base font-bold flex items-center justify-between">
                    <span className="flex items-center gap-2 text-slate-900">
                        <Zap className="w-4 h-4 text-amber-500 animate-bounce" />
                        Top 10 Thiết bị sắp đến kỳ bảo dưỡng (Giờ máy)
                    </span>
                    <span className="text-xs bg-slate-100 text-slate-500 font-medium px-2 py-0.5 rounded-full">
                        Thời gian thực
                    </span>
                </CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-6">
                <div className="h-[380px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                            layout="vertical"
                            data={sortedData}
                            margin={{ top: 10, right: 90, left: 10, bottom: 10 }}
                        >
                            <CartesianGrid strokeDasharray="3 3" horizontal={false} vertical={true} stroke="#f1f5f9" />
                            
                            {/* XAxis has a domain that accommodates both negative (overdue) and positive values */}
                            <XAxis 
                                type="number" 
                                tick={{ fontSize: 9, fill: '#94a3b8', fontWeight: 600 }}
                                axisLine={false}
                                tickLine={false}
                                stroke="#cbd5e1"
                            />
                            
                            <YAxis 
                                dataKey="fullName" 
                                type="category" 
                                width={160} 
                                tick={{ fontSize: 10, fontWeight: 700, fill: '#475569' }}
                                axisLine={false}
                                tickLine={false}
                            />
                            
                            <Tooltip 
                                cursor={{ fill: '#f8fafc', opacity: 0.5 }}
                                contentStyle={{ 
                                    borderRadius: '16px', 
                                    border: '1px solid #e2e8f0', 
                                    boxShadow: '0 10px 25px -5px rgb(0 0 0 / 0.05)',
                                    padding: '12px'
                                }}
                                formatter={(value: number, name: string, props: any) => {
                                    const isOverdue = value < 0
                                    const text = isOverdue ? `Quá hạn ${Math.abs(value)} giờ` : `Còn lại ${value} giờ`
                                    return [text, 'Trạng thái']
                                }}
                                labelFormatter={(label) => <span className="font-bold text-slate-800">{label}</span>}
                            />
                            
                            {/* Red vertical reference line at x=0 to separate Overdue from Safe */}
                            <ReferenceLine x={0} stroke="#cbd5e1" strokeWidth={1.5} />
                            
                            <Bar 
                                dataKey="remaining" 
                                radius={[4, 4, 4, 4]} 
                                barSize={16}
                            >
                                <LabelList dataKey="remaining" content={renderCustomLabel} />
                                {sortedData.map((entry, index) => {
                                    const isOverdue = entry.remaining < 0
                                    const color = isOverdue 
                                        ? 'url(#redGradient)' 
                                        : entry.remaining <= 50 
                                            ? 'url(#amberGradient)' 
                                            : 'url(#blueGradient)'
                                    return (
                                        <Cell 
                                            key={`cell-${index}`} 
                                            fill={color} 
                                        />
                                    )
                                })}
                            </Bar>
                            
                            {/* Gradients definitions for modern bars */}
                            <defs>
                                <linearGradient id="redGradient" x1="0" y1="0" x2="1" y2="0">
                                    <stop offset="0%" stopColor="#f87171" />
                                    <stop offset="100%" stopColor="#ef4444" />
                                </linearGradient>
                                <linearGradient id="amberGradient" x1="0" y1="0" x2="1" y2="0">
                                    <stop offset="0%" stopColor="#fbbf24" />
                                    <stop offset="100%" stopColor="#f59e0b" />
                                </linearGradient>
                                <linearGradient id="blueGradient" x1="0" y1="0" x2="1" y2="0">
                                    <stop offset="0%" stopColor="#60a5fa" />
                                    <stop offset="100%" stopColor="#2563eb" />
                                </linearGradient>
                            </defs>
                        </BarChart>
                    </ResponsiveContainer>
                </div>
                
                {/* Custom Legend */}
                <div className="mt-4 flex items-center justify-center gap-6 text-[10px] font-bold uppercase tracking-widest text-slate-400 border-t border-slate-100 pt-4">
                    <div className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded bg-gradient-to-r from-red-400 to-red-500 shadow-sm"></span> 
                        Đã quá hạn
                    </div>
                    <div className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded bg-gradient-to-r from-amber-400 to-amber-500 shadow-sm"></span> 
                        Sắp đến (&lt;50 giờ)
                    </div>
                    <div className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded bg-gradient-to-r from-blue-400 to-blue-500 shadow-sm"></span> 
                        Bình thường
                    </div>
                </div>
            </CardContent>
        </Card>
    )
}

export function AIHealthInsight({ anomalies }: { anomalies: any[] }) {
    return (
        <Card className="border border-slate-800 shadow-xl rounded-2xl overflow-hidden bg-gradient-to-b from-slate-900 via-slate-950 to-slate-900 text-white min-h-[466px] flex flex-col justify-between">
            <div>
                <CardHeader className="border-b border-white/10 py-4 bg-white/5">
                    <CardTitle className="text-base font-bold flex items-center justify-between">
                        <span className="flex items-center gap-2">
                            <Cpu className="w-4 h-4 text-blue-400 animate-pulse" />
                            Phân tích AI & Sức khỏe Thiết bị
                        </span>
                        <span className="flex items-center gap-1 text-[10px] bg-blue-500/20 text-blue-300 font-bold px-2 py-0.5 rounded-full border border-blue-500/30">
                            <Sparkles className="w-3 h-3 text-blue-400" /> Trực quan
                        </span>
                    </CardTitle>
                </CardHeader>
                <CardContent className="p-5">
                    <div className="space-y-4">
                        {anomalies.length > 0 ? (
                            anomalies.slice(0, 4).map((a, idx) => (
                                <div 
                                    key={idx} 
                                    className="flex gap-3.5 p-3.5 rounded-xl bg-white/5 border border-white/5 hover:border-white/10 hover:bg-white/10 transition-all duration-300 shadow-inner group"
                                >
                                    <div className="h-10 w-10 rounded-lg bg-orange-500/10 border border-orange-500/20 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                                        <ShieldAlert className="w-5 h-5 text-orange-400" />
                                    </div>
                                    <div className="space-y-1">
                                        <div className="flex items-center gap-2">
                                            <span className="text-xs font-black text-blue-400 uppercase tracking-wide">{a.machine_code}</span>
                                            <span className="text-[10px] text-white/30 font-medium">{format(new Date(a.date), 'dd/MM/yyyy')}</span>
                                        </div>
                                        <p className="text-xs font-medium text-slate-300 leading-relaxed">{a.message}</p>
                                    </div>
                                </div>
                            ))
                        ) : (
                            <div className="py-16 text-center space-y-4">
                                <div className="h-14 w-14 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center mx-auto animate-pulse">
                                    <Zap className="w-7 h-7 text-emerald-400" />
                                </div>
                                <div className="space-y-1">
                                    <p className="text-sm text-emerald-400 font-black tracking-wide">Vận hành lý tưởng</p>
                                    <p className="text-[10px] text-slate-400 uppercase tracking-widest font-bold">Không phát hiện bất thường chỉ số</p>
                                </div>
                            </div>
                        )}
                    </div>
                </CardContent>
            </div>
            
            {anomalies.length > 0 && (
                <div className="p-5 pt-0 border-t border-white/5 bg-white/[0.01]">
                    <button className="w-full text-center py-2 text-[10px] font-black text-blue-400 hover:text-blue-300 transition-colors uppercase tracking-widest flex items-center justify-center gap-1">
                        Xem toàn bộ {anomalies.length} phân tích chuyên sâu
                        <span className="text-xs">»</span>
                    </button>
                </div>
            )}
        </Card>
    )
}
import { format } from "date-fns"
import { useMemo } from 'react'

