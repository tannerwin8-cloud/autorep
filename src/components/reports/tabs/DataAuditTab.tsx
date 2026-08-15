"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { AlertTriangle, CheckCircle2, AlertCircle, ArrowRight } from "lucide-react"

import { DataAnomaly } from "@/types/reports"

interface DataAuditTabProps {
    dataAnomalies: DataAnomaly[]
}

export function DataAuditTab({ dataAnomalies }: DataAuditTabProps) {
    return (
        <div className="space-y-6">
            <Card className="border-none shadow-sm overflow-hidden rounded-2xl">
                <CardHeader className="bg-white border-b border-slate-50">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-red-50 rounded-lg">
                            <AlertTriangle className="w-5 h-5 text-red-600" />
                        </div>
                        <div>
                            <CardTitle className="text-lg">Phát hiện dữ liệu bất thường</CardTitle>
                            <CardDescription>Danh sách các bản ghi nhật trình có dấu hiệu sai sót (nhập lùi giờ, nhảy giờ quá nhanh).</CardDescription>
                        </div>
                    </div>
                </CardHeader>
                <CardContent className="p-0">
                    <div className="divide-y divide-slate-100">
                        {dataAnomalies.length === 0 ? (
                            <div className="p-10 text-center text-slate-400">
                                <div className="mx-auto w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mb-4">
                                    <CheckCircle2 className="w-8 h-8 text-emerald-500" />
                                </div>
                                <p className="font-medium text-slate-600">Dữ liệu sạch!</p>
                                <p className="text-sm">Không phát hiện bất thường nào trong các bản ghi gần đây.</p>
                            </div>
                        ) : (
                            dataAnomalies.map((item, idx) => (
                                <div key={idx} className="p-4 flex items-center justify-between hover:bg-slate-50/50 transition-colors">
                                    <div className="flex items-start gap-4">
                                        <div className={`mt-1 h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${item.type === 'error' ? 'bg-red-100 text-red-600' : 'bg-amber-100 text-amber-600'
                                            }`}>
                                            {item.type === 'error' ? <AlertCircle className="w-5 h-5" /> : <AlertTriangle className="w-5 h-5" />}
                                        </div>
                                        <div>
                                            <div className="flex items-center gap-2 mb-1">
                                                <span className="font-bold text-slate-900">{item.machine_code}</span>
                                                <span className="text-xs text-slate-400">•</span>
                                                <span className="text-xs font-medium text-slate-500">{new Date(item.date).toLocaleDateString('vi-VN')}</span>
                                            </div>
                                            <p className="text-sm text-slate-600">{item.message}</p>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <Button variant="ghost" size="sm" className="text-blue-600 hover:text-blue-700 hover:bg-blue-50">
                                            Kiểm tra xe <ArrowRight className="w-3 h-3 ml-1" />
                                        </Button>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </CardContent>
            </Card>
        </div>
    )
}
