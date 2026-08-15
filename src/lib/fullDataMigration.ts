
import { createClient } from '@supabase/supabase-js';
import { adminDb } from './firebaseAdmin';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

const TABLES_TO_MIGRATE = [
  'projects',
  'users',
  'project_members',
  'description',
  'machines',
  'daily_logs',
  'maintenance_standards',
  'repair_tickets',
  'repair_ticket_items',
  'material_tickets',
  'material_ticket_items',
  'maintenance_history',
  'report_signers',
  'error_codes',
  'warehouse_materials',
  'inventory_transactions',
  'machine_models',
  'part_machine_compatibility'
];

async function migrateData() {
  console.log('🚀 Bắt đầu di chuyển dữ liệu từ Supabase sang Firestore...');

  for (const tableName of TABLES_TO_MIGRATE) {
    console.log(`📦 Đang xử lý bảng: ${tableName}...`);
    
    // 1. Lấy dữ liệu từ Supabase
    const { data, error } = await supabase.from(tableName).select('*');
    if (error) {
      console.error(`❌ Lỗi khi lấy dữ liệu từ bảng ${tableName}:`, error.message);
      continue;
    }

    if (!data || data.length === 0) {
      console.log(`⚠️ Bảng ${tableName} không có dữ liệu.`);
      continue;
    }

    // 2. Đẩy dữ liệu vào Firestore theo từng Batch (giới hạn 500)
    let batch = adminDb!.batch();
    let count = 0;
    const collectionRef = adminDb!.collection(tableName);

    for (const item of data) {
      // Sử dụng ID hiện tại làm Document ID nếu có
      const docId = item.id?.toString() || undefined;
      const docRef = docId ? collectionRef.doc(docId) : collectionRef.doc();
      
      const cleanItem = { ...item };
      Object.keys(cleanItem).forEach(key => {
          if (cleanItem[key] === undefined) delete cleanItem[key];
      });

      batch.set(docRef, cleanItem);
      count++;

      // Mỗi 400 bản ghi thì commit một lần để tránh lỗi Firestore (giới hạn 500)
      if (count % 400 === 0) {
        await batch.commit();
        batch = adminDb!.batch();
      }
    }

    if (count % 400 !== 0) {
      await batch.commit();
    }
    console.log(`✅ Đã di chuyển ${data.length} bản ghi của bảng ${tableName}.`);
  }

  console.log('🏁 Hoàn thành di chuyển toàn bộ dữ liệu!');
}

migrateData().catch(err => {
  console.error('💥 Lỗi nghiêm trọng:', err);
});
