import { initializeApp } from 'firebase-admin';
import * as admin from 'firebase-admin';
import { createClient } from '@supabase/supabase-js';

// --- Cấu hình Environment Variables ---
// Giả sử đã thiết lập các biến môi trường:
// process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY
// process.env.FIREBASE_SERVICE_ACCOUNT_KEY (hoặc cách khởi tạo Admin SDK)

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;

// Khởi tạo Firebase Admin SDK
// Thay thế bằng phương thức xác thực của bạn nếu không dùng file service account
if (!process.env.FIREBASE_SERVICE_ACCOUNT_KEY) {
    throw new Error("Lỗi: Cần thiết lập FIREBASE_SERVICE_ACCOUNT_KEY trong .env");
}
const firebaseConfig = {
    // ... cấu hình Firebase của bạn
};
admin.initializeApp(firebaseConfig);

const firestoreDB = admin.firestore();
const supabase = createClient(supabaseUrl, supabaseAnonKey);

/**
 * @description Đồng bộ hóa người dùng từ Supabase sang Firestore/Firebase Auth.
 * Lưu ý: Chỉ di chuyển metadata (vai trò, tên) và buộc reset mật khẩu sau đó.
 */
async function migrateUsers() {
    console.log('--- BẮT ĐẦU MIGRATION NGƯỜI DÙNG ---');

    // 1. Lấy tất cả bản ghi người dùng từ bảng 'users' (hoặc hệ thống auth của Supabase)
    const { data: users, error } = await supabase.from('profiles').select('*'); // Giả sử metadata lưu ở bảng profiles
    
    if (error) {
        console.error("Lỗi khi lấy dữ liệu người dùng từ Supabase:", error);
        return;
    }

    let userCount = 0;
    for (const userData of users) {
        try {
            // Giả sử 'uuid' là Primary Key và cũng là UID trong Firebase/Firestore
            const uid = userData.uuid; 
            
            // 2. Cập nhật Metadata người dùng vào Firestore Collection 'users'
            await firestoreDB.collection('users').doc(uid).set({
                role: userData.role,
                full_name: userData.full_name,
                created_at: new Date(),
                // Bỏ qua mật khẩu! (User phải reset)
            }, { merge: true });

            console.log(`✅ Người dùng ${uid}: Metadata đã được đồng bộ hóa thành công.`);
            userCount++;

        } catch (e) {
            console.error(`❌ Lỗi khi xử lý người dùng ${userData.uuid}:`, e);
        }
    }
    console.log(`--- HOÀN TẤT MIGRATION USER: Tổng cộng ${userCount}/${users.length} users đã được xử lý metadata. ---`);
}


/**
 * @description Chuyển đổi dữ liệu từ bảng 'machines' sang Collection 'machines'.
 */
async function migrateMachines() {
    console.log('\n--- BẮT ĐẦU MIGRATION DỮ LIỆU MACHINE ---');

    // Lấy toàn bộ máy móc
    const { data: machines, error: machineError } = await supabase.from('machines').select('*');
    
    if (machineError) {
        console.error("Lỗi khi lấy dữ liệu máy móc từ Supabase:", machineError);
        return;
    }

    let machineCount = 0;
    for (const machineData of machines) {
        try {
            // DocID là UUID của máy (giả định)
            const docId = machineData.uuid || machineData.machine_id; 
            
            await firestoreDB.collection('machines').doc(docId).set({
                model_name: machineData.model,
                serial_number: machineData.serial_number,
                purchase_date: machineData.purchase_date,
                // Thêm các trường khác...
            }, { merge: true });

            console.log(`✅ Máy ${docId}: Đã đồng bộ hóa thành công.`);
            machineCount++;

        } catch (e) {
            console.error(`❌ Lỗi khi xử lý dữ liệu máy ${machineData.uuid || 'unknown'}:`, e);
        }
    }
    console.log(`--- HOÀN TẤT MIGRATION MACHINE: Tổng cộng ${machineCount}/${machines.length} machines đã được xử lý.`);
}


/**
 * @description Chạy toàn bộ quá trình migration.
 */
async function runMigration() {
    await migrateUsers();
    await migrateMachines();
    // TODO: Tiếp tục thêm các hàm migrate khác ở đây (daily_logs, repair_tickets,...)

    console.log('\n====================================');
    console.log('✨ HOÀN TẤT BẢN MOCK-UP SCRIPT MIGRATION ✨');
    console.log('Kiểm tra log để xác định các bước cần tối ưu hóa (ví dụ: xử lý mối quan hệ phức tạp)');
}

runMigration();