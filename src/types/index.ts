export type TicketStatus = 'pending' | 'approved' | 'in_progress' | 'completed' | 'cancelled' | 'waiting_materials' | 'repairing' | 'broken';
export type MaintenanceType = 'repair' | 'maintenance';
export type MachineStatus = 'active' | 'maintenance' | 'broken' | 'disposed';
export type ProjectStatus = 'active' | 'completed' | 'paused' | 'cancelled';

export interface Project {
    id: number;
    name: string;
    code: string;
    status: ProjectStatus;
    start_date?: string;
    end_date?: string;
    created_at?: string;
    total_machines?: number;
    total_members?: number;
    members_preview?: ProjectMemberShort[];
}

export interface ProjectMemberShort {
    id: number;
    name: string;
    role: string;
}

export interface ProjectMember {
    id: number;
    project_id: number;
    user_id: number;
    role?: string;
    created_at?: string;
}

export interface Summary {
    project_id: string | number;
    project_name: string;
    total_machines: number;
    active_count: number;
    maintenance_count: number;
    broken_count: number;
    overdue_count: number;
    upcoming_count: number;
}

export interface GlobalSummary extends Omit<Summary, 'project_id' | 'project_name'> {
    id: string;
    name: string;
}

export interface User {
    id: number;
    username: string;
    name: string;
    role: string;
    department?: string;
    phone?: string;
    auth_id?: string;
    assigned_projects?: number[] | string;
    created_at?: string;
}

export interface Machine {
    id: string;
    code: string;
    name?: string;
    model?: string;
    status: MachineStatus;
    current_hours: number;
    current_km?: number;
    project_id?: number | null;
    project_name?: string;
    department?: string;
    department_id?: string;
    maintenance_status?: string;
    gio_con_lai?: number;
    category?: string;
    type?: string;
    description?: string;
    serial_number?: string;
    supplier?: string;
    chassis_number?: string;
    engine_number?: string;
    is_overdue?: boolean;
    last_maintenance_hours?: number;
    next_maintenance_hours?: number;
    last_log_date?: string | null;
    projects?: { id: number; name: string };
}

export interface DailyLog {
    id: string;
    machine_id: string;
    machine_code: string;
    date: string;
    hours_added: number;
    odo_hours_abs?: number;
    odo_km?: number;
    note?: string;
    created_at: string;
}

export interface MaintenanceStandard {
    id: string;
    machine_code: string;
    name: string;
    hours_interval: number;
    description?: string;
    notes?: string;
    created_at?: string;
}

export interface RepairTicket {
    id: string;
    ticket_number?: string;
    machine_id: string;
    machine_code?: string;
    request_date?: string;
    entry_time?: string;
    completion_time?: string;
    odo_hours: number;
    odo_km?: number;
    status: TicketStatus;
    type: MaintenanceType;
    operator_name?: string;
    repair_team?: string;
    description?: string;
    solution?: string;
    issue?: string;
    image_url?: string;
    signature_url?: string;
    signature_requester?: string;
    created_at?: string;
    machines?: Machine;
    items?: RepairTicketItem[];
}

export interface RepairTicketItem {
    id: string;
    ticket_id: string;
    item_order: number;
    request_content: string;
    technical_solution?: string;
    request_notes?: string;
    work_done?: string;
    acceptance_result?: string;
    acceptance_notes?: string;
}

export interface MaterialTicket {
    id: string;
    repair_ticket_id: string;
    ticket_code: string;
    created_at: string;
    material_ticket_items?: MaterialTicketItem[];
}

export interface MaterialTicketItem {
    id?: string;
    ticket_id?: string;
    material_name: string;
    material_code: string;
    unit: string;
    quantity_requested: number;
    quantity_issued: number;
    quantity_returned: number;
    quantity_recovered?: number;
    notes: string;
    created_at?: string;
}

// Alias for UI components
export type MaterialItem = MaterialTicketItem;

export interface WarehouseMaterial {
    id: string;
    code: string;
    oem_code?: string;
    name: string;
    unit: string;
    price?: number;
    current_stock?: number;
    stock?: number;
    min_stock?: number;
    daily_usage?: number;
    stock_vincons?: number;
    stock_vinalpha?: number;
    location_id?: number;
    location?: string;
    category?: string;
    compatible_models?: string[];
    project_id?: number | null;
    is_oem_standard?: boolean;
    inventory_locations?: {
        id?: number;
        code: string;
    };
    inventory?: {
        quantity: number;
        project_id: number;
    }[];
}
