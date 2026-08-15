import { useState, useEffect, useCallback } from "react"

export interface InventoryTransaction {
    id: string
    material_id: string
    transaction_type: 'IN' | 'OUT'
    quantity: number
    reference_code: string | null
    company: 'VINCONS' | 'VINALPHA'
    created_by: string | null
    created_at: string
    warehouse_materials: {
        code: string
        name: string
        unit: string
    }
    users?: {
        name: string
    }
    // Extended info from Repairs
    repair_info?: {
        machine_code?: string
        machine_name?: string
        description?: string
        ticket_number?: string
        project_name?: string
        image_url?: string
        signature_url?: string
    }
}

interface FilterOptions {
    searchTerm?: string
    type?: 'IN' | 'OUT' | 'ALL'
    company?: 'VINCONS' | 'VINALPHA' | 'ALL'
    startDate?: string
    endDate?: string
    limit?: number
    projectId?: string | number | null
    projectIds?: string | null
}

export const useTransactionHistory = (initialFilters: FilterOptions = {}) => {
    const [transactions, setTransactions] = useState<InventoryTransaction[]>([])
    const [loading, setLoading] = useState(false)
    const [filters, setFilters] = useState<FilterOptions>({
        searchTerm: "",
        type: "ALL",
        company: "ALL",
        ...initialFilters
    })

    const fetchTransactions = useCallback(async () => {
        setLoading(true)
        try {
            const params = new URLSearchParams()
            if (filters.type && filters.type !== 'ALL') params.set('type', filters.type)
            if (filters.company && filters.company !== 'ALL') params.set('company', filters.company)
            if (filters.startDate) params.set('startDate', filters.startDate)
            if (filters.endDate) params.set('endDate', filters.endDate)
            if (filters.projectIds) params.set('projectIds', filters.projectIds)
            else if (filters.projectId && filters.projectId !== 'all') params.set('projectId', filters.projectId.toString())
            if (filters.limit) params.set('limit', filters.limit.toString())

            const res = await fetch(`/api/transactions?${params.toString()}`)
            if (!res.ok) throw new Error('Failed to fetch transactions')
            const json = await res.json()

            let data: InventoryTransaction[] = json.data || []

            // Client-side search filter
            if (filters.searchTerm) {
                const term = filters.searchTerm.toLowerCase()
                data = data.filter(t =>
                    t.warehouse_materials.name.toLowerCase().includes(term) ||
                    t.warehouse_materials.code.toLowerCase().includes(term) ||
                    (t.repair_info?.ticket_number && t.repair_info.ticket_number.toLowerCase().includes(term)) ||
                    (t.reference_code && t.reference_code.toLowerCase().includes(term)) ||
                    (t.users?.name && t.users.name.toLowerCase().includes(term)) ||
                    (t.repair_info?.machine_code && t.repair_info.machine_code.toLowerCase().includes(term)) ||
                    (t.repair_info?.description && t.repair_info.description.toLowerCase().includes(term))
                )
            }

            setTransactions(data)
        } catch (error) {
            console.error("Error fetching transactions:", error)
        } finally {
            setLoading(false)
        }
    }, [filters])

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchTransactions()
        }, 300)
        return () => clearTimeout(timer)
    }, [fetchTransactions])

    const updateFilters = (newFilters: Partial<FilterOptions>) => {
        setFilters(prev => ({ ...prev, ...newFilters }))
    }

    return { 
        transactions, 
        loading, 
        refreshTransactions: fetchTransactions, 
        filters, 
        updateFilters 
    }
}
