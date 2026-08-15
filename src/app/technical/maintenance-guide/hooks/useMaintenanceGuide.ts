import { useState, useMemo, useEffect, useRef } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { toPng, toBlob } from 'html-to-image'
import { useToast } from "@/hooks/use-toast"
import { supabase } from "@/lib/supabaseClient"
import { useMergedMaintenanceData } from './useMergedMaintenanceData'

export function useMaintenanceGuide() {
    const { toast } = useToast()
    const router = useRouter()
    const searchParams = useSearchParams()
    const contentRef = useRef<HTMLDivElement>(null)
    const { data, mutate, isValidating } = useMergedMaintenanceData()
    
    // UI State
    const [searchTerm, setSearchTerm] = useState('')
    const [selectedId, setSelectedId] = useState<string | null>(null)
    const [activeIntervals, setActiveIntervals] = useState<string[]>([])
    const [isExporting, setIsExporting] = useState(false)
    const [editingItem, setEditingItem] = useState<{ interval: string, index: number | null, data: any } | null>(null)
    const [selectedItems, setSelectedItems] = useState<any[]>([])
    const [isCreatingTicket, setIsCreatingTicket] = useState(false)
    const [collapsedIntervals, setCollapsedIntervals] = useState<Set<string>>(new Set())
    const [localHiddenKeys, setLocalHiddenKeys] = useState<Set<string>>(new Set())

    // Bulk Edit State
    const [isBulkEditing, setIsBulkEditing] = useState(false)
    const [bulkCode, setBulkCode] = useState({ idCode: '', donaldsonCode: '', name: '', unit: '', quantity: '' })

    // 1. Selection logic
    const selectedObject = useMemo(() => {
        if (!selectedId) return null
        return (data.assets || []).find((a: any) => a.id === selectedId) ||
            (data.models || []).find((m: any) => m.id === selectedId) ||
            { id: selectedId, intervals: [] }
    }, [data, selectedId])

    useEffect(() => {
        if (selectedObject && selectedObject.intervals.length > 0 && activeIntervals.length === 0) {
            setActiveIntervals([selectedObject.intervals[0].hours])
        }
    }, [selectedObject])

    // 2. Search handlers
    useEffect(() => {
        const query = searchParams.get('search')
        if (query) {
            const asset = (data.assets || []).find((a: any) => a.id.toLowerCase() === query.toLowerCase())
            if (asset) {
                setSelectedId(asset.id)
                if (asset.intervals.length > 0) setActiveIntervals([asset.intervals[0].hours])
            } else {
                const model = (data.models || []).find((m: any) => m.id.toLowerCase() === query.toLowerCase())
                if (model) {
                    setSelectedId(model.id)
                    if (model.intervals.length > 0) setActiveIntervals([model.intervals[0].hours])
                } else {
                    setSearchTerm(query)
                }
            }
        }
    }, [searchParams, data])

    // 3. Auto-lookup Logic for Editing (Fixed Race Condition)
    useEffect(() => {
        const idCode = editingItem?.data.idCode;
        if (!idCode || idCode.length < 3) return
        
        let isCancelled = false;
        const timer = setTimeout(async () => {
            try {
                const [whResult, oemResult] = await Promise.allSettled([
                    supabase.from('warehouse_materials').select('name, unit').ilike('code', idCode.trim()).maybeSingle(),
                    supabase.from('parts').select('name, unit, donaldson_code').ilike('part_number', idCode.trim()).maybeSingle()
                ])
                
                if (isCancelled) return;

                let finalPart: any = null
                if (whResult.status === 'fulfilled' && whResult.value.data) {
                    finalPart = { name: whResult.value.data.name, unit: whResult.value.data.unit }
                } else if (oemResult.status === 'fulfilled' && oemResult.value.data) {
                    finalPart = { name: oemResult.value.data.name, unit: oemResult.value.data.unit, donaldson_code: oemResult.value.data.donaldson_code }
                }
                
                if (finalPart) {
                    setEditingItem(prev => {
                        if (!prev || prev.data.idCode !== idCode) return prev
                        const newData = { ...prev.data }
                        if (!newData.name) newData.name = finalPart.name
                        if (!newData.unit || newData.unit === 'Cái') newData.unit = finalPart.unit
                        if (finalPart.donaldson_code && !newData.donaldsonCode) newData.donaldsonCode = finalPart.donaldson_code
                        return { ...prev, data: newData }
                    })
                }
            } catch (err) { console.debug('Lookup skipped', err) }
        }, 400)
        return () => {
            isCancelled = true;
            clearTimeout(timer);
        }
    }, [editingItem?.data.idCode])

    // Auto-lookup for Bulk Edit
    useEffect(() => {
        if (!bulkCode.idCode) return
        const code = bulkCode.idCode.trim().toUpperCase()
        if (code.length < 3) return
        let found: any = null
        const findInArr = (arr: any[]) => {
            if (found) return
            for (const obj of arr) {
                if (found) break
                const intervals = obj.intervals as any[]
                for (const interval of intervals) {
                    const item = interval.items.find((i: any) => String(i.idCode || '').toUpperCase() === code)
                    if (item) { found = item; break }
                }
            }
        }
        findInArr(data.assets || [])
        findInArr(data.models || [])
        if (found) {
            setBulkCode(prev => ({
                ...prev,
                name: found.name || prev.name,
                unit: found.unit || prev.unit,
                quantity: found.quantity?.toString() || prev.quantity
            }))
        }
    }, [bulkCode.idCode, data])

    // Handlers
    const handleSelect = (obj: any) => {
        setSelectedId(obj.id)
        if (obj && obj.intervals && obj.intervals.length > 0) setActiveIntervals([obj.intervals[0].hours])
        else setActiveIntervals([])
        setSearchTerm('')
    }

    const toggleInterval = (hours: string) => {
        setActiveIntervals(prev => prev.includes(hours) ? (prev.length === 1 ? prev : prev.filter(h => h !== hours)) : [...prev, hours])
    }

    const toggleCollapse = (hours: string) => {
        setCollapsedIntervals(prev => { const n = new Set(prev); if (n.has(hours)) n.delete(hours); else n.add(hours); return n; })
    }

    const toggleSelectItem = (item: any, intervalHours: string) => {
        const itemKey = `${intervalHours}-${item.name}`
        setSelectedItems(prev => prev.find(i => `${i.intervalHours}-${i.name}` === itemKey) ? prev.filter(i => `${i.intervalHours}-${i.name}` !== itemKey) : [...prev, { ...item, intervalHours }])
    }

    const handleSaveEdit = async () => {
        if (!editingItem || !selectedId) return
        const intervalHours = parseInt(editingItem.interval)
        if (isNaN(intervalHours) || intervalHours <= 0 || !editingItem.data.name?.trim()) {
            toast({ title: "Thiếu thông tin", variant: "destructive" })
            return
        }
        const isModel = (data.models || []).some((m: any) => m.id === selectedId)
        const payload: any = {
            machine_code: !isModel ? selectedId : null,
            model_ref: isModel ? selectedId : null,
            interval_hours: intervalHours,
            part_name: editingItem.data.name.trim(),
            part_code: editingItem.data.idCode || null,
            donaldson_code: editingItem.data.donaldsonCode || null,
            unit: editingItem.data.unit || 'Cái',
            quantity: parseFloat(editingItem.data.quantity) || 1,
            maintenance_unit: editingItem.data.maintenance_unit || null,
            task_name: 'Bảo dưỡng định kỳ',
            note: editingItem.data.original_ref || editingItem.data.name.trim()
        }
        try {
            const { error } = await supabase.from('maintenance_standards').upsert(editingItem.data.db_id ? { ...payload, id: editingItem.data.db_id } : payload, { onConflict: 'id' })
            if (error) throw error
            setEditingItem(null)
            toast({ title: "Đã lưu!" })
            mutate()
        } catch (err: any) { toast({ title: "Lỗi", description: err.message, variant: "destructive" }) }
    }

    const handleDeleteItem = async (intervalHours: string, index: number) => {
        if (!selectedObject) return
        const item = selectedObject.intervals.find((i: any) => i.hours === intervalHours)?.items[index]
        if (!item) return
        if (item.db_id) {
            mutate((pages: any) => pages?.map((p: any) => p.filter((r: any) => r.id !== item.db_id)), { revalidate: false });
            try {
                const { error } = item.original_ref ? await supabase.from('maintenance_standards').update({ note: 'HIDDEN' }).eq('id', item.db_id) : await supabase.from('maintenance_standards').delete().eq('id', item.db_id)
                if (error) throw error
                mutate()
            } catch (err: any) { toast({ title: 'Lỗi', description: err.message, variant: 'destructive' }); mutate() }
        } else {
            const hiddenKey = `${selectedObject.id}-${intervalHours}-${item.name}`
            setLocalHiddenKeys(prev => new Set([...prev, hiddenKey]));
            try {
                const isAsset = data.assets?.some((a: any) => a.id === selectedId)
                await supabase.from('maintenance_standards').insert({ machine_code: isAsset ? selectedId : null, model_ref: !isAsset ? selectedId : null, interval_hours: parseInt(intervalHours), part_name: item.name, note: 'HIDDEN', task_name: 'Bảo dưỡng định kỳ' })
                mutate()
            } catch (err: any) { toast({ title: 'Lỗi', variant: 'destructive' }) } finally { setLocalHiddenKeys(prev => { const n = new Set(prev); n.delete(hiddenKey); return n }) }
        }
    }

    const handleCreateBM01 = async () => {
        if (selectedItems.length === 0 || !selectedId) return
        setIsCreatingTicket(true)
        try {
            const { data: machine } = await supabase.from('machines').select('*').ilike('code', selectedId.trim()).maybeSingle()
            if (!machine) throw new Error(`Không tìm thấy máy ${selectedId}`)
            const { data: rpcResult, error: rpcErr } = await supabase.rpc('create_bm01_ticket', {
                p_machine_id: machine.id, p_odo_hours: machine.current_hours || 0, p_technical_notes: `Bảo dưỡng định kỳ mức: ${activeIntervals.join(', ')}`,
                p_ticket_number: `BD-${selectedId}-${new Date().getTime().toString().slice(-4)}`,
                p_receiver_name: machine.operator_name || 'Người vận hành', p_department: machine.department || machine.project_name || 'BCH',
                p_export_reason: `Bảo dưỡng máy ${selectedId}`, p_items: selectedItems.map((item, idx) => ({ item_order: idx + 1, material_name: item.name, material_code: item.idCode || item.donaldsonCode || '', unit: item.unit || 'Cái', quantity_requested: item.quantity, notes: `Mức BD: ${item.intervalHours}h` }))
            })
            if (rpcErr) throw rpcErr
            toast({ title: "Thành công!" }); router.push(`/repairs/bm01/${rpcResult.repair_ticket_id}`)
        } catch (err: any) { toast({ title: "Lỗi", description: err.message, variant: "destructive" }) } finally { setIsCreatingTicket(false) }
    }

    const handleExport = async (type: 'image' | 'copy') => {
        if (!contentRef.current) return
        setIsExporting(true)
        try {
            const opts = { backgroundColor: '#F0F2F5', quality: 1, pixelRatio: 1.5 }
            if (type === 'image') {
                const url = await toPng(contentRef.current, opts); const l = document.createElement('a'); l.download = `baoduong-${selectedObject?.id}.png`; l.href = url; l.click()
            } else {
                const b = await toBlob(contentRef.current, opts); if (b) { await navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]); toast({ title: "Đã copy!" }) }
            }
        } catch (err) { console.error(err) } finally { setIsExporting(false) }
    }

    const handleExportExcel = async () => {
        if (!selectedObject) return
        try {
            const XLSX = await import('xlsx')
            const summaryData = selectedObject.intervals.map((int: any) => ({
                "Mức giờ": `Mức ${int.hours}H`,
                "Số lượng vật tư": int.items.length,
                "Các hạng mục chính": int.items.slice(0, 3).map((i: any) => i.name).join(', ')
            }))

            const detailedData: any[] = []
            selectedObject.intervals.forEach((int: any) => {
                int.items.forEach((item: any) => {
                    detailedData.push({
                        "Mức giờ": int.hours,
                        "Mã vật tư": item.idCode || '-',
                        "Mã Donaldson": item.donaldsonCode || '-',
                        "Tên vật tư": item.name,
                        "Đơn vị": item.unit,
                        "Số lượng": item.quantity,
                        "Ghi chú": item.maintenance_unit || ''
                    })
                })
            })

            const wb = XLSX.utils.book_new()
            const wsSummary = XLSX.utils.json_to_sheet(summaryData)
            const wsDetails = XLSX.utils.json_to_sheet(detailedData)
            
            XLSX.utils.book_append_sheet(wb, wsSummary, "Tổng quan")
            XLSX.utils.book_append_sheet(wb, wsDetails, "Chi tiết vật tư")
            
            XLSX.writeFile(wb, `Dinh_Muc_BD_${selectedObject.id}.xlsx`)
            toast({ title: "Đã xuất Excel thành công!" })
        } catch (err) {
            toast({ title: "Lỗi xuất Excel", variant: "destructive" })
        }
    }

    const handleBulkSave = async () => {
        if (selectedItems.length === 0 || !selectedId) return
        const isAsset = data.assets?.some((a: any) => a.id === selectedId)
        const updates = selectedItems.map(item => {
            const payload: any = {
                machine_code: isAsset ? selectedId : null,
                model_ref: !isAsset ? selectedId : null,
                interval_hours: parseInt(item.intervalHours) || 0,
                part_name: bulkCode.name || item.name,
                part_code: bulkCode.idCode || item.idCode,
                donaldson_code: bulkCode.donaldsonCode || item.donaldsonCode,
                unit: bulkCode.unit || item.unit,
                quantity: bulkCode.quantity ? parseFloat(bulkCode.quantity) : (parseFloat(item.quantity) || 1),
                task_name: 'Bảo dưỡng định kỳ',
                note: item.db_id ? (item.original_ref || item.name) : item.name
            }
            if (item.db_id) payload.id = item.db_id
            return payload
        })
        try {
            const { error } = await supabase.from('maintenance_standards').upsert(updates, { onConflict: 'id' })
            if (error) throw error
            setIsBulkEditing(false); setSelectedItems([]); toast({ title: "Cập nhật thành công!" }); mutate()
        } catch (err: any) { 
            console.error('Bulk Save Error:', err)
            toast({ title: "Lỗi cập nhật hàng loạt", description: err.message, variant: "destructive" }) 
        }
    }

    return {
        data, searchTerm, setSearchTerm, selectedId, setSelectedId, activeIntervals, setActiveIntervals,
        isExporting, editingItem, setEditingItem, selectedItems, setSelectedItems, isCreatingTicket,
        collapsedIntervals, isBulkEditing, setIsBulkEditing, bulkCode, setBulkCode, localHiddenKeys,
        selectedObject, isValidating, contentRef,
        handleSelect, toggleInterval, toggleCollapse, toggleSelectItem,
        handleSaveEdit, handleDeleteItem, handleCreateBM01, handleExport, handleExportExcel, handleBulkSave, 
        mutate
    }
}
