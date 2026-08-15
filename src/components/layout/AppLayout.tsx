"use client"

import { usePathname } from "next/navigation"
import { Sidebar } from "@/components/layout/Sidebar"
import { Header } from "@/components/layout/Header"
import { MobileNav } from "@/components/layout/MobileNav"

import { useEffect } from "react"

export function AppLayout({ children }: { children: React.ReactNode }) {
    const pathname = usePathname()

    useEffect(() => {
        // With HttpOnly cookies, we no longer sync localStorage to document.cookie
        // The server handles cookies securely via API routes.
    }, [])

    // List of paths that should have a standalone layout (no sidebar/header)
    const standalonePaths = ["/logs/update", "/login", "/tasks/share"]
    const isStandalone = standalonePaths.some(path => pathname?.startsWith(path))

    if (isStandalone) {
        return <>{children}</>
    }

    return (
        <div className="flex min-h-screen">
            {/* Desktop Sidebar */}
            <div className="hidden lg:block w-64 fixed inset-y-0 z-50 transition-all duration-300">
                <Sidebar />
            </div>

            {/* Main Content */}
            <div className="flex-1 lg:pl-64 flex flex-col min-h-screen">
                <Header />
                <main className="flex-1 relative p-4 md:p-6 pb-24 lg:pb-6">
                    {children}
                </main>
            </div>

            <MobileNav />
        </div>
    )
}
