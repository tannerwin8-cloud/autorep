export interface Machine {
    id: string
    code: string
    name?: string
    status: string
    current_hours: number
    project_name?: string
    project_id?: string
    model?: string
    department?: string
    department_id?: string
    description?: string
    maintenance_interval?: number
    maintenance_status?: string
    last_maintenance_hours?: number
    odo_gio_thuc_hien_bd?: number
    next_maintenance_hours?: number
    odo_gio_bd_ke_tiep?: number
    gio_con_lai?: number
}

export interface SummaryStats {
    total: number
    overdue: number
    maintenance: number
    active: number
}

export interface DepartmentDescription {
    id?: string
    code: string
    name: string
}

export interface MaintenanceStandard {
    machine_code: string
    interval_hours: number
}

export interface DataAnomaly {
    machine_code: string
    type: 'error' | 'warning'
    message: string
    date: string
    value: number
}
