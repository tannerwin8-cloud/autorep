"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import {
    LayoutDashboard,
    Truck,
    FileText,
    ClipboardList,
    PlusCircle,
    Wrench
} from "lucide-react"

export function MobileNav() {
    const pathname = usePathname()

    const navItems = [
        { title: "Bảng tin", icon: LayoutDashboard, href: "/" },
        { title: "Thiết bị", icon: Truck, href: "/vehicles" },
        { title: "Hành động", icon: PlusCircle, href: "/repairs/request", isAction: true },
        { title: "Nhật trình", icon: ClipboardList, href: "/logs" },
        { title: "Sửa chữa", icon: Wrench, href: "/repairs" },
    ]

    return (
        <div className="md:hidden fixed bottom-6 left-4 right-4 z-50 h-16 bg-white/90 backdrop-blur-xl border border-white/20 rounded-3xl flex items-center justify-around shadow-[0_20px_50px_rgba(0,0,0,0.2)] px-2">
            {navItems.map((item) => (
                <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                        "flex flex-col items-center justify-center gap-1 flex-1 h-full relative",
                        item.isAction ? "-mt-10" : "",
                        pathname === item.href && !item.isAction
                            ? "text-blue-600"
                            : "text-slate-400"
                    )}
                >
                    {item.isAction ? (
                        <div className="w-14 h-14 bg-blue-600 rounded-full flex items-center justify-center text-white shadow-lg shadow-blue-500/50 border-4 border-white ring-2 ring-blue-50/50">
                            <PlusCircle className="h-8 w-8" />
                        </div>
                    ) : (
                        <>
                            <item.icon className={cn("h-5 w-5", pathname === item.href ? "stroke-[2.5px]" : "stroke-2")} />
                            <span className={cn("text-[9px] font-bold tracking-tight uppercase", pathname === item.href ? "opacity-100" : "opacity-60")}>
                                {item.title}
                            </span>
                            {pathname === item.href && (
                                <div className="absolute -bottom-1 w-1.5 h-1.5 rounded-full bg-blue-600" />
                            )}
                        </>
                    )}
                </Link>
            ))}
        </div>
    )
}
