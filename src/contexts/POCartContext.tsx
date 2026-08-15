"use client"
import React, { createContext, useContext, useState, useEffect } from 'react'

export interface POCartItem {
    material_id: string
    code: string
    name: string
    current_stock: number
    rop: number
    daily_usage: number
    unit?: string
    supplier?: string
    suggested_qty?: number
    order_qty?: number
}

interface POCartContextType {
    items: POCartItem[]
    addToCart: (item: POCartItem) => void
    removeFromCart: (materialId: string) => void
    updateQty: (materialId: string, qty: number) => void
    clearCart: () => void
    isOpen: boolean
    setIsOpen: (open: boolean) => void
    totalItems: number
}

const POCartContext = createContext<POCartContextType | undefined>(undefined)

export function POCartProvider({ children }: { children: React.ReactNode }) {
    const [items, setItems] = useState<POCartItem[]>([])
    const [isOpen, setIsOpen] = useState(false)

    // Load from localStorage if available (optional, but good for persistence)
    useEffect(() => {
        const saved = localStorage.getItem('po_cart')
        if (saved) {
            try {
                setItems(JSON.parse(saved))
            } catch (e) {
                console.error('Failed to parse PO cart', e)
            }
        }
    }, [])

    useEffect(() => {
        localStorage.setItem('po_cart', JSON.stringify(items))
    }, [items])

    const addToCart = (item: POCartItem) => {
        setItems(prev => {
            if (prev.find(i => i.material_id === item.material_id)) return prev
            return [...prev, { ...item, order_qty: item.suggested_qty || Math.abs(item.current_stock) + item.rop }]
        })
        setIsOpen(true)
    }

    const removeFromCart = (materialId: string) => {
        setItems(prev => prev.filter(i => i.material_id !== materialId))
    }

    const updateQty = (materialId: string, qty: number) => {
        setItems(prev => prev.map(i => i.material_id === materialId ? { ...i, order_qty: qty } : i))
    }

    const clearCart = () => {
        setItems([])
    }

    return (
        <POCartContext.Provider value={{
            items,
            addToCart,
            removeFromCart,
            updateQty,
            clearCart,
            isOpen,
            setIsOpen,
            totalItems: items.length
        }}>
            {children}
        </POCartContext.Provider>
    )
}

export function usePOCart() {
    const context = useContext(POCartContext)
    if (context === undefined) {
        throw new Error('usePOCart must be used within a POCartProvider')
    }
    return context
}
