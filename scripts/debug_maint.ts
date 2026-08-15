
import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'
import path from 'path'

dotenv.config({ path: path.resolve(__dirname, '../../.env.local') })

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

async function checkMaintenanceStandards() {
    console.log('Checking maintenance standards...')
    const { data, error } = await supabase
        .from('maintenance_standards')
        .select('*')
        .eq('interval_hours', 500)
        .limit(20)

    if (error) {
        console.error(error)
        return
    }

    console.log(`Found ${data.length} records for 500h interval.`)
    console.table(data.map(d => ({
        id: d.id,
        machine: d.machine_code,
        part: d.part_name,
        qty: d.quantity
    })))
}

checkMaintenanceStandards()
