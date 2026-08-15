
import { createClient } from '@supabase/supabase-js';
import { adminStorage } from './firebaseAdmin';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

async function runDefinitiveMigration() {
  console.log('--- STARTING DEFINITIVE MIGRATION ---');

  // Helper to parse bucket and path from Supabase URL
  const parseSupabaseUrl = (url: string) => {
    try {
      const urlObj = new URL(url);
      const parts = urlObj.pathname.split('/storage/v1/object/public/');
      if (parts.length < 2) return null;
      const pathParts = parts[1].split('/');
      const bucket = pathParts[0];
      const filePath = pathParts.slice(1).join('/');
      return { bucket, filePath };
    } catch (e) {
      return null;
    }
  };

  const migrateTable = async (tableName: string, urlColumn: string, firebasePrefix: string) => {
    console.log(`\nChecking table: ${tableName} (${urlColumn})`);
    const { data, error } = await supabase.from(tableName).select(`id, ${urlColumn}`);
    if (error) {
      console.error(`Error reading ${tableName}:`, error.message);
      return;
    }

    let count = 0;
    for (const row of (data || [])) {
      const url = row[urlColumn];
      if (url && url.includes('supabase.co')) {
        const parsed = parseSupabaseUrl(url);
        if (!parsed) {
          console.log(`Skipping invalid URL for ID ${row.id}: ${url}`);
          continue;
        }

        console.log(`Migrating ${tableName} ID ${row.id}...`);
        try {
          // DOWNLOAD
          const { data: blob, error: dlError } = await supabase.storage.from(parsed.bucket).download(parsed.filePath);
          if (dlError || !blob) {
            console.error(`Supabase download failed for ${row.id}:`, dlError?.message || 'Empty blob');
            continue;
          }

          const buffer = Buffer.from(await blob.arrayBuffer());
          const firebasePath = `${firebasePrefix}/${row.id}_${Date.now()}.webp`;
          const file = adminStorage!.bucket().file(firebasePath);

          // UPLOAD to Firebase
          await file.save(buffer, { metadata: { contentType: 'image/webp' } });
          const publicUrl = `https://storage.googleapis.com/${process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET}/${firebasePath}`;

          // UPDATE Supabase DB
          const { error: upError } = await supabase.from(tableName).update({ [urlColumn]: publicUrl }).eq('id', row.id);
          if (upError) {
            console.error(`Supabase update failed for ${row.id}:`, upError.message);
          } else {
            console.log(`SUCCESS: ${row.id} moved to Firebase.`);
            count++;
          }
        } catch (e: any) {
          console.error(`Failed to process ${row.id}:`, e.message);
        }
      }
    }
    console.log(`Done with ${tableName}. Migrated ${count} records.`);
  };

  // Run for known tables and columns
  await migrateTable('repair_tickets', 'image_url', 'repairs');
  await migrateTable('repair_tickets', 'signature_url', 'signatures');
  await migrateTable('report_signers', 'signature_url', 'signatures');

  console.log('\n--- FINAL AUDIT ---');
  await performInternalAudit();
}

async function performInternalAudit() {
  const check = async (table: string, cols: string[]) => {
    const { data } = await supabase.from(table).select(`id, ${cols.join(',')}`);
    cols.forEach(col => {
      const bad = data?.filter((r: any) => r[col]?.includes('supabase.co')).length || 0;
      console.log(`${table}.${col}: ${bad} remaining on Supabase.`);
    });
  };

  await check('repair_tickets', ['image_url', 'signature_url']);
  await check('report_signers', ['signature_url']);
  console.log('Migration status: Database updated successfully if all counts are 0.');
}

runDefinitiveMigration();
