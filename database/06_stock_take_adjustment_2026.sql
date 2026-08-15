-- ====================================================================
-- 06_STOCK_TAKE_ADJUSTMENT_2026.SQL
-- XỬ LÝ KIỂM KÊ KHO HÀNG (WMS STOCK-TAKE)
-- ====================================================================

-- 1. Create an RPC to process the stock-take variance automatically
DROP FUNCTION IF EXISTS process_stock_take_variances(JSONB, UUID, TEXT);
CREATE OR REPLACE FUNCTION process_stock_take_variances(
    p_variances JSONB,        -- [{"material_id": "uuid", "actual": 15, "system": 10, "variance": 5}]
    p_user_id UUID,
    p_company TEXT DEFAULT 'VINCONS'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_item JSONB;
    v_mat_id UUID;
    v_actual NUMERIC;
    v_variance NUMERIC;
    v_ref_code TEXT;
    v_count INT := 0;
BEGIN
    -- Tạo mã phiếu kiểm kê ngẫu nhiên theo Timestamp thời gian thực
    v_ref_code := 'ADJ-' || to_char(NOW(), 'YYYYMMDD-HH24MI');

    -- Lặp qua từng item trong mảng JSON 
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_variances)
    LOOP
        v_mat_id := (v_item->>'material_id')::UUID;
        v_actual := (v_item->>'actual')::NUMERIC;
        v_variance := (v_item->>'variance')::NUMERIC;

        -- Lệch dương (Thực tế đếm được nhiều hơn Hệ thống đang lưu) => Tạo phiếu NHẬP bù
        IF v_variance > 0 THEN
            INSERT INTO inventory_transactions (material_id, transaction_type, quantity, reference_code, company, created_by)
            VALUES (v_mat_id, 'IN', v_variance, v_ref_code || '-THUA', p_company, p_user_id);
            v_count := v_count + 1;
            
        -- Lệch âm (Thực tế đếm được ít hơn Hệ thống đang lưu) => Tạo phiếu XUẤT bù (Hao hụt)
        ELSIF v_variance < 0 THEN
            INSERT INTO inventory_transactions (material_id, transaction_type, quantity, reference_code, company, created_by)
            VALUES (v_mat_id, 'OUT', abs(v_variance), v_ref_code || '-THIEU', p_company, p_user_id);
            v_count := v_count + 1;
        END IF;

        -- Update direct stock (Dựa theo thiết kế kế toán đa công ty)
        -- Phép toán (stock - stock_vincons + v_actual) giữ cho tổng kho hai công ty cân bằng
        IF p_company = 'VINCONS' THEN
            UPDATE warehouse_materials 
            SET stock_vincons = v_actual, 
                stock = (COALESCE(stock, 0) - COALESCE(stock_vincons, 0) + v_actual) 
            WHERE id = v_mat_id;
        ELSIF p_company = 'VINALPHA' THEN
            UPDATE warehouse_materials 
            SET stock_vinalpha = v_actual, 
                stock = (COALESCE(stock, 0) - COALESCE(stock_vinalpha, 0) + v_actual) 
            WHERE id = v_mat_id;
        ELSE
            UPDATE warehouse_materials SET stock = v_actual WHERE id = v_mat_id;
        END IF;

    END LOOP;

    -- Quét qua trả về kết quả số mã hàng đã phải cắt gọt phiếu bù trừ
    RETURN jsonb_build_object(
        'success', true, 
        'adjusted_items_count', v_count, 
        'batch_reference_code', v_ref_code
    );
END;
$$;
