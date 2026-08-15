import prisma from '@/lib/prisma';
import { requireRole } from '@/app/actions/authActions';
import { ShieldCheck, Activity, User, MonitorSmartphone, Clock } from 'lucide-react';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = 'force-dynamic';

export default async function AuditLogsPage() {
    // Chỉ admin hoặc super_admin mới xem được log bảo mật
    await requireRole(['super_admin', 'admin', 'admin_tong']);

    const logs = await prisma.audit_logs.findMany({
        orderBy: { created_at: 'desc' },
        take: 100 // Chỉ lấy 100 log gần nhất
    });

    const getActionColor = (action: string) => {
        if (action.includes('DELETE')) return 'bg-rose-50 text-rose-600 border-rose-100';
        if (action.includes('UPDATE')) return 'bg-amber-50 text-amber-600 border-amber-100';
        if (action.includes('CREATE')) return 'bg-emerald-50 text-emerald-600 border-emerald-100';
        return 'bg-blue-50 text-blue-600 border-blue-100';
    }

    return (
        <div className="min-h-screen bg-[#f8fafc] dark:bg-slate-950 pb-20">
            {/* Header */}
            <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-0 z-50">
                <div className="container mx-auto max-w-7xl px-4 py-4 flex items-center gap-4">
                    <div className="h-12 w-12 bg-slate-900 rounded-2xl flex items-center justify-center shadow-lg dark:shadow-none">
                        <ShieldCheck className="h-7 w-7 text-white" />
                    </div>
                    <div>
                        <h1 className="text-xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                            SECURITY AUDIT LOGS
                            <Badge variant="outline" className="text-[10px] uppercase font-black bg-slate-100 text-slate-600 border-slate-200">Admin Only</Badge>
                        </h1>
                        <p className="text-xs font-bold text-slate-400 uppercase tracking-tighter">Theo dõi các hành động nhạy cảm trong hệ thống</p>
                    </div>
                </div>
            </div>

            <div className="container mx-auto max-w-7xl px-4 py-8 space-y-8">
                <Card className="border-none shadow-sm bg-white dark:bg-slate-900 rounded-[32px] overflow-hidden">
                    <CardHeader className="p-8 border-b border-slate-50 dark:border-slate-800">
                        <CardTitle className="text-xl font-black flex items-center gap-2">
                            <Activity className="w-6 h-6 text-slate-700 dark:text-slate-300" />
                            100 Hoạt động gần nhất
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="p-0 overflow-x-auto">
                        <Table>
                            <TableHeader className="bg-slate-50/50 dark:bg-slate-800/50">
                                <TableRow>
                                    <TableHead className="pl-8 font-black text-[10px] uppercase text-slate-400">Thời gian</TableHead>
                                    <TableHead className="font-black text-[10px] uppercase text-slate-400">Hành động</TableHead>
                                    <TableHead className="font-black text-[10px] uppercase text-slate-400">Người dùng</TableHead>
                                    <TableHead className="font-black text-[10px] uppercase text-slate-400">Chi tiết (JSON)</TableHead>
                                    <TableHead className="font-black text-[10px] uppercase text-slate-400">IP Client</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {logs.map((log) => (
                                    <TableRow key={log.id} className="group hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                                        <TableCell className="pl-8 py-4">
                                            <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
                                                <Clock className="w-3.5 h-3.5" />
                                                {log.created_at ? new Date(log.created_at).toLocaleString('vi-VN') : '-'}
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            <Badge variant="outline" className={`font-black text-[10px] uppercase tracking-wider ${getActionColor(log.action)}`}>
                                                {log.action}
                                            </Badge>
                                            <div className="text-[10px] text-slate-400 font-bold mt-1">
                                                {log.resource_type}: <span className="font-mono">{log.resource_id?.substring(0,8)}...</span>
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            <div className="flex items-center gap-2">
                                                <div className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center">
                                                    <User className="w-3 h-3 text-slate-500" />
                                                </div>
                                                <div>
                                                    <div className="font-bold text-xs text-slate-700 dark:text-slate-300">{log.actor_username}</div>
                                                    <div className="text-[10px] font-bold text-slate-400 uppercase">{log.actor_role}</div>
                                                </div>
                                            </div>
                                        </TableCell>
                                        <TableCell className="max-w-[300px]">
                                            <pre className="text-[10px] font-mono text-slate-500 bg-slate-50 dark:bg-slate-950 p-2 rounded-xl overflow-x-auto border border-slate-100 dark:border-slate-800">
                                                {log.details ? JSON.stringify(log.details) : 'null'}
                                            </pre>
                                        </TableCell>
                                        <TableCell>
                                            <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-slate-400">
                                                <MonitorSmartphone className="w-3.5 h-3.5" />
                                                {log.ip_address || 'unknown'}
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                ))}
                                {logs.length === 0 && (
                                    <TableRow>
                                        <TableCell colSpan={5} className="text-center py-10 text-slate-400 font-bold">
                                            Chưa có dữ liệu Audit Log
                                        </TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
