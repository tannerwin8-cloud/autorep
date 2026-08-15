"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Bell, Info, AlertTriangle, XCircle, CheckCircle2, MoreHorizontal, Settings, Trash2, Calendar, LayoutGrid } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover"
import { ScrollArea } from "@/components/ui/scroll-area"
import { supabase } from "@/lib/supabaseClient"
import { cn } from "@/lib/utils"
import { useToast } from "@/hooks/use-toast"

interface Notification {
    id: string
    project_name: string | null
    title: string
    message: string | null
    type: 'info' | 'warning' | 'error' | 'success'
    is_read: boolean
    link_url?: string | null
    created_at: string
}

export function Notifications() {
    const router = useRouter()
    const [notifications, setNotifications] = useState<Notification[]>([])
    const [unreadCount, setUnreadCount] = useState(0)
    const [open, setOpen] = useState(false)
    const { toast } = useToast()

    const fetchNotifications = async () => {
        const { data, error } = await supabase
            .from('notifications')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(50)

        if (error) {
            console.error('Error fetching notifications:', error)
            return
        }

        const sortedData = (data || []).sort((a, b) => {
            const getWeight = (n: any) => n.type === 'error' ? 2 : (n.type === 'warning' ? 1 : 0)
            return getWeight(b) - getWeight(a) || new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        })

        setNotifications(sortedData)
        setUnreadCount(sortedData.filter(n => !n.is_read).length)
    }

    useEffect(() => {
        fetchNotifications()

        const channel = supabase
            .channel('notifications_changes')
            .on('postgres_changes',
                { event: 'INSERT', schema: 'public', table: 'notifications' },
                (payload) => {
                    const newNotif = payload.new as Notification
                    toast({
                        title: newNotif.title,
                        description: newNotif.message,
                        variant: newNotif.type === 'error' ? 'destructive' : 'default',
                    })
                    fetchNotifications()
                }
            )
            .subscribe()

        return () => {
            supabase.removeChannel(channel)
        }
    }, [])

    const markAsRead = async (id: string) => {
        await supabase
            .from('notifications')
            .update({ is_read: true })
            .eq('id', id)

        setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n))
        setUnreadCount(prev => Math.max(0, prev - 1))
    }

    const markAllAsRead = async () => {
        const unreadIds = notifications.filter(n => !n.is_read).map(n => n.id)
        if (unreadIds.length > 0) {
            await supabase
                .from('notifications')
                .update({ is_read: true })
                .in('id', unreadIds)
        }
        setNotifications(prev => prev.map(n => ({ ...n, is_read: true })))
        setUnreadCount(0)
    }

    const groupedNotifications = notifications.reduce((acc, notification) => {
        const project = notification.project_name || 'Hệ thống'
        if (!acc[project]) acc[project] = []
        acc[project].push(notification)
        return acc
    }, {} as Record<string, Notification[]>)

    const getIcon = (type: string) => {
        switch (type) {
            case 'warning': return <AlertTriangle className="h-4 w-4 text-amber-500" />
            case 'error': return <XCircle className="h-4 w-4 text-red-500" />
            case 'success': return <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            default: return <Info className="h-4 w-4 text-blue-500" />
        }
    }

    const formatRelativeTime = (dateString: string) => {
        const date = new Date(dateString)
        const now = new Date()
        const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000)
        if (diffInSeconds < 60) return 'Vừa xong'
        if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)} phút trước`
        if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)} giờ trước`
        return `${Math.floor(diffInSeconds / 86400)} ngày trước`
    }

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <Button variant="ghost" size="icon" className="relative h-10 w-10 hover:bg-slate-100 rounded-xl transition-all active:scale-95">
                    <Bell className="h-5 w-5 text-slate-600" />
                    {unreadCount > 0 && (
                        <span className="absolute top-2 right-2 h-[18px] min-w-[18px] px-1 flex items-center justify-center rounded-full bg-red-600 text-[10px] font-black text-white border-2 border-white shadow-sm transition-transform animate-in zoom-in duration-300">
                            {unreadCount > 99 ? '99+' : unreadCount}
                        </span>
                    )}
                </Button>
            </PopoverTrigger>
            <PopoverContent className="w-[360px] p-0 border-none shadow-2xl rounded-2xl overflow-hidden mt-2" align="end">
                {/* Header Section */}
                <div className="bg-slate-900 px-5 py-4 flex items-center justify-between">
                    <div>
                        <h4 className="font-black text-sm text-white flex items-center gap-2">
                            Thông báo
                            <span className="bg-blue-600 text-[10px] px-1.5 py-0.5 rounded-full font-bold">
                                {unreadCount}
                            </span>
                        </h4>
                        <p className="text-[10px] text-slate-400 font-bold uppercase mt-0.5 tracking-wider">
                            Cập nhật hệ thống Vincons
                        </p>
                    </div>
                    {unreadCount > 0 && (
                        <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 px-2.5 text-[10px] font-black text-slate-300 hover:text-white hover:bg-white/10 rounded-lg uppercase tracking-tight"
                            onClick={markAllAsRead}
                        >
                            Đã đọc hết
                        </Button>
                    )}
                </div>

                <ScrollArea className="h-[450px] bg-white">
                    <div className="flex flex-col">
                        {notifications.length === 0 ? (
                            <div className="flex flex-col items-center justify-center py-20 text-center px-6">
                                <div className="bg-slate-50 p-6 rounded-full mb-4 border border-slate-100 shadow-inner">
                                    <Bell className="h-10 w-10 text-slate-200" />
                                </div>
                                <p className="text-sm text-slate-600 font-black">Hết thông báo rồi!</p>
                                <p className="text-xs text-slate-400 mt-1 max-w-[200px] leading-relaxed">
                                    Hệ thống đang hoạt động rất tốt, không có sự cố nào cần chú ý.
                                </p>
                            </div>
                        ) : (
                            Object.entries(groupedNotifications)
                                .sort(([a], [b]) => a.localeCompare(b))
                                .map(([project, items]) => (
                                    <div key={project} className="group/project">
                                        {/* Project Title Header */}
                                        <div className="bg-slate-50/80 px-5 py-2.5 flex items-center justify-between sticky top-0 backdrop-blur-md z-10 border-b border-slate-100">
                                            <div className="flex items-center gap-2">
                                                <LayoutGrid className="w-3 h-3 text-slate-400" />
                                                <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
                                                    {project}
                                                </span>
                                            </div>
                                            <span className="text-[9px] font-black text-slate-400 bg-white border border-slate-200 px-1.5 py-0.5 rounded-md">
                                                {items.length}
                                            </span>
                                        </div>

                                        {/* Notification Items */}
                                        <div className="divide-y divide-slate-50">
                                            {items.map((item) => (
                                                <div
                                                    key={item.id}
                                                    className={cn(
                                                        "px-5 py-4 transition-all flex gap-3.5 text-left relative group cursor-pointer active:bg-slate-50",
                                                        !item.is_read ? "bg-blue-50/30" : "hover:bg-slate-50/50"
                                                    )}
                                                    onClick={() => {
                                                        markAsRead(item.id)
                                                        if (item.link_url) {
                                                            router.push(item.link_url)
                                                            setOpen(false)
                                                        }
                                                    }}
                                                >
                                                    {/* Notification Type Icon */}
                                                    <div className={cn(
                                                        "mt-0.5 shrink-0 w-8 h-8 rounded-xl flex items-center justify-center border",
                                                        item.type === 'error' ? "bg-red-50 border-red-100" :
                                                            item.type === 'warning' ? "bg-amber-50 border-amber-100" :
                                                                item.type === 'success' ? "bg-emerald-50 border-emerald-100" :
                                                                    "bg-blue-50 border-blue-100 shadow-sm"
                                                    )}>
                                                        {getIcon(item.type)}
                                                    </div>

                                                    <div className="flex-1 space-y-1 min-w-0">
                                                        <div className="flex justify-between items-start gap-2">
                                                            <p className={cn("text-xs font-black leading-tight truncate pr-2",
                                                                item.type === 'error' ? 'text-red-700' :
                                                                    item.type === 'warning' ? 'text-amber-700' :
                                                                        item.type === 'success' ? 'text-emerald-700' :
                                                                            "text-slate-900"
                                                            )}>
                                                                {item.title}
                                                            </p>
                                                            <div className="flex items-center gap-1 shrink-0 mt-0.5">
                                                                <Calendar className="w-2.5 h-2.5 text-slate-300" />
                                                                <span className="text-[9px] text-slate-400 font-bold whitespace-nowrap">
                                                                    {formatRelativeTime(item.created_at)}
                                                                </span>
                                                            </div>
                                                        </div>
                                                        <p className="text-[11px] text-slate-500 font-medium line-clamp-2 leading-relaxed italic">
                                                            {item.message}
                                                        </p>
                                                    </div>

                                                    {/* Unread Indicator Dot */}
                                                    {!item.is_read && (
                                                        <div className="absolute left-1.5 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-blue-600 shadow-[0_0_8px_rgba(37,99,235,0.6)]"></div>
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                ))
                        )}
                    </div>
                </ScrollArea>

                {/* Footer Section */}
                <div className="bg-slate-50 border-t border-slate-100 p-3 text-center">
                    <button
                        onClick={() => router.push('/notifications')}
                        className="text-[10px] font-black text-slate-400 hover:text-blue-600 transition-colors uppercase tracking-widest flex items-center justify-center gap-2 w-full"
                    >
                        Xem tất cả thông báo
                        <MoreHorizontal className="w-3 h-3" />
                    </button>
                </div>
            </PopoverContent>
        </Popover>
    )
}
