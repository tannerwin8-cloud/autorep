import { createClient } from '@supabase/supabase-js'
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

const supabase = createClient(supabaseUrl!, supabaseKey!)

async function checkTriggers() {
    console.log("Checking tables related to inventory...");
    const tables = ['inventory_transactions', 'warehouse_transactions', 'warehouse_materials'];
    for (const t of tables) {
        const { data, error } = await supabase.from(t).select('*').limit(1);
        if (error) {
            console.log(`Table ${t}: Error or Not Found (${error.message})`);
        } else {
            console.log(`Table ${t}: Found! Columns: ${Object.keys(data[0] || {}).join(', ')}`);
        }
    }

    // Check if there is a trigger by trying to see if a simple insert works or by querying metadata if possible
    // Since we don't have direct SQL access to pg_trigger, we infer from behavior or look at consolidated schema
}

checkTriggers()
