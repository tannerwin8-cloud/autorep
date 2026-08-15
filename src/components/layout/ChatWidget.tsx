"use client"

import { MessageCircle, X } from "lucide-react"
import { useState, useEffect } from "react"
import { cn } from "@/lib/utils"
import { useIsMobile } from "@/hooks/use-mobile"

export function ChatWidget() {
    const [isVisible, setIsVisible] = useState(true)
    const [isMounted, setIsMounted] = useState(false)

    const isMobile = useIsMobile()

    useEffect(() => {
        setIsMounted(true)
        // Check if user previously closed it in this session
        const isHidden = sessionStorage.getItem('chat_hidden') === 'true'
        if (isHidden) setIsVisible(false)

        // Listen for mobile nav trigger - but only if we want to allow it on mobile
        // For now, per user request, we hide the bubble on mobile.
    }, [])

    const handleClose = (e: React.MouseEvent) => {
        e.stopPropagation()
        setIsVisible(false)
        sessionStorage.setItem('chat_hidden', 'true')
    }

    if (!isMounted || !isVisible || isMobile) return null

    return (
        <div className={cn(
            "hidden md:block fixed bottom-6 right-6 z-[60] group animate-in slide-in-from-right-10 duration-500"
        )}>
            <div className="relative">
                {/* Close Button - Only visible on hover/mobile interaction */}
                <button
                    onClick={handleClose}
                    className="absolute -top-2 -left-2 bg-slate-800 text-white rounded-full p-1 shadow-lg opacity-0 group-hover:opacity-100 transition-opacity z-10 hover:bg-slate-900 border border-slate-700"
                >
                    <X className="w-3 h-3" />
                </button>

                {/* Main Action Button */}
                <button
                    className="h-14 w-14 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-600 text-white shadow-xl flex items-center justify-center hover:scale-110 active:scale-95 transition-all duration-300 relative group"
                >
                    <div className="absolute inset-0 rounded-full bg-blue-400 animate-ping opacity-20 group-hover:opacity-0 transition-opacity"></div>
                    <MessageCircle className="h-7 w-7 relative z-10" />

                    {/* Badge */}
                    <div className="absolute top-0 right-0 h-4 w-4 bg-red-500 border-2 border-white rounded-full"></div>
                </button>

                {/* Tooltip for desktop */}
                <div className="absolute right-full mr-4 top-1/2 -translate-y-1/2 bg-slate-900 text-white px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity shadow-xl hidden md:block">
                    Hỗ trợ AI 24/7
                    <div className="absolute top-1/2 -translate-y-1/2 left-full border-4 border-transparent border-l-slate-900"></div>
                </div>
            </div>
        </div>
    )
}
