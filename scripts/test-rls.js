const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function check() {
    console.log("Testing insert anonymously...");
    
    // First, let's find a valid machine_id
    const { data: machines, error: mError } = await supabase.from('machines').select('id, code').limit(1);
    if (mError || !machines || machines.length === 0) {
        console.error("Failed to find machine:", mError);
        return;
    }
    const machine = machines[0];
    console.log("Using machine:", machine);

    const testPayload = {
        machine_id: machine.id,
        machine_code: machine.code,
        date: new Date().toISOString().split('T')[0],
        hours_added: 0.1,
        odo_km: 100,
        note: "Test RLS insert anonymously"
    };

    const { data, error } = await supabase
        .from('daily_logs')
        .insert([testPayload])
        .select();

    if (error) {
        console.error("Insert error:", error);
    } else {
        console.log("Insert success:", data);
        // Clean up
        if (data && data.length > 0) {
            const { error: delError } = await supabase.from('daily_logs').delete().eq('id', data[0].id);
            if (delError) {
                console.error("Clean up deletion error:", delError);
            } else {
                console.log("Clean up success!");
            }
        }
    }
}

check();
