-- ====================================================================
-- 07_STOCK_TAKE_APPROVALS_2026.SQL
-- HỆ THỐNG DUYỆT LỆCH KHO TRỊ GIÁ CAO (TWO-STEP APPROVAL)
-- ====================================================================

-- 1. Bảng lưu trữ Yêu cầu duyệt điều chỉnh tồn kho
CREATE TABLE IF NOT EXISTS inventory_adjustment_requests (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    material_id UUID REFERENCES warehouse_materials(id) ON DELETE CASCADE,
    requested_by UUID REFERENCES auth.users(id),
    actual_count NUMERIC NOT NULL,
    system_stock NUMERIC NOT NULL,
    variance NUMERIC NOT NULL,
    monetary_value NUMERIC, -- Tổng tiền chênh lệch = abs(variance) * price
    status TEXT DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
    notes TEXT,
    company TEXT DEFAULT 'VINCONS',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    approved_by UUID REFERENCES auth.users(id),
    approved_at TIMESTAMPTZ
);

ALTER TABLE inventory_adjustment_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Enable read access for all users" ON inventory_adjustment_requests;
CREATE POLICY "Enable read access for all users" ON inventory_adjustment_requests FOR SELECT USING (true);

DROP POLICY IF EXISTS "Enable insert for auth users" ON inventory_adjustment_requests;
CREATE POLICY "Enable insert for auth users" ON inventory_adjustment_requests FOR INSERT WITH CHECK (true);

-- 2. Trigger tự update ngày giờ khi có phê duyệt
CREATE OR REPLACE FUNCTION update_adjustment_request_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_update_adjustment_request ON inventory_adjustment_requests;
CREATE TRIGGER trg_update_adjustment_request
BEFORE UPDATE ON inventory_adjustment_requests
FOR EACH ROW
EXECUTE FUNCTION update_adjustment_request_timestamp();
