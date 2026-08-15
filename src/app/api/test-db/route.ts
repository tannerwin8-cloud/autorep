import { NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabaseServer';

export async function GET() {
    try {
        const { count: ticketsCount, error: ticketError } = await supabaseServer.from('repair_tickets').select('*', { count: 'exact', head: true });
        const { count: materialsCount, error: matError } = await supabaseServer.from('material_tickets').select('*', { count: 'exact', head: true });
        const { count: machinesCount } = await supabaseServer.from('machines').select('*', { count: 'exact', head: true });
        
        return NextResponse.json({ 
            success: true, 
            repair_tickets: ticketsCount, 
            material_tickets: materialsCount,
            machines: machinesCount,
            errors: { ticketError, matError }
        });
    } catch (e: any) {
        return NextResponse.json({ success: false, error: e.message });
    }
}
