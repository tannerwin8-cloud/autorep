"use client"

import { useState, useEffect, useMemo } from 'react'
import { createClient } from '@/utils/supabase/client'
import { useProjectContext } from '@/contexts/ProjectContext'
import { usePermission } from '@/hooks/usePermission'
import { useTransactionHistory } from '@/hooks/warehouse/useTransactionHistory'

export interface UrgentItem {
    material_id: string
    code: string
    name: string
    current_stock: number
    rop: number
    daily_usage: number
    unit?: string
}

export function useWarehouseDashboard() {
    const { user } = usePermission()
    const { currentProjectId, activeProjectIds } = useProjectContext()
    
    const [underROPItems, setUnderROPItems] = useState<UrgentItem[]>([])
    const [deadStock, setDeadStock] = useState<any[]>([])
    const [mostUsed, setMostUsed] = useState<any[]>([])
    const [loading, setLoading] = useState(true)
    const [lastUpdated, setLastUpdated] = useState("")
    const [totalMaterials, setTotalMaterials] = useState(0)
    const [totalTxThisMonth, setTotalTxThisMonth] = useState(0)
    
    // Dialog states
    const [poOpen, setPoOpen] = useState(false)
    const [selectedMaterial, setSelectedMaterial] = useState<UrgentItem | null>(null)

    // Transaction History for Diary
    const { transactions, loading: txLoading } = useTransactionHistory({
        limit: 8,
        projectIds: activeProjectIds.length > 0 ? activeProjectIds.join(',') : null
    })

    const supabase = createClient()

    const fetchAll = async () => {
        if (activeProjectIds.length === 0 && user?.role !== 'admin') {
            setLoading(false)
            return
        }
        
        setLoading(true)
        try {
            const firstDayOfMonth = new Date()
            firstDayOfMonth.setDate(1)
            firstDayOfMonth.setHours(0,0,0,0)

            const sevenDaysAgo = new Date()
            sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)

            const ninetyDaysAgo = new Date()
            ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90)

            // 1. Fetch all relevant materials
            let mQuery = supabase.from('warehouse_materials').select('*');
            if (activeProjectIds.length > 0) {
                mQuery = mQuery.in('project_id', activeProjectIds.map(id => parseInt(id)));
            }
            const { data: allMaterialsData } = await mQuery;
            const allMaterials = allMaterialsData || [];
            setTotalMaterials(allMaterials.length);

            // 2. Urgent Items (Below ROP)
            const filterLowStock = allMaterials.filter(item => {
                const totalStock = (item.stock_vincons || 0) + (item.stock_vinalpha || 0)
                const min = item.min_stock || 0
                return totalStock < min
            }).map(item => ({
                material_id: item.id,
                code: item.code,
                name: item.name,
                current_stock: (item.stock_vincons || 0) + (item.stock_vinalpha || 0),
                rop: item.min_stock || 0,
                daily_usage: item.daily_usage || 0,
                unit: item.unit
            }))
            setUnderROPItems(filterLowStock)

            // 3. Deadstock (> 90 days)
            const { data: txData } = await supabase.from('inventory_transactions')
                .select('material_id')
                .eq('transaction_type', 'OUT')
                .gte('created_at', ninetyDaysAgo.toISOString());
            const recentTxIds = new Set((txData || []).map(doc => doc.material_id));

            const deadDataManual = allMaterials
                .filter(m => ((m.stock_vincons || 0) + (m.stock_vinalpha || 0)) > 0)
                .filter(item => !recentTxIds.has(item.id))
                .map(item => ({
                    ...item,
                    current_stock: (item.stock_vincons || 0) + (item.stock_vinalpha || 0)
                }))
            setDeadStock(deadDataManual)

            // 4. Most Used This Week (from material_ticket_items)
            const { data: mtData } = await supabase.from('material_tickets')
                .select('id')
                .gte('created_at', sevenDaysAgo.toISOString());
            
            let usageMap = new Map<string, any>();
            if (mtData && mtData.length > 0) {
                const mtIds = mtData.map(d => d.id);
                const { data: itemsData } = await supabase.from('material_ticket_items')
                    .select('*')
                    .in('material_ticket_id', mtIds);
                
                (itemsData || []).forEach(item => {
                    const code = item.material_code;
                    if (!usageMap.has(code)) {
                        usageMap.set(code, { material_code: code, material_name: item.material_name, total_qty: 0 });
                    }
                    usageMap.get(code).total_qty += 1;
                });
            }

            const sortedUsed = Array.from(usageMap.values())
                .sort((a, b) => b.total_qty - a.total_qty)
                .slice(0, 5)
            setMostUsed(sortedUsed)

            // 5. Monthly Transactions Count
            let tQuery = supabase.from('inventory_transactions')
                .select('id', { count: 'exact', head: true })
                .gte('created_at', firstDayOfMonth.toISOString());
            
            if (activeProjectIds.length > 0) {
                tQuery = tQuery.in('project_id', activeProjectIds.map(id => parseInt(id)));
            }
            const { count: monthTxCount } = await tQuery;
            setTotalTxThisMonth(monthTxCount || 0)

            setLastUpdated(new Date().toLocaleTimeString('vi-VN'))
        } catch (error) {
            console.error("Dashboard error:", error)
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        fetchAll()
    }, [currentProjectId])

    const handleQuickGomHang = async (item: UrgentItem) => {
        if (currentProjectId === 'all') {
            alert("Vui lòng chọn dự án cụ thể để gom hàng!")
            return
        }
        try {
            const suggested = Math.max((item.rop - item.current_stock) + 5, 10)
            const { error } = await supabase.from('inventory_purchase_requests').insert({
                project_id: parseInt(String(currentProjectId)),
                status: 'PENDING',
                part_id: item.code,
                part_name: item.name,
                quantity_request: suggested,
                quantity_suggested: item.rop - item.current_stock,
                unit_price: 0,
            });

            if (error) throw error;

            alert(`✅ Đã thêm ${item.code} vào danh sách Dự trù thành công!`)
            fetchAll()
        } catch (error: any) {
            alert(`🚨 Lỗi: ${error.message}`)
        }
    }

    const handleNotifyPurchase = async (item: UrgentItem) => {
        if (!currentProjectId || currentProjectId === 'all') {
            alert("Vui lòng chọn dự án cụ thể để gửi thông báo!")
            return
        }

        try {
            const { error } = await supabase.from('notifications').insert({
                title: `🔴 CẦN NHẬP GẤP: ${item.code}`,
                message: `Vật tư ${item.name} đã dưới mức tồn an toàn (Hiện có: ${item.current_stock}, Ngưỡng: ${item.rop}). Cần đặt hàng ngay!`,
                type: 'warning',
                project_name: 'KHO TỔNG',
                metadata: {
                    material_code: item.code,
                    material_id: item.material_id,
                    action: 'purchase_request'
                },
            });

            if (error) throw error;

            alert(`🔔 Đã gửi thông báo đẩy đến đội ngũ Thu mua thành công!`)
        } catch (error: any) {
            alert(`🚨 Lỗi gửi thông báo: ${error.message}`)
        }
    }

    const deadStockCapital = useMemo(() => {
        return deadStock.reduce((acc, item) => {
            const stock = (item.stock_vincons || 0) + (item.stock_vinalpha || 0)
            return acc + (stock * (item.price || 0))
        }, 0)
    }, [deadStock])

    return {
        loading,
        txLoading,
        underROPItems,
        deadStock,
        mostUsed,
        lastUpdated,
        totalMaterials,
        totalTxThisMonth,
        deadStockCapital,
        transactions,
        poOpen,
        setPoOpen,
        selectedMaterial,
        setSelectedMaterial,
        handleQuickGomHang,
        handleNotifyPurchase,
        fetchAll,
        currentProjectId
    }
}
