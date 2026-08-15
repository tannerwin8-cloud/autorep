import { supabaseServer } from '@/lib/supabaseServer';
import { Result, handleServiceError, createSuccess } from '@/lib/error-handling';

export class DashboardService {
    static async getCombinedData(projectId?: string | number) {
        try {
            const todayStr = new Date().toLocaleDateString('en-CA');

            // 1. Fetch from Supabase (bypassing 1000 limit for machines)
            let machinesData: any[] = [];
            let fromIdx = 0;
            const limit = 1000;
            let hasMore = true;
            
            while (hasMore) {
                const { data, error } = await supabaseServer
                    .from('machines')
                    .select('id, code, project_id, status, maintenance_status, gio_con_lai')
                    .range(fromIdx, fromIdx + limit - 1);
                    
                if (error) throw error;
                if (!data || data.length === 0) {
                    hasMore = false;
                } else {
                    machinesData = [...machinesData, ...data];
                    if (data.length < limit) {
                        hasMore = false;
                    } else {
                        fromIdx += limit;
                    }
                }
            }
                
            const { data: projectsData, error: projectsError } = await supabaseServer
                .from('projects')
                .select('id, name');
                
            const { data: logsData, error: logsError } = await supabaseServer
                .from('daily_logs')
                .select('machine_code')
                .eq('date', todayStr);

            if (projectsError) throw projectsError;
            if (logsError) throw logsError;

            const reportedCodes = new Set((logsData || []).map(doc => doc.machine_code));
            const projects = projectsData || [];
            const machines = machinesData || [];

            const computedData = this.computeStats(machines, projects, reportedCodes, todayStr);

            return createSuccess(computedData);
        } catch (error) {
            return handleServiceError(error);
        }
    }

    private static computeStats(machines: any[], projects: any[], reportedCodes: Set<string>, todayStr: string) {
        const projectStats = new Map();
        projects.forEach(p => {
            projectStats.set(String(p.id), {
                project_id: p.id,
                project_name: p.name,
                total_machines: 0,
                active_count: 0,
                maintenance_count: 0,
                broken_count: 0,
                overdue_count: 0,
                upcoming_count: 0,
                reported_count: 0,
                unreported_count: 0
            });
        });

        const reportedMachines: any[] = [];
        const unreportedMachines: any[] = [];

        machines.forEach(m => {
            const pid = String(m.project_id);
            const isReported = reportedCodes.has(m.code);
            if (isReported) reportedMachines.push(m);
            else unreportedMachines.push(m);

            if (projectStats.has(pid)) {
                const stats = projectStats.get(pid);
                stats.total_machines++;
                if (m.status === 'active') stats.active_count++;
                else if (m.status === 'maintenance') stats.maintenance_count++;
                else if (m.status === 'broken') stats.broken_count++;
                if (isReported) stats.reported_count++;
                else stats.unreported_count++;
                const remaining = m.gio_con_lai ?? 9999;
                if (m.maintenance_status === 'QUÁ HẠN' || remaining <= 0) stats.overdue_count++;
                else if (m.maintenance_status === 'SẮP ĐẾN HẠN' || (remaining > 0 && remaining <= 50)) stats.upcoming_count++;
            }
        });

        const globalSummary = {
            id: 'global',
            name: 'Tất cả dự án',
            total_machines: machines.length,
            active_count: Array.from(projectStats.values()).reduce((sum, p) => sum + p.active_count, 0),
            maintenance_count: Array.from(projectStats.values()).reduce((sum, p) => sum + p.maintenance_count, 0),
            broken_count: Array.from(projectStats.values()).reduce((sum, p) => sum + p.broken_count, 0),
            overdue_count: Array.from(projectStats.values()).reduce((sum, p) => sum + p.overdue_count, 0),
            upcoming_count: Array.from(projectStats.values()).reduce((sum, p) => sum + p.upcoming_count, 0),
            reported_count: reportedMachines.length,
            unreported_count: unreportedMachines.length
        };

        return {
            date: todayStr,
            global_summary: globalSummary,
            projects: Array.from(projectStats.values()),
            reported_list: reportedMachines,
            unreported_list: unreportedMachines,
            raw_projects: projects
        };
    }
}
