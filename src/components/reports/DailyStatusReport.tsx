"use client"

import { useState, useMemo } from "react"
import { format } from "date-fns"
import { Download, RefreshCw, Printer, AlertCircle, CheckCircle2, MoreHorizontal } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { useRouter } from "next/navigation"
import { useProjectStore } from "@/store/useProjectStore"
import { Machine, DepartmentDescription } from "@/types/reports"
import { exportToExcel } from "@/lib/utils/excel"

interface DailyStatusReportProps {
    machines: Machine[]
    departmentDescriptions: DepartmentDescription[]
}

export function DailyStatusReport({ machines, departmentDescriptions }: DailyStatusReportProps) {
    const router = useRouter()
    const [date, setDate] = useState<Date>(new Date())
    const { selectedProject } = useProjectStore()

    const { summaryData, brokenMachines } = useMemo(() => {
        const filteredMachines = !selectedProject || selectedProject === 'all'
            ? machines
            : machines?.filter(m => 
                String(m.project_name) === String(selectedProject) || 
                String(m.project_id) === String(selectedProject) ||
                (selectedProject === '4' && m.project_name?.includes('Cổ Loa'))
            ) || []

        const idMap = new Map<string, string>()
        const codeMap = new Map<string, string>()

        departmentDescriptions?.forEach(d => {
            if (d.id) idMap.set(d.id, d.name)
            if (d.code) codeMap.set(String(d.code).trim().toLowerCase(), d.name)
        })

        const stats: Record<string, any> = {}

        filteredMachines?.forEach(m => {
            const pName = m.project_name || 'Khác'
            let dept = m.department || '(Không xác định)'

            if (m.department_id && idMap.has(m.department_id)) {
                dept = idMap.get(m.department_id)!
            } else if (m.department) {
                const deptCode = String(m.department).trim().toLowerCase()
                if (codeMap.has(deptCode)) {
                    dept = codeMap.get(deptCode)!
                }
            }

            const key = `${pName}|${dept}`

            if (!stats[key]) {
                stats[key] = {
                    projectName: pName,
                    department: dept,
                    totalQty: 0,
                    active: 0,
                    standby: 0,
                    brokenTotal: 0,
                    minor: 0,
                    major: 0,
                    waitingParts: 0
                }
            }

            stats[key].totalQty += 1
            if (m.status === 'active') stats[key].active += 1
            else if (m.status === 'standby') stats[key].standby += 1
            else if (m.status === 'maintenance') {
                stats[key].brokenTotal += 1
                stats[key].minor += 1
            } else if (m.status === 'broken') {
                stats[key].brokenTotal += 1
                stats[key].major += 1
            }

            const desc = (m.description || '').toLowerCase()
            if (desc.includes('vật tư') || desc.includes('phụ tùng')) {
                stats[key].waitingParts += 1
            }
        })

        const sorted = Object.values(stats).sort((a: any, b: any) => a.projectName.localeCompare(b.projectName))

        const brokenList = filteredMachines?.filter(m => m.status === 'broken' || m.status === 'maintenance').map(m => {
            let deptDisplay = m.department || '-'
            if (m.department_id && idMap.has(m.department_id)) {
                deptDisplay = idMap.get(m.department_id)!
            } else if (m.department) {
                const dCode = String(m.department).trim().toLowerCase()
                if (codeMap.has(dCode)) {
                    deptDisplay = codeMap.get(dCode)!
                }
            }

            return {
                project: m.project_name || 'N/A',
                department: deptDisplay,
                code: m.code,
                name: m.name,
                date: format(new Date(), 'yyyy-MM-dd'),
                status: m.status === 'broken' ? 'Hỏng nặng' : 'Hỏng nhỏ',
                issue: m.description || '-',
                cause: 'Kiểm tra kỹ thuật',
                partsOrdered: '-',
                partsArrived: '-'
            }
        }) || []

        return { summaryData: sorted, brokenMachines: brokenList }
    }, [machines, departmentDescriptions, selectedProject])

    const handleExport = () => {
        const columnsSummary = [
            { header: "Dự án", key: "projectName", width: 25 },
            { header: "Bộ phận", key: "department", width: 30 },
            { header: "Tổng số", key: "totalQty", width: 10 },
            { header: "Hoạt động", key: "active", width: 12 },
            { header: "Dự phòng", key: "standby", width: 12 },
            { header: "Hỏng", key: "brokenTotal", width: 10 },
            { header: "Nhẹ", key: "minor", width: 10 },
            { header: "Nặng", key: "major", width: 10 },
            { header: "Chờ VT", key: "waitingParts", width: 12 },
            { header: "Tỷ lệ hỏng (%)", key: "percent", width: 15 }
        ]

        const dataSummary = summaryData.map((s: any) => ({
            ...s,
            percent: s.totalQty > 0 ? ((s.brokenTotal / s.totalQty) * 100).toFixed(1) : "0.0"
        }))

        const columnsDetail = [
            { header: "Dự án", key: "project", width: 25 },
            { header: "Bộ phận", key: "department", width: 25 },
            { header: "Mã TS", key: "code", width: 15 },
            { header: "Tên TB", key: "name", width: 30 },
            { header: "Ngày hỏng", key: "date", width: 15 },
            { header: "Loại lỗi", key: "status", width: 15 },
            { header: "Nội dung hư hỏng", key: "issue", width: 40 },
            { header: "Nguyên nhân / Ghi chú", key: "cause", width: 30 }
        ]

        exportToExcel([
            { 
                name: "Thống kê Tổng hợp", 
                title: `BÁO CÁO TỔNG HỢP TÌNH TRẠNG MÁY MÓC THIẾT BỊ - NGÀY ${format(date, 'dd/MM/yyyy')}`,
                data: dataSummary, 
                columns: columnsSummary 
            },
            { 
                name: "Chi tiết Thiết bị Hỏng", 
                title: `DANH SÁCH CHI TIẾT MMMTB ĐANG HỎNG / SỬA CHỮA`,
                data: brokenMachines, 
                columns: columnsDetail 
            }
        ], `Bao_cao_Tinhtrang_MMTB_${format(date, 'dd-MM-yyyy')}`)
    }

    const renderTableBody = () => {
        if (summaryData.length === 0) return <tr><td colSpan={11} className="p-20 text-center text-slate-400">Không có dữ liệu thiết bị.</td></tr>

        const rows = []
        let i = 0
        while (i < summaryData.length) {
            const current: any = summaryData[i]
            const pName = current.projectName
            let count = 1
            while (i + count < summaryData.length && (summaryData[i + count] as any).projectName === pName) {
                count++
            }

            for (let j = 0; j < count; j++) {
                const row: any = summaryData[i + j]
                const percentBroken = row.totalQty > 0 ? ((row.brokenTotal / row.totalQty) * 100).toFixed(1) : "0.0"

                rows.push(
                    <tr key={`${pName}-${row.department}-${j}`} className="hover:bg-slate-50 transition-colors">
                        {j === 0 && (
                            <td className="p-4 border-r border-slate-100 font-bold bg-white align-top text-slate-800" rowSpan={count + 1}>
                                <div className="sticky top-20">{pName}</div>
                            </td>
                        )}
                        <td className="p-4 border-r border-slate-50 text-slate-600 font-medium">{row.department}</td>
                        <td className="p-4 border-r border-slate-50 text-center font-bold text-slate-700">{row.totalQty}</td>
                        <td className="p-4 border-r border-slate-50 text-center text-emerald-600 font-black">{row.active}</td>
                        <td className="p-4 border-r border-slate-50 text-center text-blue-500 font-bold">{row.standby || 0}</td>
                        <td className="p-4 border-r border-slate-50 text-center text-rose-600 font-black">{row.brokenTotal}</td>
                        <td className="p-4 border-r border-slate-50 text-center text-orange-500 font-medium">{row.minor}</td>
                        <td className="p-4 border-r border-slate-50 text-center text-rose-400 font-medium">{row.major}</td>
                        <td className="p-4 border-r border-slate-50 text-center font-black text-rose-700 bg-rose-50/30">{row.waitingParts}</td>
                        <td className="p-4 border-r border-slate-50 text-center font-black text-slate-400">{percentBroken}%</td>
                        <td className="p-4"></td>
                    </tr>
                )
            }

            let pTotal = 0, pActive = 0, pStandby = 0, pBroken = 0, pMinor = 0, pMajor = 0, pWait = 0
            for (let k = 0; k < count; k++) {
                const r: any = summaryData[i + k]
                pTotal += r.totalQty; pActive += r.active; pStandby += r.standby
                pBroken += r.brokenTotal; pMinor += r.minor; pMajor += r.major; pWait += r.waitingParts
            }
            const pPercent = pTotal > 0 ? ((pBroken / pTotal) * 100).toFixed(1) : "0.0"

            rows.push(
                <tr key={`total-${pName}`} className="bg-slate-50 font-black text-[11px] text-slate-900 uppercase border-b border-slate-200">
                    <td className="p-3 text-right bg-slate-100/50">TỔNG {pName}</td>
                    <td className="p-3 text-center border-r border-slate-200 font-black">{pTotal}</td>
                    <td className="p-3 text-center border-r border-slate-200 font-black text-emerald-700">{pActive}</td>
                    <td className="p-3 text-center border-r border-slate-200 font-black text-blue-600">{pStandby}</td>
                    <td className="p-3 text-center border-r border-slate-200 font-black text-rose-700">{pBroken}</td>
                    <td className="p-3 text-center border-r border-slate-200">{pMinor}</td>
                    <td className="p-3 text-center border-r border-slate-200">{pMajor}</td>
                    <td className="p-3 text-center border-r border-slate-200 text-rose-800 bg-rose-100/50">{pWait}</td>
                    <td className="p-3 text-center border-r border-slate-200 text-slate-500">{pPercent}%</td>
                    <td className="p-3"></td>
                </tr>
            )
            i += count
        }
        return rows
    }

    return (
        <div className="space-y-6 animate-in fade-in duration-500">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white/80 backdrop-blur-md p-4 rounded-2xl border border-slate-200 shadow-sm sticky top-0 z-10 mr-1">
                <div className="flex items-center gap-4">
                    <div className="flex flex-col">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1 mb-1">Ngày báo cáo</span>
                        <input
                            type="date"
                            value={format(date, 'yyyy-MM-dd')}
                            onChange={(e) => e.target.valueAsDate && setDate(e.target.valueAsDate)}
                            className="h-10 px-4 bg-slate-50 border-none rounded-xl text-sm font-bold text-slate-700 focus:ring-2 focus:ring-blue-500"
                        />
                    </div>
                </div>
                <div className="flex gap-2 w-full sm:w-auto">
                    <Button variant="ghost" onClick={() => router.refresh()} size="icon" className="rounded-xl text-slate-400 hover:text-blue-600">
                        <RefreshCw className="w-4 h-4" />
                    </Button>
                    <Button variant="outline" className="flex-1 sm:flex-none border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50">
                        <Printer className="w-4 h-4 mr-2" /> In
                    </Button>
                    <Button onClick={handleExport} className="flex-1 sm:flex-none bg-blue-600 hover:bg-blue-700 rounded-xl shadow-lg shadow-blue-200">
                        <Download className="w-4 h-4 mr-2" /> Xuất Excel
                    </Button>
                </div>
            </div>

            <div className="hidden md:block bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
                <table className="w-full text-left border-collapse">
                    <thead>
                        <tr className="bg-slate-50/50 text-slate-500 text-[10px] font-black uppercase tracking-widest border-b border-slate-100">
                            <th className="p-4 w-40 border-r border-slate-100">Dự án</th>
                            <th className="p-4 w-48 border-r border-slate-100">Bộ phận</th>
                            <th className="p-4 text-center border-r border-slate-100">Tổng</th>
                            <th className="p-4 text-center border-r border-slate-100 text-emerald-600">Sống</th>
                            <th className="p-4 text-center border-r border-slate-100 text-blue-600">Dự phòng</th>
                            <th className="p-4 text-center border-r border-slate-100 text-rose-600">Hỏng</th>
                            <th className="p-4 text-center border-r border-slate-100 text-orange-500">Nhẹ</th>
                            <th className="p-4 text-center border-r border-slate-100 text-rose-400">Nặng</th>
                            <th className="p-4 text-center border-r border-slate-100 text-rose-800 bg-rose-50/50">Chờ VT</th>
                            <th className="p-4 text-center border-r border-slate-100">% Hỏng</th>
                            <th className="p-4">Ghi chú</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {renderTableBody()}
                    </tbody>
                </table>
            </div>

            {/* Mobile View omitted for brevity or handled similarly */}
            {/* Details List */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 mt-8 shadow-sm overflow-hidden">
                <div className="flex items-center justify-between mb-6">
                    <h3 className="font-black text-base uppercase text-slate-900 flex items-center gap-2">
                        <div className="w-1.5 h-6 bg-rose-500 rounded-full"></div>
                        Chi tiết hỏng & sửa chữa
                    </h3>
                    <Button 
                        variant="ghost" 
                        size="sm" 
                        className="text-[10px] font-black uppercase text-blue-600 hover:bg-blue-50"
                        onClick={() => router.push('?tab=details')}
                    >
                        Xem toàn bộ lịch sử »
                    </Button>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left border-collapse border border-slate-100">
                        <thead className="bg-slate-50/50 text-slate-500 font-black uppercase tracking-tighter">
                            <tr>
                                <th className="p-3 border-r border-slate-100">Dự án</th>
                                <th className="p-3 border-r border-slate-100">Bộ phận</th>
                                <th className="p-3 border-r border-slate-100">Mã TS</th>
                                <th className="p-3 border-r border-slate-100">Thiết bị</th>
                                <th className="p-3 border-r border-slate-100">Ngày</th>
                                <th className="p-3 border-r border-slate-100 text-rose-600">Lỗi</th>
                                <th className="p-3">Ghi chú</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                            {brokenMachines.length > 0 ? brokenMachines.map((m: any, idx) => (
                                <tr key={idx} className="hover:bg-slate-50 transition-colors">
                                    <td className="p-3 border-r border-slate-50 font-medium">{m.project}</td>
                                    <td className="p-3 border-r border-slate-50">{m.department}</td>
                                    <td className="p-3 border-r border-slate-50 font-black text-blue-600">{m.code}</td>
                                    <td className="p-3 border-r border-slate-50 text-[10px] font-bold text-slate-400">{m.name}</td>
                                    <td className="p-3 border-r border-slate-50 font-mono italic opacity-60 text-[10px]">{format(new Date(m.date), 'dd/MM/yyyy')}</td>
                                    <td className="p-3 border-r border-slate-50 text-rose-600 font-bold">{m.issue}</td>
                                    <td className="p-3 flex items-center justify-center pt-3 opacity-20"><MoreHorizontal className="w-4 h-4" /></td>
                                </tr>
                            )) : (
                                <tr>
                                    <td colSpan={7} className="p-12 text-center bg-emerald-50/30">
                                        <CheckCircle2 className="w-10 h-10 mx-auto mb-3 text-emerald-400" />
                                        <p className="font-bold text-emerald-800">Tất cả vận hành ổn định!</p>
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
