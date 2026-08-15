import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabaseAdmin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url)
        const q = searchParams.get('q') || ''
        const category = searchParams.get('category') || ''
        const brand = searchParams.get('brand') || ''
        const fileType = searchParams.get('fileType') || ''
        const tag = searchParams.get('tag') || ''
        const page = parseInt(searchParams.get('page') || '1')
        const limit = parseInt(searchParams.get('limit') || '20')
        const offset = (page - 1) * limit

        if (!q && !category && !brand && !fileType && !tag) {
            return NextResponse.json({ success: true, documents: [], total: 0, totalPages: 0 })
        }

        let query = supabaseAdmin
            .from('drive_documents')
            .select('*', { count: 'exact' })
            .order('created_at', { ascending: false })
            .range(offset, offset + limit - 1)

        if (q) {
            // Full-text search with fallback
            const { data: ftData, error: ftError, count: ftCount } = await supabaseAdmin
                .from('drive_documents')
                .select('*', { count: 'exact' })
                .textSearch('search_vector', q.trim(), { type: 'plain', config: 'simple' })
                .order('created_at', { ascending: false })
                .range(offset, offset + limit - 1)

            if (!ftError && (ftData?.length ?? 0) > 0) {
                return NextResponse.json({
                    success: true,
                    documents: ftData || [],
                    total: ftCount || 0,
                    totalPages: Math.ceil((ftCount || 0) / limit),
                    page,
                })
            }

            // Fallback: ILIKE
            query = query.or(
                `title.ilike.%${q}%,description.ilike.%${q}%,category.ilike.%${q}%,brand.ilike.%${q}%`
            )
        }

        if (category) query = query.eq('category', category)
        if (brand) query = query.eq('brand', brand)
        if (fileType) query = query.eq('file_type', fileType)
        if (tag) query = query.contains('tags', [tag])

        const { data, error, count } = await query
        if (error) throw error

        return NextResponse.json({
            success: true,
            documents: data || [],
            total: count || 0,
            totalPages: Math.ceil((count || 0) / limit),
            page,
        })
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 })
    }
}
