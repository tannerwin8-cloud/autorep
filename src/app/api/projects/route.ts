import { NextRequest, NextResponse } from 'next/server'
import { supabaseServer } from '@/lib/supabaseServer'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url)
        const parentOnly = searchParams.get('parentOnly') === 'true'
        const parentId = searchParams.get('parentId')

        let query = supabaseServer
            .from('projects')
            .select('*')
            .order('id', { ascending: false })

        if (parentOnly) {
            query = query.is('parent_id', null)
        } else if (parentId) {
            query = query.eq('parent_id', parseInt(parentId))
        }

        const { data, error } = await query
        if (error) {
            // parent_id column may not exist yet — fall back to simple query
            const { data: fallback, error: err2 } = await supabaseServer
                .from('projects')
                .select('*')
                .order('id', { ascending: false })
            if (err2) throw err2
            return NextResponse.json({ success: true, data: fallback || [] })
        }

        // Try to fetch parent info separately and merge
        let enriched = data || []
        try {
            const parentIds = [...new Set(data?.filter((p: any) => p.parent_id).map((p: any) => p.parent_id))] as number[]
            if (parentIds.length > 0) {
                const { data: parents } = await supabaseServer
                    .from('projects')
                    .select('id, name, code')
                    .in('id', parentIds)
                if (parents) {
                    const parentMap = Object.fromEntries(parents.map((p: any) => [p.id, p]))
                    enriched = data!.map((p: any) => ({
                        ...p,
                        parent: p.parent_id ? parentMap[p.parent_id] || null : null
                    }))
                }
            }
        } catch (_) {
            // ignore enrichment error, return plain data
        }

        return NextResponse.json({ success: true, data: enriched })
    } catch (e: any) {
        return NextResponse.json({ success: false, error: e.message, data: [] })
    }
}

export async function POST(request: NextRequest) {
    try {
        const body = await request.json()
        const { data, error } = await supabaseServer
            .from('projects')
            .insert([body])
            .select('*')
            .single()

        if (error) throw error
        return NextResponse.json({ data })
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 })
    }
}

export async function PUT(request: NextRequest) {
    try {
        const body = await request.json()
        const { id, ...updates } = body
        if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 })

        const { data, error } = await supabaseServer
            .from('projects')
            .update(updates)
            .eq('id', id)
            .select('*')
            .single()

        if (error) throw error
        return NextResponse.json({ data })
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 })
    }
}

export async function DELETE(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url)
        const id = searchParams.get('id')
        if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 })

        // Check if it has branches (only if parent_id column exists)
        try {
            const { data: branches } = await supabaseServer
                .from('projects')
                .select('id')
                .eq('parent_id', parseInt(id))
            if (branches && branches.length > 0) {
                return NextResponse.json({ error: `Không thể xóa! Dự án này có ${branches.length} dự án nhánh đang phụ thuộc.` }, { status: 400 })
            }
        } catch (_) { /* parent_id column may not exist yet */ }

        const { error } = await supabaseServer
            .from('projects')
            .delete()
            .eq('id', id)

        if (error) throw error
        return NextResponse.json({ success: true })
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 })
    }
}
