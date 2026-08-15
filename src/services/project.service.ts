/**
 * ProjectService — Supabase (projects table)
 * Dự án / Công trình được lưu trong Supabase.
 */
import { supabase } from '@/lib/supabaseClient'
import { Result, handleServiceError, createSuccess } from '@/lib/error-handling'

export interface Project {
    id: string | number
    name: string
    code?: string
    status?: string
    location?: string
    description?: string
    manager?: string
    start_date?: string
    end_date?: string
    created_at?: string
    updated_at?: string
    [key: string]: any
}

export class ProjectService {
    /** Lấy tất cả dự án */
    static async getAll(): Promise<Result<Project[]>> {
        try {
            const { data, error } = await supabase
                .from('projects')
                .select('*')
                .order('name', { ascending: true })
            if (error) throw error
            return createSuccess(data || [])
        } catch (error) {
            return handleServiceError(error)
        }
    }

    /** Lấy theo ID */
    static async getById(id: string | number): Promise<Result<Project>> {
        try {
            const { data, error } = await supabase
                .from('projects')
                .select('*')
                .eq('id', id)
                .single()
            if (error) throw error
            if (!data) throw new Error('Không tìm thấy dự án')
            return createSuccess(data)
        } catch (error) {
            return handleServiceError(error)
        }
    }

    /** Lấy tên dự án (cho dropdown) */
    static async getNames(): Promise<Result<string[]>> {
        try {
            const { data, error } = await supabase
                .from('projects')
                .select('name')
                .order('name', { ascending: true })
            if (error) throw error
            return createSuccess((data || []).map(p => p.name).filter(Boolean))
        } catch (error) {
            return handleServiceError(error)
        }
    }

    /** Tạo dự án mới */
    static async create(project: Omit<Project, 'id' | 'created_at' | 'updated_at'>): Promise<Result<Project>> {
        try {
            const { data, error } = await supabase
                .from('projects')
                .insert([{ ...project, created_at: new Date().toISOString() }])
                .select()
                .single()
            if (error) throw error
            return createSuccess(data)
        } catch (error) {
            return handleServiceError(error)
        }
    }

    /** Cập nhật dự án */
    static async update(id: string | number, updates: Partial<Project>): Promise<Result<Project>> {
        try {
            const { data, error } = await supabase
                .from('projects')
                .update({ ...updates, updated_at: new Date().toISOString() })
                .eq('id', id)
                .select()
                .single()
            if (error) throw error
            return createSuccess(data)
        } catch (error) {
            return handleServiceError(error)
        }
    }
}
