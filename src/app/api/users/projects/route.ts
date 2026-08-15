import { NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabaseServer';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
    try {
        // Since we migrated login, we will just return all active projects from Supabase
        // to ensure the dropdown works for logged-in users.
        const { data, error } = await supabaseServer
            .from('projects')
            .select('id, name, code, status')
            .eq('status', 'active')
            .order('name');

        if (error) throw error;

        return NextResponse.json(data || []);
    } catch (error: any) {
        console.error('API Error (User Projects):', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
