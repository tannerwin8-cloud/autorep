-- Row Level Security (RLS) Policies for Vincons Asset Management System (VAMS)
-- Sửa lỗi so khớp kiểu dữ liệu: auth.uid() (UUID) vs id (BIGINT)

-- 1. Kích hoạt RLS (Nếu chưa có)
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE machines ENABLE ROW LEVEL SECURITY;
ALTER TABLE repair_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_transactions ENABLE ROW LEVEL SECURITY;

-- 2. Xóa các policy cũ để ghi đè (Nếu có)
DROP POLICY IF EXISTS project_access_policy ON projects;
DROP POLICY IF EXISTS machine_project_policy ON machines;
DROP POLICY IF EXISTS repair_project_policy ON repair_tickets;
DROP POLICY IF EXISTS inventory_project_policy ON inventory_transactions;

-- 3. Policy cho bảng Projects
-- Chỉnh sửa: So khớp auth.uid() với users.auth_user_id (UUID) thay vì users.id (BIGINT)
CREATE POLICY project_access_policy ON projects
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM project_members pm
    JOIN users u ON pm.user_id = u.id
    WHERE pm.project_id = projects.id AND u.auth_user_id = auth.uid()
  ) 
  OR 
  EXISTS (
    SELECT 1 FROM users WHERE auth_user_id = auth.uid() AND role = 'superadmin'
  )
);

-- 4. Policy cho bảng Machines (Lọc theo dự án mà user có quyền)
CREATE POLICY machine_project_policy ON machines
FOR ALL
USING (
  project_id IN (
    SELECT id FROM projects -- RLS của projects sẽ tự động lọc dữ liệu này
  )
  OR
  EXISTS (
    SELECT 1 FROM users WHERE auth_user_id = auth.uid() AND role = 'superadmin'
  )
);

-- 5. Policy cho Repair Tickets
CREATE POLICY repair_project_policy ON repair_tickets
FOR ALL
USING (
  machine_id IN (
    SELECT id FROM machines -- Các máy đã được lọc bởi RLS của máy
  )
);

-- 6. Policy cho Inventory Transactions (Dữ liệu Kho)
CREATE POLICY inventory_project_policy ON inventory_transactions
FOR ALL
USING (
  project_id IN (
    SELECT id FROM projects
  )
);
