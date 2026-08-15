"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import Image from "next/image"
import { cn } from "@/lib/utils"
import {
    LayoutDashboard,
    Truck,
    FileText,
    Database,
    Wrench,
    Search,
    RefreshCw,
    BookOpen,
    AlertTriangle,
    Settings,
    GraduationCap,
    LogOut,
    Smartphone,
    Radio,
    Package,
    Activity,
    ShoppingCart,
    ClipboardList,
    BookMarked
} from "lucide-react"
import { useRouter } from "next/navigation"
import { auth } from "@/lib/firebaseClient"
import { signOut } from "firebase/auth"
import { ProjectSelector } from "./ProjectSelector"
import { usePermission } from "@/hooks/usePermission"
import { PERMISSIONS } from "@/constants/permissions"

interface SidebarProps {
    className?: string
    hideLogo?: boolean
}

export function Sidebar({ className, hideLogo = false }: SidebarProps) {
    const pathname = usePathname()
    const router = useRouter()
    const { user, can, loading } = usePermission()

    const handleLogout = async () => {
        try {
            localStorage.removeItem('vincons_user');
            await fetch('/api/auth/logout', { method: 'POST' });
            await signOut(auth);
        } catch (error) {
            console.error('Logout error:', error);
        } finally {
            window.location.href = '/login';
        }
    }

    const isWarehouseKeeper = user?.role === 'warehouse_keeper';

    const sections = isWarehouseKeeper ? [
        {
            title: "QUẢN TRỊ KHO",
            items: [
                { title: "Bảng điều khiển kho", icon: LayoutDashboard, href: "/warehouse", permission: PERMISSIONS.WAREHOUSE_VIEW },
                { title: "Tồn kho & Phụ tùng", icon: Package, href: "/warehouse", permission: PERMISSIONS.WAREHOUSE_VIEW },
                { title: "Lịch sử Xuất/Nhập", icon: RefreshCw, href: "/warehouse?tab=history", permission: PERMISSIONS.WAREHOUSE_HISTORY },
                { title: "Yêu cầu vật tư (BM01)", icon: FileText, href: "/repairs", permission: PERMISSIONS.REPAIR_VIEW },
            ],
        }
    ] : [
        {
            title: "TỔNG QUAN",
            items: [
                { title: "Bảng điều khiển", icon: LayoutDashboard, href: "/" },
                { title: "Phiếu sửa chữa", icon: RefreshCw, href: "/repairs", permission: PERMISSIONS.REPAIR_VIEW },
                { title: "Báo cáo Tổng hợp", icon: FileText, href: "/reports", permission: PERMISSIONS.REPORTS_VIEW },
            ],
        },
        {
            title: "QUẢN LÝ VẬN HÀNH",
            items: [
                { title: "Quản lý Xe & Máy", icon: Truck, href: "/vehicles", permission: PERMISSIONS.MACHINE_VIEW_COUNT },
                { title: "Nhật ký Hoạt động", icon: FileText, href: "/logs", permission: PERMISSIONS.LOGS_VIEW },
                { title: "Lịch sử sửa chữa", icon: Wrench, href: "/maintenance", permission: PERMISSIONS.REPAIR_VIEW },
            ],
        },

        {
            title: "HỖ TRỢ KỸ THUẬT",
            items: [
                { title: "Hướng dẫn Bảo dưỡng", icon: Wrench, href: "/technical/maintenance-guide", permission: PERMISSIONS.TECHNICAL_VIEW },
                { title: "Tra cứu Mã lỗi", icon: AlertTriangle, href: "/technical/error-codes", permission: PERMISSIONS.TECHNICAL_VIEW },

            ],
        },
        {
            title: "CÀI ĐẶT & HỆ THỐNG",
            items: [

                { title: "Cấu hình Hệ thống", icon: Settings, href: "/settings", permission: PERMISSIONS.SETTINGS_MANAGE },
            ],
        },
    ]

    // Filter items based on permissions
    const filteredSections = sections.map(section => ({
        ...section,
        items: section.items.filter(item => {
            const hasPermission = !item.permission || can(item.permission);
            if (item.title === 'Kiểm tra Hệ thống') {
                console.log(`[Sidebar] Item: ${item.title}, HasPerm: ${hasPermission}, UserRole: ${user?.role}`);
            }
            return hasPermission;
        })
    })).filter(section => section.items.length > 0);

    return (
        <div className={cn("h-full w-64 bg-[#1e293b] text-white border-r flex flex-col", className)}>
            {!hideLogo && (
                <div className="p-6 border-b border-white/10 mb-4">
                    <div className="flex items-center justify-center">
                        <span className="text-2xl font-black tracking-tighter text-white bg-[#123788] px-3 py-1 rounded-lg shadow-lg">
                            Training
                        </span>
                    </div>
                </div>
            )}

            <div className="flex-1 overflow-y-auto space-y-6 px-3">
                <div className="lg:hidden mb-2 px-1">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 px-3">Dự án làm việc</p>
                    <ProjectSelector />
                </div>

                {loading ? (
                    <div className="space-y-6 px-1 animate-pulse">
                        <div className="space-y-3">
                            <div className="h-2 bg-slate-700/50 rounded w-16 ml-4" />
                            <div className="space-y-2">
                                {[1, 2, 3].map(i => (
                                    <div key={i} className="flex items-center rounded-xl px-4 py-3 bg-white/5 gap-3 h-[44px]">
                                        <div className="w-4 h-4 bg-slate-700/50 rounded-full" />
                                        <div className="h-3 bg-slate-700/50 rounded w-24" />
                                    </div>
                                ))}
                            </div>
                        </div>
                        <div className="space-y-3">
                            <div className="h-2 bg-slate-700/50 rounded w-28 ml-4" />
                            <div className="space-y-2">
                                {[1, 2, 3, 4].map(i => (
                                    <div key={i} className="flex items-center rounded-xl px-4 py-3 bg-white/5 gap-3 h-[44px]">
                                        <div className="w-4 h-4 bg-slate-700/50 rounded-full" />
                                        <div className="h-3 bg-slate-700/50 rounded w-32" />
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                ) : (
                    filteredSections.map((section, i) => (
                        <div key={i}>
                            {section.title && (
                                <h3 className="mb-2 px-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                    {section.title}
                                </h3>
                            )}
                            <div className="space-y-1">
                                {section.items.map((item) => (
                                    <Link
                                        key={item.href}
                                        href={item.href}
                                        prefetch={false}
                                        className={cn(
                                            "flex items-center rounded-xl px-4 py-3 text-sm font-medium transition-all duration-200 group",
                                            pathname === item.href
                                                ? "bg-blue-600 text-white shadow-lg shadow-blue-900/50"
                                                : "text-slate-300 hover:bg-white/5 hover:text-white"
                                        )}
                                    >
                                        <item.icon className={cn("mr-3 h-4 w-4 transition-colors", pathname === item.href ? "text-white" : "text-slate-400 group-hover:text-white")} />
                                        {item.title}
                                    </Link>
                                ))}
                            </div>
                        </div>
                    ))
                )}
            </div>

            <div className="px-6 py-4 border-t border-white/10 mt-auto">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center font-bold text-xs" suppressHydrationWarning>
                            {user?.name?.substring(0, 2).toUpperCase() || 'VC'}
                        </div>
                        <div className="max-w-[120px]">
                            <div className="flex items-center gap-1.5 mb-0.5">
                                <p className="text-sm font-medium truncate">{user?.name || 'User'}</p>
                                {isWarehouseKeeper && (
                                    <span className="bg-emerald-500/20 text-emerald-400 text-[9px] font-black px-1.5 py-0.5 rounded border border-emerald-500/30 uppercase tracking-tighter shadow-sm">Thủ kho</span>
                                )}
                            </div>
                            <p className="text-[10px] text-slate-400 truncate">@{user?.username || 'vincons'}</p>
                        </div>
                    </div>
                    <button
                        onClick={handleLogout}
                        className="p-2 hover:bg-white/10 rounded-full text-slate-400 hover:text-red-400 transition-colors"
                        title="Đăng xuất"
                    >
                        <LogOut className="w-5 h-5" />
                    </button>
                </div>
            </div>
        </div>
    )
}
