"use client"

import { useEffect, useState } from "react"
import QRCode from "react-qr-code"
import { Button } from "@/components/ui/button"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
    DialogFooter
} from "@/components/ui/dialog"
import { Printer, QrCode } from "lucide-react"

interface QRCodeDialogProps {
    machineId: string
    machineCode: string
    machineName: string
    iconOnly?: boolean
    className?: string
}

export function QRCodeDialog({ machineId, machineCode, machineName, iconOnly, className }: QRCodeDialogProps) {
    const [url, setUrl] = useState("")
    const [open, setOpen] = useState(false)

    useEffect(() => {
        if (typeof window !== "undefined") {
            const baseUrl = window.location.origin
            setUrl(`${baseUrl}/repairs/request?machine_id=${machineId}`)
        }
    }, [machineId])

    const handlePrint = () => {
        const printWindow = window.open('', '_blank');
        if (printWindow) {
            printWindow.document.write(`
                <html>
                <head>
                    <title>QR Code - ${machineCode}</title>
                    <style>
                        body {
                            display: flex;
                            flex-direction: column;
                            align-items: center;
                            justify-content: center;
                            height: 100vh;
                            font-family: Arial, sans-serif;
                        }
                        .container {
                            text-align: center;
                            border: 2px solid #000;
                            padding: 20px;
                            border-radius: 10px;
                        }
                        h1 { margin-bottom: 5px; font-size: 24px; }
                        p { margin-top: 5px; font-size: 16px; color: #555; }
                        .qr-code { margin: 20px 0; }
                    </style>
                </head>
                <body>
                    <div class="container">
                        <h1>${machineCode}</h1>
                        <div class="qr-code">
                             ${document.getElementById('qr-code-svg')?.outerHTML || ''}
                        </div>
                        <h2>${machineName}</h2>
                        <p>Quét mã để báo sửa chữa / bảo dưỡng</p>
                    </div>
                    <script>
                        window.onload = () => {
                            window.print();
                            window.close();
                        }
                    </script>
                </body>
                </html>
            `);
            printWindow.document.close();
        }
    }

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button
                    variant="outline"
                    size={iconOnly ? "icon" : "default"}
                    className={iconOnly ? "h-8 w-8 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50" : "gap-2"}
                    title="Mã QR cho lái xe"
                >
                    <QrCode className="h-4 w-4" />
                    {!iconOnly && "Mã QR"}
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>Mã QR Thiết Bị</DialogTitle>
                    <DialogDescription>
                        Dùng để dán lên thiết bị. Quét mã này sẽ dẫn đến trang báo sửa chữa.
                    </DialogDescription>
                </DialogHeader>
                <div className="flex flex-col items-center justify-center p-6 space-y-4">
                    <div className="bg-white p-4 rounded-lg shadow-sm border" id="qr-container">
                        {url && (
                            <QRCode
                                id="qr-code-svg"
                                value={url}
                                size={200}
                                level="H"
                            />
                        )}
                    </div>
                    <div className="text-center">
                        <p className="font-bold text-lg">{machineCode}</p>
                        <p className="text-sm text-gray-500">{machineName}</p>
                    </div>
                </div>
                <DialogFooter>
                    <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
                        Đóng
                    </Button>
                    <Button type="button" onClick={handlePrint}>
                        <Printer className="mr-2 h-4 w-4" />
                        In Mã QR
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    )
}
