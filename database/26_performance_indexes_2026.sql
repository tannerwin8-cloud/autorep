-- ====================================================================
-- 26_PERFORMANCE_INDEXES_2026.SQL
-- OPTIMIZING JOIN AND RLS PERFORMANCE WITH MISSING INDEXES
-- ====================================================================

-- 1. CORE TABLE INDEXES
CREATE INDEX IF NOT EXISTS idx_users_auth_user_id ON users(auth_user_id);
CREATE INDEX IF NOT EXISTS idx_project_members_user_id ON project_members(user_id);
CREATE INDEX IF NOT EXISTS idx_project_members_project_id ON project_members(project_id);

-- 2. MACHINE & LOG INDEXES
CREATE INDEX IF NOT EXISTS idx_machines_project_id ON machines(project_id);
CREATE INDEX IF NOT EXISTS idx_machines_code ON machines(code);
CREATE INDEX IF NOT EXISTS idx_daily_logs_machine_id ON daily_logs(machine_id);
CREATE INDEX IF NOT EXISTS idx_daily_logs_date ON daily_logs(date);

-- 3. REPAIR & MATERIAL TICKETS INDEXES
CREATE INDEX IF NOT EXISTS idx_repair_tickets_machine_id ON repair_tickets(machine_id);
CREATE INDEX IF NOT EXISTS idx_repair_tickets_status ON repair_tickets(status);
CREATE INDEX IF NOT EXISTS idx_repair_ticket_items_ticket_id ON repair_ticket_items(ticket_id);
CREATE INDEX IF NOT EXISTS idx_material_tickets_repair_ticket_id ON material_tickets(repair_ticket_id);
CREATE INDEX IF NOT EXISTS idx_material_ticket_items_material_ticket_id ON material_ticket_items(material_ticket_id);

-- 4. WAREHOUSE & INVENTORY INDEXES
CREATE INDEX IF NOT EXISTS idx_inventory_transactions_material_id ON inventory_transactions(material_id);
CREATE INDEX IF NOT EXISTS idx_inventory_transactions_project_id ON inventory_transactions(project_id);
CREATE INDEX IF NOT EXISTS idx_inventory_transactions_created_at ON inventory_transactions(created_at);
CREATE INDEX IF NOT EXISTS idx_warehouse_materials_code ON warehouse_materials(code);
CREATE INDEX IF NOT EXISTS idx_warehouse_materials_oem_code ON warehouse_materials(oem_code);
CREATE INDEX IF NOT EXISTS idx_warehouse_materials_project_id ON warehouse_materials(project_id);

-- 5. MAINTENANCE HISTORY
CREATE INDEX IF NOT EXISTS idx_maintenance_history_machine_id ON maintenance_history(machine_id);
CREATE INDEX IF NOT EXISTS idx_maintenance_history_date ON maintenance_history(date);
