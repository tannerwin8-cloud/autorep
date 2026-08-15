
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

async function checkRemainingSupabaseUrls() {
  console.log('--- Final Migration Audit ---');

  // repair_tickets
  const { data: repairs, error: repairsError } = await supabase
    .from('repair_tickets')
    .select('id, image_url, signature_url');

  if (repairsError) {
    console.error('repair_tickets error:', repairsError);
  } else if (repairs) {
    const remImg = repairs.filter(r => r.image_url?.includes('supabase.co')).length;
    const remSig = repairs.filter(r => r.signature_url?.includes('supabase.co')).length;
    console.log(`repair_tickets: ${remImg} images, ${remSig} signatures remaining.`);
  }

  // report_signers
  const { data: signers, error: signersError } = await supabase
    .from('report_signers')
    .select('id, signature_url');

  if (signersError) {
    console.error('report_signers error:', signersError);
  } else if (signers) {
    const remSig = signers.filter(s => s.signature_url?.includes('supabase.co')).length;
    console.log(`report_signers: ${remSig} signatures remaining.`);
  }

  // machines
  const { data: machines, error: machinesError } = await supabase
    .from('machines')
    .select('id, image_url');
    
  if (machinesError) {
    console.error('machines error:', machinesError);
  } else if (machines) {
    const remImg = machines.filter(m => m.image_url?.includes('supabase.co')).length;
    console.log(`machines: ${remImg} images remaining.`);
  }

  console.log('--- Audit Complete ---');
}

checkRemainingSupabaseUrls();
