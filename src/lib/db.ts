/**
 * DATA LAYER - Hybrid Supabase + Firebase
 * =========================================
 * SUPABASE  → machines (tài sản), projects (dự án), departments
 * FIREBASE  → tất cả còn lại (sửa chữa, bảo dưỡng, nhật trình, user, notification...)
 */

// ── Supabase (tài sản & dự án) ─────────────────────────────────────────────
export { supabase } from '@/lib/supabaseClient'

// ── Firebase (hoạt động vận hành) ──────────────────────────────────────────
export { db as firestore, auth as firebaseAuth, storage as firebaseStorage } from '@/lib/firebaseClient'
export { adminDb } from '@/lib/firebaseAdmin'

/**
 * Danh sách collection/table theo từng backend:
 *
 * SUPABASE tables:
 *   - machines          → thông tin tài sản / thiết bị
 *   - projects          → dự án / công trình
 *   - departments       → bộ phận / khối thi công
 *   - project_members   → phân công nhân sự vào dự án
 *
 * FIREBASE collections:
 *   - repair_tickets        → phiếu sửa chữa
 *   - repair_ticket_items   → vật tư trong phiếu sửa chữa
 *   - maintenance_logs      → nhật ký bảo dưỡng
 *   - maintenance_standards → định mức bảo dưỡng
 *   - daily_logs            → nhật trình hàng ngày
 *   - hour_logs             → lịch sử cập nhật giờ máy
 *   - notifications         → thông báo hệ thống
 *   - users                 → tài khoản người dùng
 *   - system_roles          → phân quyền
 *   - parts                 → phụ tùng (kho)
 *   - inventory_transactions→ giao dịch kho
 *   - report_signers        → người ký báo cáo
 *   - error_codes           → danh mục mã lỗi
 */
