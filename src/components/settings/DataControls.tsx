"use client";
import { useState } from 'react'
import { Trash2, Database, AlertTriangle, RefreshCw, RefreshCcw } from 'lucide-react'
import { Button } from "@/components/ui/button"
import { supabase } from "@/lib/supabaseClient"

export function DataControls() {
    const [loading, setLoading] = useState(false)

    // SEED DATA
    const handleSeedData = async () => {
        if (!confirm("Bạn có muốn tạo lại dữ liệu mẫu (Users, Projects, Error Codes)?\nDữ liệu trùng sẽ bị bỏ qua.")) return

        setLoading(true)
        try {
            // Seed Projects
            const projects = [
                { name: 'Dự án Cổ Loa', code: 'DA-CL-001', start_date: '2024-01-01', end_date: '2024-12-31', status: 'active' },
                { name: 'Dự án Hà Đông', code: 'DA-HD-002', start_date: '2024-06-01', end_date: '2025-05-31', status: 'active' },
                { name: 'HP - Vũ Yên', code: 'HP-VY-004', start_date: '2024-02-15', status: 'active' }
            ]
            await supabase.from('projects').upsert(projects, { onConflict: 'code', ignoreDuplicates: true })

            // Seed Error Codes
            const errorCodes = [
                { code: 'E001', description: 'Cảm biến nhiệt độ nước làm mát quá cao.', fix_steps: 'Check coolant level & fan.' },
                { code: 'P0300', description: 'Phát hiện bỏ máy ngẫu nhiên.', fix_steps: 'Check spark plugs.' }
            ]
            await supabase.from('error_codes').upsert(errorCodes, { onConflict: 'code', ignoreDuplicates: true })

            alert("Đã tạo dữ liệu mẫu thành công!")
        } catch (error: any) {
            alert("Lỗi: " + error.message)
        } finally {
            setLoading(false)
        }
    }

    // CLEAR SPECIFIC TABLE
    const handleClearTable = async (table: string, label: string) => {
        if (!confirm(`CẢNH BÁO: Bạn có chắc chắn muốn xóa toàn bộ dữ liệu trong bảng "${label}"?\nHành động này không thể hoàn tác.`)) return

        setLoading(true)
        try {
            // For machines, we might need to clear logs/history first due to FK, but let's try direct first.
            // If explicit constraints exist without cascade, we'd need to handle that.
            // Assuming standard delete for now.
            const { error } = await supabase.from(table).delete().neq('id', '00000000-0000-0000-0000-000000000000') // Trick to match all valid UUIDs/IDs or logic.
            // Actually, for some tables ID might be int.
            // Safer to use a condition that is always true? .gt('id', 0) for int, or .neq('id', 'uuid-zero') for uuid?
            // Or just not filter? But Supabase client often requires a filter for delete.
            // Let's use a wide filter: .neq('created_at', '1970-01-01') ?
            // Better: just check table type.

            // Re-strategy: Use a filter that covers everything.
            // For machines: delete where id is not null.

            // NOTE: Supabase often blocks "delete all" without a where clause.

            let query = supabase.from(table).delete()

            if (table === 'machines') query = query.neq('id', '00000000-0000-0000-0000-000000000000') // UUID
            else if (table === 'daily_logs') query = query.neq('id', '00000000-0000-0000-0000-000000000000') // UUID
            else if (table === 'maintenance_history') query = query.neq('id', '00000000-0000-0000-0000-000000000000') // UUID
            else if (table === 'repair_history') query = query.neq('id', '00000000-0000-0000-0000-000000000000') // UUID
            else if (table === 'parts') query = query.gt('id', 0) // Int ID
            else if (table === 'error_codes') query = query.neq('code', 'ZZZZZZ') // Text ID
            else query = query.neq('id', '00000000-0000-0000-0000-000000000000')

            const { error: err } = await query

            if (err) throw err

            alert(`Đã xóa sạch dữ liệu: ${label}`)
        } catch (error: any) {
            console.error(error)
            alert(`Lỗi khi xóa ${label}: ${error.details || error.message}. \n(Có thể do ràng buộc dữ liệu liên quan)`)
        } finally {
            setLoading(false)
        }
    }

    // CLEAR ALL DATA
    const handleClearAllData = async () => {
        const confirmMsg = "CẢNH BÁO CỰC KỲ NGUY HIỂM!\n\nBạn đang chuẩn bị XÓA TOÀN BỘ dữ liệu (Logs, History, Repairs, Machines...).\nHành động này KHÔNG THỂ khôi phục.\n\nNhấn OK để xóa sạch Database."
        if (!confirm(confirmMsg)) return
        if (!confirm("Xác nhận lại lần 2: Bạn chắc chắn muốn XÓA SẠCH?")) return

        setLoading(true)
        try {
            // Order matters due to FK constraints: Logs/History/Repairs -> Machines
            await supabase.from('daily_logs').delete().neq('id', '00000000-0000-0000-0000-000000000000')
            await supabase.from('maintenance_history').delete().neq('id', '00000000-0000-0000-0000-000000000000')
            await supabase.from('repair_history').delete().neq('id', '00000000-0000-0000-0000-000000000000')
            await supabase.from('project_machine_assignments').delete().gt('id', 0) // if exists

            await supabase.from('machines').delete().neq('id', '00000000-0000-0000-0000-000000000000')
            await supabase.from('parts').delete().gt('id', 0)
            await supabase.from('error_codes').delete().neq('code', 'ZZZZZZ')

            alert("Đã xóa dữ liệu toàn bộ hệ thống (Factory Reset)!")
        } catch (error: any) {
            console.error(error)
            alert("Lỗi: " + error.message)
        } finally {
            setLoading(false)
        }
    }

    const handleCleanup = async () => {
        if (!confirm("Xóa các nhật ký và lịch sử cũ hơn 90 ngày?")) return
        setLoading(true)
        try {
            const ninetyDaysAgo = new Date()
            ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90)
            const isoDate = ninetyDaysAgo.toISOString()

            const { count: c1 } = await supabase.from('daily_logs').delete({ count: 'exact' }).lt('log_date', isoDate)
            const { count: c2 } = await supabase.from('maintenance_history').delete({ count: 'exact' }).lt('date', isoDate)

            alert(`Đã dọn dẹp ${c1} nhật ký và ${c2} lịch sử cũ.`)
        } catch (e: any) {
            alert(e.message)
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Optimization */}
                <div className="p-5 bg-white rounded-xl shadow-sm border border-slate-200">
                    <div className="flex items-center gap-2 mb-3">
                        <div className="p-2 bg-blue-50 text-blue-600 rounded-lg"><RefreshCw className="w-5 h-5" /></div>
                        <h3 className="font-bold text-slate-800">Tối ưu & Dọn dẹp</h3>
                    </div>
                    <p className="text-sm text-slate-500 mb-4 h-10">Giải phóng dung lượng bằng cách xóa dữ liệu cũ không cần thiết.</p>
                    <div className="flex gap-3">
                        <Button variant="outline" onClick={handleCleanup} disabled={loading} className="w-full">
                            Dọn dẹp Log cũ
                        </Button>
                        <Button variant="outline" onClick={handleSeedData} disabled={loading} className="w-full text-blue-600 border-blue-200 hover:bg-blue-50">
                            <RefreshCcw className="w-4 h-4 mr-2" /> Tạo mẫu
                        </Button>
                    </div>
                </div>

                {/* Dangerous Zone */}
                <div className="col-span-1 md:col-span-2 p-5 bg-red-50 rounded-xl shadow-sm border border-red-100">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="p-2 bg-red-100 text-red-600 rounded-lg"><AlertTriangle className="w-5 h-5" /></div>
                        <div>
                            <h3 className="font-bold text-red-700 text-lg">Quản lý Dữ liệu Nhạy cảm (Vùng Nguy hiểm)</h3>
                            <p className="text-sm text-red-600/70">Xóa dữ liệu vĩnh viễn theo từng danh mục. Hãy cẩn trọng.</p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        <Button
                            variant="outline"
                            className="bg-white border-red-200 text-red-600 hover:bg-red-100 hover:text-red-700 justify-start"
                            onClick={() => handleClearTable('daily_logs', 'Nhật trình Máy')}
                            disabled={loading}
                        >
                            <Trash2 className="w-4 h-4 mr-2" /> Xóa Nhật trình (Logs)
                        </Button>

                        <Button
                            variant="outline"
                            className="bg-white border-red-200 text-red-600 hover:bg-red-100 hover:text-red-700 justify-start"
                            onClick={() => handleClearTable('repair_history', 'Lịch sử Sửa chữa')}
                            disabled={loading}
                        >
                            <Trash2 className="w-4 h-4 mr-2" /> Xóa Sửa chữa (Repairs)
                        </Button>

                        <Button
                            variant="outline"
                            className="bg-white border-red-200 text-red-600 hover:bg-red-100 hover:text-red-700 justify-start"
                            onClick={() => handleClearTable('maintenance_history', 'Lịch sử Bảo dưỡng')}
                            disabled={loading}
                        >
                            <Trash2 className="w-4 h-4 mr-2" /> Xóa Bảo dưỡng (Maint)
                        </Button>

                        <Button
                            variant="outline"
                            className="bg-white border-red-200 text-red-600 hover:bg-red-100 hover:text-red-700 justify-start"
                            onClick={() => handleClearTable('machines', 'Danh sách Thiết bị')}
                            disabled={loading}
                        >
                            <Trash2 className="w-4 h-4 mr-2" /> Xóa Thiết bị (Machines)
                        </Button>

                        <Button
                            variant="outline"
                            className="bg-white border-red-200 text-red-600 hover:bg-red-100 hover:text-red-700 justify-start"
                            onClick={() => handleClearTable('parts', 'Danh mục Vật tư')}
                            disabled={loading}
                        >
                            <Trash2 className="w-4 h-4 mr-2" /> Xóa Vật tư (Parts)
                        </Button>

                        <Button
                            variant="outline"
                            className="bg-white border-red-200 text-red-600 hover:bg-red-100 hover:text-red-700 justify-start"
                            onClick={() => handleClearTable('error_codes', 'Bảng Mã lỗi')}
                            disabled={loading}
                        >
                            <Trash2 className="w-4 h-4 mr-2" /> Xóa Mã lỗi (Errors)
                        </Button>
                    </div>

                    <div className="mt-6 pt-4 border-t border-red-200">
                        <Button
                            variant="destructive"
                            onClick={handleClearAllData}
                            disabled={loading}
                            className="w-full bg-red-600 hover:bg-red-700 font-bold h-12 text-base shadow-lg shadow-red-200"
                        >
                            <AlertTriangle className="w-5 h-5 mr-2" /> XÓA TOÀN BỘ DỮ LIỆU HỆ THỐNG
                        </Button>
                        <p className="text-center text-xs text-red-400 mt-2 font-medium italic">Hành động này sẽ đưa hệ thống về trạng thái ban đầu (Factory Reset).</p>
                    </div>
                </div>
            </div>
        </div>
    )
}
