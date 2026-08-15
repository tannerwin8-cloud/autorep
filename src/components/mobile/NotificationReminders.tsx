"use client"

import { useState, useEffect } from 'react'
import { Bell, BellOff, CheckCircle2 } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function NotificationReminders() {
    const [permission, setPermission] = useState<NotificationPermission>('default')

    useEffect(() => {
        if ('Notification' in window) {
            setPermission(Notification.permission)

            // Auto-trigger permission request if not determined
            // Browsers often require a click, but we attempt it here or show a clear button
            if (Notification.permission === 'default') {
                const timer = setTimeout(() => {
                    requestPermission()
                }, 1000)
                return () => clearTimeout(timer)
            }
        }
    }, [])

    const requestPermission = async () => {
        if (!('Notification' in window)) return
        try {
            const result = await Notification.requestPermission()
            setPermission(result)
            if (result === 'granted') {
                new Notification('Cập Nhật Giờ Xe', {
                    body: 'Chế độ nhắc nhở 18:00 đã được bật thành công trên thanh trạng thái.'
                })
            }
        } catch (e) {
            console.error(e)
        }
    }

    if (permission === 'granted') {
        return (
            <div className="bg-emerald-500/10 p-4 rounded-2xl border border-emerald-500/20 flex items-center gap-3 mt-4 animate-in fade-in slide-in-from-top-1">
                <div className="w-10 h-10 bg-emerald-500 rounded-xl flex items-center justify-center shrink-0 shadow-lg shadow-emerald-500/20">
                    <CheckCircle2 className="w-6 h-6 text-white" />
                </div>
                <div className="text-xs">
                    <p className="font-bold text-emerald-900">Thông báo hệ thống: ĐANG BẬT</p>
                    <p className="text-emerald-700/80">Bạn sẽ nhận được nhắc nhở lúc 18:00 hàng ngày.</p>
                </div>
            </div>
        )
    }

    if (permission === 'denied') {
        return (
            <div className="bg-red-50 p-4 rounded-2xl border border-red-100 flex items-start gap-3 mt-4">
                <BellOff className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                <div className="text-xs text-red-800">
                    <p className="font-bold">Cảnh báo: Thông báo hệ thống bị chặn</p>
                    <p>Vui lòng vào cài đặt trình duyệt để cho phép thông báo nếu bạn muốn nhận nhắc nhở 18:00.</p>
                </div>
            </div>
        )
    }

    return (
        <div className="bg-blue-600 p-4 rounded-2xl text-white flex flex-col gap-3 mt-4 shadow-lg shadow-blue-500/20">
            <div className="flex items-center gap-3">
                <Bell className="w-6 h-6 shrink-0" />
                <div className="text-xs">
                    <p className="font-bold">Kích hoạt thông báo hệ thống</p>
                    <p className="opacity-90">Vui lòng nhấn 'Cho phép' trên màn hình để nhận nhắc nhở 18h.</p>
                </div>
            </div>
            <Button
                onClick={requestPermission}
                className="bg-white text-blue-600 hover:bg-white/90 font-bold h-10 rounded-xl w-full"
            >
                Cài đặt ngay
            </Button>
        </div>
    )
}
