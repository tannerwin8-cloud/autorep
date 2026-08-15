"use client"

import { useState, useEffect } from "react"
import { Share, PlusSquare, ArrowDown, X, Smartphone, Download, Settings } from "lucide-react"
import { Button } from "@/components/ui/button"

export function PWAInstallOverlay() {
    const [show, setShow] = useState(false)
    const [platform, setPlatform] = useState<'ios' | 'android' | 'other'>('other')
    const [isStandalone, setIsStandalone] = useState(false)

    useEffect(() => {
        // 1. Check if already installed/standalone
        const isStandaloneMode = window.matchMedia('(display-mode: standalone)').matches
            || (window.navigator as any).standalone
            || document.referrer.includes('android-app://')

        setIsStandalone(isStandaloneMode)

        if (isStandaloneMode) return

        // 2. Detect Platform
        const userAgent = window.navigator.userAgent.toLowerCase()
        if (/iphone|ipad|ipod/.test(userAgent)) {
            setPlatform('ios')
        } else if (/android/.test(userAgent)) {
            setPlatform('android')
        }

        // 3. Show after delay if on mobile
        const isMobile = /iphone|ipad|ipod|android/.test(userAgent)
        if (isMobile) {
            const timer = setTimeout(() => {
                const dismissed = sessionStorage.getItem('pwa_prompt_dismissed')
                if (!dismissed) setShow(true)
            }, 1500)
            return () => clearTimeout(timer)
        }
    }, [])

    if (isStandalone || !show) return null

    return (
        <div className="fixed inset-0 z-[100] bg-slate-900/80 backdrop-blur-md flex items-end sm:items-center justify-center p-4 animate-in fade-in duration-300">
            <div className="bg-white w-full max-w-sm rounded-[32px] overflow-hidden shadow-2xl animate-in slide-in-from-bottom-10 duration-500">
                {/* Header with gradient */}
                <div className="bg-gradient-to-tr from-blue-600 to-indigo-600 p-8 text-white text-center relative">
                    <button
                        onClick={() => setShow(false)}
                        className="absolute top-4 right-4 p-2 bg-black/10 hover:bg-black/20 rounded-full transition-colors"
                    >
                        <X className="w-4 h-4" />
                    </button>

                    <div className="w-20 h-20 bg-white rounded-3xl shadow-xl mx-auto mb-4 flex items-center justify-center overflow-hidden">
                        <Smartphone className="w-10 h-10 text-blue-600" />
                    </div>
                    <h2 className="text-xl font-bold">Cài đặt Cập Nhật Giờ Xe</h2>
                    <p className="text-blue-100 text-sm opacity-90">Dành riêng cho Lái xe cập nhật ODO</p>
                </div>

                <div className="p-8 space-y-6">
                    <div className="space-y-4">
                        <p className="text-slate-600 text-sm font-medium text-center">
                            Để có trải nghiệm tốt nhất, hãy thêm ứng dụng vào màn hình chính:
                        </p>

                        {platform === 'ios' ? (
                            <div className="bg-slate-50 rounded-2xl p-4 space-y-4 border border-slate-100">
                                <div className="flex items-center gap-4">
                                    <div className="w-10 h-10 bg-white rounded-xl shadow-sm flex items-center justify-center shrink-0">
                                        <Share className="w-5 h-5 text-blue-600" />
                                    </div>
                                    <p className="text-sm text-slate-700">1. Nhấn nút <b>Chia sẻ</b> trên thanh công cụ Safari</p>
                                </div>
                                <div className="flex items-center gap-4">
                                    <div className="w-10 h-10 bg-white rounded-xl shadow-sm flex items-center justify-center shrink-0">
                                        <PlusSquare className="w-5 h-5 text-blue-600" />
                                    </div>
                                    <p className="text-sm text-slate-700">2. Chọn <b>"Thêm vào MH chính"</b> (Add to Home Screen)</p>
                                </div>
                            </div>
                        ) : (
                            <div className="bg-slate-50 rounded-2xl p-4 space-y-4 border border-slate-100">
                                <div className="flex items-center gap-4">
                                    <div className="w-10 h-10 bg-white rounded-xl shadow-sm flex items-center justify-center shrink-0 text-blue-600 font-bold">
                                        ⋮
                                    </div>
                                    <p className="text-sm text-slate-700">1. Nhấn biểu tượng <b>Ba chấm</b> ở góc trên bên phải</p>
                                </div>
                                <div className="flex items-center gap-4">
                                    <div className="w-10 h-10 bg-white rounded-xl shadow-sm flex items-center justify-center shrink-0">
                                        <Download className="w-5 h-5 text-blue-600" />
                                    </div>
                                    <p className="text-sm text-slate-700">2. Chọn <b>"Cài đặt ứng dụng"</b> hoặc <b>"Thêm vào MH chính"</b></p>
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="flex flex-col gap-3">
                        <Button
                            className="w-full bg-blue-600 hover:bg-blue-700 text-white h-12 rounded-2xl font-bold text-base shadow-lg shadow-blue-500/25"
                            onClick={() => {
                                setShow(false)
                                sessionStorage.setItem('pwa_prompt_dismissed', 'true')
                            }}
                        >
                            Tôi đã hiểu
                        </Button>
                        <button
                            className="text-slate-400 text-xs font-semibold hover:text-slate-600 transition-colors py-2"
                            onClick={() => {
                                setShow(false)
                                sessionStorage.setItem('pwa_prompt_dismissed', 'true')
                            }}
                        >
                            Để sau (Tiếp tục bản web)
                        </button>
                    </div>
                </div>

                {/* Bottom decorative bar */}
                <div className="h-1.5 bg-slate-100 w-16 mx-auto mb-2 rounded-full" />
            </div>
        </div>
    )
}
