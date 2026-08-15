"use client"

import { Bell, Menu, Search, User, Settings, LogOut, ChevronDown } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { ProjectSelector } from "./ProjectSelector"
import { Notifications } from "./Notifications"
import Link from "next/link"
import { auth } from "@/lib/firebaseClient"
import { signOut } from "firebase/auth"
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet"
import { Sidebar } from "./Sidebar"
import { useRouter } from "next/navigation"
import { useState, useEffect } from "react"
import { cn } from "@/lib/utils"
import { ROLE_LABELS } from "@/constants/permissions"

export function Header() {
    const router = useRouter()
    const [currentUser, setCurrentUser] = useState<any>(null)
    const [scrolled, setScrolled] = useState(false)

    const userRoleLabel = currentUser?.role ? (ROLE_LABELS[currentUser.role] || currentUser.role) : 'Quản trị viên'

    useEffect(() => {
        const stored = localStorage.getItem('vincons_user')
        if (stored) {
            try {
                setCurrentUser(JSON.parse(stored))
            } catch (e) {
                console.error("Error parsing user data", e)
            }
        }

        const handleScroll = () => {
            setScrolled(window.scrollY > 0)
        }
        window.addEventListener('scroll', handleScroll)
        return () => window.removeEventListener('scroll', handleScroll)
    }, [])

    const handleLogout = async () => {
        try {
            localStorage.removeItem('vincons_user');
            await fetch('/api/auth/logout', { method: 'POST' });
            await signOut(auth);
        } catch (error) {
            console.error('Logout error:', error);
        } finally {
            // Force a full page reload to clear all states and redirect to login
            window.location.href = '/login';
        }
    }

    return (
        <header className={cn(
            "sticky top-0 z-40 flex h-16 items-center gap-4 px-4 md:px-6 transition-all duration-300",
            scrolled ? "bg-white/80 backdrop-blur-md shadow-md border-b" : "bg-white border-b"
        )}>
            <Sheet>
                <SheetTrigger asChild>
                    <Button variant="ghost" size="icon" className="lg:hidden hover:bg-slate-100 rounded-xl">
                        <Menu className="h-5 w-5" />
                        <span className="sr-only">Menu</span>
                    </Button>
                </SheetTrigger>
                <SheetContent side="left" className="p-0 w-64 border-none bg-[#0f172a]">
                    <Sidebar className="w-full h-full" />
                </SheetContent>
            </Sheet>

            <div className="flex-1 flex items-center gap-4">
                <div className="hidden lg:flex items-center gap-2 mr-4">
                    {/* Logo removed to avoid duplication with Sidebar */}
                </div>

                <div className="relative group max-w-sm w-full">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
                    <Input
                        type="search"
                        placeholder="Tìm kiếm nhanh..."
                        className="w-full h-10 bg-slate-100/50 border-none pl-10 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:bg-white transition-all rounded-xl"
                    />
                </div>
            </div>

            <div className="flex items-center gap-2 md:gap-4">
                <div className="hidden md:block w-[200px]">
                    <ProjectSelector />
                </div>

                <div className="h-8 w-px bg-slate-200 hidden md:block" />

                <div className="flex items-center gap-1 md:gap-3">
                    <Notifications />

                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="ghost" className="h-11 pl-2 pr-1 rounded-xl hover:bg-slate-100 transition-colors flex items-center gap-2 group">
                                <Avatar className="h-8 w-8 border-2 border-white ring-1 ring-slate-200 group-hover:ring-blue-200 transition-all">
                                    <AvatarImage src="/placeholder-avatar.jpg" alt={currentUser?.username || "user"} />
                                    <AvatarFallback className="bg-blue-600 text-white font-bold text-[10px]">
                                        {currentUser?.name?.substring(0, 2).toUpperCase() || 'AD'}
                                    </AvatarFallback>
                                </Avatar>
                                <div className="hidden lg:flex flex-col items-start mr-1">
                                    <span className="text-xs font-bold text-slate-700 leading-none">{currentUser?.name || 'Administrator'}</span>
                                    <span className="text-[10px] text-slate-500 font-medium">{userRoleLabel}</span>
                                </div>
                                <ChevronDown className="h-3.5 w-3.5 text-slate-400 group-hover:text-slate-600 transition-transform duration-300 group-data-[state=open]:rotate-180" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent className="w-64 p-2 rounded-2xl shadow-2xl border-slate-100 animate-in fade-in zoom-in-95 duration-200" align="end">
                            <DropdownMenuLabel className="px-3 py-3">
                                <div className="flex flex-col space-y-1">
                                    <p className="text-sm font-bold text-slate-900 leading-none">{currentUser?.name || 'Administrator'}</p>
                                    <div className="flex items-center gap-2">
                                        <p className="text-[11px] font-medium text-slate-500 flex items-center gap-1">
                                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                            {currentUser?.username || 'admin@vincons.com'}
                                        </p>
                                        <span className="text-[10px] bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded font-bold uppercase tracking-tighter border border-blue-100">
                                            {userRoleLabel}
                                        </span>
                                    </div>
                                </div>
                            </DropdownMenuLabel>
                            <DropdownMenuSeparator className="mx-1 my-1" />
                            <div className="space-y-1">
                                <DropdownMenuItem asChild className="rounded-xl cursor-pointer focus:bg-blue-50 focus:text-blue-700 py-2.5">
                                    <Link href="/profile" className="flex items-center">
                                        <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center mr-3">
                                            <User className="h-4 w-4" />
                                        </div>
                                        <span className="font-semibold text-sm">Hồ sơ cá nhân</span>
                                    </Link>
                                </DropdownMenuItem>
                                <DropdownMenuItem asChild className="rounded-xl cursor-pointer focus:bg-purple-50 focus:text-purple-700 py-2.5">
                                    <Link href="/settings" className="flex items-center">
                                        <div className="w-8 h-8 rounded-lg bg-purple-100 text-purple-600 flex items-center justify-center mr-3">
                                            <Settings className="h-4 w-4" />
                                        </div>
                                        <span className="font-semibold text-sm">Cài đặt hệ thống</span>
                                    </Link>
                                </DropdownMenuItem>
                            </div>
                            <DropdownMenuSeparator className="mx-1 my-1" />
                            <DropdownMenuItem
                                className="rounded-xl cursor-pointer text-red-600 focus:text-red-700 focus:bg-red-50 py-2.5 flex items-center"
                                onClick={handleLogout}
                            >
                                <div className="w-8 h-8 rounded-lg bg-red-100 flex items-center justify-center mr-3">
                                    <LogOut className="h-4 w-4" />
                                </div>
                                <span className="font-bold text-sm">Đăng xuất</span>
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            </div>
        </header>
    )
}
