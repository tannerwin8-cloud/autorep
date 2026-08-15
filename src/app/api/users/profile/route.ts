import { createClient } from '@/utils/supabase/server';
import { supabaseServer } from '@/lib/supabaseServer';
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';

export async function GET() {
    try {
        const cookieStore = await cookies()
        const username = cookieStore.get('vincons_username')?.value

        if (!username) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        // Get DB user profile
        const { data: dbUser, error: dbError } = await supabaseServer
            .from('users')
            .select(`
        id, 
        username, 
        name, 
        role, 
        department,
        project_members (
          project_id,
          projects (
            id,
            name,
            code
          )
        )
      `)
            .eq('username', username)
            .single();

        if (dbError) throw dbError;

        return NextResponse.json(dbUser);
    } catch (error: any) {
        console.error('API Error (Profile):', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
