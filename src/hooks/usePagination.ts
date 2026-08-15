"use client"

import { useState, useCallback, useMemo } from 'react'

interface UsePaginationOptions {
    initialPage?: number
    initialPageSize?: number
    totalItems: number
}

interface UsePaginationReturn<T> {
    // State
    currentPage: number
    pageSize: number
    totalPages: number
    totalItems: number

    // Computed
    startIndex: number
    endIndex: number
    paginatedData: T[]
    hasNextPage: boolean
    hasPreviousPage: boolean

    // Actions
    goToPage: (page: number) => void
    nextPage: () => void
    previousPage: () => void
    setPageSize: (size: number) => void
    reset: () => void
}

export function usePagination<T>(
    data: T[],
    options: UsePaginationOptions
): UsePaginationReturn<T> {
    const {
        initialPage = 1,
        initialPageSize = 50,
        totalItems
    } = options

    const [currentPage, setCurrentPage] = useState(initialPage)
    const [pageSize, setPageSizeState] = useState(initialPageSize)

    const totalPages = useMemo(() =>
        Math.ceil(totalItems / pageSize),
        [totalItems, pageSize]
    )

    const startIndex = useMemo(() =>
        (currentPage - 1) * pageSize,
        [currentPage, pageSize]
    )

    const endIndex = useMemo(() =>
        Math.min(startIndex + pageSize, totalItems),
        [startIndex, pageSize, totalItems]
    )

    const paginatedData = useMemo(() =>
        data.slice(startIndex, endIndex),
        [data, startIndex, endIndex]
    )

    const hasNextPage = currentPage < totalPages
    const hasPreviousPage = currentPage > 1

    const goToPage = useCallback((page: number) => {
        const validPage = Math.max(1, Math.min(page, totalPages))
        setCurrentPage(validPage)
    }, [totalPages])

    const nextPage = useCallback(() => {
        if (hasNextPage) {
            setCurrentPage(prev => prev + 1)
        }
    }, [hasNextPage])

    const previousPage = useCallback(() => {
        if (hasPreviousPage) {
            setCurrentPage(prev => prev - 1)
        }
    }, [hasPreviousPage])

    const setPageSize = useCallback((size: number) => {
        setPageSizeState(size)
        setCurrentPage(1) // Reset to first page when changing page size
    }, [])

    const reset = useCallback(() => {
        setCurrentPage(initialPage)
        setPageSizeState(initialPageSize)
    }, [initialPage, initialPageSize])

    return {
        currentPage,
        pageSize,
        totalPages,
        totalItems,
        startIndex,
        endIndex,
        paginatedData,
        hasNextPage,
        hasPreviousPage,
        goToPage,
        nextPage,
        previousPage,
        setPageSize,
        reset
    }
}
