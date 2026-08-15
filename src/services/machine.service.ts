/**
 * MachineService — Supabase (machines table)
 * Tài sản / Thiết bị được lưu trong Supabase.
 */
import { supabase } from '@/lib/supabaseClient'
import { Result, handleServiceError, createSuccess } from '@/lib/error-handling'

export interface Machine {
    id: string
    code: string
    name?: string
    model?: string
    category?: string
    type?: string
    status?: string
    project_name?: string
    project_id?: string | number
    department_id?: string | null
    department?: string
    description?: string
    current_hours?: number
    current_km?: number
    maintenance_interval?: number
    next_maintenance_hours?: number
    maintenance_status?: string
    gio_con_lai?: number
    odo_gio_bd_ke_tiep?: number
    serial_number?: string
    chassis_number?: string
    engine_number?: string
    supplier?: string
    manufacturer?: string
    owner?: string
    created_at?: string
    updated_at?: string
    [key: string]: any
}

export class MachineService {
    /** Lấy tất cả tài sản */
    static async getAll(): Promise<Result<Machine[]>> {
        try {
            const { data, error } = await supabase
                .from('machines')
                .select('*')
                .order('code', { ascending: true })
            if (error) throw error
            return createSuccess(data || [])
        } catch (error) {
            return handleServiceError(error)
        }
    }

    /** Lấy theo mã tài sản */
    static async getByCode(code: string): Promise<Result<Machine>> {
        try {
            const { data, error } = await supabase
                .from('machines')
                .select('*')
                .ilike('code', code.trim())
                .single()
            if (error) throw error
            if (!data) throw new Error('Không tìm thấy tài sản')
            return createSuccess(data)
        } catch (error) {
            return handleServiceError(error)
        }
    }

    /** Lấy theo ID */
    static async getById(id: string): Promise<Result<Machine>> {
        try {
            const { data, error } = await supabase
                .from('machines')
                .select('*')
                .eq('id', id)
                .single()
            if (error) throw error
            if (!data) throw new Error('Không tìm thấy tài sản')
            return createSuccess(data)
        } catch (error) {
            return handleServiceError(error)
        }
    }

    /** Lấy theo dự án */
    static async getByProject(projectName: string): Promise<Result<Machine[]>> {
        try {
            const { data, error } = await supabase
                .from('machines')
                .select('*')
                .eq('project_name', projectName)
                .order('code', { ascending: true })
            if (error) throw error
            return createSuccess(data || [])
        } catch (error) {
            return handleServiceError(error)
        }
    }

    /** Tổng hợp theo dự án */
    static async getSummaries(): Promise<Result<any[]>> {
        try {
            const { data: machines, error } = await supabase
                .from('machines')
                .select('project_name, status, maintenance_status, gio_con_lai')
            if (error) throw error

            const map = new Map<string, any>()
            ;(machines || []).forEach(m => {
                const key = m.project_name || 'Chưa phân loại'
                if (!map.has(key)) {
                    map.set(key, {
                        project_name: key,
                        total_machines: 0,
                        active_count: 0,
                        maintenance_count: 0,
                        broken_count: 0,
                        overdue_count: 0,
                        upcoming_count: 0
                    })
                }
                const s = map.get(key)
                s.total_machines++
                if (m.status === 'active') s.active_count++
                else if (m.status === 'maintenance') s.maintenance_count++
                else if (m.status === 'broken') s.broken_count++
                const rem = m.gio_con_lai ?? 9999
                if (m.maintenance_status === 'QUÁ HẠN' || rem <= 0) s.overdue_count++
                else if (m.maintenance_status === 'SẮP ĐẾN HẠN' || (rem > 0 && rem <= 50)) s.upcoming_count++
            })
            return createSuccess(Array.from(map.values()))
        } catch (error) {
            return handleServiceError(error)
        }
    }

    /** Thống kê tổng thể */
    static async getGlobalSummary(): Promise<Result<any>> {
        try {
            const { data, error } = await supabase
                .from('machines')
                .select('status, maintenance_status, gio_con_lai')
            if (error) throw error

            const stats = {
                id: 'global', name: 'Tất cả dự án',
                total_machines: 0, active_count: 0,
                maintenance_count: 0, broken_count: 0,
                overdue_count: 0, upcoming_count: 0
            }
            ;(data || []).forEach(m => {
                stats.total_machines++
                if (m.status === 'active') stats.active_count++
                else if (m.status === 'maintenance') stats.maintenance_count++
                else if (m.status === 'broken') stats.broken_count++
                const rem = m.gio_con_lai ?? 9999
                if (m.maintenance_status === 'QUÁ HẠN' || rem <= 0) stats.overdue_count++
                else if (m.maintenance_status === 'SẮP ĐẾN HẠN' || (rem > 0 && rem <= 50)) stats.upcoming_count++
            })
            return createSuccess(stats)
        } catch (error) {
            return handleServiceError(error)
        }
    }

    /** Tạo mới tài sản */
    static async create(machine: Omit<Machine, 'id' | 'created_at' | 'updated_at'>): Promise<Result<Machine>> {
        try {
            const payload = {
                ...machine,
                department_id: machine.department_id || null, // tránh lỗi UUID rỗng
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
            }
            const { data, error } = await supabase
                .from('machines')
                .insert([payload])
                .select()
                .single()
            if (error) throw error
            return createSuccess(data)
        } catch (error) {
            return handleServiceError(error)
        }
    }

    /** Cập nhật tài sản */
    static async update(id: string, updates: Partial<Machine>): Promise<Result<Machine>> {
        try {
            const payload = {
                ...updates,
                department_id: updates.department_id !== undefined ? (updates.department_id || null) : undefined,
                updated_at: new Date().toISOString()
            }
            const { data, error } = await supabase
                .from('machines')
                .update(payload)
                .eq('id', id)
                .select()
                .single()
            if (error) throw error
            return createSuccess(data)
        } catch (error) {
            return handleServiceError(error)
        }
    }

    /** Xóa tài sản */
    static async delete(id: string): Promise<Result<boolean>> {
        try {
            const { error } = await supabase.from('machines').delete().eq('id', id)
            if (error) throw error
            return createSuccess(true)
        } catch (error) {
            return handleServiceError(error)
        }
    }
}
