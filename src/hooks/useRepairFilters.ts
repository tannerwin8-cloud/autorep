import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"

export interface RepairFilters {
    project: string
    department: string
    status: string
    company: string
    from: string
    to: string
    search: string
}

export const useRepairFilters = (serverParams: any) => {
    const router = useRouter()

    // Defaults using VN Timezone offset
    const vnOffset = 7 * 60 * 60 * 1000;
    const today = new Date(Date.now() + vnOffset).toISOString().split('T')[0]
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000 + vnOffset).toISOString().split('T')[0]

    const [filters, setFilters] = useState<RepairFilters>({
        project: serverParams?.project || 'all',
        department: serverParams?.department || 'all',
        status: serverParams?.status || 'all',
        company: serverParams?.company || 'all',
        from: serverParams?.from || thirtyDaysAgo,
        to: serverParams?.to || today,
        search: serverParams?.search || ''
    })

    // Sync state when server params change (optimized dependency tracking)
    const serverFrom = serverParams?.from
    const serverTo = serverParams?.to
    const serverStatus = serverParams?.status
    const serverProject = serverParams?.project
    const serverSearch = serverParams?.search
    const serverDepartment = serverParams?.department
    const serverCompany = serverParams?.company

    useEffect(() => {
        setFilters({
            project: serverProject || 'all',
            department: serverDepartment || 'all',
            status: serverStatus || 'all',
            company: serverCompany || 'all',
            from: serverFrom || thirtyDaysAgo,
            to: serverTo || today,
            search: serverSearch || ''
        })
    }, [serverFrom, serverTo, serverStatus, serverProject, serverSearch, serverDepartment, serverCompany, thirtyDaysAgo, today])

    // Update URL when filters change
    const updateFilters = (updates: Partial<RepairFilters>) => {
        const nextState = { ...filters, ...updates }
        setFilters(nextState)

        const params = new URLSearchParams()
        if (nextState.project !== 'all') params.set('project', nextState.project)
        if (nextState.department !== 'all') params.set('department', nextState.department)
        if (nextState.status !== 'all') params.set('status', nextState.status)
        if (nextState.company !== 'all') params.set('company', nextState.company)
        if (nextState.from) params.set('from', nextState.from)
        if (nextState.to) params.set('to', nextState.to)
        if (nextState.search) params.set('search', nextState.search)

        router.replace(`?${params.toString()}`, { scroll: false })
    }

    return {
        filters,
        updateFilters,
        setFilters
    }
}
