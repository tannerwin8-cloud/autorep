-- ====================================================================
-- 21_FIX_ADMIN_RLS_POLICIES.SQL
-- KHẮC PHỤC LỖI PHÂN QUYỀN TRUY CẬP KHO CHO ADMIN TỔNG
-- ====================================================================

-- 1. Xóa các policy cũ để làm sạch hệ thống
DROP POLICY IF EXISTS project_access_policy ON projects;
DROP POLICY IF EXISTS machine_project_policy ON machines;
DROP POLICY IF EXISTS all_access_for_admin_machines ON machines;
DROP POLICY IF EXISTS repair_project_policy ON repair_tickets;
DROP POLICY IF EXISTS all_access_for_admin_repairs ON repair_tickets;
DROP POLICY IF EXISTS inventory_project_policy ON inventory_transactions;
DROP POLICY IF EXISTS inventory_access_policy ON inventory_transactions;
DROP POLICY IF EXISTS warehouse_materials_policy ON warehouse_materials;
DROP POLICY IF EXISTS material_tickets_policy ON material_tickets;
DROP POLICY IF EXISTS material_ticket_items_policy ON material_ticket_items;
DROP POLICY IF EXISTS machine_models_access_policy ON machine_models;
DROP POLICY IF EXISTS part_machine_compatibility_access_policy ON part_machine_compatibility;
DROP POLICY IF EXISTS machine_models_admin_policy ON machine_models;
DROP POLICY IF EXISTS machine_models_select_policy ON machine_models;
DROP POLICY IF EXISTS compatibility_admin_policy ON part_machine_compatibility;
DROP POLICY IF EXISTS compatibility_select_policy ON part_machine_compatibility;
DROP POLICY IF EXISTS "Allow public read machine_models" ON machine_models;
DROP POLICY IF EXISTS "Allow public read part_machine_compatibility" ON part_machine_compatibility;

-- 2. Policy cho bảng PROJECTS
-- Cho phép Admin tổng thấy tất cả 40 dự án.
-- Cho phép user thường thấy dự án thông qua bảng project_members.
CREATE POLICY project_access_policy ON projects
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM users 
    WHERE users.auth_user_id = auth.uid() 
    AND users.role IN ('super_admin', 'admin', 'admin_tong', 'superadmin')
  )
  OR
  EXISTS (
    SELECT 1 FROM project_members pm
    JOIN users u ON pm.user_id = u.id
    WHERE pm.project_id = projects.id AND u.auth_user_id = auth.uid()
  )
);

-- 3. Policy cho bảng MACHINES
CREATE POLICY machine_access_policy ON machines
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM users 
    WHERE users.auth_user_id = auth.uid() 
    AND users.role IN ('super_admin', 'admin', 'admin_tong', 'superadmin')
  )
  OR
  project_id IN (SELECT id FROM projects)
);

-- 4. Policy cho bảng REPAIR_TICKETS (Phiếu sửa chữa)
CREATE POLICY repair_access_policy ON repair_tickets
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM users 
    WHERE users.auth_user_id = auth.uid() 
    AND users.role IN ('super_admin', 'admin', 'admin_tong', 'superadmin', 'warehouse_keeper')
  )
  OR
  machine_id IN (SELECT id FROM machines)
);

-- 5. Policy cho bảng WAREHOUSE_MATERIALS (Dữ liệu Vật tư/Phụ tùng)
CREATE POLICY warehouse_materials_access_policy ON warehouse_materials
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM users 
    WHERE users.auth_user_id = auth.uid() 
    AND users.role IN ('super_admin', 'admin', 'admin_tong', 'superadmin', 'warehouse_keeper')
  )
  OR
  project_id IN (SELECT id FROM projects)
);

-- 6. Policy cho bảng INVENTORY_TRANSACTIONS (Lịch sử Nhập/Xuất)
CREATE POLICY inventory_access_policy ON inventory_transactions
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM users 
    WHERE users.auth_user_id = auth.uid() 
    AND users.role IN ('super_admin', 'admin', 'admin_tong', 'superadmin', 'warehouse_keeper')
  )
  OR
  project_id IN (SELECT id FROM projects)
);

-- 7. Policy cho bảng MATERIAL_TICKETS & ITEMS (BM01)
CREATE POLICY material_tickets_access_policy ON material_tickets
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM users 
    WHERE users.auth_user_id = auth.uid() 
    AND users.role IN ('super_admin', 'admin', 'admin_tong', 'superadmin', 'warehouse_keeper')
  )
  OR
  repair_ticket_id IN (SELECT id FROM repair_tickets)
);

CREATE POLICY material_ticket_items_access_policy ON material_ticket_items
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM users 
    WHERE users.auth_user_id = auth.uid() 
    AND users.role IN ('super_admin', 'admin', 'admin_tong', 'superadmin', 'warehouse_keeper')
  )
  OR
  material_ticket_id IN (SELECT id FROM material_tickets)
);

-- 8. Policy cho bảng MACHINE_MODELS & PART_MACHINE_COMPATIBILITY
-- Admin có quyền tối cao
CREATE POLICY machine_models_admin_policy ON machine_models
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM users 
    WHERE users.auth_user_id = auth.uid() 
    AND users.role IN ('super_admin', 'admin', 'admin_tong', 'superadmin', 'Admin Tổng')
  )
);

-- Mọi người có quyền xem
CREATE POLICY machine_models_select_policy ON machine_models
FOR SELECT
USING (true);

-- Admin & Warehouse Keeper có quyền quản lý tương thích
CREATE POLICY compatibility_admin_policy ON part_machine_compatibility
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM users 
    WHERE users.auth_user_id = auth.uid() 
    AND users.role IN ('super_admin', 'admin', 'admin_tong', 'superadmin', 'Admin Tổng', 'warehouse_keeper')
  )
);

-- Mọi người có quyền xem tương thích
CREATE POLICY compatibility_select_policy ON part_machine_compatibility
FOR SELECT
USING (true);

-- 9. Cấp quyền truy cập cho role authenticated (Supabase Default)
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
