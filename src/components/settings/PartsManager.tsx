'use client'

import { useState, useEffect } from 'react'
import { Plus, Search, Filter, Package, Pencil, Trash2, Save, X, MoreHorizontal, FileDown, Upload, ChevronLeft, ChevronRight } from 'lucide-react'
import { WarehouseImportDialog } from './WarehouseImportDialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { toast } from '@/hooks/use-toast'
import { supabase } from '@/lib/supabaseClient'

interface WarehouseItem {
    id: string
    code: string
    name: string
    category: string | null
    unit: string | null
    price: number
    stock: number
    min_stock: number
    location: string | null
    created_at: string
}

export default function PartsManager() {
    const [parts, setParts] = useState<WarehouseItem[]>([])
    const [loading, setLoading] = useState(true)
    const [searchQuery, setSearchQuery] = useState('')
    const [editingPart, setEditingPart] = useState<WarehouseItem | null>(null)
    const [isCreateOpen, setIsCreateOpen] = useState(false)
    const [newPart, setNewPart] = useState<Partial<WarehouseItem>>({
        code: '',
        name: '',
        category: '',
        unit: 'Cái',
        price: 0,
        stock: 0,
        min_stock: 0,
        location: ''
    })

    useEffect(() => {
        fetchParts()
    }, [])

    const fetchParts = async () => {
        setLoading(true)
        try {
            let allData: any[] = []
            let from = 0
            const step = 1000

            while (true) {
                const { data, error } = await supabase
                    .from('warehouse_materials')
                    .select('*')
                    .order('created_at', { ascending: false })
                    .range(from, from + step - 1)

                if (error) throw error

                if (data) {
                    allData = [...allData, ...data]
                    if (data.length < step) break // Reached the last page
                } else {
                    break
                }

                from += step
            }

            // Map data to ensure types
            const cleanData = allData.map((item: any) => ({
                ...item,
                price: item.price || 0,
                stock: item.stock || 0,
                min_stock: item.min_stock || 0
            }))

            setParts(cleanData)
        } catch (error) {
            console.error('Error fetching parts:', error)
            toast({
                title: 'Lỗi tải dữ liệu',
                description: 'Không thể tải danh sách vật tư.',
                variant: 'destructive',
            })
        } finally {
            setLoading(false)
        }
    }

    const handleCreate = async () => {
        try {
            if (!newPart.code || !newPart.name) {
                toast({
                    title: 'Thiếu thông tin',
                    description: 'Vui lòng nhập Mã vật tư và Tên vật tư.',
                    variant: 'destructive',
                })
                return
            }

            const { data, error } = await supabase
                .from('warehouse_materials')
                .insert([newPart])
                .select()

            if (error) throw error

            setParts([data[0], ...parts])
            setIsCreateOpen(false)
            setNewPart({
                code: '',
                name: '',
                category: '',
                unit: 'Cái',
                price: 0,
                stock: 0,
                min_stock: 0,
                location: ''
            })
            toast({
                title: 'Thành công',
                description: 'Đã thêm vật tư mới vào kho.',
                className: 'bg-green-50 border-green-200 text-green-800',
            })
        } catch (error: any) {
            toast({
                title: 'Lỗi',
                description: error.message || 'Không thể thêm vật tư.',
                variant: 'destructive',
            })
        }
    }

    const handleUpdate = async () => {
        if (!editingPart) return

        try {
            const { error } = await supabase
                .from('warehouse_materials')
                .update({
                    code: editingPart.code,
                    name: editingPart.name,
                    category: editingPart.category,
                    unit: editingPart.unit,
                    price: editingPart.price,
                    stock: editingPart.stock,
                    min_stock: editingPart.min_stock,
                    location: editingPart.location
                })
                .eq('id', editingPart.id)

            if (error) throw error

            setParts(parts.map(p => p.id === editingPart.id ? editingPart : p))
            setEditingPart(null)
            toast({
                title: 'Đã cập nhật',
                description: 'Thông tin vật tư đã được lưu.',
                className: 'bg-green-50 border-green-200 text-green-800',
            })
        } catch (error: any) {
            toast({
                title: 'Lỗi cập nhật',
                description: error.message,
                variant: 'destructive',
            })
        }
    }

    const handleDelete = async (id: string) => {
        if (!confirm('Bạn có chắc chắn muốn xóa vật tư này không?')) return

        try {
            const { error } = await supabase
                .from('warehouse_materials')
                .delete()
                .eq('id', id)

            if (error) throw error

            setParts(parts.filter(p => p.id !== id))
            toast({
                title: 'Đã xóa',
                description: 'Vật tư đã được xóa khỏi hệ thống.',
            })
        } catch (error: any) {
            toast({
                title: 'Lỗi xóa',
                description: error.message,
                variant: 'destructive',
            })
        }
    }

    // Pagination
    const ITEMS_PER_PAGE = 20
    const [currentPage, setCurrentPage] = useState(1)

    useEffect(() => {
        setCurrentPage(1)
    }, [searchQuery])

    const filteredParts = parts.filter(part =>
        part.code?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        part.name?.toLowerCase().includes(searchQuery.toLowerCase())
    )

    const totalPages = Math.ceil(filteredParts.length / ITEMS_PER_PAGE)
    const paginatedParts = filteredParts.slice(
        (currentPage - 1) * ITEMS_PER_PAGE,
        currentPage * ITEMS_PER_PAGE
    )

    return (
        <div className="space-y-6">
            {/* Header Controls */}
            <div className="flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center bg-white p-4 rounded-3xl shadow-sm border border-slate-100">
                <div className="relative flex-1 w-full sm:max-w-md">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <Input
                        placeholder="Tìm kiếm theo mã, tên..."
                        className="pl-9 h-11 rounded-2xl bg-slate-50 border-slate-200 focus:bg-white transition-all"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                    />
                </div>
                <div className="flex items-center gap-2 w-full sm:w-auto">
                    <Button variant="outline" className="h-11 rounded-2xl border-slate-200 text-slate-600 font-bold hidden sm:flex">
                        <FileDown className="w-4 h-4 mr-2" />
                        Xuất Excel
                    </Button>

                    <WarehouseImportDialog onSuccess={fetchParts} />

                    <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
                        <DialogTrigger asChild>
                            <Button className="h-11 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold flex-1 sm:flex-none shadow-lg shadow-blue-200">
                                <Plus className="w-5 h-5 mr-2" />
                                Thêm Vật tư
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="max-w-2xl bg-white rounded-3xl p-0 overflow-hidden border-none dialog-content">
                            <div className="px-6 py-6 border-b border-slate-100 bg-slate-50/50">
                                <h2 className="text-xl font-black text-slate-800 flex items-center gap-2">
                                    <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center">
                                        <Package className="w-5 h-5" />
                                    </div>
                                    Thêm Vật tư Mới
                                </h2>
                            </div>
                            <div className="p-6 space-y-6">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-bold text-slate-500 uppercase">Mã vật tư <span className="text-red-500">*</span></label>
                                        <Input
                                            className="h-11 rounded-xl font-mono font-bold text-blue-600 border-slate-200 bg-slate-50 focus:bg-white"
                                            placeholder="VD: P550004"
                                            value={newPart.code}
                                            onChange={(e) => setNewPart({ ...newPart, code: e.target.value })}
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-bold text-slate-500 uppercase">Tên vật tư <span className="text-red-500">*</span></label>
                                        <Input
                                            className="h-11 rounded-xl font-bold border-slate-200"
                                            placeholder="VD: Lọc dầu động cơ"
                                            value={newPart.name}
                                            onChange={(e) => setNewPart({ ...newPart, name: e.target.value })}
                                        />
                                    </div>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-bold text-slate-500 uppercase">Danh mục</label>
                                        <Select value={newPart.category || ''} onValueChange={(val) => setNewPart({ ...newPart, category: val })}>
                                            <SelectTrigger className="h-11 rounded-xl border-slate-200 font-medium">
                                                <SelectValue placeholder="Chọn loại" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="Filters">Lọc (Filters)</SelectItem>
                                                <SelectItem value="Fluids">Dầu mỡ (Fluids)</SelectItem>
                                                <SelectItem value="Spare Parts">Phụ tùng thay thế</SelectItem>
                                                <SelectItem value="Tools">Dùng cụ</SelectItem>
                                                <SelectItem value="Other">Khác</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-bold text-slate-500 uppercase">Đơn vị tính</label>
                                        <Input
                                            className="h-11 rounded-xl font-medium border-slate-200"
                                            placeholder="Cái, Lít, Bộ..."
                                            value={newPart.unit || ''}
                                            onChange={(e) => setNewPart({ ...newPart, unit: e.target.value })}
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-bold text-slate-500 uppercase">Đơn giá</label>
                                        <Input
                                            type="number"
                                            className="h-11 rounded-xl font-medium border-slate-200"
                                            value={newPart.price}
                                            onChange={(e) => setNewPart({ ...newPart, price: parseFloat(e.target.value) || 0 })}
                                        />
                                    </div>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-bold text-slate-500 uppercase">Tồn kho hiện tại</label>
                                        <div className="relative">
                                            <Input
                                                type="number"
                                                className="h-11 rounded-xl font-black text-slate-700 bg-slate-50 border-slate-200 pr-12"
                                                value={newPart.stock}
                                                onChange={(e) => setNewPart({ ...newPart, stock: parseFloat(e.target.value) || 0 })}
                                            />
                                            <div className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 pointer-events-none">
                                                {newPart.unit || 'ĐV'}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-bold text-slate-500 uppercase">Vị trí kho</label>
                                        <Input
                                            className="h-11 rounded-xl font-medium border-slate-200"
                                            placeholder="Kệ A, Tủ 1..."
                                            value={newPart.location || ''}
                                            onChange={(e) => setNewPart({ ...newPart, location: e.target.value })}
                                        />
                                    </div>
                                </div>
                            </div>
                            <div className="p-6 pt-0 flex gap-3">
                                <Button variant="ghost" className="flex-1 h-12 rounded-xl font-bold text-slate-500" onClick={() => setIsCreateOpen(false)}>Hủy bỏ</Button>
                                <Button className="flex-1 h-12 rounded-xl bg-blue-600 hover:bg-blue-700 font-bold shadow-lg shadow-blue-100" onClick={handleCreate}>
                                    Tạo Vật tư
                                </Button>
                            </div>
                        </DialogContent>
                    </Dialog>
                </div>
            </div>

            {/* Parts List */}
            <div className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden mobile-scroll-x">
                <div className="grid grid-cols-12 bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase py-3 px-4 mobile-min-w-table">
                    <div className="col-span-1 text-center">STT</div>
                    <div className="col-span-2 text-left">Mã vật tư</div>
                    <div className="col-span-6 text-left">Tên vật tư</div>
                    <div className="col-span-2 text-center">Đơn vị</div>
                    <div className="col-span-1 text-center">Thao tác</div>
                </div>

                {loading ? (
                    <div className="p-12 text-center text-slate-400">Đang tải dữ liệu...</div>
                ) : filteredParts.length === 0 ? (
                    <div className="p-12 text-center">
                        <Package className="w-12 h-12 text-slate-200 mx-auto mb-3" />
                        <p className="text-slate-500 font-medium">Không tìm thấy vật tư nào</p>
                    </div>
                ) : (
                    <>
                        <div className="divide-y divide-slate-100">
                            {paginatedParts.map((part, index) => (
                                <div key={part.id} className="grid grid-cols-12 items-center py-3 px-4 hover:bg-slate-50/80 transition-colors group mobile-min-w-table">
                                    <div className="col-span-1 text-center text-slate-400 font-mono text-xs font-medium">
                                        {(currentPage - 1) * ITEMS_PER_PAGE + index + 1}
                                    </div>
                                    <div className="col-span-2 text-left">
                                        <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-100 font-mono text-[10px] px-1.5 py-0 h-5">
                                            {part.code}
                                        </Badge>
                                    </div>
                                    <div className="col-span-6 text-left pr-4">
                                        <div className="text-sm font-bold text-slate-800 line-clamp-2" title={part.name}>
                                            {part.name}
                                        </div>
                                    </div>
                                    <div className="col-span-2 text-center">
                                        <span className="text-xs text-slate-500 font-medium bg-slate-100 px-2 py-1 rounded-lg border border-slate-200">
                                            {part.unit || '-'}
                                        </span>
                                    </div>
                                    <div className="col-span-1 flex justify-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                                        <Button variant="ghost" size="icon" className="h-8 w-8 text-blue-600 hover:bg-blue-50 rounded-lg" onClick={() => setEditingPart(part)}>
                                            <Pencil className="w-4 h-4" />
                                        </Button>
                                        <Button variant="ghost" size="icon" className="h-8 w-8 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg" onClick={() => handleDelete(part.id)}>
                                            <Trash2 className="w-4 h-4" />
                                        </Button>
                                    </div>
                                </div>
                            ))}
                        </div>

                        {/* Pagination Controls */}
                        {totalPages > 1 && (
                            <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 bg-slate-50">
                                <div className="text-xs text-slate-500 font-medium">
                                    Hiển thị {(currentPage - 1) * ITEMS_PER_PAGE + 1} - {Math.min(currentPage * ITEMS_PER_PAGE, filteredParts.length)} trên tổng {filteredParts.length} vật tư
                                </div>
                                <div className="flex items-center gap-2">
                                    <Button
                                        variant="outline"
                                        size="icon"
                                        className="h-8 w-8 rounded-lg border-slate-200"
                                        onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                                        disabled={currentPage === 1}
                                    >
                                        <ChevronLeft className="w-4 h-4" />
                                    </Button>
                                    <span className="text-xs font-bold text-slate-700">
                                        Trang {currentPage} / {totalPages}
                                    </span>
                                    <Button
                                        variant="outline"
                                        size="icon"
                                        className="h-8 w-8 rounded-lg border-slate-200"
                                        onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                                        disabled={currentPage === totalPages}
                                    >
                                        <ChevronRight className="w-4 h-4" />
                                    </Button>
                                </div>
                            </div>
                        )}
                    </>
                )}
            </div>

            {/* Edit Dialog */}
            <Dialog open={!!editingPart} onOpenChange={(open) => !open && setEditingPart(null)}>
                <DialogContent className="max-w-2xl bg-white rounded-3xl p-0 overflow-hidden border-none dialog-content">
                    {editingPart && (
                        <>
                            <div className="px-6 py-6 border-b border-slate-100 bg-slate-50/50">
                                <h2 className="text-xl font-black text-slate-800 flex items-center gap-2">
                                    <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center">
                                        <Pencil className="w-5 h-5" />
                                    </div>
                                    Chỉnh sửa Vật tư
                                </h2>
                            </div>
                            <div className="p-6 space-y-6">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-bold text-slate-500 uppercase">Mã vật tư</label>
                                        <Input
                                            className="h-11 rounded-xl font-mono font-bold text-blue-600 border-slate-200 bg-slate-50 focus:bg-white"
                                            value={editingPart.code}
                                            onChange={(e) => setEditingPart({ ...editingPart, code: e.target.value })}
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-bold text-slate-500 uppercase">Tên vật tư</label>
                                        <Input
                                            className="h-11 rounded-xl font-bold border-slate-200"
                                            value={editingPart.name}
                                            onChange={(e) => setEditingPart({ ...editingPart, name: e.target.value })}
                                        />
                                    </div>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-bold text-slate-500 uppercase">Danh mục</label>
                                        <Select value={editingPart.category || ''} onValueChange={(val) => setEditingPart({ ...editingPart, category: val })}>
                                            <SelectTrigger className="h-11 rounded-xl border-slate-200 font-medium">
                                                <SelectValue placeholder="Chọn loại" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="Filters">Lọc (Filters)</SelectItem>
                                                <SelectItem value="Fluids">Dầu mỡ (Fluids)</SelectItem>
                                                <SelectItem value="Spare Parts">Phụ tùng thay thế</SelectItem>
                                                <SelectItem value="Tools">Dùng cụ</SelectItem>
                                                <SelectItem value="Other">Khác</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-bold text-slate-500 uppercase">Đơn vị tính</label>
                                        <Input
                                            className="h-11 rounded-xl font-medium border-slate-200"
                                            value={editingPart.unit || ''}
                                            onChange={(e) => setEditingPart({ ...editingPart, unit: e.target.value })}
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-bold text-slate-500 uppercase">Đơn giá</label>
                                        <Input
                                            type="number"
                                            className="h-11 rounded-xl font-medium border-slate-200"
                                            value={editingPart.price}
                                            onChange={(e) => setEditingPart({ ...editingPart, price: parseFloat(e.target.value) || 0 })}
                                        />
                                    </div>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-bold text-slate-500 uppercase">Tồn kho hiện tại</label>
                                        <div className="relative">
                                            <Input
                                                type="number"
                                                className="h-11 rounded-xl font-black text-slate-700 bg-slate-50 border-slate-200 pr-12"
                                                value={editingPart.stock}
                                                onChange={(e) => setEditingPart({ ...editingPart, stock: parseFloat(e.target.value) || 0 })}
                                            />
                                            <div className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 pointer-events-none">
                                                {editingPart.unit || 'ĐV'}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-bold text-slate-500 uppercase">Vị trí kho</label>
                                        <Input
                                            type="text"
                                            className="h-11 rounded-xl font-medium border-slate-200"
                                            value={editingPart.location || ''}
                                            onChange={(e) => setEditingPart({ ...editingPart, location: e.target.value })}
                                        />
                                    </div>
                                </div>
                            </div>
                            <div className="p-6 pt-0 flex gap-3">
                                <Button variant="ghost" className="flex-1 h-12 rounded-xl font-bold text-slate-500" onClick={() => setEditingPart(null)}>Hủy bỏ</Button>
                                <Button className="flex-1 h-12 rounded-xl bg-blue-600 hover:bg-blue-700 font-bold shadow-lg shadow-blue-100" onClick={handleUpdate}>
                                    Lưu Thay Đổi
                                </Button>
                            </div>
                        </>
                    )}
                </DialogContent>
            </Dialog>
        </div>
    )
}
