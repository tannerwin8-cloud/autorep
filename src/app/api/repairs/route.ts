import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/utils/supabase/server'
import { z } from 'zod'

export const dynamic = 'force-dynamic'

const querySchema = z.object({
    page: z.coerce.number().int().positive().default(1),
    pageSize: z.coerce.number().int().positive().max(100).default(50),
    from: z.string().optional(),
    to: z.string().optional(),
    project: z.string().optional(),
    department: z.string().optional(),
    status: z.string().optional(),
    search: z.string().optional(),
})

export async function GET(request: NextRequest) {
    const searchParams = Object.fromEntries(request.nextUrl.searchParams)
    
    // Validate Query Params
    const result = querySchema.safeParse(searchParams)
    if (!result.success) {
        return NextResponse.json({ error: 'Invalid query parameters', details: result.error.format() }, { status: 400 })
    }

    const { page, pageSize, from, to, project, department, status, search } = result.data
    const offset = (page - 1) * pageSize

    // Default date range (7 days)
    const today = new Date().toISOString().split('T')[0]
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
    const fromDate = from || sevenDaysAgo
    const toDate = to || today

    try {
        const supabase = await createClient()

        // Build query
        let query = supabase
            .from('repair_tickets')
            .select(`
                *,
                machines!inner (id, code, name, project_name, department, department_id),
                repair_ticket_items (request_content, technical_solution),
                material_tickets (id, ticket_code, status, material_ticket_items (*))
            `, { count: 'exact' })

            .order('entry_time', { ascending: false })
            .gte('entry_time', fromDate)
            .lte('entry_time', `${toDate}T23:59:59.999`)
            .range(offset, offset + pageSize - 1)

        // Apply filters
        if (status && status !== 'all') {
            query = query.eq('status', status)
        }

        if (project && project !== 'all' && project !== 'unassigned') {
            query = query.eq('machines.project_name', project)
        }

        if (department && department !== 'all') {
            const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(department)
            if (isUuid) {
                query = query.eq('machines.department_id', department)
            } else {
                query = query.eq('machines.department', department)
            }
        }

        if (search) {
            query = query.or(`description.ilike.%${search}%,issue.ilike.%${search}%`)
        }

        const { data: digitalTickets, error, count } = await query

        if (error) {
            console.error('Error fetching repairs:', error)
            return NextResponse.json({ error: error.message }, { status: 500 })
        }

        // Normalize Digital Tickets
        const formattedRepairs = digitalTickets?.map((t: any) => ({
            id: t.id,
            date: t.entry_time || t.created_at,
            description: t.description || t.repair_ticket_items?.[0]?.request_content || "Không có nội dung",
            status: t.status || 'pending',
            machine_code: t.machines?.code,
            hours_at_repair: t.odo_hours,
            odo_hours: t.odo_hours,
            current_km: t.odo_km,
            type: t.type || 'repair',
            machines: t.machines,
            image_url: t.image_url || t.odo_image_url,
            signature_url: t.signature_requester,
            operator_name: t.operator_name || "",
            repair_team: t.repair_team || "",
            cause: t.repair_ticket_items?.[0]?.technical_solution,
            is_digital: true,
            ticket_code: t.material_tickets?.[0]?.ticket_code || t.ticket_code || "",
            ticket_number: t.ticket_code || t.material_tickets?.[0]?.ticket_code || "",
            materials: t.material_tickets?.[0]?.material_ticket_items || [],
            material_ticket_id: t.material_tickets?.[0]?.id || null
        })) || []


        // Client-side fallback for machine code search
        let finalRepairs = formattedRepairs
        if (search) {
            const term = search.toLowerCase()
            finalRepairs = formattedRepairs.filter(r =>
                r.machine_code?.toLowerCase().includes(term) ||
                r.description?.toLowerCase().includes(term) ||
                r.ticket_code?.toLowerCase().includes(term)
            )
        }

        return NextResponse.json({
            data: finalRepairs,
            totalCount: count || 0,
            page,
            pageSize,
            totalPages: Math.ceil((count || 0) / pageSize)
        })

    } catch (error) {
        console.error('Repairs API Error:', error)
        return NextResponse.json(
            { error: 'Internal server error' },
            { status: 500 }
        )
    }
}

export async function PATCH(request: NextRequest) {
    try {
        const body = await request.json()
        const { id, ticket_number, status, odo_hours, operator_name, description, repair_team, type, completion_time, team_leader, warehouse_keeper, materials } = body

        if (!id) {
            return NextResponse.json({ error: 'Missing ticket ID' }, { status: 400 })
        }

        const updateData: any = {}
        if (ticket_number !== undefined) updateData.ticket_code = ticket_number
        if (status !== undefined) updateData.status = status
        if (odo_hours !== undefined) updateData.odo_hours = odo_hours ? Number(odo_hours) : null
        if (operator_name !== undefined) updateData.operator_name = operator_name
        if (description !== undefined) updateData.description = description
        if (repair_team !== undefined) updateData.repair_team = repair_team
        if (type !== undefined) updateData.type = type
        if (completion_time !== undefined) updateData.completion_time = completion_time
        if (team_leader !== undefined) updateData.team_leader = team_leader
        if (warehouse_keeper !== undefined) updateData.warehouse_keeper = warehouse_keeper



        const supabase = await createClient()
        
        // 1. Cập nhật bảng repair_tickets nếu có dữ liệu
        if (Object.keys(updateData).length > 0) {
            const { error: repairError } = await supabase
                .from('repair_tickets')
                .update(updateData)
                .eq('id', id)

            if (repairError) {
                console.error('Error updating repair ticket:', repairError)
                return NextResponse.json({ error: repairError.message }, { status: 500 })
            }
        }

        // 2. Cập nhật bảng material_tickets và material_ticket_items nếu có truyền danh sách materials
        if (materials !== undefined) {
            const { data: mtData, error: mtFindError } = await supabase
                .from('material_tickets')
                .select('id')
                .eq('repair_ticket_id', id)
                .limit(1)

            if (mtFindError) {
                console.error('Error finding material ticket:', mtFindError)
                return NextResponse.json({ error: mtFindError.message }, { status: 500 })
            }

            let mtId
            if (!mtData || mtData.length === 0) {
                const { data: newMt, error: mtInsertError } = await supabase
                    .from('material_tickets')
                    .insert({
                        repair_ticket_id: id,
                        ticket_code: `VT-${id.substring(0, 8).toUpperCase()}`,
                        status: 'pending'
                    })
                    .select()
                    .single()

                if (mtInsertError) {
                    console.error('Error creating material ticket:', mtInsertError)
                    return NextResponse.json({ error: mtInsertError.message }, { status: 500 })
                }
                mtId = newMt.id
            } else {
                mtId = mtData[0].id
            }

            if (mtId) {
                // Xoá các items cũ
                const { error: deleteItemsError } = await supabase
                    .from('material_ticket_items')
                    .delete()
                    .eq('material_ticket_id', mtId)

                if (deleteItemsError) {
                    console.error('Error deleting material ticket items:', deleteItemsError)
                    return NextResponse.json({ error: deleteItemsError.message }, { status: 500 })
                }

                // Thêm các items mới
                if (materials.length > 0) {
                    const itemsToInsert = materials.map((m: any, idx: number) => ({
                        material_ticket_id: mtId,
                        material_name: m.material_name,
                        quantity_requested: Number(m.quantity_requested || m.quantity || 1),
                        quantity_issued: Number(m.quantity_issued || m.quantity || 1),
                        unit: m.unit || 'Cái',
                        item_order: idx + 1
                    }))

                    const { error: insertItemsError } = await supabase
                        .from('material_ticket_items')
                        .insert(itemsToInsert)

                    if (insertItemsError) {
                        console.error('Error inserting material ticket items:', insertItemsError)
                        return NextResponse.json({ error: insertItemsError.message }, { status: 500 })
                    }
                }
            }
        }

        return NextResponse.json({ success: true })
    } catch (error) {
        console.error('PATCH Repairs API Error:', error)
        return NextResponse.json(
            { error: 'Internal server error' },
            { status: 500 }
        )
    }
}




