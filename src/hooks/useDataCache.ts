"use client"

import useSWR, { SWRConfiguration } from 'swr'
import { db } from '@/lib/firebaseClient'
import { collection, getDocs, query, orderBy } from 'firebase/firestore'

// Generic fetcher for SWR
const fetcher = async (url: string) => {
    const response = await fetch(url)
    if (!response.ok) {
        throw new Error('Network response was not ok')
    }
    return response.json()
}

// SWR configuration with caching
const defaultSWRConfig: SWRConfiguration = {
    revalidateOnFocus: false,
    revalidateOnReconnect: true,
    dedupingInterval: 60000, // 1 minute deduplication
    focusThrottleInterval: 120000, // 2 minutes before revalidating on focus
    errorRetryCount: 3,
}

interface UseVehiclesOptions {
    project?: string
    department?: string
    status?: string
    search?: string
    page?: number
    pageSize?: number
}

interface UseRepairsOptions {
    from?: string
    to?: string
    project?: string
    department?: string
    status?: string
    search?: string
    page?: number
    pageSize?: number
}

// Hook for fetching vehicles with caching
export function useVehicles(options: UseVehiclesOptions = {}) {
    const { page = 1, pageSize = 50, project, department, status, search } = options

    const params = new URLSearchParams({
        page: page.toString(),
        pageSize: pageSize.toString(),
        ...(project && project !== 'all' && { project }),
        ...(department && department !== 'all' && { department }),
        ...(status && status !== 'all' && { status }),
        ...(search && { search }),
    })

    const { data, error, isLoading, mutate } = useSWR(
        `/api/vehicles?${params.toString()}`,
        fetcher,
        {
            ...defaultSWRConfig,
            revalidateIfStale: false,
            keepPreviousData: true,
        }
    )

    return {
        vehicles: data?.data || [],
        totalCount: data?.totalCount || 0,
        isLoading,
        isError: !!error,
        error,
        refresh: mutate
    }
}

// Hook for fetching repairs with caching
export function useRepairs(options: UseRepairsOptions = {}) {
    const { page = 1, pageSize = 50, from, to, project, department, status, search } = options

    const params = new URLSearchParams({
        page: page.toString(),
        pageSize: pageSize.toString(),
        ...(from && { from }),
        ...(to && { to }),
        ...(project && project !== 'all' && { project }),
        ...(department && department !== 'all' && { department }),
        ...(status && status !== 'all' && { status }),
        ...(search && { search }),
    })

    const { data, error, isLoading, mutate } = useSWR(
        `/api/repairs?${params.toString()}`,
        fetcher,
        {
            ...defaultSWRConfig,
            revalidateIfStale: false,
            keepPreviousData: true,
        }
    )

    return {
        repairs: data?.data || [],
        totalCount: data?.totalCount || 0,
        isLoading,
        isError: !!error,
        error,
        refresh: mutate
    }
}

// Direct Firestore fetcher with caching for smaller datasets
export function useMasterData() {
    const { data: projectsData, error: projectsError, isLoading: projectsLoading } = useSWR(
        'firestore:projects',
        async () => {
            const snap = await getDocs(query(collection(db, 'projects'), orderBy('name')));
            return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        },
        {
            ...defaultSWRConfig,
            dedupingInterval: 300000, // 5 minutes - master data changes less frequently
        }
    )

    const { data: departmentsData, error: deptError, isLoading: deptLoading } = useSWR(
        'firestore:departments',
        async () => {
            // Note: In Supabase it was 'description', in Firebase let's assume 'departments'
            const snap = await getDocs(query(collection(db, 'departments'), orderBy('name')));
            return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        },
        {
            ...defaultSWRConfig,
            dedupingInterval: 300000,
        }
    )

    return {
        projects: projectsData || [],
        departments: departmentsData || [],
        isLoading: projectsLoading || deptLoading,
        isError: !!projectsError || !!deptError,
    }
}

// Prefetch utility
export function prefetchData(key: string, fetcher: () => Promise<any>) {
    return useSWR(key, fetcher, {
        ...defaultSWRConfig,
        revalidateOnMount: true,
    })
}
