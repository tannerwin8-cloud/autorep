"use client"

import { Button } from "@/components/ui/button"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Search, UserPlus, Save } from "lucide-react"
import { useState, useEffect } from "react"
import { supabase } from "@/lib/supabaseClient"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { useToast } from "@/hooks/use-toast"
import { Project, User } from "@/types"
import { refreshPath } from "@/lib/actions"
import { useRouter } from "next/navigation"

interface AssignUsersDialogProps {
    project: Project | null
    open: boolean
    onOpenChange: (open: boolean) => void
    onSuccess: () => void
}

export function AssignUsersDialog({ project, open, onOpenChange, onSuccess }: AssignUsersDialogProps) {
    const [users, setUsers] = useState<User[]>([])
    const [selectedUserIds, setSelectedUserIds] = useState<number[]>([]) // Assuming user.id is int/bigint
    const [loading, setLoading] = useState(false)
    const [search, setSearch] = useState("")
    const { toast } = useToast()
    const router = useRouter()

    useEffect(() => {
        if (open && project) {
            fetchCurrentMembers();
            // Initial search to show some users if needed, or leave empty until search
            searchUsers("");
        } else {
            setUsers([]);
            setSearch("");
        }
    }, [open, project])

    const fetchCurrentMembers = async () => {
        if (!project) return;
        try {
            const { data: members, error } = await supabase
                .from('project_members')
                .select('user_id')
                .eq('project_id', project.id);

            if (error) throw error;
            setSelectedUserIds(members?.map(m => m.user_id) || []);
        } catch (err) {
            console.error("Error fetching current members:", err);
        }
    }

    const searchUsers = async (query: string) => {
        setLoading(true);
        try {
            let supabaseQuery = supabase.from('users').select('id, name, username, role, department');

            if (query) {
                supabaseQuery = supabaseQuery.or(`name.ilike.%${query}%,username.ilike.%${query}%`);
            }

            const { data, error } = await supabaseQuery.limit(50); // Limit results for performance

            if (error) throw error;

            // To ensure currently selected users stay in the list even if they don't match the current search
            // we could fetch them separately or just merge, but for now let's just show search results.
            setUsers(data || []);
        } catch (err) {
            console.error("Search error:", err);
        } finally {
            setLoading(false);
        }
    }

    // Debounce search
    useEffect(() => {
        if (!open) return;
        const timer = setTimeout(() => {
            searchUsers(search);
        }, 300);
        return () => clearTimeout(timer);
    }, [search]);

    // Keep users as a combination of search results + already selected users (for visibility)
    // In a real app, you might want a more sophisticated way to manage this.

    const toggleUser = (userId: number) => {
        setSelectedUserIds(prev =>
            prev.includes(userId)
                ? prev.filter(id => id !== userId)
                : [...prev, userId]
        )
    }

    const handleSave = async () => {
        setLoading(true)
        try {
            const projectId = Number(project.id)

            // 1. Get current members from DB to minimize operations
            const { data: currentMembers } = await supabase
                .from('project_members')
                .select('user_id')
                .eq('project_id', projectId)

            const currentMemberIds = currentMembers?.map((m: any) => m.user_id) || []

            // 2. Calculate Diffs
            const toAdd = selectedUserIds.filter(id => !currentMemberIds.includes(id))
            const toRemove = currentMemberIds.filter((id: any) => !selectedUserIds.includes(id))

            // 3. Execute Updates
            const promises = []

            // Add new members
            if (toAdd.length > 0) {
                const insertData = toAdd.map(uid => ({
                    user_id: uid,
                    project_id: projectId
                }))
                promises.push(supabase.from('project_members').insert(insertData))
            }

            // Remove members
            if (toRemove.length > 0) {
                promises.push(
                    supabase.from('project_members')
                        .delete()
                        .eq('project_id', projectId)
                        .in('user_id', toRemove)
                )
            }

            const responses = await Promise.all(promises)

            for (const res of responses) {
                if (res.error) throw res.error
            }

            // --- REVALIDATION ---
            await refreshPath('/settings/projects')
            await refreshPath('/vehicles')
            router.refresh()

            onSuccess()
            onOpenChange(false)
            toast({
                title: "Thành công!",
                description: `Đã cập nhật nhân sự cho dự án ${project?.name}`,
                variant: "success"
            })
        } catch (err: any) {
            console.error(err)
            toast({
                title: "Lỗi hệ thống",
                description: err.message,
                variant: "destructive"
            })
        } finally {
            setLoading(false)
        }
    }

    // We use the results from searchUsers directly
    const displayedUsers = users;

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[500px]">
                <DialogHeader>
                    <DialogTitle>Phân bổ nhân sự - {project?.name}</DialogTitle>
                    <DialogDescription>
                        Chọn nhân viên tham gia vào dự án này.
                    </DialogDescription>
                </DialogHeader>

                <div className="py-4 space-y-4">
                    <div className="relative">
                        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-500" />
                        <Input
                            placeholder="Tìm kiếm nhân viên..."
                            className="pl-9"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>

                    <ScrollArea className="h-[300px] border rounded-md p-2">
                        {displayedUsers.length === 0 ? (
                            <div className="text-center py-8 text-slate-500 text-sm">{loading ? "Đang tìm..." : "Không tìm thấy nhân viên nào"}</div>
                        ) : (
                            <div className="space-y-2">
                                {displayedUsers.map(user => (
                                    <div key={user.id} className="flex items-center space-x-3 p-2 hover:bg-slate-50 rounded border border-transparent hover:border-slate-100 cursor-pointer" onClick={() => toggleUser(user.id)}>
                                        <Checkbox
                                            id={`user-${user.id}`}
                                            checked={selectedUserIds.includes(user.id)}
                                            onCheckedChange={() => toggleUser(user.id)}
                                        />
                                        <div className="flex-1">
                                            <Label htmlFor={`user-${user.id}`} className="font-medium cursor-pointer block">{user.name}</Label>
                                            <span className="text-xs text-slate-500">{user.role} | {user.department || 'N/A'}</span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </ScrollArea>
                </div>

                <DialogFooter>
                    <Button variant="outline" onClick={() => onOpenChange(false)}>Hủy</Button>
                    <Button onClick={handleSave} disabled={loading} className="bg-blue-600 hover:bg-blue-700">
                        <Save className="w-4 h-4 mr-2" />
                        {loading ? "Đang lưu..." : "Lưu thay đổi"}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    )
}
