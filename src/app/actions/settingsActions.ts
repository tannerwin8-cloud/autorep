"use server";

import { supabaseServer } from "@/lib/supabaseServer";
import { requireRole } from "./authActions";

/**
 * Lấy toàn bộ cấu hình báo cáo từ Supabase
 */
export async function getAllReportConfigsAction() {
    try {
        const { data: snapshot, error } = await supabaseServer
            .from("report_settings")
            .select("*")
            .like("key", "report_config_%");

        if (error) throw error;

        const configs = (snapshot || []).map(doc => {
            return {
                ...(doc.value as any),
                project_key: doc.key.replace('report_config_', '')
            };
        });

        return { success: true, data: configs };
    } catch (error: any) {
        console.error("Action error fetching all report configs:", error);
        return { success: false, error: error.message };
    }
}

/**
 * Lưu cấu hình báo cáo vào Supabase
 */
export async function saveReportConfigAction(config: any) {
    try {
        await requireRole(['super_admin', 'admin', 'admin_tong']); // Guard
        const key = `report_config_${config.project_key || config.project_code || 'default'}`;

        const { data: querySnapshot } = await supabaseServer
            .from("report_settings")
            .select("*")
            .eq("key", key)
            .limit(1);

        const data = {
            key,
            value: config,
            updated_at: new Date().toISOString()
        };

        if (!querySnapshot || querySnapshot.length === 0) {
            const { error } = await supabaseServer.from("report_settings").insert(data);
            if (error) throw error;
        } else {
            const { error } = await supabaseServer.from("report_settings").update(data).eq("key", key);
            if (error) throw error;
        }

        return { success: true };
    } catch (error: any) {
        console.error("Action error saving report config:", error);
        return { success: false, error: error.message };
    }
}

/**
 * Xoá cấu hình báo cáo khỏi Supabase
 */
export async function deleteReportConfigAction(projectKey: string) {
    try {
        await requireRole(['super_admin']); // Guard
        const key = `report_config_${projectKey}`;
        const { error } = await supabaseServer
            .from("report_settings")
            .delete()
            .eq("key", key);

        if (error) throw error;

        return { success: true };
    } catch (error: any) {
        console.error("Action error deleting report config:", error);
        return { success: false, error: error.message };
    }
}

/**
 * Lấy danh sách dự án (bỏ qua RLS để hiển thị cho dropdown)
 */
export async function getProjectsAction() {
    try {
        const { data, error } = await supabaseServer
            .from("projects")
            .select("id, name, parent_id")
            .order("name", { ascending: true });

        if (error) {
            // Fallback if parent_id column does not exist yet
            const { data: fallback, error: err2 } = await supabaseServer
                .from("projects")
                .select("id, name")
                .order("name", { ascending: true });
            
            if (err2) throw err2;
            return { success: true, data: fallback };
        }
        return { success: true, data };
    } catch (error: any) {
        console.error("Action error getting projects:", error);
        return { success: false, error: error.message };
    }
}
