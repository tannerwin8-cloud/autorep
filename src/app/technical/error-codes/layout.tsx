import { Metadata } from "next"

export const metadata: Metadata = {
    title: "Tra cứu Mã lỗi",
    description: "Thư viện chẩn đoán lỗi kỹ thuật chuyên sâu cho các dòng máy Sany, Howo, XCMG.",
}

export default function ErrorCodesLayout({
    children,
}: {
    children: React.ReactNode
}) {
    return <>{children}</>
}
