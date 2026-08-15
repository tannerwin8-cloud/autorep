import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function GET() {
    try {
        // Lấy dự án
        const { data: projects, error: projectsError } = await supabase
            .from('projects')
            .select('id, name, code')
            .order('name');

        // Lấy xe
        const { data: machines, error: machinesError } = await supabase
            .from('machines')
            .select('id, code, name, project_id, project_name')
            .order('code')
            .limit(20);

        if (projectsError || machinesError) {
            return NextResponse.json({
                error: projectsError?.message || machinesError?.message
            }, { status: 500 });
        }

        // Tính số xe cho mỗi dự án
        const projectStats = projects?.map(project => {
            const machinesInProject = machines?.filter(m =>
                m.project_id === project.id ||
                m.project_name === project.name
            ) || [];

            return {
                project_id: project.id,
                project_name: project.name,
                project_code: project.code,
                vehicle_count: machinesInProject.length,
                vehicles: machinesInProject.map(m => ({
                    code: m.code,
                    name: m.name,
                    project_id: m.project_id,
                    project_name: m.project_name
                }))
            };
        });

        return NextResponse.json({
            projects: projects?.length || 0,
            machines_total: machines?.length || 0,
            project_stats: projectStats,
            sample_machines: machines?.slice(0, 5)
        });

    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
