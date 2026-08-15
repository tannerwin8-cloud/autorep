-- Bổ sung cột project_id cho các bảng kho để hỗ trợ lọc theo dự án (Global Project Filter)

-- 1. Bảng vật tư kho
ALTER TABLE warehouse_materials 
ADD COLUMN IF NOT EXISTS project_id BIGINT REFERENCES projects(id) ON DELETE SET NULL;

-- 2. Bảng giao dịch kho
ALTER TABLE inventory_transactions 
ADD COLUMN IF NOT EXISTS project_id BIGINT REFERENCES projects(id) ON DELETE SET NULL;

-- 3. Cập nhật RLS Policies (Fix lỗi column "project_id" does not exist)
DROP POLICY IF EXISTS inventory_project_policy ON inventory_transactions;
CREATE POLICY inventory_project_policy ON inventory_transactions
FOR ALL
USING (
  project_id IN (
    SELECT id FROM projects -- RLS của projects sẽ tự động lọc
  )
  OR
  EXISTS (
    SELECT 1 FROM users WHERE auth_user_id = auth.uid() AND role = 'superadmin'
  )
);

DROP POLICY IF EXISTS material_project_policy ON warehouse_materials;
CREATE POLICY material_project_policy ON warehouse_materials
FOR ALL
USING (
  project_id IN (
    SELECT id FROM projects
  )
  OR
  EXISTS (
    SELECT 1 FROM users WHERE auth_user_id = auth.uid() AND role = 'superadmin'
  )
);
