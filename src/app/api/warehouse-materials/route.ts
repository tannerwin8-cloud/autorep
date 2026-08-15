import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/utils/supabase/server'

export async function GET(request: NextRequest) {
    const { searchParams } = new URL(request.url)
    const q = searchParams.get('q') || ''

    try {
        const supabase = await createClient()

        let query = supabase
            .from('warehouse_materials')
            .select('*')
            .order('name', { ascending: true })
            .limit(30)

        if (q.trim()) {
            query = query.or(`name.ilike.%${q.trim()}%,code.ilike.%${q.trim()}%`)
        }

        const { data, error } = await query

        if (error) {
            console.error('Error fetching warehouse materials:', error)
            return NextResponse.json({ error: error.message }, { status: 500 })
        }

        return NextResponse.json({ success: true, data: data || [] })
    } catch (error) {
        console.error('Warehouse Materials API Error:', error)
        return NextResponse.json(
            { error: 'Internal server error' },
            { status: 500 }
        )
    }
}
