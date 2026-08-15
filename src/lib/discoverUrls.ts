
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

async function discoverSupabaseUrls() {
  console.log('--- SCANNING ALL TABLES PER COLUMN ---');
  
  // 1. Get all text columns in public schema
  const { data: cols, error: colError } = await supabase.rpc('get_table_columns_info'); 
  // If RPC doesn't exist, we'll try a raw query or just common tables.
  
  // Let's just manually check the most likely ones first since RPC might not be set up.
  const tablesToCheck = [
    { name: 'repair_tickets', cols: ['image_url', 'signature_url'] },
    { name: 'report_signers', cols: ['signature_url'] },
    { name: 'machines', cols: ['image_url', 'description'] },
    { name: 'material_tickets', cols: ['export_reason'] },
    { name: 'assets', cols: ['image_url', 'file_url'] }, 
    { name: 'users', cols: ['phone', 'name'] },
    { name: 'notifications', cols: ['message'] },
    { name: 'maintenance_history', cols: ['notes'] },
    { name: 'daily_logs', cols: ['note'] }
  ];

  for (const t of tablesToCheck) {
    try {
      const { data, error } = await supabase.from(t.name).select('*').limit(1).maybeSingle();
      if (error && error.code === '42P01') continue; // Table doesn't exist
      
      const realCols = data ? Object.keys(data).filter(c => t.cols.includes(c)) : [];
      if (realCols.length === 0) continue;

      console.log(`Checking ${t.name}...`);
      for (const col of realCols) {
        const { count, error: countErr } = await supabase
          .from(t.name)
          .select('*', { count: 'exact', head: true })
          .filter(col, 'ilike', '%supabase.co/storage%');
        
        if (countErr) {
          console.error(`Error checking ${t.name}.${col}:`, countErr.message);
        } else if (count && count > 0) {
          console.log(`FOUND: ${count} legacy items in ${t.name}.${col}`);
        }
      }
    } catch (e) {}
  }
}

discoverSupabaseUrls();
