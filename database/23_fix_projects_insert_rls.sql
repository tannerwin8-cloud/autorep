-- ====================================================================
-- 23_FIX_PROJECTS_INSERT_RLS.SQL
-- Cấp quyền INSERT, UPDATE, DELETE cho Admin trên bảng projects
-- ====================================================================

-- Xóa các policy cũ nếu có để tránh trùng lặp
DROP POLICY IF EXISTS project_insert_policy ON projects;
DROP POLICY IF EXISTS project_update_policy ON projects;
DROP POLICY IF EXISTS project_delete_policy ON projects;

-- 1. Cho phép Admin và Super Admin thêm mới dự án
CREATE POLICY project_insert_policy ON projects
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM users 
    WHERE users.auth_user_id = auth.uid() 
    AND users.role IN ('super_admin', 'admin', 'admin_tong', 'superadmin', 'Admin Tổng')
  )
);

-- 2. Cho phép Admin và Super Admin cập nhật dự án
CREATE POLICY project_update_policy ON projects
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM users 
    WHERE users.auth_user_id = auth.uid() 
    AND users.role IN ('super_admin', 'admin', 'admin_tong', 'superadmin', 'Admin Tổng')
  )
);

-- 3. Cho phép Admin và Super Admin xóa dự án
CREATE POLICY project_delete_policy ON projects
FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM users 
    WHERE users.auth_user_id = auth.uid() 
    AND users.role IN ('super_admin', 'admin', 'admin_tong', 'superadmin', 'Admin Tổng')
  )
);
