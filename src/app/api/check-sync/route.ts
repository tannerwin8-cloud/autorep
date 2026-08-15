import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebaseAdmin';
import { supabaseServer } from '@/lib/supabaseServer';

export const dynamic = 'force-dynamic';

export async function GET() {
    try {
        const fbRepairs = await adminDb.collection('repair_tickets').get();
        const fbMaterialTickets = await adminDb.collection('material_tickets').get();

        const { data: sbRepairs } = await supabaseServer.from('repair_tickets').select('id');
        const { data: sbMaterialTickets } = await supabaseServer.from('material_tickets').select('id');

        return NextResponse.json({
            firebase: {
                repair_tickets: fbRepairs.size,
                material_tickets: fbMaterialTickets.size
            },
            supabase: {
                repair_tickets: sbRepairs?.length || 0,
                material_tickets: sbMaterialTickets?.length || 0
            }
        });
    } catch (e: any) {
        return NextResponse.json({ error: e.message });
    }
}
