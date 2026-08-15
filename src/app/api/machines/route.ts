import { NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabaseServer';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);

        // Parse query params
        const limit = parseInt(searchParams.get('limit') || '1000');
        const status = searchParams.get('status') || undefined;
        const search = searchParams.get('search') || undefined;
        const project = searchParams.get('project') || undefined;

        let query = supabaseServer
            .from('machines')
            .select('*')
            .order('code', { ascending: true })
            .limit(limit);

        if (project && project !== 'all') {
            query = query.eq('project_name', project);
        }

        if (status && status !== 'all') {
            query = query.eq('status', status);
        }


        if (search) {
            query = query.or(`code.ilike.%${search}%,name.ilike.%${search}%`);
        }

        const { data, error } = await query;

        if (error) throw error;

        return NextResponse.json({ success: true, data });

    } catch (error: any) {
        console.error("API Error (Supabase machines):", error);
        return NextResponse.json(
            { error: error.message || 'Internal Server Error' },
            { status: 500 }
        );
    }
}

