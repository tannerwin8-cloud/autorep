import { NextRequest, NextResponse } from 'next/server'
import { supabaseServer } from '@/lib/supabaseServer'

// GET /api/web-library/search?q=keyword&category=X&tag=Y
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const q = searchParams.get('q')?.trim() || ''
    const category = searchParams.get('category')
    const tag = searchParams.get('tag')
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '20')
    const offset = (page - 1) * limit

    if (!q && !category && !tag) {
      return NextResponse.json({ success: true, bookmarks: [], total: 0 })
    }

    let query = supabaseServer
      .from('web_bookmarks')
      .select('*', { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1)

    // Full-text search
    if (q) {
      query = query.textSearch('search_vector', q, {
        type: 'websearch',
        config: 'simple',
      })
    }

    // Category filter
    if (category && category !== 'Tất cả') {
      query = query.eq('category', category)
    }

    // Tag filter
    if (tag) {
      query = query.contains('tags', [tag])
    }

    const { data, error, count } = await query

    if (error) {
      // Fallback: nếu full-text search lỗi, dùng ILIKE
      console.warn('Full-text search failed, falling back to ILIKE:', error)

      let fallbackQuery = supabaseServer
        .from('web_bookmarks')
        .select('*', { count: 'exact' })
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1)

      if (q) {
        fallbackQuery = fallbackQuery.or(
          `title.ilike.%${q}%,description.ilike.%${q}%,url.ilike.%${q}%,domain.ilike.%${q}%`
        )
      }
      if (category && category !== 'Tất cả') {
        fallbackQuery = fallbackQuery.eq('category', category)
      }
      if (tag) {
        fallbackQuery = fallbackQuery.contains('tags', [tag])
      }

      const { data: fallbackData, error: fallbackError, count: fallbackCount } = await fallbackQuery

      if (fallbackError) {
        return NextResponse.json({ error: fallbackError.message }, { status: 500 })
      }

      return NextResponse.json({
        success: true,
        bookmarks: fallbackData || [],
        total: fallbackCount || 0,
        page,
        limit,
        totalPages: Math.ceil((fallbackCount || 0) / limit),
      })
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
    console.error('Search error:', err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

// GET /api/web-library/search/suggestions - Lấy tags, categories, domains phổ biến
export async function POST(request: NextRequest) {
  try {
    // Lấy tất cả categories
    const { data: catData } = await supabaseServer
      .from('web_bookmarks')
      .select('category')
      .not('category', 'is', null)

    const categories = [...new Set((catData || []).map((r: any) => r.category).filter(Boolean))]

    // Lấy tất cả tags (flatten mảng)
    const { data: tagData } = await supabaseServer
      .from('web_bookmarks')
      .select('tags')

    const allTags = (tagData || []).flatMap((r: any) => r.tags || [])
    const tagCounts: Record<string, number> = {}
    allTags.forEach((t: string) => { tagCounts[t] = (tagCounts[t] || 0) + 1 })
    const tags = Object.entries(tagCounts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 30)
      .map(([tag, count]) => ({ tag, count }))

    // Lấy top domains
    const { data: domainData } = await supabaseServer
      .from('web_bookmarks')
      .select('domain')
      .not('domain', 'is', null)

    const domainCounts: Record<string, number> = {}
    ;(domainData || []).forEach((r: any) => {
      if (r.domain) domainCounts[r.domain] = (domainCounts[r.domain] || 0) + 1
    })
    const domains = Object.entries(domainCounts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 20)
      .map(([domain, count]) => ({ domain, count }))

    return NextResponse.json({ success: true, categories, tags, domains })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
