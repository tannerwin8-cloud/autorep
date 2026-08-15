
import { createClient } from '@supabase/supabase-js';
import { adminStorage } from './firebaseAdmin';
import dotenv from 'dotenv';
import path from 'path';

// Explicitly load .env.local
dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('FATAL: Environment variables not loaded correctly.');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function runFinalCheck() {
  console.log('--- FINAL MIGRATION & AUDIT ---');
  console.log(`Supabase URL: ${supabaseUrl}`);

  // 1. MIGRATE REMAINING SIGNERS
  const { data: signers, error: sErr } = await supabase.from('report_signers').select('*');
  if (sErr) console.error('Signers fetch error:', sErr);
  else {
    for (const s of signers) {
      if (s.signature_url?.includes('supabase.co')) {
        console.log(`Migrating signer: ${s.id}`);
        try {
          const res = await fetch(s.signature_url);
          if (!res.ok) throw new Error(`Fetch failed: ${res.status}`);
          const buf = Buffer.from(await res.arrayBuffer());
          const fileName = `signatures/${s.id}_remigrated.webp`;
          const file = adminStorage.bucket(process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET).file(fileName);
          await file.save(buf, { metadata: { contentType: 'image/webp' } });
          const publicUrl = `https://firebasestorage.googleapis.com/v0/b/${process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET}/o/${encodeURIComponent(fileName)}?alt=media`;
          await supabase.from('report_signers').update({ signature_url: publicUrl }).eq('id', s.id);
          console.log(`SUCCESS: ${s.id} -> Firebase`);
        } catch (e) {
          console.error(`FAILED: ${s.id}`, e);
        }
      }
    }
  }

  // 2. AUDIT REPAIR TICKETS
  const { data: repairs, error: rErr } = await supabase.from('repair_tickets').select('image_url, signature_url');
  if (rErr) console.error('Repairs audit error:', rErr);
  else {
    const badImg = repairs?.filter(r => r.image_url?.includes('supabase.co')).length || 0;
    const badSig = repairs?.filter(r => r.signature_url?.includes('supabase.co')).length || 0;
    console.log(`AUDIT: repair_tickets -> ${badImg} supabase images, ${badSig} supabase signatures.`);
  }

  // 3. AUDIT SIGNERS AGAIN
  const { data: signersAudit, error: saErr } = await supabase.from('report_signers').select('signature_url');
  if (saErr) console.error('Signers audit error:', saErr);
  else {
    const badSig = signersAudit?.filter(s => s.signature_url?.includes('supabase.co')).length || 0;
    console.log(`AUDIT: report_signers -> ${badSig} supabase signatures.`);
  }

  console.log('--- FINAL AUDIT COMPLETE ---');
}

runFinalCheck();
