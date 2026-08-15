
import { createClient } from '@supabase/supabase-js';
import { adminStorage } from './firebaseAdmin';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

async function migrateRemaining() {
  console.log('--- Migrating Remaining Signers ---');

  const { data: signers, error: signersError } = await supabase
    .from('report_signers')
    .select('*');

  if (signersError) {
    console.error('Error fetching signers:', signersError);
    return;
  }

  console.log(`Found ${signers?.length || 0} signers total.`);

  for (const signer of signers) {
    const url = signer.signature_url || '';
    if (url.includes('supabase.co')) {
      console.log(`MIGRATING: ${signer.id} | URL: ${url}`);
      try {
        const res = await fetch(url);
        if (!res.ok) {
          console.error(`Fetch failed for ${signer.id}: ${res.status} ${res.statusText}`);
          continue;
        }
        const arrayBuffer = await res.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);
        
        const fileName = `signatures/${signer.id}_${Date.now()}.webp`;
        const file = adminStorage.file(fileName);
        
        await file.save(buffer, {
          metadata: { contentType: 'image/webp' }
        });
        
        const publicUrl = `https://storage.googleapis.com/${process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET}/${fileName}`;

        const { error: updateError } = await supabase
          .from('report_signers')
          .update({ signature_url: publicUrl })
          .eq('id', signer.id);

        if (updateError) {
          console.error(`Failed to update DB for signer ${signer.id}:`, updateError);
        } else {
          console.log(`SUCCESS: ${signer.id} -> ${publicUrl}`);
        }
      } catch (err) {
        console.error(`Error processing signer ${signer.id}:`, err);
      }
    } else {
      console.log(`SKIPPING: ${signer.id} | Already on Firebase or empty.`);
    }
  }

  console.log('--- Migration Complete ---');
}

migrateRemaining();
