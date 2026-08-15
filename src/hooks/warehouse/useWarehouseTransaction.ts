import { useState } from "react"
import { createClient } from "@/utils/supabase/client"
import { processWarehouseTransactionAction } from "@/app/actions/warehouseActions"

export interface SelectedTransactionItem {
    material: any
    quantity: number
    locationCode: string
}

export function useWarehouseTransaction(onSuccess?: () => void) {
    const [loading, setLoading] = useState(false)
    const [transactionType, setTransactionType] = useState<'IN' | 'OUT'>('IN')
    const [selectedItems, setSelectedItems] = useState<SelectedTransactionItem[]>([])
    const [referenceCode, setReferenceCode] = useState("")
    const [selectedCompany, setSelectedCompany] = useState<'VINCONS' | 'VINALPHA'>('VINCONS')
    const [transactionDate, setTransactionDate] = useState<string>(new Date().toISOString().slice(0, 10))
    const supabase = createClient()

    const handleAddItem = (material: any) => {
        if (!selectedItems.find(item => item.material.id === material.id)) {
            setSelectedItems([...selectedItems, { material, quantity: 1, locationCode: material.location_code || material.inventory_locations?.code || "" }])
        }
    }

    const handleUpdateItem = (materialId: string, field: keyof SelectedTransactionItem, value: string | number) => {
        setSelectedItems(items => items.map(item =>
            item.material.id === materialId ? { ...item, [field]: value } : item
        ))
    }

    const handleRemoveItem = (materialId: string) => {
        setSelectedItems(items => items.filter(item => item.material.id !== materialId))
    }

    const reset = () => {
        setTransactionType('IN')
        setSelectedItems([])
        setReferenceCode("")
        setTransactionDate(new Date().toISOString().slice(0, 10))
    }

    const handleSubmit = async () => {
        if (selectedItems.length === 0) return
        
        const currentProjId = localStorage.getItem('vincons_current_project');

        setLoading(true)
        try {
            // Pass null as userId, the server action will read it securely from HttpOnly cookie
            const userId = null;
            const result = await processWarehouseTransactionAction({
                items: selectedItems.map(item => ({
                    materialId: item.material.id,
                    quantity: item.quantity,
                    locationCode: item.locationCode
                })),
                transactionType,
                selectedCompany,
                referenceCode,
                transactionDate,
                userId,
                projectId: (currentProjId && currentProjId !== 'all') ? currentProjId : null
            });

            if (!result.success) {
                throw new Error(result.error);
            }

            alert(`✅ Đã ${transactionType === 'IN' ? 'nhập' : 'xuất'} kho thành công cho ${selectedCompany}!`)
            if (onSuccess) onSuccess()
            reset()
            return true
        } catch (error: any) {
            alert(`🚨 Lỗi: ${error.message}`)
            return false
        } finally {
            setLoading(false)
        }
    }

    return {
        loading,
        transactionType,
        setTransactionType,
        selectedItems,
        setSelectedItems,
        referenceCode,
        setReferenceCode,
        selectedCompany,
        setSelectedCompany,
        transactionDate,
        setTransactionDate,
        handleAddItem,
        handleUpdateItem,
        handleRemoveItem,
        handleSubmit,
        reset
    }
}
