import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabaseAdmin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url)
        const page = parseInt(searchParams.get('page') || '1')
        const limit = parseInt(searchParams.get('limit') || '20')
        const category = searchParams.get('category') || ''
        const brand = searchParams.get('brand') || ''
        const fileType = searchParams.get('fileType') || ''
        const offset = (page - 1) * limit

        let query = supabaseAdmin
            .from('drive_documents')
            .select('*', { count: 'exact' })
            .order('created_at', { ascending: false })
            .range(offset, offset + limit - 1)

        if (category) query = query.eq('category', category)
        if (brand) query = query.eq('brand', brand)
        if (fileType) query = query.eq('file_type', fileType)

        const { data, error, count } = await query
        if (error) throw error

        // Build suggestions
        const { data: catData } = await supabaseAdmin
            .from('drive_documents')
            .select('category')
            .order('category')

        const { data: brandData } = await supabaseAdmin
            .from('drive_documents')
            .select('brand')
            .order('brand')

        const { data: typeData } = await supabaseAdmin
            .from('drive_documents')
            .select('file_type')
            .order('file_type')

        const categories = [...new Set((catData || []).map(r => r.category).filter(Boolean))]
        const brands = [...new Set((brandData || []).map(r => r.brand).filter(Boolean))]
        const fileTypes = [...new Set((typeData || []).map(r => r.file_type).filter(Boolean))]

        return NextResponse.json({
            success: true,
            documents: data || [],
            total: count || 0,
            totalPages: Math.ceil((count || 0) / limit),
            page,
            suggestions: { categories, brands, fileTypes },
        })
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 })
    }
}
