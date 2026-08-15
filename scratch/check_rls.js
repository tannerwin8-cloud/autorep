const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://qbchhbnjwmddcbnnoter.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFiY2hoYm5qd21kZGNibm5vdGVyIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2NTg4MzE4MSwiZXhwIjoyMDgxNDU5MTgxfQ.9XHs6ik1qfQ5qAS0x70mqAtBKLUsYLO-bk_qVRnnyc0'; // Service Role Key from .env.local

const supabase = createClient(supabaseUrl, supabaseKey);

async function main() {
    // We can't directly query policies via supabase-js without postgres functions,
    // so let's just insert/update with service role to see if it works, or we can use raw query.
    console.log("Checking report_signers...");
    
    const { data, error } = await supabase.from('report_signers').select('id').limit(1);
    console.log("SELECT error:", error);
    if (data && data.length > 0) {
        console.log("Found row:", data[0].id);
        const { error: updError } = await supabase.from('report_signers').update({ updated_at: new Date() }).eq('id', data[0].id);
        console.log("UPDATE with service role error:", updError);
    }
}

main();
