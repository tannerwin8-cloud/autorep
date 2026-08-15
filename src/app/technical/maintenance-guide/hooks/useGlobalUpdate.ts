import { useState, useMemo, useEffect, useDeferredValue } from 'react'
import { supabase } from "@/lib/supabaseClient"
import { useToast } from "@/hooks/use-toast"
import { useMergedMaintenanceData } from './useMergedMaintenanceData'

export function useGlobalUpdate() {
    const { toast } = useToast()
    const { data: mData, mutate, isValidating: globalIsLoading } = useMergedMaintenanceData()
    
    const [globalSearchName, setGlobalSearchName] = useState('')
    const [globalSearchCode, setGlobalSearchCode] = useState('')
    const [globalSearchObject, setGlobalSearchObject] = useState('')
    const [filterNonVi, setFilterNonVi] = useState(true)
    
    const [globalNewCode, setGlobalNewCode] = useState('')
    const [globalNewDonaldson, setGlobalNewDonaldson] = useState('')
    const [globalNewName, setGlobalNewName] = useState('')
    const [globalNewUnit, setGlobalNewUnit] = useState('')
    const [globalNewQuantity, setGlobalNewQuantity] = useState('')
    const [globalSelectedKeys, setGlobalSelectedKeys] = useState<Set<string>>(new Set())
    const [isSaving, setIsSaving] = useState(false)

    // Debounce filters to prevent heavy re-calculation on setiap keystroke
    const dName = useDeferredValue(globalSearchName)
    const dCode = useDeferredValue(globalSearchCode)
    const dObj = useDeferredValue(globalSearchObject)
    const dFilterNonVi = useDeferredValue(filterNonVi)

    // Derived matched items
    const matchedGlobalItems = useMemo(() => {
        const matches: any[] = []
        if (!dFilterNonVi && !dName && !dCode && !dObj) return []

        const sName = dName?.trim().toLowerCase()
        const sCode = dCode?.trim().toLowerCase()
        const sObj = dObj?.trim().toLowerCase()

        const scanArray = (arr: any[], isAsset: boolean) => {
            for (const obj of arr) {
                for (const interval of obj.intervals) {
                    for (const item of interval.items) {
                        if (matches.length >= 500) return
                        let match = true
                        if (sName && !String(item.name || '').toLowerCase().includes(sName)) match = false
                        if (sCode && !String(item.idCode || '').toLowerCase().includes(sCode)) match = false
                        if (sObj && !String(obj.id || '').toLowerCase().includes(sObj)) match = false
                        
                        if (filterNonVi) {
                            const code = String(item.idCode || '').trim().toUpperCase()
                            if (code.startsWith('VI')) match = false
                        }
                        if (match) {
                            matches.push({
                                ...item,
                                objId: obj.id,
                                objType: isAsset ? 'machine' : 'model',
                                intervalHours: interval.hours,
                                uniqueKey: `${isAsset ? obj.id : 'M-' + obj.id}-${interval.hours}-${item.name}`
                            })
                        }
                    }
                }
            }
        }
        scanArray(mData.assets || [], true)
        scanArray(mData.models || [], false)
        return matches
    }, [dFilterNonVi, dName, dCode, dObj, mData])

    // Unique suggested objects for the filter
    const availableObjects = useMemo(() => {
        const objs = new Set<string>()
        mData.assets?.forEach((a: any) => objs.add(a.id))
        mData.models?.forEach((m: any) => objs.add(m.id))
        return Array.from(objs).sort()
    }, [mData])

    // Auto-lookup for material details
    useEffect(() => {
        if (!globalNewCode) return
        const code = globalNewCode.trim().toUpperCase()
        if (code.length < 3) return
        
        const fetchDetails = async () => {
            const { data } = await supabase.from('warehouse_materials').select('name, unit').ilike('code', code).maybeSingle()
            if (data) {
                setGlobalNewName(data.name)
                setGlobalNewUnit(data.unit)
            }
        }
        fetchDetails()
    }, [globalNewCode])

    const handleGlobalSave = async () => {
        const targetItems = matchedGlobalItems.filter(item => globalSelectedKeys.has(item.uniqueKey))
        if (targetItems.length === 0) return
        
        setIsSaving(true)
        const updates = targetItems.map(item => {
            const payload: any = {
                machine_code: item.objType === 'machine' ? item.objId : null,
                model_ref: item.objType === 'model' ? item.objId : null,
                interval_hours: parseInt(item.intervalHours) || 0,
                part_name: globalNewName || item.name,
                part_code: globalNewCode || item.idCode,
                donaldson_code: globalNewDonaldson || item.donaldsonCode,
                unit: globalNewUnit || item.unit,
                quantity: globalNewQuantity ? parseFloat(globalNewQuantity) : (parseFloat(item.quantity) || 1),
                task_name: 'Bảo dưỡng định kỳ',
                note: item.db_id ? (item.original_ref || item.name) : item.name
            }
            if (item.db_id) payload.id = item.db_id
            return payload
        })

        try {
            const BATCH_SIZE = 50
            for (let i = 0; i < updates.length; i += BATCH_SIZE) {
                const batch = updates.slice(i, i + BATCH_SIZE)
                const { error } = await supabase.from('maintenance_standards').upsert(batch, { onConflict: 'id' })
                if (error) throw error
            }
            toast({ title: `Đã cập nhật ${updates.length} hạng mục thành công!` })
            setGlobalSelectedKeys(new Set())
            mutate()
        } catch (err: any) {
            console.error(err)
            toast({ title: "Lỗi cập nhật", description: err.message, variant: "destructive" })
        } finally {
            setIsSaving(false)
        }
    }

    return {
        globalSearchName, setGlobalSearchName,
        globalSearchCode, setGlobalSearchCode,
        globalSearchObject, setGlobalSearchObject,
        filterNonVi, setFilterNonVi,
        globalNewCode, setGlobalNewCode,
        globalNewDonaldson, setGlobalNewDonaldson,
        globalNewName, setGlobalNewName,
        globalNewUnit, setGlobalNewUnit,
        globalNewQuantity, setGlobalNewQuantity,
        globalSelectedKeys, setGlobalSelectedKeys,
        matchedGlobalItems,
        availableObjects,
        isSaving,
        isLoading: globalIsLoading,
        handleGlobalSave,
        mutate
    }
}
