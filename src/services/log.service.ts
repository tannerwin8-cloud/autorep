import { supabaseServer } from '@/lib/supabaseServer';
import { DailyLog } from '@/types';
import { Result, handleServiceError, createSuccess } from '@/lib/error-handling';

export class LogService {
    static async getRecent(limit = 10): Promise<Result<DailyLog[]>> {
        try {
            const { data, error } = await supabaseServer
                .from('daily_logs')
                .select('*')
                .order('created_at', { ascending: false })
                .limit(limit);
                
            if (error) throw error;
            return createSuccess(data as DailyLog[]);
        } catch (error) {
            return handleServiceError(error);
        }
    }

    static async getTodayStats(): Promise<Result<any[]>> {
        try {
            const todayStr = new Date().toLocaleDateString('en-CA');
            
            const { data: machinesData, error: machinesError } = await supabaseServer
                .from('machines')
                .select('project_id, code');
            
            const { data: logsData, error: logsError } = await supabaseServer
                .from('daily_logs')
                .select('machine_code')
                .eq('date', todayStr);
                
            if (machinesError) throw machinesError;
            if (logsError) throw logsError;
                
            const todayReportedCodes = new Set((logsData || []).map(doc => doc.machine_code));

            const projectStats = new Map<string, any>();
            (machinesData || []).forEach(m => {
                const pid = String(m.project_id || 'unknown');
                
                if (!projectStats.has(pid)) {
                    projectStats.set(pid, {
                        project_id: m.project_id,
                        total_machines: 0,
                        reported_count: 0,
                        unreported_count: 0
                    });
                }
                
                const stats = projectStats.get(pid);
                stats.total_machines++;
                if (todayReportedCodes.has(m.code)) stats.reported_count++;
                else stats.unreported_count++;
            });

            return createSuccess(Array.from(projectStats.values()));
        } catch (error) {
            return handleServiceError(error);
        }
    }

    static async getTodayReportedMachines(projectId?: string | number): Promise<Result<{ reported: any[], unreported: any[] }>> {
        try {
            const today = new Date().toLocaleDateString('en-CA');

            let query = supabaseServer.from('machines').select('*');
            if (projectId && projectId !== 'all') {
                const numericProjectId = isNaN(Number(projectId)) ? projectId : Number(projectId);
                query = query.eq('project_id', numericProjectId);
            }
            
            const { data: machinesData, error: machinesError } = await query;
            const { data: logsData, error: logsError } = await supabaseServer
                .from('daily_logs')
                .select('machine_code')
                .eq('date', today);

            if (machinesError) throw machinesError;
            if (logsError) throw logsError;

            const reportedCodes = new Set((logsData || []).map(doc => doc.machine_code));
            const machines = machinesData || [];

            return createSuccess({
                reported: machines.filter(m => reportedCodes.has(m.code)),
                unreported: machines.filter(m => !reportedCodes.has(m.code))
            });
        } catch (error) {
            return handleServiceError(error);
        }
    }
}
