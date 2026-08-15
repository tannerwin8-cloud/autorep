import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseKey) {
    console.error('Missing Supabase env vars')
    process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseKey)

async function checkSchema() {
    const { data: transData, error: transErr } = await supabase.from('inventory_transactions').select('*').limit(1)
    if (transErr) {
        console.log('Error fetching transactions:', transErr.message)
    } else {
        console.log('Transaction Columns:', Object.keys(transData[0] || {}))
    }

    const { data: matData, error: matErr } = await supabase.from('warehouse_materials').select('*').limit(1)
    if (matErr) {
        console.log('Error fetching materials:', matErr.message)
    } else {
        console.log('Material Columns:', Object.keys(matData[0] || {}))
    }
}

checkSchema()
