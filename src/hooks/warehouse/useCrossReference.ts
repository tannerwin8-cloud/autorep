import { useState, useMemo, useCallback, useEffect } from "react"
import { db } from "@/lib/firebaseClient"
import { collection, getDocs, query, orderBy, doc, updateDoc, addDoc, getDoc } from "firebase/firestore"
import { useWarehouseData } from "@/hooks/warehouse/useWarehouseData"

export function useCrossReference() {
    const { warehouseMaterials, loading, refreshWarehouse } = useWarehouseData()
    const [searchTerm, setSearchTerm] = useState("")
    const [machineModels, setMachineModels] = useState<any[]>([])
    const [compatibilities, setCompatibilities] = useState<any[]>([])
    const [isLoadingModels, setIsLoadingModels] = useState(false)
    const [isSavingLink, setIsSavingLink] = useState(false)

    const fetchModelsAndCompat = useCallback(async () => {
        setIsLoadingModels(true)
        try {
            const modelsRef = collection(db, 'machine_models');
            const mq = query(modelsRef, orderBy('specification', 'asc'));
            const modelsSnap = await getDocs(mq);
            setMachineModels(modelsSnap.docs.map(d => ({ id: d.id, ...d.data() })));

            const compatRef = collection(db, 'part_machine_compatibility');
            const compatSnap = await getDocs(compatRef);
            
            // Note: Manual join for machine_models if needed, or assume machine_models data is nested or simple
            const compatData = await Promise.all(compatSnap.docs.map(async d => {
                const data = d.data();
                if (data.machine_model_id) {
                    const modelSnap = await getDoc(doc(db, 'machine_models', data.machine_model_id));
                    return { id: d.id, ...data, machine_models: modelSnap.exists() ? modelSnap.data() : null };
                }
                return { id: d.id, ...data };
            }));
            setCompatibilities(compatData)
        } finally {
            setIsLoadingModels(false)
        }
    }, [])

    useEffect(() => {
        fetchModelsAndCompat()
    }, [fetchModelsAndCompat])

    const exactMatches = useMemo(() => {
        if (!searchTerm || searchTerm.length < 2) return []
        const lower = searchTerm.toLowerCase().trim()
        return warehouseMaterials.filter(m => 
            m.code?.toLowerCase().includes(lower) || 
            m.oem_code?.toLowerCase().includes(lower) || 
            m.name?.toLowerCase().includes(lower)
        )
    }, [searchTerm, warehouseMaterials])

    const getEquivalentParts = useCallback((targetPart: any) => {
        const targetCode = targetPart.code
        const targetOem = targetPart.oem_code

        return warehouseMaterials.filter(m => {
            if (m.id === targetPart.id) return false
            if (targetOem && m.code === targetOem) return true
            if (m.oem_code && m.oem_code === targetCode) return true
            if (targetOem && m.oem_code === targetOem) return true
            return false
        })
    }, [warehouseMaterials])

    const handleCreateLink = async (mainPartCode: string, subPartId: string) => {
        setIsSavingLink(true)
        try {
            await updateDoc(doc(db, 'warehouse_materials', subPartId), {
                oem_code: mainPartCode,
                updated_at: new Date().toISOString()
            });
                
            if (refreshWarehouse) refreshWarehouse()
            setSearchTerm(mainPartCode)
            return true
        } catch (err: any) {
            alert("❌ Lỗi: " + err.message)
            return false
        } finally {
            setIsSavingLink(false)
        }
    }

    const handleMachineLink = async (partId: string, machineModelId: string, isOemStandard: boolean) => {
        setIsSavingLink(true)
        try {
            await addDoc(collection(db, 'part_machine_compatibility'), {
                part_id: partId,
                machine_model_id: machineModelId,
                is_oem_standard: isOemStandard,
                compatibility_level: isOemStandard ? 'OEM Standard' : 'Equivalent',
                created_at: new Date().toISOString()
            });
            fetchModelsAndCompat()
            return true
        } catch (err: any) {
            alert("❌ Lỗi: " + err.message)
            return false
        } finally {
            setIsSavingLink(false)
        }
    }

    return {
        warehouseMaterials,
        loading,
        searchTerm,
        setSearchTerm,
        machineModels,
        compatibilities,
        isLoadingModels,
        isSavingLink,
        exactMatches,
        getEquivalentParts,
        handleCreateLink,
        handleMachineLink,
        refreshWarehouse
    }
}
