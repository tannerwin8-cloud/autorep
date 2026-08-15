-- ====================================================================
-- 03_SYSTEM_UTILS_2026.SQL
-- NOTIFICATIONS, SEED DATA AND MISC UTILITIES
-- ====================================================================

-- 1. NOTIFICATIONS LOGIC
CREATE OR REPLACE FUNCTION notify_repair_status() RETURNS TRIGGER AS $$
BEGIN
    IF (OLD.status IS DISTINCT FROM NEW.status) THEN
        INSERT INTO notifications (project_name, title, message, type)
        VALUES (
            (SELECT project_name FROM machines WHERE id = NEW.machine_id),
            'Cập nhật trạng thái phiếu: ' || (SELECT code FROM machines WHERE id = NEW.machine_id),
            'Phiếu sửa chữa đã chuyển sang: ' || NEW.status,
            CASE WHEN NEW.status = 'completed' THEN 'success' ELSE 'info' END
        );
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_notify_repair ON repair_tickets;
CREATE TRIGGER trg_notify_repair AFTER UPDATE ON repair_tickets FOR EACH ROW EXECUTE FUNCTION notify_repair_status();

-- 2. SEED: REPORT SIGNERS (Sample)
INSERT INTO report_signers (department, role, name)
VALUES 
    ('KỸ THUẬT', 'Thủ kho', 'Lưu Kho'),
    ('KỸ THUẬT', 'Tổ trưởng / Trưởng ca sửa chữa', 'Lê Kỹ Thuật'),
    ('VINCONS', 'Cht / Trưởng ca / Đội trưởng', 'Nguyễn Quản Lý'),
    ('GLOBAL', 'Thủ kho', 'Thanh Kho'),
    ('GLOBAL', 'Tổ trưởng / Trưởng ca sửa chữa', 'Hoàng Kỹ Thuật'),
    ('GLOBAL', 'Cht / Trưởng ca / Đội trưởng', 'Trần Chỉ Huy')
ON CONFLICT (department, role) DO NOTHING;

-- 3. SEED: ERROR CODES (Sample)
INSERT INTO error_codes (code, description, fix_steps)
VALUES 
    ('E001', 'Quá nhiệt động cơ', 'Kiểm tra nước làm mát và dây curoa quạt'),
    ('E002', 'Áp suất dầu thấp', 'Kiểm tra mức dầu và lọc dầu'),
    ('E003', 'Lỗi hệ thống điện', 'Kiểm tra cầu chì và bình ắc quy'),
    ('E004', 'Lỗi thủy lực', 'Kiểm tra mức dầu thủy lực và các ống dẫn')
ON CONFLICT (code) DO NOTHING;

-- 4. MISC VIEW: TRANSACTION DASHBOARD
CREATE OR REPLACE VIEW v_inventory_summary AS
SELECT 
    m.code,
    m.name,
    m.stock as current_stock,
    m.min_stock as rop,
    COUNT(t.id) as total_transactions
FROM warehouse_materials m
LEFT JOIN inventory_transactions t ON m.id = t.material_id
GROUP BY m.id, m.code, m.name, m.stock, m.min_stock;
