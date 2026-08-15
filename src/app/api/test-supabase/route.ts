import { NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabaseServer';

export const dynamic = 'force-dynamic';

export async function GET() {
    try {
        const { data, error } = await supabaseServer.from('report_signers').select('*').limit(1);
        if (error) return NextResponse.json({ error });
        return NextResponse.json({ count: data.length, data });
    } catch (e: any) {
        return NextResponse.json({ error: e.message });
    }
}
