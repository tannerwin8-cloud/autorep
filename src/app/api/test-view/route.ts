import { NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabaseServer';

export const dynamic = 'force-dynamic';

export async function GET() {
    try {
        const { data: viewData, error: viewError, count: viewCount } = await supabaseServer
            .from('v_machines_full_stats')
            .select('*', { count: 'exact' })
            .range(0, 5);

        const { data: rawData, error: rawError, count: rawCount } = await supabaseServer
            .from('machines')
            .select('*', { count: 'exact' })
            .range(0, 5);
            
        return NextResponse.json({ 
            success: true, 
            view: {
                count: viewCount,
                error: viewError,
                sample: viewData
            },
            raw: {
                count: rawCount,
                error: rawError,
                sample: rawData
            }
        });
    } catch (e: any) {
        return NextResponse.json({ success: false, error: e.message });
    }
}
