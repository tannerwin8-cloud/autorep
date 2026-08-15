"use client"

import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Trash2, Truck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { db } from "@/lib/firebaseClient"
import { collection, query, orderBy, getDocs, limit, doc, deleteDoc } from "firebase/firestore"
import { useState, useEffect } from "react"

export function LogTable() {
    const [logs, setLogs] = useState<any[]>([])
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        const fetchLogs = async () => {
            if (!db) return
            try {
                const logsRef = collection(db, "daily_logs")
                const q = query(logsRef, orderBy("created_at", "desc"), limit(50))
                const querySnapshot = await getDocs(q)
                const logsData = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }))
                setLogs(logsData)
            } catch (error) {
                console.error("Error loading logs from Firebase:", error)
            } finally {
                setLoading(false)
            }
        }
        fetchLogs()
    }, [])

    const handleDelete = async (id: string) => {
        if (!confirm("Xóa nhật trình này?")) return
        if (!db) return
        try {
            await deleteDoc(doc(db, "daily_logs", id))
            setLogs(logs.filter(l => l.id !== id))
        } catch (err) {
            console.error(err)
            alert("Lỗi khi xóa log")
        }
    }

    if (loading) return <div className="text-slate-400 p-4 font-medium italic">Đang tải dữ liệu...</div>

    return (
        <div className="rounded-md border bg-white shadow-sm mobile-scroll-x">
            <Table>
                <TableHeader>
                    <TableRow className="bg-gray-50">
                        <TableHead className="w-[150px]">NGÀY</TableHead>
                        <TableHead>MÃ TÀI SẢN</TableHead>
                        <TableHead>ODO GIỜ (ADDED)</TableHead>
                        <TableHead>GHI CHÚ</TableHead>
                        <TableHead className="text-right">HÀNH ĐỘNG</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {logs.map((log: any) => (
                        <TableRow key={log.id}>
                            <TableCell className="font-medium">
                                {log.date || (log.created_at ? new Date(log.created_at?.seconds * 1000).toLocaleDateString('vi-VN') : '-')}
                            </TableCell>
                            <TableCell>
                                <div className="flex items-center gap-2">
                                    <div className="h-8 w-8 rounded bg-blue-50 flex items-center justify-center text-blue-600">
                                        <Truck className="h-4 w-4" />
                                    </div>
                                    <span className="font-bold text-gray-700">{log.machine_code || "Unknown"}</span>
                                </div>
                            </TableCell>
                            <TableCell>
                                <span className="font-semibold">{log.hours_added}h</span>
                            </TableCell>
                            <TableCell className="text-gray-500 max-w-[200px] truncate">
                                {log.notes || log.note || "-"}
                            </TableCell>
                            <TableCell className="text-right">
                                <Button 
                                    variant="ghost" 
                                    size="icon" 
                                    className="h-8 w-8 text-gray-400 hover:text-red-600"
                                    onClick={() => handleDelete(log.id)}
                                >
                                    <Trash2 className="h-4 w-4" />
                                </Button>
                            </TableCell>
                        </TableRow>
                    ))}
                    {logs.length === 0 && (
                        <TableRow>
                            <TableCell colSpan={5} className="h-24 text-center">
                                Chưa có dữ liệu nhật trình.
                            </TableCell>
                        </TableRow>
                    )}
                </TableBody>
            </Table>
        </div>
    )
}
