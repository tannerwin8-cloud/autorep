import { NextRequest, NextResponse } from 'next/server'
import { supabaseServer } from '@/lib/supabaseServer'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url)
        const type = searchParams.get('type') // IN | OUT | ALL
        const company = searchParams.get('company') // VINCONS | VINALPHA | ALL
        const startDate = searchParams.get('startDate')
        const endDate = searchParams.get('endDate')
        const projectId = searchParams.get('projectId')
        const projectIds = searchParams.get('projectIds')
        const limit = parseInt(searchParams.get('limit') || '500')

        let q = supabaseServer
            .from('inventory_transactions')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(limit)

        if (projectIds) {
            const idsArray = projectIds.split(',').map(id => parseInt(id)).filter(id => !isNaN(id))
            if (idsArray.length > 0) {
                q = q.in('project_id', idsArray)
            }
        } else if (projectId && projectId !== 'all') {
            const numericProjId = parseInt(projectId)
            if (!isNaN(numericProjId)) {
                q = q.eq('project_id', numericProjId)
            }
        }

        if (type && type !== 'ALL') {
            q = q.eq('transaction_type', type)
        }

        if (company && company !== 'ALL') {
            q = q.eq('company', company)
        }

        if (startDate) {
            q = q.gte('created_at', startDate)
        }

        if (endDate) {
            q = q.lte('created_at', endDate)
        }

        const { data: baseTransactions, error } = await q
        if (error) throw error

        const transactions = baseTransactions || []

        // Fetch user names
        const userIds = Array.from(new Set(transactions.map((t: any) => t.created_by).filter(Boolean)))
        let userMap: Record<string, string> = {}
        if (userIds.length > 0) {
            const { data: users } = await supabaseServer.from('users').select('id, name').in('id', userIds)
            if (users) users.forEach((u: any) => { userMap[u.id] = u.name })
        }

        // Fetch material details
        const materialIds = Array.from(new Set(transactions.map((t: any) => t.material_id).filter(Boolean)))
        let materialMap: Record<string, any> = {}
        if (materialIds.length > 0) {
            const { data: materials } = await supabaseServer.from('warehouse_materials').select('*').in('id', materialIds)
            if (materials) materials.forEach((m: any) => { materialMap[m.id] = m })
        }

        // Build repair info map
        const refValues = Array.from(new Set(transactions.map((t: any) => t.reference_code).filter(Boolean))) as string[]
        let repairMap: Record<string, any> = {}

        if (refValues.length > 0) {
            for (const ref of refValues) {
                const stripped = ref.replace(/^REPAIR-/, '')
                const isUUID = /^[0-9a-f-]{20,}$/i.test(stripped)

                if (isUUID) {
                    const { data: mtSnap } = await supabaseServer.from('material_tickets').select('*').eq('id', stripped).single()
                    if (mtSnap) {
                        const mt = mtSnap as any
                        const { data: rtSnap } = await supabaseServer.from('repair_tickets').select('*').eq('id', mt.repair_ticket_id).single()
                        if (rtSnap) {
                            const rt = rtSnap as any
                            repairMap[ref] = {
                                machine_code: rt.machine_code,
                                machine_name: rt.machine_name,
                                project_name: rt.project_name,
                                description: rt.description || rt.repair_content,
                                image_url: rt.image_url,
                                signature_url: rt.signature_url || rt.signature_requester,
                                ticket_number: mt.ticket_code
                            }
                        }
                    } else {
                        const { data: rtSnap } = await supabaseServer.from('repair_tickets').select('*').eq('id', stripped).single()
                        if (rtSnap) {
                            const rt = rtSnap as any
                            repairMap[ref] = {
                                machine_code: rt.machine_code,
                                machine_name: rt.machine_name,
                                project_name: rt.project_name,
                                description: rt.description || rt.repair_content,
                                image_url: rt.image_url,
                                signature_url: rt.signature_url || rt.signature_requester,
                                ticket_number: rt.ticket_code || rt.ticket_number
                            }
                        }
                    }
                } else {
                    const { data: mtSnapArr } = await supabaseServer.from('material_tickets').select('*').eq('ticket_code', ref).limit(1)
                    if (mtSnapArr && mtSnapArr.length > 0) {
                        const mt = mtSnapArr[0] as any
                        const { data: rtSnap } = await supabaseServer.from('repair_tickets').select('*').eq('id', mt.repair_ticket_id).single()
                        if (rtSnap) {
                            const rt = rtSnap as any
                            repairMap[ref] = {
                                machine_code: rt.machine_code,
                                machine_name: rt.machine_name,
                                project_name: rt.project_name,
                                description: rt.description || rt.repair_content,
                                image_url: rt.image_url,
                                signature_url: rt.signature_url || rt.signature_requester,
                                ticket_number: mt.ticket_code
                            }
                        }
                    } else {
                        const { data: rtSnapArr } = await supabaseServer.from('repair_tickets').select('*').eq('ticket_code', ref).limit(1)
                        if (rtSnapArr && rtSnapArr.length > 0) {
                            const rt = rtSnapArr[0] as any
                            repairMap[ref] = {
                                machine_code: rt.machine_code,
                                machine_name: rt.machine_name,
                                project_name: rt.project_name,
                                description: rt.description || rt.repair_content,
                                image_url: rt.image_url,
                                signature_url: rt.signature_url || rt.signature_requester,
                                ticket_number: rt.ticket_code || rt.ticket_number
                            }
                        }
                    }
                }
            }
        }

        // Merge
        const merged = transactions.map((t: any) => {
            const material = materialMap[t.material_id] || {}
            const info = t.reference_code ? repairMap[t.reference_code] : undefined
            return {
                ...t,
                warehouse_materials: {
                    code: material.code || t.material_code || '',
                    name: material.name || t.material_name || '',
                    unit: material.unit || ''
                },
                users: t.created_by ? { name: userMap[t.created_by] || t.created_by } : undefined,
                repair_info: info
            }
        })

        return NextResponse.json({ data: merged })
    } catch (error: any) {
        console.error('Transaction history error:', error)
        return NextResponse.json({ error: error.message }, { status: 500 })
    }
}
