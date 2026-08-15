
import { createClient } from '@supabase/supabase-js';
import { adminStorage } from './firebaseAdmin';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

async function fixSigners() {
  console.log('--- FIXING REPORT SIGNERS ---');
  const { data, error } = await supabase.from('report_signers').select('id, signature_url');
  if (error) { console.error(error); return; }

  for (const row of data || []) {
    const url = row.signature_url;
    if (url && url.includes('supabase.co')) {
      console.log(`Processing ID: ${row.id}`);
      try {
        const urlObj = new URL(url);
        // Extracts whatever is after /public/ or /authenticated/
        const parts = urlObj.pathname.split(/\/public\/|\/authenticated\//);
        if (parts.length < 2) { console.log('Path format mismatch:', urlObj.pathname); continue; }
        
        const pathParts = parts[1].split('/');
        const bucket = pathParts[0];
        const filePath = pathParts.slice(1).join('/');

        console.log(`Bucket: ${bucket}, Path: ${filePath}`);
        const { data: blob, error: dlError } = await supabase.storage.from(bucket).download(filePath);
        
        if (dlError) { 
          console.error('Download error object:', dlError);
          // Try fetching directly with node-fetch (supported in tsx/node)
          console.log('Trying fetch instead...');
          const resp = await fetch(url);
          if (!resp.ok) {
            console.error(`Fetch failed: ${resp.status} ${resp.statusText}`);
            continue;
          }
          const arrayBuffer = await resp.arrayBuffer();
          const buffer = Buffer.from(arrayBuffer);
          await uploadAndSave(row.id, buffer);
        } else if (blob) {
          const buffer = Buffer.from(await blob.arrayBuffer());
          await uploadAndSave(row.id, buffer);
        }
      } catch (e: any) {
        console.error('CRITICAL ERROR:', e.message);
      }
    }
  }
}

async function uploadAndSave(id: string, buffer: Buffer) {
  const firebasePath = `signatures/${id}_${Date.now()}.webp`;
  const file = adminStorage!.bucket().file(firebasePath);
  console.log('Uploading to Firebase:', firebasePath);
  await file.save(buffer, { metadata: { contentType: 'image/webp' } });

  const publicUrl = `https://storage.googleapis.com/${process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET}/${firebasePath}`;
  console.log('Updating DB:', publicUrl);
  const { error: upError } = await supabase.from('report_signers').update({ signature_url: publicUrl }).eq('id', id);
  if (upError) console.error('Update error:', upError.message);
  else console.log('SUCCESS');
}

fixSigners();
