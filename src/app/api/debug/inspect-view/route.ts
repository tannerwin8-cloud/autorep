import { NextRequest, NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabaseServer';

export async function GET(req: NextRequest) {
    try {
        const { data: machines, error } = await supabaseServer
            .from('v_machines_full_stats')
            .select('*')
            .in('code', ['SA0016', 'SA0021', 'SA0030', 'SA0037']);

        if (error) {
            return NextResponse.json({ success: false, error: error.message });
        }

        return NextResponse.json({ success: true, data: machines });
    } catch (e: any) {
        return NextResponse.json({ success: false, error: e.message });
    }
}
