
import { createClient } from '@supabase/supabase-js';
import { adminStorage } from './firebaseAdmin';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

async function repairSignerRefs() {
  console.log('--- REPAIRING SIGNER REFERENCES ---');
  const { data, error } = await supabase.from('report_signers').select('id, signature_url');
  if (error) { console.error(error); return; }

  const bucketName = process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET;
  console.log('Firebase Bucket:', bucketName);
  const bucket = adminStorage!.bucket(bucketName);
  const [files] = await bucket.getFiles({ prefix: 'signatures/' });
  
  console.log(`Found ${files.length} files in Firebase signatures/`);

  let repairedCount = 0;
  for (const row of data || []) {
    if (row.signature_url && row.signature_url.includes('supabase.co')) {
      // Find matching file in Firebase
      // Firebase filename format: signatures/[id]_[timestamp].webp
      const match = files.find(f => f.name.includes(row.id));
      
      if (match) {
        const publicUrl = `https://storage.googleapis.com/${process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET}/${match.name}`;
        console.log(`Matching file found for ID ${row.id}: ${match.name}`);
        const { error: upError } = await supabase.from('report_signers').update({ signature_url: publicUrl }).eq('id', row.id);
        if (upError) {
          console.error(`Failed to update DB for ${row.id}:`, upError.message);
        } else {
          console.log(`SUCCESS: Updated ${row.id} to Firebase URL.`);
          repairedCount++;
        }
      } else {
        console.log(`No match in Firebase for Supabase URL at ID ${row.id}`);
      }
    }
  }
  console.log(`Repaired ${repairedCount} signatures.`);
}

repairSignerRefs();
