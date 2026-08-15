import { z } from 'zod';

// --- SCHEMA THÊM XE MỚI (VEHICLE) ---
export const AddVehicleSchema = z.object({
    code: z.string().min(1, "Mã thiết bị là bắt buộc").max(100),
    category: z.string().optional(),
    project_name: z.string().optional(),
    department_id: z.string().optional(),
    description: z.string().optional(),
    model: z.string().optional(),
    current_hours: z.coerce.number().min(0, "Giờ máy hiện tại phải >= 0"),
    maintenance_interval: z.coerce.number().min(1, "Chu kỳ bảo dưỡng phải > 0"),
    status: z.enum(["active", "maintenance", "standby", "broken"]).default("active"),
    serial_number: z.string().optional(),
    chassis_number: z.string().optional(),
    engine_number: z.string().optional(),
    type: z.string().optional(),
    supplier: z.string().optional(),
    manufacturer: z.string().optional(),
    owner: z.string().optional()
});

export type AddVehicleInput = z.infer<typeof AddVehicleSchema>;

// --- SCHEMA TẠO PHIẾU SỬA CHỮA ---
export const SubmitRepairTicketSchema = z.object({
    p_machine_id: z.string().min(1, "Thiếu ID máy"),
    p_machine_code: z.string().min(1, "Thiếu mã máy"),
    p_entry_time: z.string().min(1, "Thiếu thời gian vào xưởng"),
    p_odo_hours: z.coerce.number().min(0),
    p_odo_km: z.coerce.number().min(0),
    p_operator_name: z.string().optional(),
    p_description: z.string().optional(),
    p_service_type: z.enum(["repair", "maintenance", "other"]).default("repair"),
    p_image_url: z.string().nullable().optional(),
    p_signature_url: z.string().nullable().optional(),
    p_project_id: z.union([z.string(), z.number()]).nullable().optional(),
    p_project_name: z.string().nullable().optional(),
    p_materials: z.array(z.any()).optional().default([]),
    p_ticket_code: z.string().optional(),
    p_is_workshop_mode: z.boolean().optional().default(false),
    p_is_external_purchase_mode: z.boolean().optional().default(false)
});

export type SubmitRepairTicketInput = z.infer<typeof SubmitRepairTicketSchema>;

// --- SCHEMA CẬP NHẬT PHIẾU SỬA CHỮA ---
export const UpdateRepairTicketSchema = z.object({
    p_ticket_id: z.string().min(1, "Thiếu ID phiếu"),
    p_status: z.enum(["pending", "approved", "in_progress", "completed", "cancelled", "broken", "waiting_materials"]),
    p_service_type: z.enum(["repair", "maintenance", "other"]).default("repair"),
    p_operator_name: z.string().optional(),
    p_repair_team: z.string().optional(),
    p_description: z.string().optional(),
    p_solution: z.string().optional(),
    p_odo_hours: z.coerce.number().min(0),
    p_odo_km: z.coerce.number().min(0),
    p_entry_time: z.string().optional(),
    p_completion_time: z.string().nullable().optional(),
    p_image_url: z.string().optional(),
    p_materials: z.array(z.any()).optional().default([]),
    p_team_leader: z.string().nullable().optional(),
    p_warehouse_keeper: z.string().nullable().optional()
});

export type UpdateRepairTicketInput = z.infer<typeof UpdateRepairTicketSchema>;
