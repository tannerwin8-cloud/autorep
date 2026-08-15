import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/utils/supabase/server'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
    const searchParams = request.nextUrl.searchParams

    // Pagination params
    const page = parseInt(searchParams.get('page') || '1')
    // Accept both 'pageSize' (web) and 'limit' (mobile app) params
    const pageSize = parseInt(searchParams.get('pageSize') || searchParams.get('limit') || '50')
    const offset = (page - 1) * pageSize

    // Filter params
    const project = searchParams.get('project')
    const department = searchParams.get('department')
    const status = searchParams.get('status')
    const search = searchParams.get('search')

    try {
        const supabase = await createClient()

        // Build query
        let query = supabase
            .from('machines')
            .select('*, projects(name)', { count: 'exact' })
            .order('code', { ascending: true })
            .range(offset, offset + pageSize - 1)

        // Apply filters
        if (project && project !== 'all') {
            query = query.eq('project_name', project)
        }

        if (department && department !== 'all') {
            const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(department)
            if (isUuid) {
                query = query.eq('department_id', department)
            } else {
                // Match frontend logic: check department, description, or fallback to project_name ONLY IF others are null
                query = query.or(`department.eq."${department}",description.eq."${department}",and(department.is.null,description.is.null,project_name.eq."${department}")`)
            }
        }

        if (status && status !== 'all') {
            query = query.eq('status', status)
        }

        if (search) {
            const terms = search.split(/\s+/).filter(Boolean)
            if (terms.length > 0) {
                const orConditions = terms.map(term =>
                    `code.ilike.%${term}%,name.ilike.%${term}%,description.ilike.%${term}%`
                ).join(',')
                query = query.or(orConditions)
            }
        }

        const { data, error, count } = await query

        if (error) {
            console.error('Error fetching vehicles:', error)
            return NextResponse.json({ error: error.message }, { status: 500 })
        }

        // Get latest log dates for these machines
        const machineCodes = data?.map(m => m.code) || []
        const logDateMap: Record<string, string> = {}

        if (machineCodes.length > 0) {
            // Fetch daily logs and maintenance history in parallel
            const [logsRes, maintRes] = await Promise.all([
                supabase
                    .from('daily_logs')
                    .select('machine_code, date')
                    .in('machine_code', machineCodes)
                    .order('date', { ascending: false }),
                supabase
                    .from('maintenance_history')
                    .select('machine_code, date')
                    .in('machine_code', machineCodes)
                    .order('date', { ascending: false })
            ])

            const combineLogs = [...(logsRes.data || []), ...(maintRes.data || [])]
                .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())

            combineLogs.forEach(log => {
                if (!logDateMap[log.machine_code]) {
                    logDateMap[log.machine_code] = log.date
                }
            })
        }

        // Attach last_log_date to machines
        const machines = data?.map(m => ({
            ...m,
            last_log_date: logDateMap[m.code] || null
        })) || []

        return NextResponse.json({
            data: machines,
            totalCount: count || 0,
            page,
            pageSize,
            totalPages: Math.ceil((count || 0) / pageSize)
        })

    } catch (error) {
        console.error('Vehicles API Error:', error)
        return NextResponse.json(
            { error: 'Internal server error' },
            { status: 500 }
        )
    }
}
