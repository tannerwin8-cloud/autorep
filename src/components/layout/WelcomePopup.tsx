"use client"

import { useEffect, useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Wrench } from "lucide-react"

export function WelcomePopup() {
    const [open, setOpen] = useState(false)

    useEffect(() => {
        // Check session storage to show only once per session
        const hasShown = sessionStorage.getItem("vincons_welcome_shown")
        if (!hasShown) {
            setOpen(true)
            sessionStorage.setItem("vincons_welcome_shown", "true")
        }
    }, [])

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogContent className="sm:max-w-md bg-gradient-to-br from-slate-900 to-blue-950 border-blue-500/30 text-white shadow-2xl">
                <DialogHeader className="flex flex-col items-center">
                    <div className="w-20 h-20 bg-white/10 backdrop-blur-sm rounded-2xl flex items-center justify-center mb-4 ring-1 ring-white/20 shadow-inner">
                        <Wrench className="w-10 h-10 text-white" />
                    </div>
                    <DialogTitle className="text-center text-xl font-bold uppercase text-yellow-400 leading-normal tracking-wide">
                        PHIÊN BẢN THỬ NGHIỆM<br />
                        <span className="text-white text-base font-semibold">PHÒNG KỸ THUẬT SỬA CHỮA</span>
                    </DialogTitle>
                </DialogHeader>

                <div className="text-center space-y-6 py-4">
                    <div className="space-y-1">
                        <p className="text-slate-400 text-xs uppercase tracking-widest font-semibold">Được viết bởi</p>
                        <div className="bg-white/5 p-4 rounded-xl border border-white/10 backdrop-blur-md">
                            <p className="font-black text-xl text-white mb-1">ĐỖ THÁI SƠN</p>
                            <div className="inline-block px-3 py-1 rounded-full bg-blue-500/20 border border-blue-500/30">
                                <p className="text-xs font-bold text-blue-300">NHÂN VIÊN KỸ THUẬT - PKTSC CỔ LOA</p>
                            </div>
                        </div>
                    </div>

                    <div className="space-y-3">
                        <p className="text-sm text-slate-300 font-medium">
                            Có bất kỳ đóng góp hay ý kiến,<br />hãy gửi về Zalo:
                        </p>
                        <a
                            href="https://zalo.me/0975421439"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="group relative flex items-center justify-center gap-3 bg-blue-600 hover:bg-blue-500 text-white px-6 py-4 rounded-2xl font-bold transition-all shadow-lg shadow-blue-900/50 hover:shadow-blue-600/50 hover:-translate-y-1"
                        >
                            <div className="bg-white/20 p-1.5 rounded-lg group-hover:scale-110 transition-transform">
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
                                    <path d="M1.5 8.67v8.58a3 3 0 003 3h15a3 3 0 003-3V8.67l-8.928 5.493a3 3 0 01-3.144 0L1.5 8.67z" />
                                    <path d="M22.5 6.908V6.75a3 3 0 00-3-3h-15a3 3 0 00-3 3v.158l9.714 5.978a1.5 1.5 0 001.572 0L22.5 6.908z" />
                                </svg>
                            </div>
                            <span className="text-lg tracking-wide">0975.421.439</span>
                        </a>
                    </div>
                </div>

                <DialogFooter className="sm:justify-center">
                    <Button
                        onClick={() => setOpen(false)}
                        className="w-full bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 hover:border-slate-600 h-10 rounded-xl"
                    >
                        Đã hiểu & Bắt đầu sử dụng
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    )
}
