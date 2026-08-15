const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error("Missing credentials");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function run() {
  const { data, error, count } = await supabase.from('machines').select('*', { count: 'exact', head: true });
  console.log("Machines count:", count);
  console.log("Error:", error);
  
  const { count: vCount, error: vError } = await supabase.from('v_machines_full_stats').select('*', { count: 'exact', head: true });
  console.log("View count:", vCount);
  console.log("View error:", vError);
}

run();
