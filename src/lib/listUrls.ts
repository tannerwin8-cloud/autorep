
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

async function listUrls() {
  console.log('--- Listing signers URLs ---');
  const { data, error } = await supabase.from('report_signers').select('id, name, signature_url');
  if (error) {
    console.error(error);
  } else {
    data.forEach(s => {
      console.log(`ID: ${s.id}, Name: ${s.name}, URL: ${s.signature_url}`);
    });
  }
}
listUrls();
