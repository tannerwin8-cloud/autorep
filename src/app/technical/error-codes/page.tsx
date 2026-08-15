"use client"

import { useState, useEffect, useMemo } from 'react'
import dynamic from 'next/dynamic'
import { supabase } from "@/lib/supabaseClient"
import {
    Search,
    Plus,
    Trash2,
    AlertTriangle,
    Settings,
    Filter,
    CheckCircle2,
    AlertCircle,
    Thermometer,
    Zap,
    Droplets,
    Activity,
    ChevronRight,
    Share2,
    Globe,
    LayoutGrid,
    List,
    X,
    FileUp,
    FileSpreadsheet,
    FileText,
    Loader2,
    FileCheck
} from 'lucide-react'

// Cấu trúc lại để tránh ReferenceError: DOMMatrix is not defined trong quá trình Prerender (SSR)
// Các thư viện xử lý file (XLSX, Mammoth, PDF.js) chỉ chạy ở Client-side
let XLSX: any;
let mammoth: any;
let pdfjs: any;

/* eslint-disable @typescript-eslint/no-require-imports */
if (typeof window !== 'undefined') {
    XLSX = require('xlsx');
    mammoth = require('mammoth');
    pdfjs = require('pdfjs-dist');
    pdfjs.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.js`;
}
/* eslint-enable @typescript-eslint/no-require-imports */

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog"
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select"
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table"
import { useToast } from "@/hooks/use-toast"

const BRANDS = [
    { name: 'Tất cả', value: 'all' },
    { name: 'Sany', value: 'Sany' },
    { name: 'Howo', value: 'Howo' },
    { name: 'XCMG', value: 'XCMG' },
    { name: 'Sinotruk', value: 'Sinotruk' },
    { name: 'Komatsu', value: 'Komatsu' },
    { name: 'CAT', value: 'CAT' },
    { name: 'Kobelco', value: 'Kobelco' },
    { name: 'Hitachi', value: 'Hitachi' },
    { name: 'Doosan', value: 'Doosan' },
    { name: 'Hyundai', value: 'Hyundai' },
    { name: 'Liugong', value: 'Liugong' },
]

const ERROR_SOURCES = [
    { 
        name: 'Komatsu Fault Codes', 
        url: 'https://komatsufaultcodes.com/', 
        description: 'Chuyên biệt cho máy xúc, xe ủi, xe lu Komatsu (Rất chi tiết)',
        brands: ['Komatsu']
    },
    { 
        name: 'SINOCMP (CAT/Hitachi/Kobelco)', 
        url: 'https://www.sinocmpexcavatorparts.com/fault-code/', 
        description: 'Thư viện mã lỗi chuyên sâu cho các dòng máy xúc Nhật & Mỹ',
        brands: ['CAT', 'Hitachi', 'Kobelco', 'Doosan']
    },
    { 
        name: 'TruckFaultCodes (Diesel Laptops)', 
        url: 'https://truckfaultcodes.com/', 
        description: 'Tra cứu mã lỗi động cơ Diesel (Cummins, Volvo, CAT, Isuzu)',
        brands: ['CAT', 'Komatsu', 'Volvo', 'Cummins']
    },
    { 
        name: 'ManualsLib (PDF Library)', 
        url: 'https://www.manualslib.com/', 
        description: 'Thư viện PDF hướng dẫn sửa chữa & sơ đồ mạch điện khổng lồ',
        brands: ['Tất cả']
    },
    { 
        name: 'TruckFaults.com', 
        url: 'https://www.truckfaults.com/', 
        description: 'Chuyên mã lỗi xe tải nặng Trung Quốc (Howo, Sinotruk)',
        brands: ['Howo', 'Sinotruk', 'Dongfeng']
    }
]

const CATEGORIES = [
    { name: 'Động cơ', icon: Activity, color: 'text-orange-500', bg: 'bg-orange-50' },
    { name: 'Thủy lực', icon: Droplets, color: 'text-blue-500', bg: 'bg-blue-50' },
    { name: 'Hệ thống điện', icon: Zap, color: 'text-yellow-500', bg: 'bg-yellow-50' },
    { name: 'Hệ thống', icon: Settings, color: 'text-slate-500', bg: 'bg-slate-50' },
]

// Component con để tránh re-render toàn bộ page khi search
function ErrorCodeCard({ err, onSelect, onDelete }: { err: any, onSelect: (e: any) => void, onDelete: (e: any, id: number) => void }) {
    return (
        <Card
            key={err.id}
            className="group bg-white rounded-[32px] overflow-hidden hover:shadow-2xl hover:shadow-blue-900/5 transition-all cursor-pointer border-slate-100 relative"
            onClick={() => onSelect(err)}
        >
            <CardContent className="p-8 pb-10 space-y-5">
                <div className="flex justify-between items-start">
                    <div className="flex flex-col gap-2">
                        <Badge className={`w-fit font-black rounded-lg text-lg px-4 py-1.5 font-mono shadow-sm ${err.severity === 'critical'
                            ? 'bg-red-50 text-red-600 border-red-100'
                            : 'bg-amber-50 text-amber-600 border-amber-100'
                            }`}>
                            {err.code}
                        </Badge>
                        <div className="flex items-center gap-2">
                            <Badge variant="outline" className="text-[10px] font-bold uppercase tracking-widest text-slate-400 border-slate-200">
                                {err.brand}
                            </Badge>
                            {err.model_range && (
                                <Badge variant="outline" className="text-[10px] font-bold uppercase tracking-widest text-blue-400 border-blue-100 bg-blue-50/30">
                                    {err.model_range}
                                </Badge>
                            )}
                        </div>
                    </div>
                    <Button
                        variant="ghost"
                        size="icon"
                        className="text-slate-200 hover:text-red-500 hover:bg-red-50 transition-all rounded-full"
                        onClick={(e) => onDelete(e, err.id)}
                    >
                        <Trash2 className="w-4 h-4" />
                    </Button>
                </div>

                <div className="space-y-4">
                    <h4 className="text-xl font-black text-slate-900 leading-tight group-hover:text-blue-600 transition-colors line-clamp-2">
                        {err.description}
                    </h4>
                    <div className="flex items-center gap-3 text-slate-500">
                        <div className="p-2 bg-slate-50 rounded-lg group-hover:bg-blue-50 transition-colors">
                            <Settings className="w-4 h-4" />
                        </div>
                        <span className="text-sm font-medium">{err.category}</span>
                    </div>
                </div>

                <div className="pt-4 flex items-center justify-between text-blue-600 font-bold text-sm">
                    <span>Xem hướng dẫn xử lý</span>
                    <div className="w-8 h-8 rounded-full bg-blue-50 flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-all">
                        <ChevronRight className="w-4 h-4" />
                    </div>
                </div>
            </CardContent>
            {err.severity === 'critical' && (
                <div className="absolute top-0 right-0 w-2 h-full bg-red-500"></div>
            )}
        </Card>
    );
}

function ErrorCodesContent() {
    const [searchTerm, setSearchTerm] = useState('')
    const [activeBrand, setActiveBrand] = useState('all')
    const [errorCodes, setErrorCodes] = useState<any[]>([])
    const [loading, setLoading] = useState(true)
    const [isAddOpen, setIsAddOpen] = useState(false)
    const [selectedError, setSelectedError] = useState<any | null>(null)
    const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid')
    const [importing, setImporting] = useState(false)
    const [importData, setImportData] = useState<any[]>([])
    const [isImportReviewOpen, setIsImportReviewOpen] = useState(false)
    const { toast } = useToast()

    const [newError, setNewError] = useState({
        code: '',
        description: '',
        fix_steps: '',
        brand: 'Sany',
        category: 'Động cơ',
        severity: 'warning',
        model_range: ''
    })

    const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (!file) return

        setImporting(true)
        const fileExtension = file.name.split('.').pop()?.toLowerCase()

        try {
            let parsedData: any[] = []

            if (fileExtension === 'xlsx' || fileExtension === 'xls' || fileExtension === 'csv') {
                const reader = new FileReader()
                reader.onload = async (evt) => {
                    const bstr = evt.target?.result
                    const wb = XLSX.read(bstr, { type: 'binary' })
                    const wsname = wb.SheetNames[0]
                    const ws = wb.Sheets[wsname]
                    const data = XLSX.utils.sheet_to_json(ws)
                    
                    // Map common headers to our schema
                    parsedData = data.map((item: any) => ({
                        code: item.Code || item['Mã lỗi'] || item.code || '',
                        description: item.Description || item['Mô tả'] || item.description || '',
                        fix_steps: item.Fix || item['Khắc phục'] || item.fix_steps || '',
                        brand: item.Brand || item['Thương hiệu'] || activeBrand !== 'all' ? activeBrand : 'Sany',
                        category: item.Category || item['Phân loại'] || 'Động cơ',
                        severity: item.Severity || item['Mức độ'] || 'warning',
                        model_range: item.Model || item['Model máy'] || ''
                    })).filter(item => item.code && item.description)

                    setImportData(parsedData)
                    setIsImportReviewOpen(true)
                    setImporting(false)
                }
                reader.readAsBinaryString(file)
            } else if (fileExtension === 'docx') {
                const reader = new FileReader()
                reader.onload = async (evt) => {
                    const arrayBuffer = evt.target?.result as ArrayBuffer
                    const result = await mammoth.extractRawText({ arrayBuffer })
                    const text = result.value
                    
                    // Basic regex parsing for "Code: Description" patterns
                    const lines = text.split('\n').filter(l => l.trim())
                    parsedData = lines.map(line => {
                        const parts = line.split(/[:\-]/)
                        if (parts.length >= 2) {
                            return {
                                code: parts[0].trim(),
                                description: parts.slice(1).join(':').trim(),
                                fix_steps: '',
                                brand: activeBrand !== 'all' ? activeBrand : 'Sany',
                                category: 'Hệ thống',
                                severity: 'warning',
                                model_range: ''
                            }
                        }
                        return null
                    }).filter(item => item !== null) as any[]

                    setImportData(parsedData)
                    setIsImportReviewOpen(true)
                    setImporting(false)
                }
                reader.readAsArrayBuffer(file)
            } else if (fileExtension === 'pdf') {
                const reader = new FileReader()
                reader.onload = async (evt) => {
                    const typedarray = new Uint8Array(evt.target?.result as ArrayBuffer)
                    const pdf = await pdfjs.getDocument(typedarray).promise
                    let fullText = ''
                    
                    for (let i = 1; i <= pdf.numPages; i++) {
                        const page = await pdf.getPage(i)
                        const content = await page.getTextContent()
                        const strings = content.items.map((item: any) => item.str)
                        fullText += strings.join(' ') + '\n'
                    }

                    // Simple pattern matching for PDF (needs more robust logic in production)
                    const lines = fullText.split('\n').filter(l => l.trim())
                    parsedData = lines.map(line => {
                        const match = line.match(/([A-Z0-9\-]{2,10})\s*[:\-]\s*(.*)/i)
                        if (match) {
                            return {
                                code: match[1].trim(),
                                description: match[2].trim(),
                                fix_steps: '',
                                brand: activeBrand !== 'all' ? activeBrand : 'Sany',
                                category: 'Hệ thống',
                                severity: 'warning',
                                model_range: ''
                            }
                        }
                        return null
                    }).filter(item => item !== null) as any[]

                    setImportData(parsedData)
                    setIsImportReviewOpen(true)
                    setImporting(false)
                }
                reader.readAsArrayBuffer(file)
            } else {
                toast({
                    title: "Lỗi",
                    description: "Định dạng file không hỗ trợ.",
                    variant: "destructive",
                })
                setImporting(false)
            }
        } catch (err: any) {
            console.error("Import error:", err)
            toast({
                title: "Lỗi",
                description: "Không thể xử lý file này.",
                variant: "destructive",
            })
            setImporting(false)
        }
    }

    const confirmImport = async () => {
        try {
            const { error } = await supabase.from('error_codes').insert(importData)
            if (error) throw error

            setIsImportReviewOpen(false)
            setImportData([])
            fetchErrorCodes()
            toast({
                title: "Thành công",
                description: `Đã import ${importData.length} mã lỗi mới.`,
            })
        } catch (err: any) {
            toast({
                title: "Lỗi Import",
                description: err.message,
                variant: "destructive",
            })
        }
    }

    const fetchErrorCodes = async () => {
        setLoading(true)
        try {
            const { data, error } = await supabase
                .from('error_codes')
                .select('*')
                .order('code', { ascending: true })

            if (error) throw error
            setErrorCodes(data || [])
        } catch (err: any) {
            console.error(err)
            // Fallback mock data if table not yet upgraded
            setErrorCodes([
                { id: 1, code: 'E001', description: 'Áp suất nhớt động cơ thấp', fix_steps: '1. Kiểm tra mức nhớt.\n2. Kiểm tra bơm nhớt.', brand: 'Sany', category: 'Động cơ', severity: 'critical' },
                { id: 2, code: 'E002', description: 'Nhiệt độ nước làm mát cao', fix_steps: '1. Vệ sinh két nước.\n2. Kiểm tra dây curoa.', brand: 'Sany', category: 'Động cơ', severity: 'critical' },
                { id: 3, code: '01', description: 'Áp suất dầu bôi trơn thấp', fix_steps: 'Dừng động cơ ngay. Kiểm tra nhớt.', brand: 'Howo', category: 'Động cơ', severity: 'critical' },
                { id: 4, code: 'F04', description: 'Lỗi áp suất bơm chính', fix_steps: 'Kiểm tra van an toàn.', brand: 'XCMG', category: 'Thủy lực', severity: 'critical' },
                { id: 5, code: 'E013', description: 'Lỗi mô tơ ga', fix_steps: 'Kiểm tra giắc cắm mô tơ.', brand: 'Sany', category: 'Hệ thống điện', severity: 'warning' },
                { id: 6, code: 'GEN-01', description: 'Bình ắc quy yếu', fix_steps: 'Sạc hoặc thay thế bình.', brand: 'Tất cả', category: 'Hệ thống điện', severity: 'warning' }
            ])
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        fetchErrorCodes()
    }, [])

    const handleAdd = async (e: React.FormEvent) => {
        e.preventDefault()
        try {
            const { error } = await supabase.from('error_codes').insert([newError])
            if (error) throw error

            setIsAddOpen(false)
            setNewError({
                code: '', description: '', fix_steps: '',
                brand: 'Sany', category: 'Động cơ', severity: 'warning', model_range: ''
            })
            fetchErrorCodes()
            toast({
                title: "Thành công",
                description: "Đã lưu mã lỗi mới vào hệ thống.",
            })
        } catch (err: any) {
            toast({
                title: "Lỗi",
                description: err.message,
                variant: "destructive",
            })
        }
    }

    const handleDelete = async (e: React.MouseEvent, id: number) => {
        e.stopPropagation()
        if (!confirm("Bạn có chắc muốn xóa mã lỗi này?")) return
        try {
            const { error } = await supabase.from('error_codes').delete().eq('id', id)
            if (error) throw error
            fetchErrorCodes()
            toast({
                title: "Đã xóa",
                description: "Mã lỗi đã được xóa khỏi hệ thống.",
            })
        } catch (err: any) {
            toast({
                title: "Lỗi",
                description: err.message,
                variant: "destructive",
            })
        }
    }

    const filteredErrors = useMemo(() => {
        return errorCodes.filter(err => {
            const matchesSearch =
                err.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
                (err.description && err.description.toLowerCase().includes(searchTerm.toLowerCase()))

            const matchesBrand = activeBrand === 'all' || err.brand === activeBrand

            return matchesSearch && matchesBrand
        })
    }, [errorCodes, searchTerm, activeBrand])

    return (
        <div className="space-y-8 pb-20">
            {/* Header Section */}
            <div className="bg-white rounded-3xl md:rounded-[40px] p-5 md:p-10 shadow-sm border border-slate-100 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-64 h-64 bg-red-500/5 rounded-full -mr-32 -mt-32 blur-3xl"></div>
                <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div className="space-y-2">
                        <div className="flex items-center gap-2 text-red-600 font-bold uppercase tracking-widest text-[10px] md:text-xs">
                            <AlertTriangle className="w-4 h-4" />
                            <span>Technical Database</span>
                        </div>
                        <h1 className="text-3xl md:text-4xl font-extrabold text-slate-900 tracking-tight">Tra cứu Mã lỗi</h1>
                        <p className="text-slate-500 text-sm md:text-lg max-w-xl">
                            Thư viện chẩn đoán lỗi kỹ thuật chuyên sâu cho đội xe máy Vincons.
                        </p>
                    </div>
                    <div className="flex flex-col md:flex-row gap-3 w-full md:w-auto">
                        <div className="relative w-full md:w-auto">
                            <input
                                type="file"
                                id="file-import"
                                className="hidden"
                                accept=".xlsx,.xls,.csv,.pdf,.docx"
                                onChange={handleFileImport}
                                disabled={importing}
                            />
                            <Button 
                                variant="outline" 
                                className="h-12 px-6 w-full md:w-auto rounded-2xl font-bold border-slate-200 bg-white hover:bg-slate-50 text-slate-700 shadow-sm"
                                asChild
                            >
                                <label htmlFor="file-import" className="cursor-pointer flex items-center justify-center">
                                    {importing ? (
                                        <Loader2 className="w-5 h-5 mr-2 animate-spin text-blue-600" />
                                    ) : (
                                        <FileUp className="w-5 h-5 mr-2 text-blue-600" />
                                    )}
                                    Import File
                                </label>
                            </Button>
                        </div>

                        <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
                            <DialogTrigger asChild>
                                <Button className="h-12 px-6 w-full md:w-auto md:px-8 bg-blue-600 hover:bg-blue-700 shadow-lg shadow-blue-200 rounded-2xl font-bold">
                                    <Plus className="w-5 h-5 mr-2" /> Thêm Mã lỗi
                                </Button>
                            </DialogTrigger>
                            <DialogContent className="max-w-xl rounded-2xl md:rounded-3xl p-0 overflow-hidden">
                                <DialogHeader className="p-6 bg-slate-50">
                                    <DialogTitle className="text-xl font-bold">Cập nhật Mã lỗi mới</DialogTitle>
                                </DialogHeader>
                                <form onSubmit={handleAdd} className="space-y-4 p-5 md:p-6">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <label className="text-xs md:text-sm font-bold text-slate-700">Thương hiệu</label>
                                            <Select value={newError.brand} onValueChange={(v) => setNewError({ ...newError, brand: v })}>
                                                <SelectTrigger className="h-11 md:h-12 rounded-xl"><SelectValue /></SelectTrigger>
                                                <SelectContent>
                                                    {BRANDS.filter(b => b.value !== 'all').map(b => (
                                                        <SelectItem key={b.value} value={b.value}>{b.name}</SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="space-y-2">
                                            <label className="text-xs md:text-sm font-bold text-slate-700">Mã lỗi (Code)</label>
                                            <Input
                                                required
                                                placeholder="VD: E001"
                                                className="font-mono h-11 md:h-12 rounded-xl"
                                                value={newError.code}
                                                onChange={e => setNewError({ ...newError, code: e.target.value })}
                                            />
                                        </div>
                                    </div>
                                    <div className="space-y-2">
                                        <label className="text-xs md:text-sm font-bold text-slate-700">Mô tả sự cố</label>
                                        <Input
                                            required
                                            placeholder="Tên lỗi hoặc hiện tượng..."
                                            className="h-11 md:h-12 rounded-xl"
                                            value={newError.description}
                                            onChange={e => setNewError({ ...newError, description: e.target.value })}
                                        />
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <label className="text-xs md:text-sm font-bold text-slate-700">Phân loại</label>
                                            <Select value={newError.category} onValueChange={(v) => setNewError({ ...newError, category: v })}>
                                                <SelectTrigger className="h-11 md:h-12 rounded-xl"><SelectValue /></SelectTrigger>
                                                <SelectContent>
                                                    {CATEGORIES.map(c => (
                                                        <SelectItem key={c.name} value={c.name}>{c.name}</SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="space-y-2">
                                            <label className="text-xs md:text-sm font-bold text-slate-700">Model máy</label>
                                            <Input
                                                placeholder="VD: SY215, A7..."
                                                className="h-11 md:h-12 rounded-xl"
                                                value={newError.model_range}
                                                onChange={e => setNewError({ ...newError, model_range: e.target.value })}
                                            />
                                        </div>
                                    </div>
                                    <div className="space-y-2">
                                        <label className="text-xs md:text-sm font-bold text-slate-700">Các bước khắc phục (Từng bước một)</label>
                                        <Textarea
                                            rows={4}
                                            placeholder="Bản hướng dẫn chi tiết cho kỹ thuật viên..."
                                            className="rounded-xl resize-none"
                                            value={newError.fix_steps}
                                            onChange={e => setNewError({ ...newError, fix_steps: e.target.value })}
                                        />
                                    </div>
                                    <Button type="submit" className="w-full h-12 bg-blue-600 font-bold rounded-xl mt-4">Lưu Cơ sở dữ liệu</Button>
                                </form>
                            </DialogContent>
                        </Dialog>
                    </div>
                </div>
            </div>

            {/* Import Review Dialog */}
            <Dialog open={isImportReviewOpen} onOpenChange={setIsImportReviewOpen}>
                <DialogContent className="max-w-4xl rounded-3xl p-0 overflow-hidden max-h-[90vh] flex flex-col">
                    <DialogHeader className="p-6 bg-slate-50 shrink-0">
                        <DialogTitle className="text-xl font-bold flex items-center gap-2">
                            <FileCheck className="w-6 h-6 text-green-600" />
                            Kiểm tra dữ liệu Import ({importData.length} mã)
                        </DialogTitle>
                    </DialogHeader>
                    
                    <div className="flex-1 overflow-auto p-6">
                        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                            <Table>
                                <TableHeader className="bg-slate-50">
                                    <TableRow>
                                        <TableHead className="w-[100px] font-bold">Mã lỗi</TableHead>
                                        <TableHead className="font-bold">Thương hiệu</TableHead>
                                        <TableHead className="font-bold">Mô tả</TableHead>
                                        <TableHead className="font-bold">Phân loại</TableHead>
                                        <TableHead className="text-right font-bold">Thao tác</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {importData.map((item, idx) => (
                                        <TableRow key={idx}>
                                            <TableCell className="font-mono font-bold text-blue-600">{item.code}</TableCell>
                                            <TableCell>{item.brand}</TableCell>
                                            <TableCell className="max-w-[250px] truncate">{item.description}</TableCell>
                                            <TableCell>{item.category}</TableCell>
                                            <TableCell className="text-right">
                                                <Button 
                                                    variant="ghost" 
                                                    size="icon" 
                                                    className="text-red-500 hover:bg-red-50"
                                                    onClick={() => setImportData(prev => prev.filter((_, i) => i !== idx))}
                                                >
                                                    <X className="w-4 h-4" />
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                    </div>

                    <div className="p-6 bg-slate-50 border-t border-slate-200 flex justify-end gap-3 shrink-0">
                        <Button variant="ghost" onClick={() => setIsImportReviewOpen(false)} className="font-bold rounded-xl">Hủy bỏ</Button>
                        <Button onClick={confirmImport} className="bg-blue-600 hover:bg-blue-700 font-bold rounded-xl px-8">Xác nhận Lưu ({importData.length})</Button>
                    </div>
                </DialogContent>
            </Dialog>

            {/* Quick Stats / Categories */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {CATEGORIES.map((cat, i) => (
                    <Card key={i} className="border-none shadow-sm hover:shadow-md transition-all cursor-pointer group">
                        <CardContent className="p-6 flex items-center gap-4">
                            <div className={`${cat.bg} ${cat.color} p-3 rounded-2xl group-hover:scale-110 transition-transform`}>
                                <cat.icon className="w-6 h-6" />
                            </div>
                            <div>
                                <p className="text-xs font-bold text-slate-400 uppercase tracking-tighter">{cat.name}</p>
                                <p className="text-xl font-black text-slate-900">
                                    {errorCodes.filter(e => e.category === cat.name).length} <span className="text-xs font-normal text-slate-400">mã</span>
                                </p>
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </div>

            {/* Filter Bar */}
            <div className="sticky top-0 z-30 py-4 bg-slate-50/95 backdrop-blur-md -mx-4 px-4 flex flex-col md:flex-row gap-4 items-center">
                <div className="relative flex-1 group w-full">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400 group-focus-within:text-blue-600 transition-colors" />
                    <Input
                        placeholder="Tìm theo mã lỗi (VD: E12) hoặc mô tả..."
                        className="pl-12 h-14 bg-white border-slate-200 text-lg rounded-2xl shadow-sm focus-visible:ring-blue-500"
                        value={searchTerm}
                        onChange={e => setSearchTerm(e.target.value)}
                    />
                </div>
                <div className="flex gap-2 w-full md:w-auto overflow-x-auto no-scrollbar">
                    <div className="flex gap-2 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-sm">
                        {BRANDS.map(brand => (
                            <button
                                key={brand.value}
                                onClick={() => setActiveBrand(brand.value)}
                                className={`px-4 py-2 rounded-xl text-sm font-bold transition-all whitespace-nowrap ${activeBrand === brand.value
                                    ? "bg-blue-600 text-white shadow-md shadow-blue-200"
                                    : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                                    }`}
                            >
                                {brand.name}
                            </button>
                        ))}
                    </div>

                    <div className="flex bg-white p-1.5 rounded-2xl border border-slate-200 shadow-sm ml-auto md:ml-0">
                        <button
                            onClick={() => setViewMode('grid')}
                            className={`p-3 rounded-xl transition-all ${viewMode === 'grid' ? 'bg-slate-100 text-blue-600 shadow-inner' : 'text-slate-400 hover:text-slate-600 hover:bg-slate-50'}`}
                            title="Lưới"
                        >
                            <LayoutGrid className="w-5 h-5" />
                        </button>
                        <button
                            onClick={() => setViewMode('table')}
                            className={`p-3 rounded-xl transition-all ${viewMode === 'table' ? 'bg-slate-100 text-blue-600 shadow-inner' : 'text-slate-400 hover:text-slate-600 hover:bg-slate-50'}`}
                            title="Danh sách"
                        >
                            <List className="w-5 h-5" />
                        </button>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                {/* Main Content */}
                <div className="lg:col-span-9 space-y-6">
                    <div className="flex items-center justify-between">
                        <h3 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                            <Filter className="w-5 h-5 text-blue-600" />
                            Danh sách kết quả
                            <span className="text-sm font-normal text-slate-500 ml-2">({filteredErrors.length})</span>
                        </h3>
                    </div>

                    {loading ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {[1, 2, 3, 4].map(i => (
                                <div key={i} className="bg-white rounded-3xl h-48 animate-pulse shadow-sm border border-slate-100"></div>
                            ))}
                        </div>
                    ) : filteredErrors.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-20 bg-white rounded-[40px] border border-slate-200 shadow-sm px-6 text-center">
                            <div className="bg-slate-50 p-6 rounded-full mb-6">
                                <Search className="w-12 h-12 text-slate-200" />
                            </div>
                            <h3 className="text-2xl font-bold text-slate-900">Không tìm thấy mã lỗi nội bộ</h3>
                            <p className="text-slate-500 mt-2 max-w-md">
                                Thử tra cứu trên các cổng quốc tế hoặc liên hệ đội ngũ kỹ thuật.
                            </p>
                            
                            <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-4 w-full max-w-2xl">
                                <Button 
                                    className="h-14 rounded-2xl bg-blue-600 hover:bg-blue-700 font-bold"
                                    onClick={() => window.open(`https://www.google.com/search?q=${encodeURIComponent(`${activeBrand === 'all' ? '' : activeBrand} fault code ${searchTerm} troubleshooting guide`)}`, '_blank')}
                                >
                                    <Globe className="w-5 h-5 mr-2" /> Google Search: {searchTerm}
                                </Button>
                                <Button 
                                    variant="outline"
                                    className="h-14 rounded-2xl border-slate-200 font-bold"
                                    onClick={() => window.open(`https://www.manualslib.com/results?q=${encodeURIComponent(`${activeBrand === 'all' ? '' : activeBrand} ${searchTerm} fault codes`)}`, '_blank')}
                                >
                                    <Globe className="w-5 h-5 mr-2" /> Tra cứu ManualsLib
                                </Button>
                            </div>

                            <Button variant="link" onClick={() => { setSearchTerm(''); setActiveBrand('all') }} className="mt-6 text-slate-400">Xóa tất cả bộ lọc</Button>
                        </div>
                    ) : viewMode === 'grid' ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {filteredErrors.map((err) => (
                                <ErrorCodeCard 
                                    key={err.id} 
                                    err={err} 
                                    onSelect={setSelectedError} 
                                    onDelete={handleDelete} 
                                />
                            ))}
                        </div>
                    ) : (
                        <div className="bg-white rounded-3xl border border-slate-100 overflow-hidden shadow-sm">
                            <Table>
                                <TableHeader className="bg-slate-50/50">
                                    <TableRow className="hover:bg-transparent">
                                        <TableHead className="w-[120px] font-bold text-slate-700">Mã lỗi</TableHead>
                                        <TableHead className="font-bold text-slate-700">Thương hiệu</TableHead>
                                        <TableHead className="font-bold text-slate-700">Mô tả sự cố</TableHead>
                                        <TableHead className="font-bold text-slate-700">Phân loại</TableHead>
                                        <TableHead className="font-bold text-slate-700">Mức độ</TableHead>
                                        <TableHead className="text-right font-bold text-slate-700">Thao tác</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {filteredErrors.map((err) => (
                                        <TableRow
                                            key={err.id}
                                            className="cursor-pointer hover:bg-blue-50/50 transition-colors"
                                            onClick={() => setSelectedError(err)}
                                        >
                                            <TableCell className="font-mono font-black text-blue-600">{err.code}</TableCell>
                                            <TableCell>
                                                <div className="flex flex-col">
                                                    <span className="font-bold text-slate-700">{err.brand}</span>
                                                    <span className="text-xs text-slate-400">{err.model_range}</span>
                                                </div>
                                            </TableCell>
                                            <TableCell className="font-medium text-slate-700 max-w-[300px] truncate" title={err.description}>
                                                {err.description}
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex items-center gap-2">
                                                    {CATEGORIES.find(c => c.name === err.category)?.icon && (
                                                        (() => {
                                                            const Icon = CATEGORIES.find(c => c.name === err.category)!.icon
                                                            return <Icon className="w-4 h-4 text-slate-400" />
                                                        })()
                                                    )}
                                                    <span>{err.category}</span>
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <Badge variant="outline" className={`${err.severity === 'critical' ? 'text-red-600 border-red-200 bg-red-50' : 'text-amber-600 border-amber-200 bg-amber-50'}`}>
                                                    {err.severity === 'critical' ? 'Nguy hiểm' : 'Cảnh báo'}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    className="text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-full"
                                                    onClick={(e) => handleDelete(e, err.id)}
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                    )}
                </div>

                {/* Sidebar - Sources */}
                <div className="lg:col-span-3 space-y-6">
                    <div className="bg-white rounded-[32px] p-6 shadow-sm border border-slate-100 space-y-6">
                        <div className="flex items-center gap-2 text-blue-600 font-bold uppercase tracking-widest text-[10px]">
                            <Globe className="w-4 h-4" />
                            <span>Nguồn tra cứu uy tín</span>
                        </div>
                        
                        <div className="space-y-4">
                            {ERROR_SOURCES.map((source, i) => (
                                <a 
                                    key={i} 
                                    href={source.url} 
                                    target="_blank" 
                                    rel="noopener noreferrer"
                                    className="block group"
                                >
                                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 group-hover:bg-blue-50 group-hover:border-blue-100 transition-all">
                                        <h5 className="font-bold text-slate-900 group-hover:text-blue-600 text-sm mb-1">{source.name}</h5>
                                        <p className="text-xs text-slate-500 line-clamp-2">{source.description}</p>
                                        <div className="flex flex-wrap gap-1 mt-3">
                                            {source.brands.slice(0, 3).map(b => (
                                                <span key={b} className="text-[8px] font-black uppercase bg-white px-1.5 py-0.5 rounded border border-slate-100 text-slate-400">{b}</span>
                                            ))}
                                        </div>
                                    </div>
                                </a>
                            ))}
                        </div>

                        <div className="pt-6 border-t border-slate-100">
                            <div className="bg-amber-50 rounded-2xl p-4 border border-amber-100">
                                <div className="flex items-center gap-2 text-amber-700 font-bold text-xs mb-2">
                                    <AlertCircle className="w-4 h-4" />
                                    <span>Lưu ý kỹ thuật</span>
                                </div>
                                <p className="text-[10px] text-amber-600 leading-relaxed">
                                    Mã lỗi có thể thay đổi tùy theo Model và Năm sản xuất. Luôn đối chiếu với Manual chính hãng.
                                </p>
                            </div>
                        </div>
                    </div>

                    <Card className="rounded-[32px] border-none bg-slate-900 text-white overflow-hidden">
                        <CardContent className="p-6 space-y-4">
                            <h5 className="font-black text-lg">Yêu cầu hỗ trợ?</h5>
                            <p className="text-xs text-slate-400 leading-relaxed">
                                Nếu không tìm thấy mã lỗi, hãy gửi yêu cầu cho đội kỹ thuật Vincons.
                            </p>
                            <Button className="w-full bg-white text-slate-900 hover:bg-blue-50 font-bold rounded-xl h-10 text-xs">
                                <Share2 className="w-3 h-3 mr-2" /> Gửi yêu cầu
                            </Button>
                        </CardContent>
                    </Card>
                </div>
            </div>

            {/* Error Detail Dialog */}
            <Dialog open={!!selectedError} onOpenChange={(o) => !o && setSelectedError(null)}>
                <DialogContent className="max-w-2xl p-0 overflow-hidden bg-white border-none rounded-[40px] shadow-2xl">
                    <DialogHeader className={`p-8 ${selectedError?.severity === 'critical' ? 'bg-red-600' : 'bg-slate-900'} text-white relative`}>
                        <div className="flex items-center gap-3 mb-4">
                            <Badge className="bg-white/20 text-white border-none py-1.5 px-4 text-xl font-mono font-black">{selectedError?.code}</Badge>
                            <span className="h-6 w-px bg-white/20"></span>
                            <span className="uppercase font-bold tracking-widest text-sm opacity-80">{selectedError?.brand} {selectedError?.model_range}</span>
                        </div>
                        <DialogTitle className="text-2xl md:text-3xl font-black leading-tight">
                            {selectedError?.description}
                        </DialogTitle>
                        <div className="flex gap-4 mt-6">
                            <div className="flex items-center gap-2 text-sm bg-black/20 px-4 py-2 rounded-xl">
                                <Activity className="w-4 h-4" />
                                <span className="font-bold">{selectedError?.category}</span>
                            </div>
                            <div className="flex items-center gap-2 text-sm bg-black/20 px-4 py-2 rounded-xl">
                                <AlertTriangle className="w-4 h-4" />
                                <span className="font-bold uppercase">{selectedError?.severity === 'critical' ? 'NGUY HIỂM' : 'CẢNH BÁO'}</span>
                            </div>
                        </div>
                    </DialogHeader>

                    <div className="p-6 md:p-10 space-y-10">
                        <section className="space-y-6">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
                                    <CheckCircle2 className="w-5 h-5" />
                                </div>
                                <h4 className="text-xl font-black text-slate-900 tracking-tight">Quy trình xử lý chuẩn</h4>
                            </div>
                            <div className="bg-slate-50 rounded-3xl p-6 md:p-8 space-y-6 border border-slate-100">
                                {selectedError?.fix_steps ? (
                                    selectedError.fix_steps.split('\n').map((step: string, i: number) => (
                                        <div key={i} className="flex gap-5 group/step">
                                            <div className="shrink-0 w-8 h-8 rounded-full bg-white shadow-sm border border-slate-200 flex items-center justify-center font-black text-blue-600 group-hover/step:bg-blue-600 group-hover/step:text-white transition-all">
                                                {i + 1}
                                            </div>
                                            <p className="text-slate-700 text-lg leading-relaxed font-medium pt-0.5">
                                                {step}
                                            </p>
                                        </div>
                                    ))
                                ) : (
                                    <p className="text-slate-500 italic">Chưa có hướng dẫn xử lý chi tiết cho mã lỗi này.</p>
                                )}
                            </div>
                        </section>

                        <div className="pt-6 border-t border-slate-100 flex justify-between items-center">
                            <div className="flex items-center gap-4">
                                <Button variant="outline" className="rounded-xl border-slate-200 font-bold h-11 px-6">Báo cáo lỗi mới</Button>
                                <Button
                                    variant="secondary"
                                    className="rounded-xl font-bold h-11 bg-blue-50 hover:bg-blue-100 text-blue-700 transition-colors"
                                    onClick={() => {
                                        if (selectedError) {
                                            window.open(`https://www.google.com/search?q=${encodeURIComponent(`${selectedError.brand} ${selectedError.model_range || ''} fault code ${selectedError.code} solution manual`)}`, '_blank')
                                        }
                                    }}
                                >
                                    <Globe className="w-4 h-4 mr-2" />
                                    Tra cứu Online
                                </Button>
                            </div>
                            <Button onClick={() => setSelectedError(null)} className="bg-slate-900 hover:bg-black font-bold h-11 px-8 rounded-xl">Hoàn tất kiểm tra</Button>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>

        </div>
    )
}

const DynamicErrorCodesContent = dynamic(() => Promise.resolve(ErrorCodesContent), {
    ssr: false
})

export default function ErrorCodesPage() {
    return <DynamicErrorCodesContent />
}


