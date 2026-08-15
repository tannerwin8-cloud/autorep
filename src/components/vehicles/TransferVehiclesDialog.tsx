"use client"

import { useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { supabase } from "@/lib/supabaseClient"
import { Loader2 } from "lucide-react"

interface TransferVehiclesDialogProps {
    open: boolean
    onOpenChange: (open: boolean) => void
    selectedMachineIds: string[]
    projects: { id: string; name: string }[]
    onSuccess: () => void
}

export function TransferVehiclesDialog({
    open,
    onOpenChange,
    selectedMachineIds,
    projects,
    onSuccess
}: TransferVehiclesDialogProps) {
    const [selectedProjectId, setSelectedProjectId] = useState<string>("")
    const [department, setDepartment] = useState<string>("")
    const [isSubmitting, setIsSubmitting] = useState(false)

    const handleTransfer = async () => {
        if (!selectedProjectId) return

        setIsSubmitting(true)
        try {
            // Find the project name for legacy/denormalized support
            const project = projects.find(p => p.id === selectedProjectId)
            const projectName = project ? project.name : null

            const updates: any = {
                project_id: selectedProjectId, // Foreign key
                project_name: projectName,     // Denormalized field
                department: department,        // Updated department
                updated_at: new Date().toISOString()
            }

            // Update in Supabase
            const { error } = await supabase
                .from('machines')
                .update(updates)
                .in('id', selectedMachineIds)

            if (error) throw error

            await supabase.from('notifications').insert({
                title: `Điều chuyển ${selectedMachineIds.length} thiết bị`,
                message: `Đã điều chuyển ${selectedMachineIds.length} thiết bị sang dự án ${projectName}`,
                type: 'info',
                project_name: projectName,
                is_read: false
            });

            onSuccess()
            onOpenChange(false)
        } catch (error: any) {
            console.error("Error transferring vehicles:", error)
            alert("Có lỗi xảy ra khi điều chuyển xe: " + error.message)
        } finally {
            setIsSubmitting(false)
        }
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>Điều chuyển {selectedMachineIds.length} xe</DialogTitle>
                    <DialogDescription>
                        Chọn dự án đích và bộ phận quản lý để điều chuyển.
                    </DialogDescription>
                </DialogHeader>

                <div className="py-4 space-y-4">
                    <div className="space-y-2">
                        <label className="text-sm font-medium text-slate-700">Dự án đích</label>
                        <Select value={selectedProjectId} onValueChange={setSelectedProjectId}>
                            <SelectTrigger>
                                <SelectValue placeholder="Chọn dự án..." />
                            </SelectTrigger>
                            <SelectContent>
                                {projects.map((p) => (
                                    <SelectItem key={p.id} value={p.id}>
                                        {p.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="space-y-2">
                        <label className="text-sm font-medium text-slate-700">Ban chỉ huy / Bộ phận</label>
                        <input
                            type="text"
                            value={department}
                            onChange={(e) => setDepartment(e.target.value)}
                            placeholder="Nhập tên ban chỉ huy..."
                            className="w-full h-10 px-3 rounded-md border border-slate-200 outline-none focus:ring-2 focus:ring-blue-500/20"
                        />
                    </div>
                </div>

                <DialogFooter>
                    <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
                        Hủy
                    </Button>
                    <Button onClick={handleTransfer} disabled={!selectedProjectId || isSubmitting}>
                        {isSubmitting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                        Điều chuyển
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    )
}
