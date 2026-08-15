-- ====================================================================
-- 22_SMART_PO_CART_SUGGESTIONS.SQL
-- HỆ TIÊN ĐOÁN NHU CẦU VẬT TƯ & TỐI ƯU HÓA MUA SẮM (PO)
-- ====================================================================

-- 0. Tạo bảng Yêu cầu mua hàng (nếu chưa có)
CREATE TABLE IF NOT EXISTS inventory_purchase_requests (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    material_id UUID REFERENCES warehouse_materials(id),
    quantity NUMERIC NOT NULL,
    supplier_info TEXT,
    notes TEXT,
    priority TEXT DEFAULT 'NORMAL', -- NORMAL, URGENT
    status TEXT DEFAULT 'PENDING',  -- PENDING, APPROVED, REJECTED, ORDERED
    project_id BIGINT REFERENCES projects(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Bật RLS và cấp quyền
ALTER TABLE inventory_purchase_requests ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Enable all for auth purchase requests" ON inventory_purchase_requests;
CREATE POLICY "Enable all for auth purchase requests" ON inventory_purchase_requests FOR ALL USING (true) WITH CHECK (true);

-- 1. Hàm tính toán mức tiêu thụ lịch sử và gợi ý số lượng (Smart Quantity)
CREATE OR REPLACE FUNCTION get_material_smart_stats(
    p_project_id BIGINT,
    p_material_code TEXT
)
RETURNS TABLE (
    material_code TEXT,
    avg_consumption_3m NUMERIC, -- Mức tiêu thụ tb/ngày (90 ngày qua)
    avg_consumption_6m NUMERIC, -- Mức tiêu thụ tb/ngày (180 ngày qua)
    suggested_quantity NUMERIC, -- Số lượng gợi ý đặt hàng
    days_to_depletion INTEGER,   -- Dự báo hết hàng sau X ngày
    current_negative_qty NUMERIC -- Số lượng đang thiếu hụt (nếu < 0)
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_total_3m NUMERIC;
    v_total_6m NUMERIC;
    v_avg_3m NUMERIC;
    v_avg_6m NUMERIC;
    v_current_stock NUMERIC;
    v_min_stock NUMERIC;
    v_negative_qty NUMERIC;
    v_days_3m INTEGER := 90;
    v_days_6m INTEGER := 180;
BEGIN
    -- 1. Lấy lượng xuất kho thực tế (BM01) trong 3 tháng và 6 tháng
    -- Logic: material_ticket_items -> material_tickets -> repair_tickets -> machines -> projects
    
    -- 3 tháng gần nhất
    SELECT COALESCE(SUM(mti.quantity_issued), 0) INTO v_total_3m
    FROM material_ticket_items mti
    JOIN material_tickets mt ON mti.material_ticket_id = mt.id
    JOIN repair_tickets rt ON mt.repair_ticket_id = rt.id
    JOIN machines m ON rt.machine_id = m.id
    WHERE mti.material_code = p_material_code
      AND m.project_id = p_project_id
      AND mti.created_at > (NOW() - INTERVAL '90 days');

    -- 6 tháng gần nhất
    SELECT COALESCE(SUM(mti.quantity_issued), 0) INTO v_total_6m
    FROM material_ticket_items mti
    JOIN material_tickets mt ON mti.material_ticket_id = mt.id
    JOIN repair_tickets rt ON mt.repair_ticket_id = rt.id
    JOIN machines m ON rt.machine_id = m.id
    WHERE mti.material_code = p_material_code
      AND m.project_id = p_project_id
      AND mti.created_at > (NOW() - INTERVAL '180 days');

    -- 2. Tính trung bình ngày
    v_avg_3m := v_total_3m / v_days_3m;
    v_avg_6m := v_total_6m / v_days_6m;

    -- 3. Lấy tồn kho hiện tại và ngưỡng ROP
    SELECT 
        (COALESCE(stock_vincons, 0) + COALESCE(stock_vinalpha, 0)),
        COALESCE(min_stock, 0)
    INTO v_current_stock, v_min_stock
    FROM warehouse_materials
    WHERE code = p_material_code
      AND project_id = p_project_id
    LIMIT 1;

    -- 4. Tính toán số lượng đang âm (phần hụt dưới ROP)
    v_negative_qty := CASE 
        WHEN v_current_stock < 0 THEN ABS(v_current_stock) 
        WHEN v_current_stock < v_min_stock THEN v_min_stock - v_current_stock
        ELSE 0 
    END;

    -- 5. Công thức gợi ý: (Mức tiêu thụ tb/ngày * 90 ngày) + Số lượng đang hụt
    -- Ưu tiên lấy mức tiêu thụ 3 tháng gần nhất để sát thực tế sản xuất hiện tại
    suggested_quantity := (v_avg_3m * 90) + v_negative_qty;
    
    -- 6. Tính toán dự báo ngày hết hàng
    IF v_avg_3m > 0 AND v_current_stock > 0 THEN
        days_to_depletion := FLOOR(v_current_stock / v_avg_3m);
    ELSE
        days_to_depletion := CASE WHEN v_current_stock <= 0 THEN 0 ELSE 999 END;
    END IF;

    RETURN QUERY SELECT 
        p_material_code, 
        ROUND(v_avg_3m, 3), 
        ROUND(v_avg_6m, 3), 
        CEIL(suggested_quantity), -- Làm tròn lên vì không thể đặt 0.5 cái bulong
        days_to_depletion,
        v_negative_qty;
END;
$$;

-- 2. RPC lấy danh sách NCC (Vendor) gợi ý cho nhóm vật tư
-- Giả định NCC được lưu trong trường 'supplier' hoặc 'manufacturer' của warehouse_materials
CREATE OR REPLACE FUNCTION get_vendor_suggestions_for_cart(
    p_material_codes TEXT[],
    p_project_id BIGINT
)
RETURNS TABLE (
    vendor_name TEXT,
    material_codes TEXT[]
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        COALESCE(supplier, 'Chưa xác định') as vendor_name,
        array_agg(code) as material_codes
    FROM warehouse_materials
    WHERE code = ANY(p_material_codes)
      AND project_id = p_project_id
    GROUP BY vendor_name;
END;
$$;
