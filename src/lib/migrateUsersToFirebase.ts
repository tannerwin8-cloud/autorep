
import { adminDb, adminAuth } from './firebaseAdmin';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

async function migrateUsers() {
  console.log('👥 Đang di chuyển người dùng sang Firebase Auth & Firestore...');

  const { data: users, error } = await supabase.from('users').select('*');
  if (error) {
    console.error('❌ Lỗi lấy users:', error.message);
    return;
  }

  for (const user of users || []) {
    try {
      // 1. Tạo User trong Firebase Auth
      // Giả định username là phần đầu của email nếu không có @
      const email = user.username.includes('@') ? user.username : `${user.username}@vincons.com`;
      
      let fireUser;
      try {
        fireUser = await adminAuth!.getUserByEmail(email);
        console.log(`- Người dùng ${email} đã tồn tại trong Firebase Auth.`);
      } catch (e) {
        fireUser = await adminAuth!.createUser({
          email: email,
          password: 'Vincons@123', // Mật khẩu mặc định
          displayName: user.name,
          uid: user.auth_user_id || undefined // Cố gắng giữ nguyên UID nếu có
        });
        console.log(`- Đã tạo user mới: ${email}`);
      }

      // 2. Lưu Metadata vào Firestore
      // Chúng ta sẽ dùng UID của Firebase Auth làm Doc ID
      await adminDb!.collection('users').doc(fireUser.uid).set({
        ...user,
        email,
        firebaseUid: fireUser.uid,
        updatedAt: new Date().toISOString()
      });

    } catch (err: any) {
      console.error(`❌ Lỗi khi xử lý ${user.username}:`, err.message);
    }
  }

  console.log('✅ Hoàn thành di chuyển người dùng!');
}

migrateUsers();
