import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

// Validate environment variables
if (!process.env.NEXT_PUBLIC_SUPABASE_URL) {
    console.error('❌ Missing NEXT_PUBLIC_SUPABASE_URL');
}
if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    console.error('❌ Missing SUPABASE_SERVICE_ROLE_KEY');
}

// Dùng Service Role Key để bypass RLS và limit
// Fallback to anon key if service role key is missing (for development)
const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function GET() {
    try {
        let allMachines: any[] = [];
        // 1. Get total count first
        const { count, error: countError } = await supabase
            .from('machines')
            .select('id', { count: 'exact', head: true });

        if (countError) {
            return NextResponse.json({ error: countError.message }, { status: 500 });
        }

        const totalItems = count || 0;

        if (totalItems === 0) {
            return NextResponse.json({ success: true, total: 0, data: [] });
        }

        // 2. Fetch data in parallel batches
        const batchSize = 1000;
        const totalPages = Math.ceil(totalItems / batchSize);
        const promises = [];

        for (let page = 0; page < totalPages; page++) {
            const start = page * batchSize;
            const end = start + batchSize - 1;

            const promise = supabase
                .from('machines')
                .select('id, code, name, project_id, project_name, updated_at, created_at')
                .order('code')
                .range(start, end);

            promises.push(promise);
        }

        const results = await Promise.all(promises);

        // 3. Combine results
        for (const res of results) {
            if (res.error) {
                return NextResponse.json({ error: res.error.message }, { status: 500 });
            }
            if (res.data) {
                allMachines = [...allMachines, ...res.data];
            }
        }

        console.log(`📊 API fetched total: ${allMachines.length} machines`);

        return NextResponse.json({
            success: true,
            total: allMachines.length,
            data: allMachines
        });

    } catch (error: any) {
        console.error('❌ API /machines/all error:', error);
        console.error('Error stack:', error.stack);
        return NextResponse.json({
            success: false,
            error: error.message || 'Unknown error',
            details: process.env.NODE_ENV === 'development' ? error.stack : undefined
        }, { status: 500 });
    }
}
