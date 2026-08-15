"use client"

import { useState, useRef, useEffect, useMemo } from "react"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Loader2, AlertCircle, Wrench, Calendar, Info, Check, ChevronsUpDown, Camera, Package, Search } from "lucide-react"
import { submitRepairTicketAction } from "@/app/actions/repairActions"
import { RepairService } from "@/services/repair.service"
import { createClient } from "@/utils/supabase/client"
import { useRouter } from "next/navigation"
import { toast } from "@/hooks/use-toast"
import { cn } from "@/lib/utils"
import { validateEngineHours } from "@/lib/utils/validation"
import { useProjectContext } from "@/contexts/ProjectContext"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { RepairMaterialsTab } from "./RepairMaterialsTab"
import { MaterialItem } from "@/types"
import { Badge } from "@/components/ui/badge"
import {
    Command,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
} from "@/components/ui/command"
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover"
import { useIsMobile } from "@/hooks/use-mobile"

interface Machine {
    id: string
    code: string
    name: string
    project_name?: string
    department?: string
    current_hours: number
    current_km?: number
    maintenance_interval?: number
    odo_gio_bd_ke_tiep?: number
    next_maintenance_hours?: number
    maintenance_status?: string
    gio_con_lai?: number
    project_id?: string
}

interface CreateRepairDialogProps {
    open: boolean
    onOpenChange: (open: boolean) => void
    machines: Machine[]
    onSuccess?: (newRepair: any) => void
    initialMachineCode?: string
    initialData?: {
        hours?: string | number;
        km?: string | number;
        date?: string;
    }
    isWorkshopMode?: boolean
    isExternalPurchaseMode?: boolean
}

export function CreateRepairDialog({ 
    open, 
    onOpenChange, 
    machines, 
    onSuccess, 
    initialMachineCode, 
    initialData,
    isWorkshopMode,
    isExternalPurchaseMode
}: CreateRepairDialogProps) {
    const isMobile = useIsMobile()
    const { activeProjectIds } = useProjectContext()
    const [loading, setLoading] = useState(false)
    const [formData, setFormData] = useState({
        machineCode: initialMachineCode || "",
        department: "",
        date: initialData?.date || new Date().toISOString().split('T')[0],
        issue: "",
        hoursAtRepair: initialData?.hours?.toString() || "",
        currentKm: initialData?.km?.toString() || "",
        operatorName: "",
        serviceType: isWorkshopMode ? "maintenance" : "repair",
        entity: ""
    })

    useEffect(() => {
        if (open) {
            const workshopMachine = machines.find(m => m.code === 'XUONG-GENERAL')
            const effectiveCode = isWorkshopMode ? (workshopMachine?.code || 'XUONG-GENERAL') : (initialMachineCode || "")
            const machine = machines.find(m => m.code === effectiveCode)
            
            // Detect entity
            const rawProject = machine?.project_name || "";
            const detectedEntity = rawProject.toUpperCase().includes("VINALPHA") ? "VINALPHA" : "VINCONS";

            setFormData(prev => ({
                ...prev,
                machineCode: effectiveCode,
                issue: isExternalPurchaseMode ? "Đề nghị mua vật tư ngoài" : (isWorkshopMode ? "Đề nghị cấp vật tư tại xưởng" : ""),
                priority: "medium",
                status: "pending",
                department: machines.find(m => m.code === effectiveCode)?.department || machines.find(m => m.code === effectiveCode)?.project_name || "",
                hoursAtRepair: machines.find(m => m.code === effectiveCode)?.current_hours?.toString() || (isWorkshopMode || isExternalPurchaseMode ? "0" : ""),
                currentKm: machines.find(m => m.code === effectiveCode)?.current_km?.toString() || (isWorkshopMode || isExternalPurchaseMode ? "0" : ""),
                entity: detectedEntity
            }))

            if (isWorkshopMode || isExternalPurchaseMode) {
                setActiveTab("materials")
            } else {
                setActiveTab("info")
            }
        }
    }, [open])

    const [activeTab, setActiveTab] = useState("info")
    const [materials, setMaterials] = useState<MaterialItem[]>([])
    const [warehouseMaterials, setWarehouseMaterials] = useState<any[]>([])
    const [ticketCode, setTicketCode] = useState("")
    const [newItem, setNewItem] = useState<MaterialItem>({
        material_name: "",
        material_code: "",
        unit: "",
        quantity_requested: 1,
        quantity_issued: 0,
        quantity_returned: 0,
        notes: ""
    })
    const [editingIndex, setEditingIndex] = useState<number | null>(null)
    const router = useRouter()

    useEffect(() => {
        if (!open || warehouseMaterials.length > 0) return;
        const fetchWarehouse = async () => {
            const supabase = createClient()
            try {
                let allData: any[] = [];
                let from = 0;
                const step = 1000;

                while (true) {
                    const { data, error } = await supabase
                        .from('warehouse_materials')
                        .select('*')
                        .order('name', { ascending: true })
                        .range(from, from + step - 1);
                    
                    if (error) throw error;
                    
                    if (data) {
                        allData = [...allData, ...data];
                        if (data.length < step) break;
                    } else {
                        break;
                    }
                    from += step;
                }

                const materialsWithStock = allData.map((item: any) => ({
                    ...item,
                    current_stock: (item.stock_vincons || 0) + (item.stock_vinalpha || 0)
                }));
                setWarehouseMaterials(materialsWithStock)
            } catch (err) {
                console.error("Error loading warehouse materials in CreateRepairDialog:", err);
            }
        }
        fetchWarehouse()
    }, [open, warehouseMaterials.length])

    const handleMaterialInput = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target
        let found = null

        if (name === 'material_name') {
            found = warehouseMaterials.find(m =>
                (m.name?.toLowerCase() === value.toLowerCase()) ||
                (m.code?.toLowerCase() === value.toLowerCase())
            )
        } else if (name === 'material_code') {
            found = warehouseMaterials.find(m => m.code?.toLowerCase() === value.toLowerCase())
        }

        const updated = { ...newItem, [name]: value }

        if (found) {
            updated.material_name = found.name
            updated.material_code = found.code
            updated.unit = found.unit
        }
        setNewItem(updated)
    }

    const handleQuantityChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target
        setNewItem(prev => ({ ...prev, [name]: parseFloat(value) || 0 }))
    }

    const handleAddItem = () => {
        if (!newItem.material_name) return
        if (editingIndex !== null) {
            const updated = [...materials]
            updated[editingIndex] = { ...newItem }
            setMaterials(updated)
            setEditingIndex(null)
        } else {
            setMaterials([...materials, { ...newItem, id: `temp-${Date.now()}` }])
        }
        setNewItem({
            material_name: "",
            material_code: "",
            unit: "",
            quantity_requested: 1,
            quantity_issued: 0,
            quantity_returned: 0,
            notes: ""
        })
    }

    const handleRemoveItem = (idx: number) => setMaterials(materials.filter((_, i) => i !== idx))
    const handleEditItem = (idx: number) => {
        setNewItem(materials[idx])
        setEditingIndex(idx)
    }
    const handleCancelEdit = () => {
        setEditingIndex(null)
        setNewItem({
            material_name: "",
            material_code: "",
            unit: "",
            quantity_requested: 1,
            quantity_issued: 0,
            quantity_returned: 0,
            notes: ""
        })
    }



    const handleSubmit = async (e: React.FormEvent, force: boolean = false) => {
        if (e) e.preventDefault()
        setLoading(true)

        try {
            let machine = machines.find(m => m.code.toLowerCase() === formData.machineCode.trim().toLowerCase())
            
            // Tìm máy nếu không có trong cache
            if (!machine && formData.machineCode.trim()) {
                const supabase = createClient();
                const { data: snap } = await supabase.from('machines').select('*').ilike('code', formData.machineCode.trim()).limit(1);
                if (snap && snap.length > 0) {
                    machine = snap[0] as any;
                }
            }

            if (!formData.machineCode || !machine) {
                throw new Error("Vui lòng chọn mã tài sản hợp lệ")
            }

            // FMS Validation
            const ticketHours = parseFloat(formData.hoursAtRepair) || 0
            const ticketKm = parseFloat(formData.currentKm) || 0
            const currentHours = machine.current_hours || 0
            const validation = validateEngineHours(
                currentHours,
                ticketHours,
                false, // manual repair ticket
                force
            )

            if (!validation.success) {
                throw new Error(validation.message)
            }

            if (validation.warning && !force) {
                if (confirm(validation.message)) {
                    handleSubmit(undefined, true)
                }
                setLoading(false)
                return
            }

            // Image upload is moved to after ticket creation
            const imageUrl = null;

            // Step 3: Call Firebase Server Action
            const result = await submitRepairTicketAction({
                p_machine_id: machine.id,
                p_machine_code: machine.code,
                p_entry_time: formData.date ? new Date(formData.date).toISOString() : null,
                p_odo_hours: ticketHours,
                p_odo_km: ticketKm,
                p_operator_name: formData.operatorName || 'Nhân viên vận hành',
                p_description: formData.issue,
                p_service_type: formData.serviceType,
                p_image_url: imageUrl,
                p_signature_url: null,
                p_project_id: machine.project_id,
                p_project_name: machine.project_name,
                p_materials: materials,
                p_ticket_code: ticketCode,
                p_is_workshop_mode: isWorkshopMode,
                p_is_external_purchase_mode: isExternalPurchaseMode
            });

            if (!result.success) throw new Error(result.error || "Gửi phiếu thất bại.");

            const ticketId = result.ticket_id as string;

            toast({
                title: "Thành công",
                description: `Đã tạo phiếu #${ticketId.slice(0, 8)} thành công.`,
                variant: 'default',
                className: "bg-green-50 border-green-200 text-green-900"
            })

            if (onSuccess) {
                onSuccess({
                    id: ticketId,
                    date: formData.date ? new Date(formData.date).toISOString() : null,
                    description: formData.issue,
                    status: 'pending',
                    machine_code: formData.machineCode,
                    machines: {
                        id: machine.id,
                        code: machine.code,
                        project_name: machine.project_name,
                        project_id: machine.project_id
                    }
                })
            }

            // Reset Form và đóng dialog
            setFormData({
                machineCode: "",
                department: "",
                date: new Date().toISOString().split('T')[0],
                issue: "",
                hoursAtRepair: "",
                currentKm: "",
                operatorName: "",
                serviceType: "repair",
                entity: ""
            })
            setMaterials([])
            onOpenChange(false)
            router.refresh()

        } catch (err: any) {
            console.error("Submit Error:", err)
            toast({
                title: "Lỗi tạo phiếu",
                description: err.message,
                variant: "destructive"
            })
        } finally {
            setLoading(false)
        }
    }

    const [openCombobox, setOpenCombobox] = useState(false)
    const [search, setSearch] = useState("")
    const [selectedProject, setSelectedProject] = useState<string>("all")

    const uniqueProjects = useMemo(() => {
        const projects = machines.map(m => m.project_name || m.department).filter(Boolean) as string[]
        return Array.from(new Set(projects)).sort()
    }, [machines])

    const filteredMachines = useMemo(() => {
        return machines
            .filter(m => {
                if (selectedProject !== "all") {
                    const p = m.project_name || m.department
                    if (p !== selectedProject) return false
                }
                if (!search) return true
                const lower = search.toLowerCase()
                return (
                    (m.code?.toLowerCase().includes(lower)) ||
                    (m.name?.toLowerCase().includes(lower)) ||
                    (m.project_name?.toLowerCase().includes(lower))
                )
            })
            .slice(0, 50)
    }, [machines, search, selectedProject])

    const handleMachineSelect = (m: Machine) => {
        setFormData(prev => ({
            ...prev,
            machineCode: m.code,
            department: m.department || m.project_name || "",
            hoursAtRepair: m.current_hours?.toString() || "",
            currentKm: m.current_km?.toString() || ""
        }))
        setOpenCombobox(false)
        setSearch("")
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className={cn(
                "border-none shadow-2xl p-0 flex flex-col",
                isMobile ? "w-full h-full max-w-none rounded-none max-h-none" : "sm:max-w-[900px] w-[95vw] max-h-[90vh] rounded-3xl"
            )}>
                <DialogHeader className="p-6 bg-slate-900 text-white flex-shrink-0">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-blue-500/20 rounded-xl">
                            {isExternalPurchaseMode ? <Package className="w-5 h-5 text-pink-400" /> : isWorkshopMode ? <Package className="w-5 h-5 text-emerald-400" /> : <Wrench className="w-5 h-5 text-blue-400" />}
                        </div>
                        <div>
                            <DialogTitle className="text-xl">
                                {isExternalPurchaseMode ? "Đề nghị mua vật tư ngoài" : isWorkshopMode ? "Xuất vật tư cho xưởng" : "Tạo phiếu sửa chữa"}
                            </DialogTitle>
                            <DialogDescription className="text-slate-400 text-xs">
                                {isExternalPurchaseMode 
                                    ? "Lập phiếu đề nghị mua sắm vật tư, phụ tùng từ nhà cung cấp bên ngoài."
                                    : isWorkshopMode 
                                    ? "Lập phiếu xuất vật tư tiêu hao hoặc phụ tùng cho hoạt động của xưởng."
                                    : "Ghi lại thông tin hư hỏng và hỏng hóc để theo dõi tiến độ sửa chữa."}
                            </DialogDescription>
                        </div>
                    </div>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="bg-white overflow-hidden flex-1 flex flex-col">
                    <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col min-h-0">
                        <div className="px-6 pt-4">
                            <TabsList className="grid w-full grid-cols-2 bg-slate-100/50 p-1 rounded-xl">
                                <TabsTrigger value="info" className="rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm text-xs font-bold uppercase">Thông tin chung</TabsTrigger>
                                <TabsTrigger value="materials" className="rounded-lg data-[state=active]:bg-white data-[state=active]:shadow-sm text-xs font-bold uppercase">Vật tư sử dụng</TabsTrigger>
                            </TabsList>
                        </div>

                        <TabsContent value="info" className="flex-1 overflow-y-auto p-6 space-y-4 focus-visible:ring-0">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label className="text-xs font-bold text-slate-500 uppercase flex items-center gap-2">
                                        Bộ phận quản lý / Dự án
                                    </Label>
                                    <Select value={selectedProject} onValueChange={(val) => {
                                        setSelectedProject(val);
                                        setFormData(prev => ({ ...prev, machineCode: "" }));
                                    }}>
                                        <SelectTrigger className="h-11 rounded-xl border-slate-200 text-sm font-bold uppercase">
                                            <SelectValue placeholder="Chọn dự án..." />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">Tất cả dự án</SelectItem>
                                            {uniqueProjects.map(p => (
                                                <SelectItem key={p} value={p}>{p}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="machineCode" className="text-xs font-bold text-slate-500 uppercase flex items-center gap-2">
                                        <AlertCircle className="w-3.5 h-3.5" /> Mã tài sản
                                    </Label>
                                    <Popover open={openCombobox} onOpenChange={setOpenCombobox}>
                                        <PopoverTrigger asChild>
                                            <Button
                                                variant="outline"
                                                role="combobox"
                                                aria-expanded={openCombobox}
                                                className={cn(
                                                    "w-full justify-between rounded-xl border-slate-200 h-11 text-sm font-bold uppercase",
                                                    !formData.machineCode && "text-slate-400 font-normal"
                                                )}
                                            >
                                                {formData.machineCode || "Chọn hoặc tìm mã máy..."}
                                                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                            </Button>
                                        </PopoverTrigger>
                                        <PopoverContent className="w-[300px] p-0" align="start">
                                            <Command shouldFilter={false}>
                                                <div className="flex items-center border-b px-3" cmdk-input-wrapper="">
                                                    <Search className="mr-2 h-4 w-4 shrink-0 opacity-50" />
                                                    <input
                                                        placeholder="Tìm mã máy, tên máy..."
                                                        value={search}
                                                        onChange={(e) => setSearch(e.target.value)}
                                                        className="flex h-11 w-full rounded-md bg-transparent py-3 text-sm outline-none placeholder:text-slate-500 disabled:cursor-not-allowed disabled:opacity-50 border-none focus:ring-0"
                                                    />
                                                </div>
                                                <CommandList>
                                                    <CommandEmpty>Không tìm thấy máy.</CommandEmpty>
                                                    <CommandGroup>
                                                        {filteredMachines.map((m) => (
                                                            <CommandItem
                                                                key={m.id}
                                                                value={m.id}
                                                                onSelect={() => handleMachineSelect(m)}
                                                                onPointerDown={(e) => {
                                                                    e.preventDefault();
                                                                    handleMachineSelect(m);
                                                                }}
                                                                className="flex flex-col items-start py-3 cursor-pointer hover:bg-slate-50 transition-colors"
                                                            >
                                                                <div className="flex items-center justify-between w-full">
                                                                    <span className="font-bold text-blue-600">{m.code}</span>
                                                                    <Badge variant="outline" className="text-[10px] uppercase">{m.project_name || "N/A"}</Badge>
                                                                </div>
                                                                <span className="text-[11px] text-slate-500 mt-1">{m.name}</span>
                                                            </CommandItem>
                                                        ))}
                                                    </CommandGroup>
                                                </CommandList>
                                            </Command>
                                        </PopoverContent>
                                    </Popover>

                                    {formData.machineCode && (
                                        <div className="mt-2 p-2 bg-blue-50/50 rounded-lg border border-blue-100 flex items-center justify-between animate-in fade-in slide-in-from-left-2">
                                            <div className="flex flex-col">
                                                <span className="text-[10px] font-bold text-blue-700 uppercase leading-none">Máy đang chọn</span>
                                                <span className="text-xs font-medium text-slate-600 mt-1 italic">
                                                    {machines.find(m => m.code === formData.machineCode)?.name || "N/A"}
                                                </span>
                                            </div>
                                            <div className="text-[10px] font-mono font-bold bg-white px-2 py-0.5 rounded border border-blue-200 text-blue-600">
                                                {machines.find(m => m.code === formData.machineCode)?.current_hours || 0}H
                                            </div>
                                        </div>
                                    )}
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="date" className="text-xs font-bold text-slate-500 uppercase flex items-center gap-2">
                                        <Calendar className="w-3.5 h-3.5" /> Ngày hỏng
                                    </Label>
                                    <Input
                                        id="date"
                                        type="date"
                                        value={formData.date}
                                        onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                                        className="rounded-xl border-slate-200 focus:ring-blue-500/10"
                                        required
                                    />
                                </div>
                            </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <Label htmlFor="serviceType" className="text-xs font-bold text-slate-500 uppercase flex items-center gap-2">
                                            <Wrench className="w-3.5 h-3.5" /> Loại yêu cầu
                                        </Label>
                                        <Select
                                            value={formData.serviceType}
                                            onValueChange={(value: any) => setFormData({ ...formData, serviceType: value })}
                                        >
                                            <SelectTrigger id="serviceType" className="rounded-xl border-slate-200">
                                                <SelectValue placeholder="Chọn loại yêu cầu" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="repair">Sửa chữa</SelectItem>
                                                <SelectItem value="maintenance">Bảo dưỡng</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="space-y-2">
                                        <Label className="text-xs font-bold text-slate-500 uppercase flex items-center gap-2">
                                            Pháp nhân (Công ty)
                                        </Label>
                                        <Select
                                            value={formData.entity}
                                            onValueChange={(value: any) => setFormData({ ...formData, entity: value })}
                                        >
                                            <SelectTrigger className={cn(
                                                "rounded-xl border-slate-200 font-bold",
                                                formData.entity === 'VINALPHA' ? "text-orange-600 bg-orange-50 border-orange-100" :
                                                formData.entity === 'VINCONS' ? "text-blue-600 bg-blue-50 border-blue-100" : ""
                                            )}>
                                                <SelectValue placeholder="Chọn pháp nhân..." />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="VINCONS">VINCONS</SelectItem>
                                                <SelectItem value="VINALPHA">VINALPHA</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                </div>

                            {!(isWorkshopMode || isExternalPurchaseMode) && (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <Label htmlFor="hours" className="text-xs font-bold text-slate-500 uppercase">Số giờ hiện tại</Label>
                                        <Input
                                            id="hours"
                                            type="number"
                                            inputMode="numeric"
                                            step="1"
                                            placeholder="0"
                                            value={formData.hoursAtRepair}
                                            onChange={(e) => setFormData({ ...formData, hoursAtRepair: e.target.value })}
                                            className="rounded-xl border-slate-200 focus:ring-blue-500/10 h-11 text-base sm:h-10 sm:text-sm"
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="km" className="text-xs font-bold text-slate-500 uppercase">Số km hiện tại</Label>
                                        <Input
                                            id="km"
                                            type="number"
                                            inputMode="numeric"
                                            step="1"
                                            placeholder="0"
                                            value={formData.currentKm}
                                            onChange={(e) => setFormData({ ...formData, currentKm: e.target.value })}
                                            className="rounded-xl border-slate-200 focus:ring-blue-500/10 h-11 text-base sm:h-10 sm:text-sm"
                                        />
                                    </div>
                                </div>
                            )}

                            <div className="space-y-2">
                                <Label htmlFor="issue" className="text-xs font-bold text-slate-500 uppercase flex items-center gap-2">
                                    <Info className="w-3.5 h-3.5" /> Nội dung hư hỏng
                                </Label>
                                <Input
                                    id="issue"
                                    placeholder="Mô tả tóm tắt sự cố (ví dụ: Chảy dầu xi lanh nâng)"
                                    value={formData.issue}
                                    onChange={(e) => setFormData({ ...formData, issue: e.target.value })}
                                    className="rounded-xl border-slate-200 focus:ring-blue-500/10"
                                    required
                                />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="operator" className="text-xs font-bold text-slate-500 uppercase">Họ và tên nhân viên vận hành</Label>
                                <Input
                                    id="operator"
                                    placeholder="Nhập tên nhân viên..."
                                    value={formData.operatorName}
                                    onChange={(e) => setFormData({ ...formData, operatorName: e.target.value })}
                                    className="rounded-xl border-slate-200 focus:ring-blue-500/10"
                                />
                            </div>


                        </TabsContent>

                        <TabsContent value="materials" className="flex-1 overflow-y-auto p-6 focus-visible:ring-0">
                            <RepairMaterialsTab
                                ticketCode={ticketCode}
                                setTicketCode={setTicketCode}
                                materials={materials}
                                warehouseMaterials={warehouseMaterials}
                                newItem={newItem}
                                setNewItem={setNewItem}
                                editingIndex={editingIndex}
                                activeProjectIds={activeProjectIds}
                                handleMaterialInput={handleMaterialInput}
                                handleQuantityChange={handleQuantityChange}
                                handleAddItem={handleAddItem}
                                handleEditItem={handleEditItem}
                                handleRemoveItem={handleRemoveItem}
                                handleCancelEdit={handleCancelEdit}
                                machineCode={formData.machineCode}
                                serviceType={formData.serviceType}
                                projectName={machines.find(m => m.code === formData.machineCode)?.project_name || ""}
                                onAddBulkMaterials={(items) => {
                                    setMaterials(prev => {
                                        const uniqueNew = items.filter(ni =>
                                            !prev.some(pi => pi.material_name === ni.material_name)
                                        ).map(ni => ({ ...ni, id: `bulk-${Date.now()}-${Math.random()}` }));
                                        return [...prev, ...uniqueNew];
                                    });
                                    toast({
                                        title: "Đã thêm vật tư!",
                                        description: `Đã thêm ${items.length} hạng mục từ định mức chuẩn.`,
                                    });
                                }}
                            />
                        </TabsContent>
                    </Tabs>

                    <div className="p-4 sm:p-6 border-t bg-slate-50/50">
                        <Button
                            type="submit"
                            disabled={!formData.machineCode || !formData.issue || loading}
                            className="w-full bg-blue-600 hover:bg-blue-700 text-white rounded-2xl h-14 sm:h-12 text-base sm:text-sm font-bold shadow-lg shadow-blue-200 transition-all active:scale-[0.98] flex items-center justify-center"
                        >
                            {loading && <Loader2 className="mr-2 h-5 w-5 animate-spin" />}
                            {!loading && <Check className="mr-2 h-5 w-5" />}
                            TẠO PHIẾU {materials.length > 0 ? `VỚI ${materials.length} VẬT TƯ` : ''}
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog >
    )
}
