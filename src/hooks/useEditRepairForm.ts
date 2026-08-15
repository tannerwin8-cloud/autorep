import { useState, useEffect } from "react"
import { MaterialItem } from "@/types"
import { useWarehouseData } from "@/hooks/warehouse/useWarehouseData"
import { useRepairMaterials } from "./repair-form/useRepairMaterials"
import { useOdoImageUpload } from "./repair-form/useOdoImageUpload"
import { detectEntity } from "@/lib/dataFilter"
import { updateRepairTicketAction, getFilteredSignersAction } from "@/app/actions/repairActions"

interface Repair {
    id: string;
    type?: string;
    status?: string;
    solution?: string;
    description?: string;
    completed_date?: string;
    completion_time?: string;
    hours_at_repair?: number;
    current_km?: number;
    machine_code?: string;
    operator_name?: string;
    repair_team?: string;
    issue?: string;
    date?: string;
    is_digital?: boolean;
    image_url?: string;
    signature_url?: string;
    signature_requester?: string;
    project_name?: string;
    entry_time?: string;
}

interface UseRepairFormProps {
    repair: Repair | null;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onSuccess?: (updatedRepair: any) => void;
}

export const useEditRepairForm = ({ repair, open, onOpenChange, onSuccess }: UseRepairFormProps) => {
    // 1. Specialized Hooks (Single Responsibility)
    const { warehouseMaterials, refreshWarehouse } = useWarehouseData();
    const {
        materials, setMaterials, ticketCode, setTicketCode, loading: materialsLoading
    } = useRepairMaterials(repair?.id);
    const {
        newOdoImage, setNewOdoImage, odoImagePreview, setOdoImagePreview, uploadOdoImage
    } = useOdoImageUpload(repair?.image_url || null);

    // Sync warehouse materials when dialog is open and it is currently empty
    useEffect(() => {
        if (open && warehouseMaterials.length === 0) {
            console.log('[useEditRepairForm] Triggering lazy load of warehouse materials...');
            refreshWarehouse();
        }
    }, [open, warehouseMaterials.length, refreshWarehouse]);

    // 2. Form UI & Logical State
    const [loading, setLoading] = useState(false);
    const [serviceType, setServiceType] = useState('repair');
    const [activeTab, setActiveTab] = useState("info");
    const [status, setStatus] = useState('pending');
    const [editingIndex, setEditingIndex] = useState<number | null>(null);

    const [acceptanceMsg, setAcceptanceMsg] = useState({
        solution: "",
        repair_team: "", // This will now store the workers (Thợ sửa chữa)
        team_leader: "", // New: The official signer
        warehouse_keeper: "",
        completed_date: new Date().toISOString().split('T')[0],
        completed_time: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false })
    });

    const [dbSigners, setDbSigners] = useState<any[]>([]);
    const [entity, setEntity] = useState<string>("");
    const [currentProjectId, setCurrentProjectId] = useState<number | null>(null);

    useEffect(() => {
        const fetchSigners = async () => {
            const result = await getFilteredSignersAction();
            if (result.success && result.data) {
                setDbSigners(result.data);
            }
        };
        fetchSigners();
    }, []);

    const [newItem, setNewItem] = useState<MaterialItem>({
        material_name: "",
        material_code: "",
        unit: "",
        quantity_requested: 1,
        quantity_issued: 0,
        quantity_returned: 0,
        notes: ""
    });

    const [editInfo, setEditInfo] = useState({
        issue: "",
        hours: 0,
        km: 0,
        machineCode: "",
        operator_name: "",
        entry_date: "",
        entry_time: "",
        image_url: "",
        signature_url: ""
    });

    // 3. Draft & Initialization Logic
    useEffect(() => {
        const initForm = async () => {
            if (!repair || !open) return;
            
            console.log('[useEditRepairForm] Initializing form with repair:', repair.id);
            setLoading(true);
            try {
                setEditInfo({
                    issue: repair.description || repair.issue || "",
                    hours: repair.hours_at_repair || 0,
                    km: repair.current_km || 0,
                    machineCode: repair.machine_code || "",
                    operator_name: repair.operator_name || "",
                    entry_date: repair.date || new Date().toISOString().split('T')[0],
                    entry_time: repair.entry_time || "08:00",
                    image_url: repair.image_url || "",
                    signature_url: repair.signature_url || ""
                });
                setStatus(repair.status || 'pending');
                setServiceType(repair.type || 'repair');
                setAcceptanceMsg({
                    solution: repair.solution || "",
                    repair_team: repair.repair_team || "",
                    team_leader: (repair as any).team_leader || "",
                    warehouse_keeper: (repair as any).warehouse_keeper || "",
                    completed_date: repair.completed_date || new Date().toISOString().split('T')[0],
                    completed_time: repair.completion_time || "17:00"
                });
            } finally {
                setLoading(false);
            }
        };
        initForm();
    }, [repair, open]);

    // Draft Logic
    const [hasDraft, setHasDraft] = useState(false);

    useEffect(() => {
        if (open && repair?.id) {
            const key = `draft_repair_${repair.id}`;
            if (typeof window !== 'undefined' && localStorage.getItem(key)) {
                setHasDraft(true);
            }
        } else {
            setHasDraft(false);
        }
    }, [open, repair]);

    useEffect(() => {
        if (!open || !repair?.id || loading) return;
        const key = `draft_repair_${repair.id}`;
        const draftData = {
            editInfo, materials, status, acceptanceMsg, serviceType, ticketCode
        };
        const timer = setTimeout(() => {
            localStorage.setItem(key, JSON.stringify(draftData));
        }, 1000);
        return () => clearTimeout(timer);
    }, [editInfo, materials, status, acceptanceMsg, serviceType, ticketCode, open, repair, loading]);

    const restoreDraft = () => {
        if (!repair?.id) return;
        try {
            const saved = localStorage.getItem(`draft_repair_${repair.id}`);
            if (saved) {
                const data = JSON.parse(saved);
                if (data.editInfo) setEditInfo(data.editInfo);
                if (data.materials) setMaterials(data.materials);
                if (data.status) setStatus(data.status);
                if (data.acceptanceMsg) setAcceptanceMsg(data.acceptanceMsg);
                if (data.serviceType) setServiceType(data.serviceType);
                if (data.ticketCode) setTicketCode(data.ticketCode);
                setHasDraft(false);
                alert("Đã khôi phục dữ liệu nháp!");
            }
        } catch (e) { console.error(e); }
    };

    const discardDraft = () => {
        if (repair?.id) localStorage.removeItem(`draft_repair_${repair.id}`);
        setHasDraft(false);
    };

    useEffect(() => {
        if (open && repair) {
            setActiveTab("info");
            setServiceType((repair.type || 'repair').toLowerCase());
            setStatus(repair.status || 'pending');
            
            // Phát hiện pháp nhân nhất quán qua helper
            const rawProject = repair.project_name || (repair as any).machines?.project_name || "";
            const detectedEntity = detectEntity(rawProject);
            const isVinalpha = detectedEntity === "VINALPHA";
            setEntity(detectedEntity);

            // Detect Project ID (dùng cho Material Filtering)
            const pid = (repair as any).machines?.project_id || null;
            setCurrentProjectId(pid);

            // Smart Defaults for Signers (e.g. HN- Cổ Loa)
            let defaultLeader = (repair as any).team_leader || repair.repair_team || "";
            let defaultWarehouse = (repair as any).warehouse_keeper || "";
            
            if (rawProject && dbSigners.length > 0) {
                const projectSigners = dbSigners.filter(s => 
                    (s.department === rawProject || s.department === "GLOBAL") &&
                    (!s.company_name || s.company_name === detectedEntity || s.company_name === "Chung")
                );

                if (!defaultLeader) {
                    const leader = projectSigners.find(s => s.role.includes("Tổ trưởng"));
                    if (leader) defaultLeader = leader.name;
                }
                if (!defaultWarehouse) {
                    const keeper = projectSigners.find(s => s.role.includes("Thủ kho"));
                    if (keeper) defaultWarehouse = keeper.name;
                }
                
                if (isVinalpha) {
                    const vinalphaLeader = projectSigners.find(s => s.role.includes("Tổ trưởng") && s.company_name === "VINALPHA");
                    if (vinalphaLeader) defaultLeader = vinalphaLeader.name;
                }
            }

            setAcceptanceMsg({
                solution: repair.solution || repair.description || "",
                repair_team: repair.repair_team || "", 
                team_leader: defaultLeader,
                warehouse_keeper: defaultWarehouse,
                completed_date: repair.completed_date || repair.completion_time ? new Date(repair.completed_date || repair.completion_time).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
                completed_time: repair.completion_time ? new Date(repair.completion_time).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false }) : new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false })
            });
            setEditInfo({
                issue: repair.issue || repair.description || "",
                hours: repair.hours_at_repair || 0,
                km: repair.current_km || 0,
                machineCode: repair.machine_code || "",
                operator_name: repair.operator_name || "",
                entry_date: repair.date ? new Date(repair.date).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
                entry_time: repair.date ? new Date(repair.date).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false }) : new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false }),
                image_url: repair.image_url || "",
                signature_url: repair.signature_url || repair.signature_requester || ""
            });
            setNewOdoImage(null);
            setOdoImagePreview(repair.image_url || null);
        }
    }, [open, repair, dbSigners, setNewOdoImage, setOdoImagePreview]);

    // 3b. [VAMS 2026] Tự động điền Người ký dựa trên Dự án và Pháp nhân
    useEffect(() => {
        if (open && dbSigners.length > 0 && !acceptanceMsg.team_leader) {
            const currentProject = editInfo.machineCode?.includes('HN') ? 'HN- Cổ Loa' : 'VINCONS';
            
            const defaultLeader = dbSigners.find(s => 
                (s.role.includes("Tổ trưởng") || s.role.includes("TP. Kỹ thuật")) && 
                (s.company_name === entity || s.company_name === "Chung") &&
                (s.department?.includes(currentProject) || s.department === "Chung")
            );

            const defaultKeeper = dbSigners.find(s => 
                s.role.includes("Thủ kho") && 
                (s.company_name === entity || s.company_name === "Chung") &&
                (s.department?.includes(currentProject) || s.department === "Chung")
            );

            if (defaultLeader || defaultKeeper) {
                console.log('--- VAMS Auto-Signer Population ---', { leader: defaultLeader?.name, keeper: defaultKeeper?.name });
                setAcceptanceMsg(prev => ({
                    ...prev,
                    team_leader: prev.team_leader || defaultLeader?.name || "",
                    warehouse_keeper: prev.warehouse_keeper || defaultKeeper?.name || ""
                }));
            }
        }
    }, [open, dbSigners, entity, editInfo.machineCode]);

    // 4. Material Management Handlers
    const handleMaterialInput = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        let updated = { ...newItem, [name]: value };
        if (name === 'material_name' || name === 'material_code') {
            const found = warehouseMaterials.find(m => 
                m.name.toLowerCase() === value.toLowerCase() || 
                (m.code && m.code.toLowerCase() === value.toLowerCase())
            );

            if (found) {
                console.log('--- Material Auto-fill Triggered ---', found.name);
                updated.material_name = found.name;
                updated.material_code = found.code;
                updated.unit = found.unit || "Cái";
                
                const stock = typeof found.current_stock === 'number'
                    ? found.current_stock
                    : (found.stock_vincons || 0) + (found.stock_vinalpha || 0) || (found.stock || 0);
                
                if (stock <= 0) {
                    alert(`⚠️ CHÚ Ý: Vật tư "${found.name}" đã hết hàng trong kho HN- Cổ Loa.`);
                }
            }
        }
        setNewItem(updated);
    }

    const handleQuantityChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setNewItem(prev => ({ ...prev, [name]: parseFloat(value) || 0 }));
    }

    const handleAddItem = () => {
        if (!newItem.material_name) return;
        if (editingIndex !== null) {
            const updated = [...materials];
            updated[editingIndex] = { ...newItem };
            setMaterials(updated);
            setEditingIndex(null);
        } else {
            setMaterials([...materials, { ...newItem, id: `temp-${Date.now()}` }]);
        }
        setNewItem({
            material_name: "", material_code: "", unit: "",
            quantity_requested: 1, quantity_issued: 0, quantity_returned: 0, notes: ""
        });
    }

    const handleEditItem = (index: number) => {
        setNewItem(materials[index]);
        setEditingIndex(index);
    }

    const handleCancelEdit = () => {
        setEditingIndex(null);
        setNewItem({
            material_name: "", material_code: "", unit: "",
            quantity_requested: 1, quantity_issued: 0, quantity_returned: 0, notes: ""
        });
    }

    const handleRemoveItem = (index: number) => {
        const newMaterials = [...materials];
        newMaterials.splice(index, 1);
        setMaterials(newMaterials);
    }

    const onAddBulkMaterials = (newItems: any[]) => {
        setMaterials(prev => {
            const filtered = newItems.filter(ni => !prev.some(p => p.material_name === ni.material_name));
            return [...prev, ...filtered];
        });
    }

    // 5. Submit Execution (Atomic Firebase Transaction)
    const handleSave = async (forcedStatus?: string) => {
        if (!repair?.id) return;
        setLoading(true);
        console.log('[handleSave] Starting save process in Firebase...', { forcedStatus, entity });
        
        try {
            // Step 1: Image Processing
            const finalImageUrl = await uploadOdoImage(repair.id) || editInfo.image_url;

            // Step 2: Data Preparation
            const entryTime = new Date(`${editInfo.entry_date}T${editInfo.entry_time || '00:00'}:00`).toISOString();
            const completionTime = acceptanceMsg.completed_date ? new Date(`${acceptanceMsg.completed_date}T${acceptanceMsg.completed_time || '00:00'}:00`).toISOString() : null;

            let finalStatus: any = forcedStatus || status;
            
            if (forcedStatus === 'completed') {
                finalStatus = 'completed';
            } else {
                const hasSolution = (acceptanceMsg.solution || "").trim().length > 0;
                const hasDate = !!acceptanceMsg.completed_date;
                if ((hasSolution || hasDate) && !['cancelled', 'broken', 'waiting_materials'].includes(status)) {
                    finalStatus = 'completed';
                }
            }
            
            // Step 3: Call Firebase Server Action
            const result = await updateRepairTicketAction({
                p_ticket_id:        repair.id,
                p_status:           finalStatus,
                p_service_type:     serviceType,
                p_operator_name:    editInfo.operator_name,
                p_repair_team:      acceptanceMsg.repair_team,
                p_description:      editInfo.issue,
                p_solution:         acceptanceMsg.solution,
                p_odo_hours:        editInfo.hours,
                p_odo_km:           editInfo.km,
                p_entry_time:       entryTime,
                p_completion_time:  completionTime,
                p_image_url:        finalImageUrl,
                p_materials:        materials.map(m => ({
                    material_name:      m.material_name,
                    material_code:      m.material_code,
                    unit:               m.unit,
                    quantity_requested: m.quantity_requested,
                    quantity_issued:    m.quantity_issued || 0,
                    quantity_returned:  m.quantity_returned || 0,
                    quantity_recovered: m.quantity_returned || (m as any).quantity_recovered || 0,
                    notes:              m.notes
                })),
                p_team_leader:      acceptanceMsg.team_leader || null,
                p_warehouse_keeper: acceptanceMsg.warehouse_keeper || null,
            });

            if (!result.success) {
                throw new Error(result.error || 'Lỗi xử lý tại Server');
            }

            // Step 4: UI Sync & Success Notification
            if (onSuccess) {
                await onSuccess({
                    ...repair,
                    status: finalStatus,
                    type: serviceType,
                    cause: acceptanceMsg.solution,
                    issue: editInfo.issue,
                    ticket_code: ticketCode,
                    completed_date: acceptanceMsg.completed_date,
                    hours_at_repair: editInfo.hours,
                    current_km: editInfo.km,
                    image_url: finalImageUrl,
                    completion_time: completionTime,
                    team_leader: acceptanceMsg.team_leader,
                    warehouse_keeper: acceptanceMsg.warehouse_keeper
                });
            }
            
            if (repair?.id) localStorage.removeItem(`draft_repair_${repair.id}`);
            setHasDraft(false);
            onOpenChange(false);
            alert("🚀 Đã cập nhật phiếu thành công!");
        } catch (error: any) {
            console.error('[handleSave] Error:', error);
            alert('❌ LỖI LƯU PHIẾU: ' + (error.message || 'Lỗi không xác định'));
        } finally {
            setLoading(false);
        }
    }

    return {
        loading: loading || materialsLoading,
        materials,
        warehouseMaterials,
        ticketCode,
        setTicketCode,
        serviceType,
        setServiceType,
        activeTab,
        setActiveTab,
        status,
        setStatus,
        acceptanceMsg,
        setAcceptanceMsg,
        newItem,
        setNewItem,
        editInfo,
        setEditInfo,
        newOdoImage,
        setNewOdoImage,
        odoImagePreview,
        editingIndex,
        handleMaterialInput,
        handleQuantityChange,
        handleAddItem,
        handleEditItem,
        handleCancelEdit,
        handleRemoveItem,
        handleSave,
        onAddBulkMaterials,
        hasDraft,
        restoreDraft,
        discardDraft,
        dbSigners,
        entity,
        setEntity,
        currentProjectId
    }
}
