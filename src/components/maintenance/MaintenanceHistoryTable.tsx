"use client"

import { format } from "date-fns"
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Calendar, User, Clock, MapPin, CheckCircle2, Download, Package } from "lucide-react"
import { Button } from "@/components/ui/button"
import { exportToExcel } from "@/lib/utils/excel"

interface MaintenanceHistoryTableProps {
    logs: any[]
}

export function MaintenanceHistoryTable({ logs }: MaintenanceHistoryTableProps) {
    const handleExport = () => {
        const columns = [
            { header: "Ngày", key: "date", width: 15 },
            { header: "Mã Tài Sản", key: "code", width: 15 },
            { header: "Nội dung bảo dưỡng", key: "task", width: 40 },
            { header: "Vật tư bảo dưỡng", key: "materials", width: 40 },
            { header: "Giờ máy", key: "hours", width: 12 },
            { header: "Số KM", key: "km", width: 12 },
            { header: "Nhân viên lái xe", key: "performer", width: 25 },
            { header: "Ghi chú", key: "notes", width: 30 }
        ]

        const rows = logs.map(log => {
            const matString = log.materials && log.materials.length > 0 
                ? log.materials.map((m: any) => `${m.name} (${m.qty} ${m.unit})`).join(', ')
                : '-';
            
            return {
                date: log.date ? format(new Date(log.date), 'dd/MM/yyyy') : '-',
                code: log.machine_code,
                task: log.task_name,
                materials: matString,
                hours: log.hours_at_maintenance || '',
                km: log.km_at_maintenance || '',
                performer: log.performer || '',
                notes: log.notes || ''
            }
        })

        exportToExcel([{
            name: "Bảo dưỡng",
            title: "BÁO CÁO LỊCH SỬ BẢO DƯỠNG ĐỊNH KỲ PHƯƠNG TIỆN",
            data: rows,
            columns
        }], `BC_BaoDuong_${format(new Date(), 'ddMMyy')}`)
    }

    if (logs.length === 0) {
        return <div className="p-8 text-center text-gray-500 bg-white rounded-xl border border-dashed text-sm">Không có dữ liệu bảo dưỡng.</div>
    }

    return (
        <div className="space-y-4">
            <div className="flex justify-end">
                <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={handleExport}
                    className="bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100 rounded-xl"
                >
                    <Download className="h-4 w-4 mr-2" /> Xuất Excel Bảo dưỡng
                </Button>
            </div>
            <div className="rounded-xl border bg-white shadow-sm overflow-hidden">
            <Table>
                <TableHeader>
                    <TableRow className="bg-gray-50/50">
                        <TableHead className="w-[120px]">Ngày</TableHead>
                        <TableHead className="w-[120px]">Mã Tài Sản</TableHead>
                        <TableHead className="w-[20%]">Nội dung bảo dưỡng</TableHead>
                        <TableHead className="w-[20%]">Vật tư bảo dưỡng</TableHead>
                        <TableHead>Giờ máy / Số KM</TableHead>
                        <TableHead>Nhân viên lái xe</TableHead>
                        <TableHead>Ghi chú</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {logs.map((log) => (
                        <TableRow key={log.id} className="hover:bg-slate-50/50 transition-colors">
                            <TableCell className="font-medium text-gray-600">
                                <div className="flex flex-col">
                                    <span className="text-sm">{log.date ? format(new Date(log.date), 'dd/MM/yyyy') : '-'}</span>
                                    <span className="text-[10px] text-gray-400 font-mono italic">#{log.id}</span>
                                </div>
                            </TableCell>
                            <TableCell>
                                <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-100 font-bold">
                                    {log.machine_code}
                                </Badge>
                            </TableCell>
                            <TableCell>
                                <div className="flex items-start gap-2">
                                    <CheckCircle2 className="h-4 w-4 text-emerald-500 mt-0.5 shrink-0" />
                                    <span className="text-sm font-semibold text-emerald-900 leading-snug">{log.task_name}</span>
                                </div>
                            </TableCell>
                            <TableCell>
                                <div className="space-y-1">
                                    {log.materials && log.materials.length > 0 ? (
                                        log.materials.map((m: any, idx: number) => (
                                            <div key={idx} className="flex items-center gap-1.5 text-[10px] text-gray-600 bg-gray-50 px-2 py-0.5 rounded border border-gray-100 w-fit">
                                                <Package className="h-3 w-3 text-emerald-500" />
                                                <span className="font-medium">{m.name}</span>
                                                <span className="text-blue-600 font-bold">x{m.qty}</span>
                                            </div>
                                        ))
                                    ) : (
                                        <span className="text-gray-400 text-xs italic">-</span>
                                    )}
                                </div>
                            </TableCell>
                            <TableCell>
                                <div className="flex flex-col gap-1">
                                    {log.hours_at_maintenance ? (
                                        <div className="flex items-center gap-1.5 text-[10px] text-orange-700 bg-orange-50 px-2 py-0.5 rounded border border-orange-100 w-fit">
                                            <Clock className="h-3 w-3" />
                                            <span>{log.hours_at_maintenance}h</span>
                                        </div>
                                    ) : null}
                                    {log.km_at_maintenance ? (
                                        <div className="flex items-center gap-1.5 text-[10px] text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-100 w-fit">
                                            <MapPin className="h-3 w-3" />
                                            <span>{log.km_at_maintenance}km</span>
                                        </div>
                                    ) : null}
                                    {!log.hours_at_maintenance && !log.km_at_maintenance && <span className="text-gray-400 text-xs">-</span>}
                                </div>
                            </TableCell>
                            <TableCell>
                                <div className="flex items-center gap-1.5 text-xs text-gray-500">
                                    <User className="h-3.5 w-3.5" />
                                    <span>{log.performer || 'N/A'}</span>
                                </div>
                            </TableCell>
                            <TableCell>
                                <p className="text-xs text-gray-500 line-clamp-2 max-w-[150px]" title={log.notes}>
                                    {log.notes || '-'}
                                </p>
                            </TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
            </div>
        </div>
    )
}
