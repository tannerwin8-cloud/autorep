import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Loader2, CheckCircle, AlertCircle } from 'lucide-react';

interface BatchProgressProps {
    current: number;
    total: number;
    successCount: number;
    errorCount: number;
    currentBatch?: string;
}

export function BatchProgress({ current, total, successCount, errorCount, currentBatch }: BatchProgressProps) {
    const percentage = total > 0 ? Math.round((current / total) * 100) : 0;

    return (
        <Card className="rounded-2xl border-2 border-blue-200 bg-blue-50/50">
            <CardHeader className="pb-3">
                <CardTitle className="text-sm font-black text-blue-800 flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    ĐANG XỬ LÝ HÀNG LOẠT
                </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
                {/* Progress Bar */}
                <div className="space-y-2">
                    <div className="flex justify-between text-xs font-bold">
                        <span className="text-slate-600">Tiến độ</span>
                        <span className="text-blue-600">{current}/{total} xe ({percentage}%)</span>
                    </div>
                    <Progress value={percentage} className="h-3" />
                </div>

                {/* Stats Grid */}
                <div className="grid grid-cols-3 gap-3">
                    <div className="bg-white rounded-xl p-3 text-center">
                        <div className="text-2xl font-black text-blue-600">{current}</div>
                        <div className="text-[10px] font-bold text-slate-500 uppercase">Đã xử lý</div>
                    </div>
                    <div className="bg-white rounded-xl p-3 text-center">
                        <div className="text-2xl font-black text-green-600 flex items-center justify-center gap-1">
                            <CheckCircle className="w-5 h-5" />
                            {successCount}
                        </div>
                        <div className="text-[10px] font-bold text-slate-500 uppercase">Thành công</div>
                    </div>
                    <div className="bg-white rounded-xl p-3 text-center">
                        <div className="text-2xl font-black text-red-600 flex items-center justify-center gap-1">
                            <AlertCircle className="w-5 h-5" />
                            {errorCount}
                        </div>
                        <div className="text-[10px] font-bold text-slate-500 uppercase">Lỗi</div>
                    </div>
                </div>

                {/* Current Item */}
                {currentBatch && (
                    <div className="bg-white rounded-xl p-3 border border-blue-100">
                        <div className="text-[10px] font-black text-slate-400 uppercase mb-1">Đang xử lý</div>
                        <div className="text-sm font-black text-blue-700">{currentBatch}</div>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
