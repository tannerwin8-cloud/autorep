"use client"

import { useState, useEffect, useCallback } from "react"
import { useRouter } from "next/navigation"
import {
    Bell,
    Info,
    AlertTriangle,
    XCircle,
    CheckCircle2,
    Search,
    Trash2,
    Calendar,
    ChevronLeft,
    Filter,
    MoreVertical,
    Check,
    Settings
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { supabase } from "@/lib/supabaseClient"
import { cn } from "@/lib/utils"
import { useToast } from "@/hooks/use-toast"
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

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

export default function NotificationsPage() {
    const router = useRouter()
    const { toast } = useToast()
    const [notifications, setNotifications] = useState<Notification[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [searchQuery, setSearchQuery] = useState("")
    const [filter, setFilter] = useState<'all' | 'unread' | 'system'>('all')

    const fetchNotifications = useCallback(async () => {
        setIsLoading(true)
        const { data, error } = await supabase
            .from('notifications')
            .select('*')
            .order('created_at', { ascending: false })

        if (error) {
            console.error('Error fetching notifications:', error)
            toast({
                title: "Lỗi tải thông báo",
                description: "Không thể kết nối với máy chủ.",
                variant: "destructive"
            })
        } else {
            setNotifications(data || [])
        }
        setIsLoading(false)
    }, [supabase, toast])

    useEffect(() => {
        fetchNotifications()

        const channel = supabase
            .channel('notifications_page_changes')
            .on('postgres_changes',
                { event: '*', schema: 'public', table: 'notifications' },
                () => fetchNotifications()
            )
            .subscribe()

        return () => {
            supabase.removeChannel(channel)
        }
    }, [fetchNotifications])

    const markAsRead = async (id: string) => {
        const { error } = await supabase
            .from('notifications')
            .update({ is_read: true })
            .eq('id', id)

        if (error) {
            console.error('Error marking as read:', error)
        } else {
            setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n))
        }
    }

    const markAllAsRead = async () => {
        const unreadIds = notifications.filter(n => !n.is_read).map(n => n.id)
        if (unreadIds.length === 0) return

        const { error } = await supabase
            .from('notifications')
            .update({ is_read: true })
            .in('id', unreadIds)

        if (error) {
            toast({ title: "Lỗi", description: "Không thể cập nhật trạng thái.", variant: "destructive" })
        } else {
            setNotifications(prev => prev.map(n => ({ ...n, is_read: true })))
            toast({ title: "Thành công", description: "Đã đánh dấu tất cả là đã đọc." })
        }
    }

    const deleteNotification = async (id: string) => {
        const { error } = await supabase
            .from('notifications')
            .delete()
            .eq('id', id)

        if (error) {
            toast({ title: "Lỗi", description: "Không thể xóa thông báo.", variant: "destructive" })
        } else {
            setNotifications(prev => prev.filter(n => n.id !== id))
            toast({ title: "Đã xóa", description: "Thông báo đã được gỡ bỏ." })
        }
    }

    const getIcon = (type: string) => {
        switch (type) {
            case 'warning': return <AlertTriangle className="h-5 w-5 text-amber-500" />
            case 'error': return <XCircle className="h-5 w-5 text-red-500" />
            case 'success': return <CheckCircle2 className="h-5 w-5 text-emerald-500" />
            default: return <Info className="h-5 w-5 text-blue-500" />
        }
    }

    const formatFullTime = (dateString: string) => {
        const date = new Date(dateString)
        return date.toLocaleString('vi-VN', {
            hour: '2-digit',
            minute: '2-digit',
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        })
    }

    const filteredNotifications = notifications.filter(n => {
        const matchesSearch = (n.title?.toLowerCase() || "").includes(searchQuery.toLowerCase()) ||
            (n.message?.toLowerCase() || "").includes(searchQuery.toLowerCase())
        const matchesFilter = filter === 'all' ? true :
            filter === 'unread' ? !n.is_read :
                n.project_name === null
        return matchesSearch && matchesFilter
    })

    return (
        <div className="flex flex-col h-screen bg-slate-50 overflow-hidden">
            {/* Header */}
            <header className="bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between sticky top-0 z-20 shadow-sm lg:hidden">
                <div className="flex items-center gap-3">
                    <Button variant="ghost" size="icon" onClick={() => router.back()} className="rounded-full h-9 w-9">
                        <ChevronLeft className="h-5 w-5 text-slate-600" />
                    </Button>
                    <h1 className="font-black text-slate-900 text-lg tracking-tight uppercase">Thông báo</h1>
                </div>
                <div className="flex items-center gap-1">
                    <Button variant="ghost" size="icon" className="rounded-full h-9 w-9 text-slate-500" onClick={markAllAsRead}>
                        <Check className="h-5 w-5" />
                    </Button>
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="rounded-full h-9 w-9 text-slate-500">
                                <Filter className="h-4 w-4" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48 rounded-2xl p-2 shadow-xl border-slate-100">
                            <DropdownMenuItem onClick={() => setFilter('all')} className="rounded-xl font-bold text-xs gap-2">
                                <Bell className="w-3.5 h-3.5" /> Tất cả thông báo
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => setFilter('unread')} className="rounded-xl font-bold text-xs gap-2">
                                <div className="w-2 h-2 rounded-full bg-blue-600" /> Chưa đọc
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => setFilter('system')} className="rounded-xl font-bold text-xs gap-2">
                                <Settings className="w-3.5 h-3.5" /> Hệ thống
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            </header>

            {/* Main Content Area */}
            <div className="flex-1 flex flex-col max-w-4xl mx-auto w-full px-0 lg:px-6 lg:py-8 overflow-hidden">
                <div className="hidden lg:flex items-center justify-between mb-8">
                    <div>
                        <h1 className="text-3xl font-black text-slate-900 tracking-tight flex items-center gap-3">
                            Thông báo
                            <span className="bg-blue-600 text-white text-xs px-2.5 py-1 rounded-full font-bold">
                                {notifications.filter(n => !n.is_read).length}
                            </span>
                        </h1>
                        <p className="text-slate-500 font-bold uppercase text-[10px] tracking-widest mt-1">
                            Cập nhật thời gian thực từ hệ thống Vincons
                        </p>
                    </div>
                    <div className="flex gap-2">
                        <Button variant="outline" className="rounded-xl font-bold text-xs" onClick={markAllAsRead}>
                            Đánh dấu đã đọc
                        </Button>
                        <Button variant="outline" className="rounded-xl font-bold text-xs text-red-600 hover:text-red-700 hover:bg-red-50">
                            Xóa tất cả
                        </Button>
                    </div>
                </div>

                {/* Search Bar */}
                <div className="px-4 lg:px-0 mb-4 lg:mb-6">
                    <div className="relative group">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
                        <Input
                            placeholder="Tìm kiếm thông báo..."
                            className="bg-white border-slate-200 h-11 lg:h-12 pl-11 rounded-2xl shadow-sm focus-visible:ring-2 focus-visible:ring-blue-500 transition-all font-medium text-sm"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>
                </div>

                {/* Notifications List */}
                <div className="flex-1 bg-white lg:rounded-3xl shadow-xl lg:border border-slate-100 overflow-hidden flex flex-col">
                    <ScrollArea className="flex-1">
                        <div className="divide-y divide-slate-50">
                            {isLoading ? (
                                Array.from({ length: 5 }).map((_, i) => (
                                    <div key={i} className="p-6 animate-pulse flex gap-4">
                                        <div className="w-12 h-12 bg-slate-100 rounded-2xl shrink-0" />
                                        <div className="flex-1 space-y-3">
                                            <div className="h-4 bg-slate-100 rounded w-1/4" />
                                            <div className="h-3 bg-slate-50 rounded w-3/4" />
                                        </div>
                                    </div>
                                ))
                            ) : filteredNotifications.length === 0 ? (
                                <div className="flex flex-col items-center justify-center py-32 px-6">
                                    <div className="bg-slate-50 p-8 rounded-full mb-6 border border-slate-100">
                                        <Bell className="w-12 h-12 text-slate-200" />
                                    </div>
                                    <h3 className="text-lg font-black text-slate-900">Trống trơn!</h3>
                                    <p className="text-slate-400 text-sm mt-1 text-center max-w-xs">
                                        Không tìm thấy thông báo nào khớp với yêu cầu của bạn.
                                    </p>
                                </div>
                            ) : (
                                filteredNotifications.map((item) => (
                                    <div
                                        key={item.id}
                                        className={cn(
                                            "p-4 lg:p-6 transition-all flex gap-4 relative group cursor-pointer border-l-[4px] border-transparent",
                                            !item.is_read ? "bg-blue-50/20 border-blue-500" : "hover:bg-slate-50/50"
                                        )}
                                        onClick={() => {
                                            markAsRead(item.id)
                                            if (item.link_url) router.push(item.link_url)
                                        }}
                                    >
                                        <div className={cn(
                                            "shrink-0 w-12 h-12 rounded-2xl flex items-center justify-center border shadow-sm transition-transform group-active:scale-90",
                                            item.type === 'error' ? "bg-red-50 border-red-100" :
                                                item.type === 'warning' ? "bg-amber-50 border-amber-100" :
                                                    item.type === 'success' ? "bg-emerald-50 border-emerald-100" :
                                                        "bg-blue-50 border-blue-100"
                                        )}>
                                            {getIcon(item.type)}
                                        </div>

                                        <div className="flex-1 min-w-0 pr-8">
                                            <div className="flex items-center gap-2 mb-1">
                                                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest bg-slate-50 px-1.5 py-0.5 rounded border border-slate-100">
                                                    {item.project_name || "Hệ thống"}
                                                </span>
                                                <span className="text-[10px] text-slate-300 font-bold">•</span>
                                                <div className="flex items-center gap-1 text-[10px] text-slate-400 font-bold">
                                                    <Calendar className="w-3 h-3" />
                                                    {formatFullTime(item.created_at)}
                                                </div>
                                            </div>
                                            <h4 className={cn(
                                                "text-sm font-black leading-snug mb-1",
                                                item.type === 'error' ? "text-red-700" : "text-slate-900"
                                            )}>
                                                {item.title}
                                            </h4>
                                            <p className="text-[13px] text-slate-500 font-medium leading-relaxed line-clamp-2 italic">
                                                {item.message}
                                            </p>
                                        </div>

                                        {/* Actions Menu */}
                                        <div className="absolute right-3 top-4 lg:right-6 lg:top-6 opacity-0 group-hover:opacity-100 transition-opacity">
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                    <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full hover:bg-slate-100" onClick={(e) => e.stopPropagation()}>
                                                        <MoreVertical className="w-4 h-4 text-slate-400" />
                                                    </Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent align="end" className="rounded-2xl p-2 border-slate-100 shadow-xl">
                                                    <DropdownMenuItem onClick={(e) => {
                                                        e.stopPropagation()
                                                        deleteNotification(item.id)
                                                    }} className="text-red-600 focus:text-red-700 focus:bg-red-50 font-bold text-xs gap-2 rounded-xl">
                                                        <Trash2 className="w-3.5 h-3.5" /> Xóa thông báo
                                                    </DropdownMenuItem>
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </ScrollArea>
                </div>
            </div>
        </div>
    )
}
