import { createClient } from '@/utils/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(request: NextRequest) {
    try {
        const supabase = await createClient()
        const { data, error } = await supabase
            .from('report_signers')
            .select('id, name, role, company_name, department')
            .order('name', { ascending: true })

        if (error) throw error
        return NextResponse.json({ data })
    } catch (e: any) {
        console.error('Error fetching signers:', e)
        return NextResponse.json({ error: e.message }, { status: 500 })
    }
}
