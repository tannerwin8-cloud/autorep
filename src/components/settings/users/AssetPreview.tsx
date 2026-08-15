"use client"

import { useEffect, useState } from "react"
import { supabase } from "@/lib/supabaseClient"
import { Loader2, Car, AlertTriangle } from "lucide-react"

interface AssetPreviewProps {
    projectIds: number[]
    departmentName: string
    departmentsList: any[]
}

export function AssetPreview({ projectIds, departmentName, departmentsList }: AssetPreviewProps) {
    const [assets, setAssets] = useState<any[]>([])
    const [loading, setLoading] = useState(false)
    const [matchedDeptId, setMatchedDeptId] = useState<string | null>(null)

    useEffect(() => {
        // Reset if invalid
        if (!departmentName || projectIds.length === 0) {
            setAssets([])
            setMatchedDeptId(null)
            return
        }

        const fetchAssets = async () => {
            setLoading(true)
            try {
                // 1. Find Dept ID
                const matched = departmentsList.find(d =>
                    d.name.toLowerCase() === departmentName.toLowerCase() ||
                    d.code.toLowerCase() === departmentName.toLowerCase()
                )

                if (!matched) {
                    setAssets([])
                    setMatchedDeptId(null)
                    return
                }

                setMatchedDeptId(matched.id)

                // 2. Query Assets
                const { data, error } = await supabase
                    .from('machines')
                    .select('id, code, name, status, project_id')
                    .in('project_id', projectIds)
                    .eq('department_id', matched.id)
                    .limit(10) // Limit for preview

                if (data) {
                    setAssets(data)
                }
            } catch (err) {
                console.error("Fetch preview error", err)
            } finally {
                setLoading(false)
            }
        }

        // Debounce
        const timeout = setTimeout(fetchAssets, 500)
        return () => clearTimeout(timeout)

    }, [departmentName, projectIds, departmentsList])

    if (!departmentName) return null;

    if (loading) {
        return <div className="text-xs text-slate-500 flex items-center gap-2"><Loader2 className="w-3 h-3 animate-spin" /> Đang tìm tài sản...</div>
    }

    if (!matchedDeptId) {
        return <div className="text-xs text-orange-500 flex items-center gap-2"><AlertTriangle className="w-3 h-3" /> Tên bộ phận chưa khớp với dữ liệu hệ thống (sẽ tạo mới nếu lưu).</div>
    }

    if (assets.length === 0) {
        return <div className="text-xs text-slate-400 italic">Không tìm thấy tài sản nào thuộc bộ phận này trong dự án đã chọn.</div>
    }

    return (
        <div className="space-y-2">
            <div className="flex flex-wrap gap-2">
                {assets.map(asset => (
                    <div key={asset.id} className="flex items-center gap-1.5 bg-white border border-slate-200 rounded px-2 py-1 shadow-sm">
                        <Car className="w-3 h-3 text-slate-400" />
                        <span className="text-xs font-medium text-slate-700">{asset.code}</span>
                    </div>
                ))}
                {assets.length === 10 && <span className="text-xs text-slate-400 self-center">...</span>}
            </div>
            <p className="text-[10px] text-slate-400 text-right">Hiển thị tối đa 10 mục</p>
        </div>
    )
}
