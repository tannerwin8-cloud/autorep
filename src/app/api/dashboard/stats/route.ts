import { createClient } from '@/utils/supabase/server';
import { supabaseServer } from '@/lib/supabaseServer';
import { NextResponse } from 'next/server';

export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const projectId = searchParams.get('projectId');
        const projectIds = searchParams.get('projectIds');
        const today = new Date().toISOString().split('T')[0];

        // 1. Count unique machines reported today
        let reportedQuery = supabaseServer
            .from('daily_logs')
            .select('machine_id, machines!inner(project_id)')
            .eq('date', today);

        // 2. Count total active machines
        let totalQuery = supabaseServer
            .from('machines')
            .select('id', { count: 'exact', head: true })
            .neq('status', 'disposed');

        if (projectIds) {
            const idsArray = projectIds.split(',').map(id => parseInt(id)).filter(id => !isNaN(id))
            if (idsArray.length > 0) {
                reportedQuery = reportedQuery.in('machines.project_id', idsArray);
                totalQuery = totalQuery.in('project_id', idsArray);
            }
        } else if (projectId) {
            reportedQuery = reportedQuery.eq('machines.project_id', projectId);
            totalQuery = totalQuery.eq('project_id', projectId);
        }

        const [
            { data: reportedData },
            { count: totalCount }
        ] = await Promise.all([
            reportedQuery,
            totalQuery
        ]);

        const uniqueReportedIds = new Set(reportedData?.map(item => item.machine_id) || []);
        const reportedCount = uniqueReportedIds.size;
        const unreportedCount = (totalCount || 0) - reportedCount;

        return NextResponse.json({
            todayLogs: reportedCount,
            criticalIssues: unreportedCount > 0 ? unreportedCount : 0,
            totalMachines: totalCount || 0
        });

    } catch (error: any) {
        console.error('API Error (Dashboard Stats):', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
