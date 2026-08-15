
import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'
import path from 'path'

// Load env vars
dotenv.config({ path: path.resolve(__dirname, '../.env.local') })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseKey) {
    console.error('Missing Supabase credentials')
    process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseKey)

async function checkData() {
    console.log('Checking latest repair tickets...')

    /*
    const { data: tickets, error } = await supabase
      .from('repair_tickets')
      .select(`
          *,
          machines!inner (id, code, name, project_name, department, department_id),
          repair_ticket_items (request_content),
          material_tickets (ticket_code)
      `)
      .order('created_at', { ascending: false })
      .limit(5)
      */

    // Simplified for debugging to avoid inner join issues if machine doesn't exist
    const { data: tickets, error } = await supabase
        .from('repair_tickets')
        .select(`
        id,
        created_at,
        description,
        repair_ticket_items (
            id,
            request_content
        )
    `)
        // Filter for tickets created vaguely around today (Jan 2026) 
        // to find the ones the user is looking at.
        .gte('created_at', '2026-01-20T00:00:00')
        .lte('created_at', '2026-01-21T00:00:00')
        .order('created_at', { ascending: false })
        .limit(10)
    if (error) {
        console.error('Error fetching tickets:', error)
        return
    }

    if (!tickets) {
        console.log("No tickets found matching criteria")
        return
    }

    const formatted = tickets.map((t: any) => ({
        id: t.id,
        created_at: t.created_at,
        items_count: t.repair_ticket_items.length,
        first_item_content: t.repair_ticket_items?.[0]?.request_content,
        final_desc: t.repair_ticket_items?.[0]?.request_content || "Không có nội dung"
    }))

    console.log(JSON.stringify(formatted, null, 2))
}

checkData()
