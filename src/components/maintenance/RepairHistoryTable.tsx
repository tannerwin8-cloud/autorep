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
import { Wrench, Package, User, Clock, MapPin, Download } from "lucide-react"
import { Button } from "@/components/ui/button"
import { exportToExcel } from "@/lib/utils/excel"

interface RepairHistoryTableProps {
    logs: any[]
}

export function RepairHistoryTable({ logs }: RepairHistoryTableProps) {
    const handleExport = () => {
        const columns = [
            { header: "Ngày", key: "date", width: 15 },
            { header: "Mã Tài Sản", key: "code", width: 15 },
            { header: "Nội dung sửa chữa", key: "task", width: 40 },
            { header: "Vật tư", key: "mat_name", width: 35 },
            { header: "Mã VT", key: "mat_code", width: 15 },
            { header: "SL", key: "qty", width: 10 },
            { header: "Đơn vị", key: "unit", width: 10 },
            { header: "Giờ máy (h)", key: "hours", width: 12 },
            { header: "Số KM (km)", key: "km", width: 12 },
            { header: "Thực hiện", key: "performer", width: 25 },
            { header: "Ghi chú", key: "notes", width: 30 }
        ]

        const rows: any[] = []
        logs.forEach(log => {
            const materials = log.materials || []
            if (materials.length === 0) {
                rows.push({
                    date: log.date ? format(new Date(log.date), 'dd/MM/yyyy') : '-',
                    code: log.machine_code,
                    task: log.task_name,
                    mat_name: '-',
                    mat_code: '-',
                    qty: '',
                    unit: '',
                    hours: log.hours_at_maintenance || '',
                    km: log.km_at_maintenance || '',
                    performer: log.performer || '',
                    notes: log.notes || ''
                })
            } else {
                materials.forEach((m: any) => {
                    rows.push({
                        date: log.date ? format(new Date(log.date), 'dd/MM/yyyy') : '-',
                        code: log.machine_code,
                        task: log.task_name,
                        mat_name: m.name,
                        mat_code: m.code,
                        qty: m.qty,
                        unit: m.unit,
                        hours: log.hours_at_maintenance || '',
                        km: log.km_at_maintenance || '',
                        performer: log.performer || '',
                        notes: log.notes || ''
                    })
                })
            }
        })

        exportToExcel([{
            name: "Sửa chữa",
            title: "BÁO CÁO CHI TIẾT LỊCH SỬ SỬA CHỮA & VẬT TƯ THAY THẾ",
            data: rows,
            columns
        }], `BC_SuaChua_${format(new Date(), 'ddMMyy')}`)
    }

    if (logs.length === 0) {
        return <div className="p-8 text-center text-gray-500 bg-white rounded-xl border border-dashed text-sm">Không có dữ liệu sửa chữa.</div>
    }

    return (
        <div className="space-y-4">
            <div className="flex justify-end">
                <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={handleExport}
                    className="bg-green-50 text-green-700 border-green-200 hover:bg-green-100 rounded-xl"
                >
                    <Download className="h-4 w-4 mr-2" /> Xuất Excel Sửa chữa
                </Button>
            </div>
            <div className="rounded-xl border bg-white shadow-sm overflow-hidden">
            <Table>
                <TableHeader>
                    <TableRow className="bg-gray-50/50">
                        <TableHead className="w-[120px]">Ngày</TableHead>
                        <TableHead className="w-[120px]">Mã Tài Sản</TableHead>
                        <TableHead className="w-[20%]">Nội dung sửa chữa</TableHead>
                        <TableHead className="w-[20%]">Vật tư thay thế</TableHead>
                        <TableHead className="w-[130px]">Giờ máy / Số KM</TableHead>
                        <TableHead>Người thực hiện</TableHead>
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
                                <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-100 font-bold">
                                    {log.machine_code}
                                </Badge>
                            </TableCell>
                            <TableCell>
                                <div className="flex items-start gap-2">
                                    <Wrench className="h-4 w-4 text-red-500 mt-0.5 shrink-0" />
                                    <span className="text-sm font-medium text-gray-900 leading-snug">{log.task_name}</span>
                                </div>
                            </TableCell>
                            <TableCell>
                                <div className="space-y-1">
                                    {log.materials && log.materials.length > 0 ? (
                                        log.materials.map((m: any, idx: number) => (
                                            <div key={idx} className="flex items-center gap-1.5 text-xs text-gray-600 bg-gray-50 px-2 py-0.5 rounded border border-gray-100 w-fit">
                                                <Package className="h-3 w-3 text-gray-400" />
                                                <span className="font-medium">{m.name}</span>
                                                <span className="text-blue-600 font-bold">x{m.qty}</span>
                                                <span className="text-gray-400">{m.unit}</span>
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
                                <p className="text-xs text-gray-500 line-clamp-2 max-w-[200px]" title={log.notes}>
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
