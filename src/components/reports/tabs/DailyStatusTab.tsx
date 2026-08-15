"use client"

import { DailyStatusReport } from "@/components/reports/DailyStatusReport"

import { Machine, DepartmentDescription } from "@/types/reports"

interface DailyStatusTabProps {
    machines: Machine[]
    departmentDescriptions: DepartmentDescription[]
    recentLogs: any[]
}

export function DailyStatusTab({ machines, departmentDescriptions, recentLogs }: DailyStatusTabProps) {
    return (
        <div className="space-y-6">
            <DailyStatusReport
                machines={machines}
                departmentDescriptions={departmentDescriptions}
            />

            {/* DEBUG SECTION */}
            <div className="mt-12 border-t border-slate-200 pt-8">
                <h3 className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-4">
                    Dữ liệu Nhật trình Gốc (50 bản ghi mới nhất) - {new Date().toLocaleDateString('vi-VN')}
                </h3>
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                    <div className="overflow-x-auto">
                        <table className="w-full text-xs text-left">
                            <thead className="bg-slate-50 font-semibold text-slate-500 border-b border-slate-200">
                                <tr>
                                    <th className="p-3">Mã Xe</th>
                                    <th className="p-3">Ngày (Date)</th>
                                    <th className="p-3">Thời điểm gửi (Created At)</th>
                                    <th className="p-3">Giờ xe</th>
                                    <th className="p-3">Ghi chú</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {recentLogs && recentLogs.length > 0 ? recentLogs.map((log: any) => (
                                    <tr key={log.id} className="hover:bg-slate-50">
                                        <td className="p-3 font-bold text-blue-600">{log.machine_code}</td>
                                        <td className="p-3 font-mono">{log.date || '-'}</td>
                                        <td className="p-3 text-slate-500">{new Date(log.created_at).toLocaleString('vi-VN')}</td>
                                        <td className="p-3">{log.hours_next || log.hours_added}</td>
                                        <td className="p-3 text-slate-500 max-w-xs truncate">{log.note}</td>
                                    </tr>
                                )) : (
                                    <tr>
                                        <td colSpan={5} className="p-8 text-center text-slate-400">Không có dữ liệu nhật trình nào gần đây.</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    )
}
