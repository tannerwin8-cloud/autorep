import { RepairRequestForm } from "@/components/repairs/RepairRequestForm"
import { Metadata } from "next"
import { Suspense } from "react"

export const metadata: Metadata = {
    title: "Lập Phiếu Sửa Chữa | Vincons Asset",
    description: "Scan QR và lập phiếu sửa chữa sửa chữa",
}

export default function RepairRequestPage() {
    return (
        <div className="container mx-auto px-4 py-6 max-w-lg">
            <Suspense fallback={<div className="p-4 text-center">Đang tải...</div>}>
                <RepairRequestForm />
            </Suspense>
        </div>
    )
}
