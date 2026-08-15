"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Upload, FileUp, Loader2, CheckCircle2, AlertCircle } from "lucide-react"
import * as XLSX from 'xlsx'
import { supabase } from "@/lib/supabaseClient"
import { toast } from "@/hooks/use-toast"

interface ImportedItem {
    code: string
    name: string
    category: string
    unit: string
    price: number
    location: string
    supplier: string
    oem_code: string
    min_stock: number
    stock_vincons: number
    stock_vinalpha: number
    isValid: boolean
    error?: string
}

export function WarehouseImportDialog({ onSuccess }: { onSuccess: () => void }) {
    const [open, setOpen] = useState(false)
    const [loading, setLoading] = useState(false)
    const [previewData, setPreviewData] = useState<ImportedItem[]>([])
    const [file, setFile] = useState<File | null>(null)

    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const selectedFile = e.target.files?.[0]
        if (!selectedFile) return
        setFile(selectedFile)
        parseExcel(selectedFile)
    }

    const parseExcel = async (file: File) => {
        setLoading(true)
        try {
            const buffer = await file.arrayBuffer()
            const wb = XLSX.read(buffer)
            const ws = wb.Sheets[wb.SheetNames[0]]
            const data: any[] = XLSX.utils.sheet_to_json(ws)

            const mappedData: ImportedItem[] = data.map((row) => {
                // Map columns - flexible matching
                const code = row['Mã Vật Tư (Mã SAP)'] || row['Mã vật tư'] || row['Mã'] || row['Code'] || ''
                const name = row['Tên vật tư'] || row['Tên'] || row['Name'] || ''
                const category = row['Danh mục'] || row['Category'] || ''
                const unit = row['Đơn vị'] || row['DVT'] || row['Unit'] || 'Cái'
                const price = parseFloat(row['Đơn giá'] || row['Giá nhập'] || row['Đơn giá nhập'] || row['Price'] || '0')
                const location = row['Vị trí kho'] || row['Vị trí'] || row['Location'] || ''
                const supplier = row['Nhà cung cấp'] || row['Supplier'] || ''
                const oem_code = row['Mã tương đương'] || row['Mã OEM'] || row['OEM Code'] || ''
                const min_stock = parseFloat(row['Tồn tối thiểu'] || row['Min Stock'] || '0')
                const stock_vincons = parseFloat(row['Tồn Vincons'] || row['Số lượng Vincons'] || row['Vincons Stock'] || '0')
                const stock_vinalpha = parseFloat(row['Tồn Vinalpha'] || row['Số lượng Vinalpha'] || row['Vinalpha Stock'] || '0')

                const isValid = !!name
                const error = !name ? 'Thiếu Tên vật tư' : (!code ? 'Thiếu Mã vật tư' : undefined)

                return {
                    code, name, category, unit, price, location, supplier, oem_code, min_stock,
                    stock_vincons, stock_vinalpha,
                    isValid: !!(code && name), error
                }
            })

            setPreviewData(mappedData)
        } catch (error) {
            console.error(error)
            toast({ title: 'Lỗi đọc file', description: 'Không thể đọc file Excel. Vui lòng kiểm tra lại định dạng.', variant: 'destructive' })
        } finally {
            setLoading(false)
        }
    }

    const handleImport = async () => {
        const validItems = previewData.filter(i => i.isValid)
        if (validItems.length === 0) return

        setLoading(true)
        try {
            // Upsert mechanism: Code is unique key effectively? 
            // We'll use code as conflict identifier if possible, or just insert.
            // warehouse_materials schema: id, code, name, category, unit, price, stock, min_stock, location...

            // Note: If duplicate codes exist in DB, this might fail unless we handle conflict.
            // Ideally we check or upsert based on 'code'. Assuming 'code' is unique?
            // If user wants to update stock, we probably should upsert.

            // First, let's try standard insert. If code collision, we might need a better strategy. 
            // For now, let's assume we proceed with insert and log errors if any or try to update.
            // Supabase upsert requires a unique constraint on the conflict column. 
            // Let's rely on clean data for now or just insert.

            const payload = validItems.map(item => ({
                code: item.code,
                name: item.name,
                category: item.category,
                unit: item.unit,
                price: item.price,
                location: item.location,
                supplier: item.supplier,
                oem_code: item.oem_code,
                min_stock: item.min_stock,
                stock_vincons: item.stock_vincons,
                stock_vinalpha: item.stock_vinalpha,
                current_stock: item.stock_vincons + item.stock_vinalpha,
                stock: item.stock_vincons + item.stock_vinalpha
            }))

            // Batch processing to handle large datasets
            const BATCH_SIZE = 100
            for (let i = 0; i < payload.length; i += BATCH_SIZE) {
                const batch = payload.slice(i, i + BATCH_SIZE)
                const { error } = await supabase
                    .from('warehouse_materials')
                    .upsert(batch, { onConflict: 'code', ignoreDuplicates: false })

                if (error) throw error
            }

            toast({ title: 'Import thành công!', description: `Đã cập nhật ${validItems.length} vật tư.` })
            setOpen(false)
            setPreviewData([])
            setFile(null)
            onSuccess()

        } catch (error: any) {
            console.error(error)
            toast({ title: 'Lỗi import', description: error.message || 'Có lỗi xảy ra khi lưu dữ liệu.', variant: 'destructive' })
        } finally {
            setLoading(false)
        }
    }

    const handleDownloadTemplate = () => {
        const ws = XLSX.utils.json_to_sheet([
            {
                "Mã vật tư": "P001",
                "Tên vật tư": "Lọc gió",
                "Danh mục": "Lọc",
                "Đơn vị": "Cái",
                "Đơn giá": 150000,
                "Vị trí kho": "Kệ A-1",
                "Nhà cung cấp": "Công ty Phụ tùng A",
                "Mã tương đương": "DON-804",
                "Tồn tối thiểu": 2,
                "Tồn Vincons": 10,
                "Tồn Vinalpha": 5
            }
        ])
        const wb = XLSX.utils.book_new()
        XLSX.utils.book_append_sheet(wb, ws, "Mau_Import_VatTu")
        XLSX.writeFile(wb, "Mau_Import_Kho.xlsx")
    }

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button variant="outline" className="h-11 rounded-2xl border-slate-200 text-slate-600 font-bold hidden sm:flex hover:bg-slate-50">
                    <Upload className="w-4 h-4 mr-2" />
                    Import Excel
                </Button>
            </DialogTrigger>
            <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
                <DialogHeader>
                    <DialogTitle>Import Vật tư từ Excel</DialogTitle>
                </DialogHeader>

                <div className="flex flex-col gap-4 flex-1 overflow-hidden">
                    <div className="flex items-center gap-4 p-4 bg-slate-50 rounded-xl border border-slate-100">
                        <Button variant="outline" size="sm" onClick={handleDownloadTemplate} className="gap-2">
                            <FileDown className="w-4 h-4" /> Tải file mẫu
                        </Button>
                        <div className="flex-1">
                            <Input
                                type="file"
                                accept=".xlsx, .xls"
                                onChange={handleFileUpload}
                                className="bg-white"
                            />
                        </div>
                    </div>

                    <div className="flex-1 overflow-auto border rounded-xl relative">
                        {previewData.length > 0 ? (
                            <Table>
                                <TableHeader className="sticky top-0 bg-white z-10 shadow-sm">
                                    <TableRow>
                                        <TableHead>Trạng thái</TableHead>
                                        <TableHead>Mã vật tư</TableHead>
                                        <TableHead>Tên vật tư</TableHead>
                                        <TableHead>Đơn vị</TableHead>
                                        <TableHead className="text-blue-600">Vincons</TableHead>
                                        <TableHead className="text-emerald-600">Vinalpha</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {previewData.map((item, idx) => (
                                        <TableRow key={idx} className={!item.isValid ? "bg-red-50" : ""}>
                                            <TableCell>
                                                {item.isValid ? (
                                                    <CheckCircle2 className="w-4 h-4 text-green-500" />
                                                ) : (
                                                    <span title={item.error}>
                                                        <AlertCircle className="w-4 h-4 text-red-500" />
                                                    </span>
                                                )}
                                            </TableCell>
                                            <TableCell className="font-medium">{item.code}</TableCell>
                                            <TableCell>{item.name}</TableCell>
                                            <TableCell>{item.unit}</TableCell>
                                            <TableCell className="font-bold text-blue-600">{item.stock_vincons}</TableCell>
                                            <TableCell className="font-bold text-emerald-600">{item.stock_vinalpha}</TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        ) : (
                            <div className="h-full flex flex-col items-center justify-center text-slate-400">
                                <FileUp className="w-12 h-12 mb-2 opacity-50" />
                                <p>Vui lòng chọn file Excel để xem trước dữ liệu</p>
                            </div>
                        )}
                    </div>

                    <div className="flex justify-between items-center pt-2">
                        <p className="text-sm text-slate-500">
                            {previewData.length > 0 ? `Đã tìm thấy ${previewData.length} dòng (${previewData.filter(i => i.isValid).length} hợp lệ)` : ''}
                        </p>
                        <div className="flex gap-2">
                            <Button variant="ghost" onClick={() => setOpen(false)}>Hủy</Button>
                            <Button
                                onClick={handleImport}
                                disabled={loading || previewData.filter(i => i.isValid).length === 0}
                                className="bg-blue-600 text-white gap-2"
                            >
                                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                                Xác nhận Import
                            </Button>
                        </div>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    )
}

function FileDown(props: any) {
    return (
        <svg
            {...props}
            xmlns="http://www.w3.org/2000/svg"
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" />
            <polyline points="14 2 14 8 20 8" />
            <path d="M12 18v-6" />
            <path d="m9 15 3 3 3-3" />
        </svg>
    )
}
