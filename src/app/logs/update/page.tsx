import { Metadata, Viewport } from "next"
import { DriverLogForm } from "@/components/logs/DriverLogForm"
import { PWAInstallOverlay } from "@/components/mobile/PWAInstallOverlay"

export const metadata: Metadata = {
    title: "Cập Nhật Giờ Xe",
    description: "Hệ thống cập nhật nhật ký nhanh dành cho lái xe",
    appleWebApp: {
        capable: true,
        statusBarStyle: "black-translucent",
        title: "Cập Nhật Giờ Xe",
    },
    formatDetection: {
        telephone: false,
    },
}

export const viewport: Viewport = {
    width: "device-width",
    initialScale: 1,
    maximumScale: 1,
    userScalable: false,
    themeColor: "#123788",
}

export default function DriverUpdatePage() {
    return (
        <div className="min-h-screen bg-[#e8e9e9] flex flex-col items-center justify-start py-4 px-2">
            <div className="w-full max-w-md">
                <DriverLogForm />
            </div>
        </div>
    )
}
