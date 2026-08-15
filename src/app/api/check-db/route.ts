import { NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabaseServer';

export const dynamic = 'force-dynamic';

export async function GET() {
    try {
        const { count: repairCount, error: rErr } = await supabaseServer.from('repair_tickets').select('*', { count: 'exact', head: true });
        return NextResponse.json({
            supabase_records: repairCount
        });
    } catch (e: any) {
        return NextResponse.json({ error: e.message });
    }
}
