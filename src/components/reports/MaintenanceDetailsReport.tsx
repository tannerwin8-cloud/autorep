"use client"

import { useState, useMemo } from "react"
import { supabase } from "@/lib/supabaseClient"
import { format, subDays, eachDayOfInterval, isSameDay } from "date-fns"
import { Download, ClipboardList, TrendingUp, Package, Activity, Truck, Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useProjectStore } from "@/store/useProjectStore"
import { useQuery } from "@tanstack/react-query"
import { Skeleton } from "@/components/ui/skeleton"
import { exportToExcel } from "@/lib/utils/excel"
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts'
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

export function MaintenanceDetailsReport() {
    const [startDate, setStartDate] = useState(format(subDays(new Date(), 30), 'yyyy-MM-dd'))
    const [endDate, setEndDate] = useState(format(new Date(), 'yyyy-MM-dd'))
    const { selectedProject } = useProjectStore()

    const fetcher = async ({ queryKey }: any) => {
        const [, start, end, project] = queryKey
        
        // 1. Fetch Repair Tickets
        // Tối ưu: Lấy từ 00:00 (VN) - tương đương 17:00 ngày hôm trước (UTC)
        let queryRepair = supabase
            .from('repair_tickets') // Real table from repairs page
            .select(`
                *,
                machines (code, name, project_name, department),
                repair_ticket_items (request_content, technical_solution),
                material_tickets (
                    material_ticket_items (material_name, quantity_requested, unit)
                )
            `)
            .gte('entry_time', `${start}T00:00:00Z`) // Broaden to catch TZ diff
            .lte('entry_time', `${end}T23:59:59Z`)

        if (project !== 'all') {
            // Lọc cực mạnh: Chào đón ID = 4 với Tên = Cổ Loa
            if (project === '4') {
                queryRepair = queryRepair.or(`project_name.ilike.*Cổ Loa*,machines.project_name.ilike.*Cổ Loa*`)
            } else {
                queryRepair = queryRepair.or(`project_id.eq.${project},project_name.eq."${project}",machines.project_name.eq."${project}"`)
            }
        }

        const { data: repairData, error: repairError } = await queryRepair
        if (repairError) console.error("Repair Fetch Error:", repairError)

        // 2. Fetch Maintenance History (Specific maintenance tasks)
        let queryMaint = supabase
            .from('maintenance_history')
            .select(`
                *,
                machines!inner (code, name, project_name, department)
            `)
            .gte('date', start)
            .lte('date', end)

        if (project !== 'all') {
            if (project === '4') {
                queryMaint = queryMaint.ilike('machines.project_name', '%Cổ Loa%')
            } else {
                queryMaint = queryMaint.or(`machines.project_id.eq.${project},machines.project_name.eq."${project}"`)
            }
        }

        const { data: maintData, error: maintError } = await queryMaint
        if (maintError) console.error("Maint Fetch Error:", maintError)

        // Process & Combine
        const processedRepairs = (repairData || []).map(t => {
            const issues = t.repair_ticket_items?.map((i: any) => i.request_content).join('; ') || t.description || 'Sửa chữa';
            const materials = t.material_tickets?.flatMap((mt: any) => 
                mt.material_ticket_items?.map((mti: any) => `${mti.material_name} (${mti.quantity_requested} ${mti.unit})`)
            ).filter(Boolean).join(', ') || '-';

            return {
                id: t.id,
                date: t.entry_time || t.created_at,
                machine_code: t.machines?.code,
                machine_name: t.machines?.name,
                project: t.machines?.project_name,
                type: 'repair',
                description: issues,
                materials: materials,
                notes: t.repair_team ? `Đội: ${t.repair_team}` : '-'
            }
        });

        const processedMaint = (maintData || []).map(m => ({
            id: m.id,
            date: m.date,
            machine_code: m.machines?.code,
            machine_name: m.machines?.name,
            project: m.machines?.project_name,
            type: 'maintenance',
            description: m.task_name || 'Bảo dưỡng định kỳ',
            materials: m.notes?.includes('Thay') ? m.notes : '-',
            notes: m.notes || '-'
        }));

        return [...processedRepairs, ...processedMaint].sort((a, b) => 
            new Date(b.date).getTime() - new Date(a.date).getTime()
        );
    }

    const { data: logs, isLoading, refetch, isError } = useQuery({
        queryKey: ['maintenance-details-real', startDate, endDate, selectedProject],
        queryFn: fetcher,
        staleTime: 5000
    })

    const chartData = useMemo(() => {
        if (!logs) return []
        const interval = eachDayOfInterval({ start: new Date(startDate), end: new Date(endDate) })
        return interval.map(day => {
            const count = logs.filter(l => isSameDay(new Date(l.date), day)).length
            return {
                date: format(day, 'dd/MM'),
                count
            }
        })
    }, [logs, startDate, endDate])

    const distinctMachines = useMemo(() => {
        if (!logs) return 0
        return new Set(logs.map(l => l.machine_code)).size
    }, [logs])

    const handleExport = () => {
        if (!logs) return
        const maintData = logs.filter(l => l.type === 'maintenance')
        const repairData = logs.filter(l => l.type === 'repair')

        const columns = [
            { header: "Ngày", key: "date", width: 12 },
            { header: "Dự án", key: "project", width: 25 },
            { header: "Mã TS", key: "code", width: 15 },
            { header: "Tên TB", key: "name", width: 30 },
            { header: "Loại", key: "type", width: 15 },
            { header: "Nội dung kỹ thuật", key: "desc", width: 50 },
            { header: "Vật tư / Phụ tùng", key: "materials", width: 40 },
            { header: "Ghi chú", key: "notes", width: 30 }
        ]

        const formatLog = (l: any) => ({
            date: format(new Date(l.date), 'dd/MM/yyyy'),
            project: l.project || 'N/A',
            code: l.machine_code,
            name: l.machine_name,
            type: l.type === 'repair' ? 'Sửa chữa' : 'Bảo dưỡng',
            desc: l.description,
            materials: l.materials,
            notes: l.notes
        })

        exportToExcel([
            { 
                name: "BC Tổng hợp", 
                title: `BÁO CÁO TỔNG HỢP SC & BD THIẾT BỊ (${startDate} - ${endDate})`,
                data: logs.map(formatLog), 
                columns 
            },
            { 
                name: "Sửa chữa", 
                title: `DANH SÁCH CHI TIẾT CÁC PHIẾU SỬA CHỮA`,
                data: repairData.map(formatLog), 
                columns 
            },
            { 
                name: "Bảo trì", 
                title: `DANH SÁCH CHI TIẾT CÁC LƯỢT BẢO DƯỠNG ĐỊNH KỲ`,
                data: maintData.map(formatLog), 
                columns 
            }
        ], `BC_KyThuat_VatTu_${startDate}_${endDate}`)
    }

    return (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
            {/* Toolbar */}
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 bg-white/80 backdrop-blur-sm p-4 rounded-2xl border border-slate-200 shadow-sm sticky top-0 z-10 mr-1">
                <div className="flex flex-wrap items-center gap-4 w-full md:w-auto">
                    <div className="flex flex-col gap-1">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Khoảng thời gian</span>
                        <div className="flex items-center gap-2">
                           <Input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="w-auto h-9 rounded-lg border-slate-200 font-bold" />
                           <span className="text-slate-300">→</span>
                           <Input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="w-auto h-9 rounded-lg border-slate-200 font-bold" />
                        </div>
                    </div>
                </div>
                <div className="flex items-center gap-2 w-full md:w-auto mt-2 md:mt-0 pt-5">
                    <Button onClick={() => refetch()} variant="secondary" size="sm" className="h-9 px-4 rounded-lg font-bold">Làm mới</Button>
                    <Button onClick={handleExport} disabled={!logs?.length} variant="outline" className="text-emerald-600 border-emerald-200 hover:bg-emerald-50 h-9 rounded-lg font-bold">
                        <Download className="w-4 h-4 mr-2" /> Xuất Excel
                    </Button>
                </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                <div className="lg:col-span-1 space-y-4">
                    <Card className="border-none shadow-sm rounded-2xl bg-indigo-600 text-white">
                        <CardContent className="p-6">
                            <div className="flex justify-between items-start">
                                <div>
                                    <p className="text-xs font-bold text-indigo-100 uppercase mb-1">Thiết bị xử lý</p>
                                    <h2 className="text-3xl font-black">{distinctMachines}</h2>
                                    <p className="text-[10px] text-indigo-200 mt-1 uppercase font-bold tracking-tighter">Đầu máy trong kỳ</p>
                                </div>
                                <Truck className="w-8 h-8 opacity-20" />
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="border-none shadow-sm rounded-2xl bg-white border border-slate-100">
                        <CardContent className="p-6">
                            <div className="flex justify-between items-start">
                                <div>
                                    <p className="text-xs font-bold text-slate-400 uppercase mb-1">Tổng sự vụ</p>
                                    <h2 className="text-3xl font-black text-slate-900">{logs?.length || 0}</h2>
                                    <p className="text-[10px] text-slate-400 mt-1 uppercase font-bold tracking-tighter">Lượt BD & Sửa chữa</p>
                                </div>
                                <Activity className="w-8 h-8 text-slate-100" />
                            </div>
                        </CardContent>
                    </Card>
                </div>

                <Card className="lg:col-span-3 border-none shadow-sm rounded-2xl bg-white border border-slate-100 overflow-hidden">
                    <CardHeader className="py-3 px-6 bg-slate-50/50 border-b">
                        <CardTitle className="text-sm font-bold flex items-center gap-2 text-slate-800">
                             <TrendingUp className="w-4 h-4 text-indigo-600" />
                             Tần suất Sự vụ Kỹ thuật (Lượt/Ngày)
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="p-4 pt-6">
                        <div className="h-[180px] w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={chartData}>
                                    <defs>
                                        <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#6366f1" stopOpacity={0.1}/>
                                            <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                    <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#94a3b8' }} />
                                    <YAxis hide />
                                    <Tooltip 
                                        contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                                        formatter={(val: number) => [`${val} lượt`, 'Số lượng']}
                                    />
                                    <Area type="monotone" dataKey="count" stroke="#6366f1" strokeWidth={2} fillOpacity={1} fill="url(#colorCount)" />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Table */}
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
                <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                        <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-100 uppercase text-[10px] tracking-widest">
                            <tr>
                                <th className="p-4 text-center">STT</th>
                                <th className="p-4">Ngày xử lý</th>
                                <th className="p-4">Mã TS</th>
                                <th className="p-4">Nội dung sửa chữa / Bảo dưỡng</th>
                                <th className="p-4 bg-blue-50/30 text-blue-600"><div className="flex items-center gap-2"><Package className="w-3 h-3" /> Vật tư sử dụng</div></th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                            {isLoading ? (
                                Array(5).fill(0).map((_, i) => (
                                    <tr key={i}>
                                        <td colSpan={5} className="p-4"><Skeleton className="h-10 w-full rounded-lg" /></td>
                                    </tr>
                                ))
                            ) : logs && logs.length > 0 ? (
                                logs.map((log: any, idx: number) => (
                                    <tr key={log.id} className="hover:bg-slate-50/50 transition-colors group">
                                        <td className="p-4 text-center text-slate-300 font-mono text-[10px]">{idx + 1}</td>
                                        <td className="p-4 whitespace-nowrap text-slate-500 font-medium">
                                            {format(new Date(log.date), 'dd/MM/yyyy')}
                                        </td>
                                        <td className="p-4">
                                            <div className="font-black text-slate-800">{log.machine_code}</div>
                                            <div className="text-[9px] font-bold text-slate-400 uppercase tracking-tighter truncate max-w-[120px]">{log.machine_name}</div>
                                        </td>
                                        <td className="p-4">
                                            <div className="flex items-center gap-2 mb-1">
                                                <span className={`px-1.5 py-0.5 rounded text-[8px] font-black uppercase ${
                                                    log.type === 'repair' ? 'bg-orange-100 text-orange-600' : 'bg-indigo-100 text-indigo-600'
                                                }`}>
                                                    {log.type === 'repair' ? 'SC' : 'BD'}
                                                </span>
                                                <div className="font-bold text-slate-700 text-xs">{log.description}</div>
                                            </div>
                                            {log.notes && log.notes !== '-' && (
                                                <div className="text-[10px] text-slate-400 italic pl-6">{log.notes}</div>
                                            )}
                                        </td>
                                        <td className="p-4 bg-slate-50/30 group-hover:bg-white transition-colors">
                                            <div className="text-[11px] font-medium text-blue-700 leading-relaxed font-mono italic">
                                                {log.materials !== '-' ? log.materials : <span className="text-slate-200">Không có vật tư</span>}
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={5} className="p-20 text-center">
                                        <div className="mx-auto w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mb-4 text-slate-200">
                                            <Search className="w-8 h-8" />
                                        </div>
                                        <p className="font-bold text-slate-400 uppercase text-[10px] tracking-widest">Không tìm thấy dữ liệu phù hợp</p>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    )
}
