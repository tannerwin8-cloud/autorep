"use client"

import React, { useState, useEffect } from 'react'
import { 
    Shield, 
    ShieldAlert, 
    Monitor, 
    Smartphone, 
    Globe, 
    Clock, 
    Ban, 
    Unlock, 
    Search,
    RefreshCcw,
    User,
    ChevronRight,
    AlertCircle,
    Activity,
    Info,
    HelpCircle,
    Server,
    Zap,
    History,
    ShieldCheck,
    ArrowRight,
    MapPin,
    Cpu,
    Lock,
    Eye,
    Settings2,
    Bug
} from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { 
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from "@/components/ui/tooltip"
import { createClient } from '@/utils/supabase/client'
import { formatDistanceToNow } from 'date-fns'
import { vi } from 'date-fns/locale'
import { useToast } from "@/hooks/use-toast"

const supabase = createClient()

interface SecurityManagerProps {
    initialActivities: any[]
    initialBlockedIps: any[]
    currentUser: any
}

export function SecurityManager({ initialActivities, initialBlockedIps, currentUser }: SecurityManagerProps) {
    const [activities, setActivities] = useState(initialActivities)
    const [blockedIps, setBlockedIps] = useState(initialBlockedIps)
    const [loading, setLoading] = useState(false)
    const [search, setSearch] = useState('')
    const { toast } = useToast()

    useEffect(() => {
        refreshData()
    }, [])

    const refreshData = async () => {
        setLoading(true)
        try {
            const { data: act } = await supabase
                .from('login_activities')
                .select('*, users(name, username, role)')
                .order('last_active_at', { ascending: false })
                .limit(50)
            
            const { data: blk } = await supabase
                .from('blocked_ips')
                .select('*, users!blocked_by(name)')
                .order('blocked_at', { ascending: false })

            if (act) setActivities(act)
            if (blk) setBlockedIps(blk)
            
            toast({
                title: "Đã cập nhật",
                description: "Dữ liệu bảo mật mới nhất đã được tải xuống.",
            })
        } catch (e) {
            console.error(e)
        } finally {
            setLoading(false)
        }
    }

    const handleBlockIp = async (ip: string) => {
        if (!confirm(`CẢNH BÁO BẢO MẬT: Bạn có chắc chắn muốn CHẶN địa chỉ IP: ${ip}? 
Hành động này sẽ ngăn cản MỌI tài khoản truy cập từ mạng này vào hệ thống Vincons.`)) return

        setLoading(true)
        try {
            const { error } = await supabase
                .from('blocked_ips')
                .insert({
                    ip_address: ip,
                    reason: `Bị chặn bởi Quản trị viên Vincons vào lúc ${new Date().toLocaleString('vi-VN')}`,
                    blocked_by: currentUser.id
                })

            if (error) throw error
            
            toast({
                title: "Đã chặn IP",
                description: `Địa chỉ ${ip} đã được thêm vào danh sách đen.`,
                variant: "destructive"
            })
            refreshData()
        } catch (e: any) {
            toast({
                title: "Lỗi",
                description: e.message,
                variant: "destructive"
            })
        } finally {
            setLoading(false)
        }
    }

    const handleUnblockIp = async (ip: string) => {
        setLoading(true)
        try {
            const { error } = await supabase
                .from('blocked_ips')
                .delete()
                .eq('ip_address', ip)

            if (error) throw error
            
            toast({
                title: "Đã gỡ chặn",
                description: `Địa chỉ ${ip} đã có thể truy cập lại hệ thống.`,
            })
            refreshData()
        } catch (e: any) {
            toast({
                title: "Lỗi",
                description: e.message,
                variant: "destructive"
            })
        } finally {
            setLoading(false)
        }
    }

    const getDeviceIcon = (ua: string) => {
        const lower = ua.toLowerCase()
        if (lower.includes('mobi') || lower.includes('android') || lower.includes('iphone')) return <Smartphone className="w-3.5 h-3.5" />
        return <Monitor className="w-3.5 h-3.5" />
    }

    const filteredActivities = activities.filter(a => 
        a.users?.name?.toLowerCase().includes(search.toLowerCase()) || 
        a.ip_address.includes(search) ||
        a.users?.username?.toLowerCase().includes(search.toLowerCase())
    )

    // Sort: Online first
    const sortedActivities = [...filteredActivities].sort((a, b) => {
        if (a.is_online === b.is_online) return 0
        return a.is_online ? -1 : 1
    })

    return (
      <TooltipProvider>
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
            {/* Quick Stats / Guide */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Card className="rounded-[32px] border-none shadow-sm bg-white dark:bg-slate-900 overflow-hidden relative group hover:shadow-xl transition-all duration-500">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/5 rounded-full -mr-16 -mt-16 blur-3xl group-hover:bg-emerald-500/10 transition-colors"></div>
                    <CardHeader className="pb-3 px-8 pt-8">
                        <CardTitle className="text-xs font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                           <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
                           Phiên đang chạy
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="px-8 pb-8">
                        <div className="flex items-end gap-3">
                           <span className="text-5xl font-black text-slate-900 dark:text-white tracking-tighter">{activities.filter(a => a.is_online).length}</span>
                           <span className="text-xs text-slate-400 font-bold uppercase mb-2 tracking-widest">Tài khoản online</span>
                        </div>
                    </CardContent>
                </Card>

                <Card className="rounded-[32px] border-none shadow-sm bg-white dark:bg-slate-900 overflow-hidden relative group hover:shadow-xl transition-all duration-500">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-red-500/5 rounded-full -mr-16 -mt-16 blur-3xl group-hover:bg-red-500/10 transition-colors"></div>
                    <CardHeader className="pb-3 px-8 pt-8">
                        <CardTitle className="text-xs font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                           <ShieldAlert className="w-4 h-4 text-red-500" />
                           Danh sách đen
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="px-8 pb-8">
                        <div className="flex items-end gap-3">
                           <span className="text-5xl font-black text-red-600 tracking-tighter">{blockedIps.length}</span>
                           <span className="text-xs text-slate-400 font-bold uppercase mb-2 tracking-widest">IP bị chặn</span>
                        </div>
                    </CardContent>
                </Card>

                <Card className="rounded-[32px] border-none shadow-xl bg-slate-900 text-white overflow-hidden relative">
                    <Zap className="absolute -right-2 -bottom-2 w-24 h-24 text-blue-500/10" />
                    <CardContent className="p-8 space-y-4">
                        <h4 className="text-blue-400 font-black text-xs uppercase tracking-widest flex items-center gap-2">
                           <ShieldCheck className="w-4 h-4" />
                           Trung tâm Bảo vệ Vincons
                        </h4>
                        <p className="text-xs text-slate-400 leading-relaxed font-medium">
                           Giám sát thời gian thực mọi phiên đăng nhập. Nhấn **Chặn IP** để ngắt kết nối ngay lập tức nếu phát hiện dấu hiệu xâm nhập.
                        </p>
                    </CardContent>
                </Card>
            </div>

            {/* Filter Bar */}
            <div className="flex flex-col sm:flex-row justify-between items-center gap-6 bg-white dark:bg-slate-900 p-4 rounded-[28px] border border-slate-100 dark:border-slate-800 shadow-sm">
                <div className="relative w-full sm:w-96 group">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 w-4 h-4 group-focus-within:text-blue-600 transition-colors" />
                    <Input 
                        placeholder="Tìm theo tên, mã NV hoặc IP..." 
                        className="pl-12 rounded-2xl bg-slate-50 dark:bg-slate-950 border-none h-12 text-sm font-bold shadow-inner"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                </div>
                <Button 
                    variant="outline" 
                    onClick={refreshData} 
                    disabled={loading} 
                    className="rounded-2xl h-12 px-8 gap-3 border-slate-100 dark:border-slate-800 text-slate-600 dark:text-slate-300 font-black tracking-tight hover:bg-slate-50 dark:hover:bg-slate-800 transition-all active:scale-95 shadow-sm"
                >
                    <RefreshCcw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                    Cập nhật
                </Button>
            </div>

            <Tabs defaultValue="sessions" className="w-full">
                <TabsList className="bg-slate-100 dark:bg-slate-800 p-1 rounded-2xl w-fit h-14">
                    <TabsTrigger value="sessions" className="rounded-xl px-10 h-full gap-2 font-black uppercase text-[10px] tracking-widest data-[state=active]:bg-white dark:data-[state=active]:bg-slate-900 data-[state=active]:shadow-lg data-[state=active]:text-blue-600 transition-all">
                        <Activity className="w-3.5 h-3.5" />
                        Đang hoạt động ({activities.length})
                    </TabsTrigger>
                    <TabsTrigger value="blocked" className="rounded-xl px-10 h-full gap-2 font-black uppercase text-[10px] tracking-widest data-[state=active]:bg-white dark:data-[state=active]:bg-slate-900 data-[state=active]:shadow-lg data-[state=active]:text-red-600 transition-all">
                        <Ban className="w-3.5 h-3.5 text-red-500" />
                        Danh sách Chặn ({blockedIps.length})
                    </TabsTrigger>
                </TabsList>

                <TabsContent value="sessions" className="mt-8 space-y-4">
                    {sortedActivities.length === 0 ? (
                        <div className="text-center py-20 bg-white dark:bg-slate-900 rounded-[40px] border-2 border-dashed border-slate-100 dark:border-slate-800">
                            <Monitor className="w-16 h-16 text-slate-100 dark:text-slate-800 mx-auto mb-6" />
                            <p className="text-slate-400 font-black uppercase tracking-widest text-[10px]">Chưa có phiên hoạt động nào.</p>
                        </div>
                    ) : (
                        <div className="grid gap-4">
                            {sortedActivities.map((act) => {
                                const isBlocked = blockedIps.some(b => b.ip_address === act.ip_address)
                                return (
                                    <div key={act.id} className={`bg-white dark:bg-slate-900 p-6 rounded-[32px] border-2 transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-6 group ${act.is_online ? 'border-emerald-100 dark:border-emerald-900/30 shadow-lg shadow-emerald-500/5' : 'border-slate-50 dark:border-slate-800/50'}`}>
                                        <div className="flex items-center gap-6">
                                            <div className="relative shrink-0">
                                                <div className={`w-16 h-16 rounded-[24px] flex items-center justify-center shadow-2xl transition-all duration-500 group-hover:rotate-6 ${act.is_online ? 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-emerald-500/20' : 'bg-slate-100 dark:bg-slate-800 text-slate-300'}`}>
                                                    <User className="w-8 h-8" strokeWidth={1.5} />
                                                </div>
                                                {act.is_online && (
                                                   <div className="absolute -top-1 -right-1 w-5 h-5 bg-emerald-500 rounded-full border-4 border-white dark:border-slate-900 animate-pulse"></div>
                                                )}
                                            </div>
                                            
                                            <div className="space-y-2">
                                                <div className="flex items-center gap-3">
                                                    <h4 className={`text-xl font-black tracking-tight ${act.is_online ? 'text-slate-900 dark:text-white' : 'text-slate-400'}`}>
                                                       {act.users?.name || 'Thành viên mới'}
                                                    </h4>
                                                    <Badge className={`px-2 py-0.5 text-[9px] font-black uppercase tracking-widest border-none ${act.is_online ? 'bg-emerald-100 text-emerald-600' : 'bg-slate-100 dark:bg-slate-800 text-slate-400'}`}>
                                                       {act.users?.role || 'User'}
                                                    </Badge>
                                                    {isBlocked && <Badge variant="destructive" className="text-[9px] font-black uppercase px-2 py-0.5">Blocked</Badge>}
                                                </div>
                                                
                                                <div className="flex flex-wrap items-center gap-4 text-[11px] font-bold">
                                                    <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-50 dark:bg-slate-800/50 rounded-xl text-slate-500 dark:text-slate-400">
                                                        <Globe className="w-3.5 h-3.5 text-blue-500" />
                                                        <span>IP: {act.ip_address}</span>
                                                    </div>

                                                    <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-50 dark:bg-slate-800/50 rounded-xl text-slate-500 dark:text-slate-400">
                                                        {getDeviceIcon(act.user_agent)}
                                                        <span className="max-w-[150px] truncate">{act.user_agent}</span>
                                                    </div>

                                                    <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-50 dark:bg-slate-800/50 rounded-xl text-slate-500 dark:text-slate-400">
                                                        <Clock className="w-3.5 h-3.5 text-orange-500" />
                                                        <span>{formatDistanceToNow(new Date(act.last_active_at), { addSuffix: true, locale: vi })}</span>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                        
                                        <div className="flex items-center gap-3">
                                            {isBlocked ? (
                                                <div className="flex items-center gap-3 px-6 py-3 bg-red-50 dark:bg-red-950/20 text-red-600 rounded-2xl font-black text-xs uppercase tracking-widest border border-red-100 dark:border-red-900/30">
                                                   <ShieldAlert className="w-4 h-4" />
                                                   Hệ thống đã chặn
                                                </div>
                                            ) : (
                                                <Button 
                                                    size="sm" 
                                                    variant="outline" 
                                                    className="rounded-2xl h-12 px-8 text-red-600 border-red-100 dark:border-red-900/30 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-700 transition-all font-black text-xs gap-2 active:scale-95 group/btn shadow-sm"
                                                    onClick={() => handleBlockIp(act.ip_address)}
                                                >
                                                    <Ban className="w-4 h-4 transition-transform group-hover/btn:rotate-12" />
                                                    Chặn IP
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                    )}
                </TabsContent>

                <TabsContent value="blocked" className="mt-8 space-y-6">
                    {blockedIps.length === 0 ? (
                        <div className="text-center py-20 bg-white dark:bg-slate-900 rounded-[40px] border-2 border-dashed border-slate-100 dark:border-slate-800">
                            <ShieldCheck className="w-16 h-16 text-emerald-100 dark:text-emerald-950/30 mx-auto mb-6" />
                            <p className="text-slate-400 font-black uppercase tracking-widest text-[10px]">Chưa có địa chỉ nào bị cấm.</p>
                        </div>
                    ) : (
                        <div className="grid gap-4">
                            {blockedIps.map((blk) => (
                                <div key={blk.id} className="bg-white dark:bg-slate-900 p-6 rounded-[32px] border-l-[8px] border-l-red-500 border border-slate-100 dark:border-slate-800 shadow-xl shadow-red-500/5 flex items-center justify-between gap-6 relative overflow-hidden group">
                                    <div className="flex items-center gap-6">
                                        <div className="w-16 h-16 bg-red-50 dark:bg-red-950/20 rounded-[24px] flex items-center justify-center shrink-0">
                                            <Ban className="w-8 h-8 text-red-600" />
                                        </div>
                                        <div className="space-y-1">
                                            <div className="flex items-center gap-3">
                                                <span className="text-2xl font-black text-slate-900 dark:text-white font-mono tracking-tighter">{blk.ip_address}</span>
                                                <Badge className="bg-red-500 text-white border-none font-black text-[9px] uppercase tracking-widest px-2 py-0.5">Blacklisted</Badge>
                                            </div>
                                            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-bold leading-relaxed">
                                                Lý do: <span className="text-slate-800 dark:text-slate-200 italic font-black">"{blk.reason || 'Không rõ lý do'}"</span> • Bởi: <span className="text-blue-600 font-black">{blk.users?.name || 'Hệ thống'}</span> • {formatDistanceToNow(new Date(blk.blocked_at), { addSuffix: true, locale: vi })}
                                            </p>
                                        </div>
                                    </div>
                                    
                                    <Button 
                                        variant="outline" 
                                        size="sm" 
                                        className="h-12 rounded-2xl px-8 bg-white dark:bg-slate-900 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 text-emerald-600 border-emerald-100 dark:border-emerald-900/30 hover:border-emerald-300 transition-all font-black text-xs gap-2 active:scale-95 shadow-sm"
                                        onClick={() => handleUnblockIp(blk.ip_address)}
                                    >
                                        <Unlock className="w-4 h-4" />
                                        Gỡ chặn
                                    </Button>
                                </div>
                            ))}
                        </div>
                    )}

                    <div className="p-10 bg-amber-50 dark:bg-amber-950/10 rounded-[40px] border border-amber-100 dark:border-amber-900/20 flex gap-8 mt-12 animate-in fade-in zoom-in duration-1000">
                        <div className="w-14 h-14 bg-amber-100 dark:bg-amber-900/30 rounded-2xl flex items-center justify-center shrink-0">
                           <AlertCircle className="w-7 h-7 text-amber-600" />
                        </div>
                        <div>
                            <h5 className="font-black text-amber-900 dark:text-amber-200 text-xl tracking-tight mb-2 uppercase">Giao thức An toàn của Vincons</h5>
                            <p className="text-sm text-amber-800/80 dark:text-amber-200/60 leading-relaxed font-bold">
                                Khi bạn chặn một IP, toàn bộ các thiết bị đang dùng chung mạng đó sẽ bị ngắt kết nối ngay lập tức. Hãy kiểm tra kỹ trước khi thực hiện để tránh ảnh hưởng đến các nhân viên khác trong văn phòng.
                            </p>
                        </div>
                    </div>
                </TabsContent>
            </Tabs>
        </div>
      </TooltipProvider>
    )
}
