import { Metadata } from "next"

export const metadata: Metadata = {
    title: "Hướng dẫn bảo dưỡng",
    description: "Tra cứu định mức và hướng dẫn bảo dưỡng phương tiện cơ giới.",
}

export default function MaintenanceGuideLayout({
    children,
}: {
    children: React.ReactNode
}) {
    return <>{children}</>
}
