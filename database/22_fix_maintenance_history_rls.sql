-- ====================================================================
-- 22_FIX_MAINTENANCE_HISTORY_RLS.SQL
-- KHẮC PHỤC PHÂN QUYỀN TRUY CẬP (RLS) CHO BẢNG LỊCH SỬ BẢO DƯỠNG (MAINTENANCE_HISTORY)
-- ====================================================================

-- 1. Đảm bảo kích hoạt RLS cho bảng maintenance_history
ALTER TABLE public.maintenance_history ENABLE ROW LEVEL SECURITY;

-- 2. Xóa sạch các policy cũ để tránh trùng lặp hoặc xung đột
DROP POLICY IF EXISTS "RLS_MaintenanceHistory_Select" ON public.maintenance_history;
DROP POLICY IF EXISTS "RLS_MaintenanceHistory_All" ON public.maintenance_history;
DROP POLICY IF EXISTS "Auth manage maintenance" ON public.maintenance_history;
DROP POLICY IF EXISTS "Public view maintenance history" ON public.maintenance_history;
DROP POLICY IF EXISTS maintenance_history_access_policy ON public.maintenance_history;

-- 3. Tạo policy mới thống nhất và bảo mật
-- Cho phép Admin tổng, Super Admin, Thủ kho thấy tất cả bản ghi.
-- Cho phép user thường thấy các bản ghi bảo dưỡng của thiết bị mà họ có quyền xem.
CREATE POLICY maintenance_history_access_policy ON public.maintenance_history
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.users 
    WHERE users.auth_user_id = auth.uid() 
    AND users.role IN ('super_admin', 'admin', 'admin_tong', 'superadmin', 'warehouse_keeper', 'Admin Tổng')
  )
  OR
  machine_id IN (SELECT id FROM public.machines)
);

-- 4. Cấp quyền rõ ràng cho role authenticated
GRANT SELECT, INSERT, UPDATE, DELETE ON public.maintenance_history TO authenticated;

-- Xác nhận chạy thành công
DO $$ 
BEGIN 
  RAISE NOTICE '✓ Đã cập nhật thành công phân quyền RLS cho bảng maintenance_history'; 
END $$;
