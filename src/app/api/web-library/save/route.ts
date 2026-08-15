import { NextRequest, NextResponse } from 'next/server'
import { supabaseServer } from '@/lib/supabaseServer'

// Crawl metadata từ URL
async function fetchWebMetadata(url: string) {
  try {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 10000)

    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; VinconsBot/1.0)',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      },
    })
    clearTimeout(timeoutId)

    const html = await res.text()

    // Parse HTML metadata
    const getMetaContent = (property: string): string => {
      const match =
        html.match(new RegExp(`<meta[^>]+property=["']${property}["'][^>]+content=["']([^"']+)["']`, 'i')) ||
        html.match(new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+property=["']${property}["']`, 'i'))
      return match?.[1] || ''
    }

    const getMetaName = (name: string): string => {
      const match =
        html.match(new RegExp(`<meta[^>]+name=["']${name}["'][^>]+content=["']([^"']+)["']`, 'i')) ||
        html.match(new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+name=["']${name}["']`, 'i'))
      return match?.[1] || ''
    }

    // Title
    const ogTitle = getMetaContent('og:title')
    const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i)
    const title = ogTitle || titleMatch?.[1]?.trim() || ''

    // Description
    const ogDescription = getMetaContent('og:description')
    const metaDescription = getMetaName('description')
    const description = ogDescription || metaDescription || ''

    // Image (og:image)
    const ogImage = getMetaContent('og:image')

    // Domain
    const urlObj = new URL(url)
    const domain = urlObj.hostname.replace('www.', '')

    // Favicon
    const faviconMatch =
      html.match(/<link[^>]+rel=["'][^"']*icon[^"']*["'][^>]+href=["']([^"']+)["']/i) ||
      html.match(/<link[^>]+href=["']([^"']+)["'][^>]+rel=["'][^"']*icon[^"']*["']/i)
    let favicon = faviconMatch?.[1] || `/favicon.ico`
    if (favicon && !favicon.startsWith('http')) {
      favicon = favicon.startsWith('//')
        ? `https:${favicon}`
        : `${urlObj.protocol}//${urlObj.host}${favicon.startsWith('/') ? '' : '/'}${favicon}`
    }

    // Fallback favicon via Google
    const googleFavicon = `https://www.google.com/s2/favicons?domain=${domain}&sz=64`

    return {
      title: title.slice(0, 200),
      description: description.slice(0, 500),
      og_image: ogImage || null,
      favicon_url: googleFavicon,
      domain,
    }
  } catch (err) {
    // Nếu crawl thất bại, trả về thông tin cơ bản từ URL
    try {
      const urlObj = new URL(url)
      const domain = urlObj.hostname.replace('www.', '')
      return {
        title: domain,
        description: '',
        og_image: null,
        favicon_url: `https://www.google.com/s2/favicons?domain=${domain}&sz=64`,
        domain,
      }
    } catch {
      return { title: url, description: '', og_image: null, favicon_url: null, domain: '' }
    }
  }
}

// POST /api/web-library/save
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { url, title: customTitle, description: customDesc, tags = [], category = 'Chung', created_by, created_by_name } = body

    if (!url) {
      return NextResponse.json({ error: 'URL là bắt buộc' }, { status: 400 })
    }

    // Validate URL
    try {
      new URL(url)
    } catch {
      return NextResponse.json({ error: 'URL không hợp lệ' }, { status: 400 })
    }

    // Kiểm tra URL đã tồn tại chưa
    const { data: existing } = await supabaseServer
      .from('web_bookmarks')
      .select('id, title')
      .eq('url', url)
      .single()

    if (existing) {
      return NextResponse.json(
        { error: 'URL này đã được lưu rồi', existing },
        { status: 409 }
      )
    }

    // Crawl metadata
    const meta = await fetchWebMetadata(url)

    // Lưu vào Supabase
    const { data, error } = await supabaseServer
      .from('web_bookmarks')
      .insert({
        url,
        title: customTitle || meta.title || url,
        description: customDesc || meta.description || null,
        tags: tags.filter(Boolean),
        category,
        favicon_url: meta.favicon_url,
        og_image: meta.og_image,
        domain: meta.domain,
        created_by: created_by || null,
        created_by_name: created_by_name || 'Vincons User',
      })
      .select()
      .single()

    if (error) {
      console.error('Supabase insert error:', error)
      return NextResponse.json({ error: 'Không thể lưu bookmark', details: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, bookmark: data })
  } catch (err: any) {
    console.error('Save bookmark error:', err)
    return NextResponse.json({ error: 'Lỗi server', details: err.message }, { status: 500 })
  }
}

// GET /api/web-library/save?url=... (preview metadata trước khi lưu)
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const url = searchParams.get('url')

  if (!url) {
    return NextResponse.json({ error: 'Thiếu URL' }, { status: 400 })
  }

  try {
    new URL(url)
  } catch {
    return NextResponse.json({ error: 'URL không hợp lệ' }, { status: 400 })
  }

  const meta = await fetchWebMetadata(url)
  return NextResponse.json({ success: true, meta })
}
