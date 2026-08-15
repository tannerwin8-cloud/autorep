import { NextRequest, NextResponse } from 'next/server'
import { supabaseServer } from '@/lib/supabaseServer'

// GET /api/web-library/list?page=1&limit=20&category=X&tag=Y&domain=Z
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '20')
    const category = searchParams.get('category')
    const tag = searchParams.get('tag')
    const domain = searchParams.get('domain')
    const sortBy = searchParams.get('sort') || 'created_at'

    const offset = (page - 1) * limit

    let query = supabaseServer
      .from('web_bookmarks')
      .select('*', { count: 'exact' })
      .order(sortBy, { ascending: false })
      .range(offset, offset + limit - 1)

    if (category && category !== 'Tất cả') {
      query = query.eq('category', category)
    }
    if (tag) {
      query = query.contains('tags', [tag])
    }
    if (domain) {
      query = query.eq('domain', domain)
    }

    const { data, error, count } = await query

    if (error) {
      console.error('List bookmarks error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      bookmarks: data || [],
      total: count || 0,
      page,
      limit,
      totalPages: Math.ceil((count || 0) / limit),
    })
  } catch (err: any) {
    console.error('List error:', err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
