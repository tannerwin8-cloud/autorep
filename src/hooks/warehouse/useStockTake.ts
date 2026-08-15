import { useState, useMemo, useEffect } from "react"
import { db, auth } from "@/lib/firebaseClient"
import { collection, addDoc, Timestamp } from "firebase/firestore"
import { processStockTakeVariancesAction } from "@/app/actions/warehouseActions"
import { useWarehouseData } from "@/hooks/warehouse/useWarehouseData"
import { useProjectContext } from "@/contexts/ProjectContext"

const HIGH_VALUE_THRESHOLD = 500000

export function useStockTake() {
    const { warehouseMaterials, loading, refreshWarehouse } = useWarehouseData()
    const { currentProjectId, projects } = useProjectContext()
    
    const [searchTerm, setSearchTerm] = useState("")
    const [selectedCategory, setSelectedCategory] = useState<string>("all")
    const [selectedLocation, setSelectedLocation] = useState<string>("all")
    const [showOnlyCounted, setShowOnlyCounted] = useState(false)
    const [counts, setCounts] = useState<Record<string, number>>({})
    const [isSaving, setIsSaving] = useState(false)
    const [lastSaved, setLastSaved] = useState<string | null>(null)
    const [activeCompany, setActiveCompany] = useState<'VINCONS' | 'VINALPHA'>('VINCONS')

    // Load Draft from LocalStorage on mount
    useEffect(() => {
        const draft = localStorage.getItem('vams_stock_take_draft')
        if (draft) {
            try {
                setCounts(JSON.parse(draft))
                setLastSaved("Đã tải lại bản nháp trước đó.")
            } catch (e) {
                console.error("Failed to parse draft", e)
            }
        }
    }, [])

    // Auto-save to LocalStorage whenever counts change
    useEffect(() => {
        if (Object.keys(counts).length > 0) {
            localStorage.setItem('vams_stock_take_draft', JSON.stringify(counts))
            const timeString = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
            setLastSaved(`Đã tự động lưu nháp lúc ${timeString}`)
        } else {
            localStorage.removeItem('vams_stock_take_draft')
            setLastSaved(null)
        }
    }, [counts])

    const handleCountChange = (id: string, value: string) => {
        const num = parseInt(value)
        if (!isNaN(num) && num >= 0) {
            setCounts(prev => ({ ...prev, [id]: num }))
        } else if (value === '') {
            setCounts(prev => {
                const next = { ...prev }
                delete next[id]
                return next
            })
        }
    }

    const clearDraft = () => {
        if (confirm('Bạn có chắc muốn xóa dữ liệu đã đếm và bắt đầu lại từ đầu?')) {
            setCounts({})
            localStorage.removeItem('vams_stock_take_draft')
            setLastSaved(null)
        }
    }

    const exportStockTakeReport = async () => {
        const XLSX = await import('xlsx')
        const data = warehouseMaterials.map(m => {
            const systemStock = activeCompany === 'VINCONS' 
                ? (m as any).stock_vincons || 0 
                : (m as any).stock_vinalpha || 0
            const actual = counts[m.id]
            const variance = actual !== undefined ? actual - systemStock : null
            
            return {
                "Mã Phụ Tùng": m.code,
                "Tên Vật Tư": m.name,
                "Vị Trí": (m as any).inventory_locations?.code || '-',
                "Đơn Vị": m.unit,
                "Tồn Hệ Thống": systemStock,
                "Đếm Thực Tế": actual ?? "Chưa đếm",
                "Chênh Lệch": variance ?? "-",
                "Trạng Thái": variance === 0 ? "Khớp" : (variance === null ? "Chưa kiểm" : "Lệch"),
                "Công Ty": activeCompany,
                "Ngày Kiểm": new Date().toLocaleDateString('vi-VN')
            }
        })

        const ws = XLSX.utils.json_to_sheet(data)
        const wb = XLSX.utils.book_new()
        XLSX.utils.book_append_sheet(wb, ws, "Báo Cáo Kiểm Kê")
        XLSX.writeFile(wb, `Kiem_Ke_${activeCompany}_${new Date().toISOString().split('T')[0]}.xlsx`)
    }

    const handleCommitStockTake = async () => {
        const autoProcessItems: any[] = []
        const requiresApprovalItems: any[] = []

        const countedIds = Object.keys(counts)
        if (countedIds.length === 0) {
            alert('Bạn chưa nhập số lượng cho bất kỳ vật tư nào.')
            return
        }

        countedIds.forEach(id => {
            const mat = warehouseMaterials.find(m => m.id === id)
            if (!mat) return
            if (currentProjectId !== 'all' && String(mat.project_id) !== currentProjectId) return

            const systemStock = activeCompany === 'VINCONS' 
                ? (mat as any).stock_vincons || 0 
                : (mat as any).stock_vinalpha || 0
            const actualCount = counts[id]
            const variance = actualCount - systemStock
            
            if (variance === 0) return 

            const price = mat.price || 0
            const monetaryValue = Math.abs(variance) * price

            const varianceRecord = {
                material_id: id,
                actual: actualCount,
                system: systemStock,
                variance: variance,
                monetary_value: monetaryValue,
                project_id: mat.project_id
            }

            if (price > 0 && monetaryValue >= HIGH_VALUE_THRESHOLD) {
                requiresApprovalItems.push(varianceRecord)
            } else {
                autoProcessItems.push(varianceRecord)
            }
        })

        const totalCounted = countedIds.length
        const totalVariances = autoProcessItems.length + requiresApprovalItems.length

        if (totalVariances === 0) {
            if (confirm(`Bạn đã kiểm ${totalCounted} mã và tất cả đều KHỚP với hệ thống. Bạn có muốn chốt kết quả này không?`)) {
                setCounts({})
                localStorage.removeItem('vams_stock_take_draft')
                setLastSaved(null)
                alert('✅ Đã chốt kiểm kê thành công (Không có chênh lệch).')
            }
            return
        }

        const msg = [
            `Tổng số mã đã kiểm: ${totalCounted}`,
            `Số mã phát hiện lệch: ${totalVariances}`,
            ""
        ]
        if (autoProcessItems.length > 0) msg.push(`- ${autoProcessItems.length} mã lệch nhỏ (<500K): Tự động cân kho.`)
        if (requiresApprovalItems.length > 0) msg.push(`- ${requiresApprovalItems.length} mã lệch lớn (>=500K): Cần Kế toán duyệt.`)
        
        if (currentProjectId !== 'all') {
            const projectName = projects.find(p => p.id === currentProjectId)?.name || 'Dự án hiện tại'
            msg.push(`\n⚠️ Lưu ý: Chỉ chốt cho vật tư thuộc dự án [${projectName}]`)
        }

        if (!confirm(`XÁC NHẬN CHỐT KIỂM KÊ (PARTIAL):\n\n${msg.join('\n')}\n\nHành động này không thể hoàn tác. Tiếp tục?`)) {
            return
        }

        setIsSaving(true)
        try {
            const userId = auth.currentUser?.uid || null

            if (autoProcessItems.length > 0) {
                const res = await processStockTakeVariancesAction({
                    p_variances: autoProcessItems,
                    p_user_id: userId,
                    p_company: activeCompany 
                })
                if (!res.success) throw new Error(res.error)
            }

            if (requiresApprovalItems.length > 0) {
                const requestsRef = collection(db, 'inventory_adjustment_requests');
                for (const item of requiresApprovalItems) {
                    await addDoc(requestsRef, {
                        material_id: item.material_id,
                        requested_by: userId,
                        actual_count: item.actual,
                        system_stock: item.system,
                        variance: item.variance,
                        monetary_value: item.monetary_value,
                        notes: `Kiểm kê 1 phần [${activeCompany}] - Vượt ngưỡng 500k`,
                        company: activeCompany,
                        project_id: item.project_id,
                        status: 'PENDING',
                        created_at: Timestamp.now()
                    });
                }
            }

            alert(`✅ Đã chốt thành công ${totalCounted} mã!\n${autoProcessItems.length > 0 ? '✔️ Đã tự động cân kho.' : ''}\n${requiresApprovalItems.length > 0 ? '⏳ Đã lập phiếu Trình Duyệt.' : ''}`)
            
            const newCounts = { ...counts }
            countedIds.forEach(id => {
                const mat = warehouseMaterials.find(m => m.id === id)
                if (mat && (currentProjectId === 'all' || String(mat.project_id) === currentProjectId)) {
                    delete newCounts[id]
                }
            })
            
            setCounts(newCounts)
            if (Object.keys(newCounts).length === 0) {
                localStorage.removeItem('vams_stock_take_draft')
            } else {
                localStorage.setItem('vams_stock_take_draft', JSON.stringify(newCounts))
            }
            
            setLastSaved(null)
            refreshWarehouse()
        } catch (error: any) {
            console.error('Save stock take error:', error)
            alert('❌ Lỗi hệ thống: ' + error.message)
        } finally {
            setIsSaving(false)
        }
    }

    const categories = useMemo(() => {
        const cats = new Set<string>()
        warehouseMaterials.forEach(m => {
            if (m.category) cats.add(m.category)
        })
        return Array.from(cats).sort()
    }, [warehouseMaterials])

    const locations = useMemo(() => {
        const locs = new Set<string>()
        warehouseMaterials.forEach(m => {
            const loc = (m as any).inventory_locations?.code || (m as any).location
            if (loc) locs.add(loc)
        })
        return Array.from(locs).sort()
    }, [warehouseMaterials])

    const filteredMaterials = useMemo(() => {
        return warehouseMaterials.filter(m => {
            if (currentProjectId !== 'all' && String(m.project_id) !== currentProjectId) return false
            const lowerSearch = searchTerm.toLowerCase()
            const matchesSearch = !searchTerm || 
                m.name.toLowerCase().includes(lowerSearch) ||
                m.code.toLowerCase().includes(lowerSearch)
            if (!matchesSearch) return false
            if (selectedCategory !== "all" && m.category !== selectedCategory) return false
            const loc = (m as any).inventory_locations?.code || (m as any).location
            if (selectedLocation !== "all" && loc !== selectedLocation) return false
            if (showOnlyCounted && counts[m.id] === undefined) return false
            return true
        })
    }, [searchTerm, warehouseMaterials, selectedCategory, selectedLocation, showOnlyCounted, counts, currentProjectId])

    const stats = useMemo(() => {
        const projectMaterials = currentProjectId === 'all' 
            ? warehouseMaterials 
            : warehouseMaterials.filter(m => String(m.project_id) === currentProjectId)

        const total = projectMaterials.length
        const counted = Object.keys(counts).filter(id => 
            projectMaterials.some(m => m.id === id)
        ).length
        
        const variances = Object.keys(counts).filter(id => {
            const mat = projectMaterials.find(m => m.id === id)
            if (!mat) return false
            const systemStock = activeCompany === 'VINCONS' 
                ? (mat as any).stock_vincons || 0 
                : (mat as any).stock_vinalpha || 0
            return systemStock !== counts[id]
        }).length

        return {
            total,
            counted,
            uncounted: total - counted,
            variances
        }
    }, [warehouseMaterials, currentProjectId, counts, activeCompany])

    return {
        warehouseMaterials,
        loading,
        searchTerm,
        setSearchTerm,
        selectedCategory,
        setSelectedCategory,
        selectedLocation,
        setSelectedLocation,
        showOnlyCounted,
        setShowOnlyCounted,
        counts,
        isSaving,
        lastSaved,
        activeCompany,
        setActiveCompany,
        categories,
        locations,
        filteredMaterials,
        stats,
        handleCountChange,
        clearDraft,
        exportStockTakeReport,
        handleCommitStockTake,
        highValueThreshold: HIGH_VALUE_THRESHOLD
    }
}
