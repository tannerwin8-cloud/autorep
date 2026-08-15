-- RE-INITIALIZE WMS RPCS (FINAL REFIX)
-- Chuyên gia Hệ thống: Khắc phục lỗi "Structure mismatch" bằng cách đổi tên hàm để reset cache/signature hoàn toàn.

-- 1. Xóa các hàm cũ liên quan
DROP FUNCTION IF EXISTS get_urgent_reorders();
DROP FUNCTION IF EXISTS get_urgent_reorders(BIGINT);
DROP FUNCTION IF EXISTS get_urgent_reorders(INTEGER);

-- 2. Tạo hàm mới với tên khác để đảm bảo không bị cache signature lệch
CREATE OR REPLACE FUNCTION get_urgent_stock_items(p_project_id BIGINT DEFAULT NULL)
RETURNS TABLE (
    material_id UUID,
    code TEXT,
    name TEXT,
    oem_code TEXT,
    current_stock NUMERIC,
    rop NUMERIC,
    daily_usage NUMERIC,
    unit TEXT
) 
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        wm.id::UUID, 
        wm.code::TEXT, 
        wm.name::TEXT, 
        wm.oem_code::TEXT,
        COALESCE(wm.stock, 0)::NUMERIC,
        COALESCE(wm.min_stock, 0)::NUMERIC,
        COALESCE(wm.daily_usage, 0)::NUMERIC,
        wm.unit::TEXT
    FROM warehouse_materials wm
    WHERE (p_project_id IS NULL OR wm.project_id = p_project_id)
      AND COALESCE(wm.stock, 0) < COALESCE(wm.min_stock, 0)
      AND wm.min_stock > 0
    ORDER BY (COALESCE(wm.stock, 0) - wm.min_stock) ASC;
END;
$$;
