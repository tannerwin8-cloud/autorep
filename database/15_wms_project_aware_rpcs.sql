-- WAREHOUSE MANAGEMENT SYSTEM (WMS) LOGIC - PROJECT AWARE VERSION
-- Chuyên gia Hệ thống: Cập nhật các hàm RPC để hỗ trợ cô lập dữ liệu theo dự án (Project Isolation)

-- 1. RPC: Get Urgent Reorders (ROP Calculation) - Thêm tham số p_project_id
DROP FUNCTION IF EXISTS get_urgent_reorders(BIGINT);
CREATE OR REPLACE FUNCTION get_urgent_reorders(p_project_id BIGINT DEFAULT NULL)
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
        wm.id, wm.code, wm.name, wm.oem_code,
        (COALESCE(wm.stock_vincons, 0) + COALESCE(wm.stock_vinalpha, 0)) as current_stock,
        COALESCE(wm.min_stock, 0) as rop,
        COALESCE(wm.daily_usage, 0) as daily_usage,
        wm.unit
    FROM warehouse_materials wm
    WHERE (COALESCE(wm.stock_vincons, 0) + COALESCE(wm.stock_vinalpha, 0)) < COALESCE(wm.min_stock, 0)
    AND wm.min_stock > 0
    AND (p_project_id IS NULL OR wm.project_id = p_project_id) -- Lọc theo dự án
    ORDER BY ((COALESCE(wm.stock_vincons, 0) + COALESCE(wm.stock_vinalpha, 0)) - wm.min_stock) ASC;
END;
$$;

-- 2. RPC: Get Deadstock Materials - Thêm tham số p_project_id
DROP FUNCTION IF EXISTS get_deadstock_materials(BIGINT);
CREATE OR REPLACE FUNCTION get_deadstock_materials(p_project_id BIGINT DEFAULT NULL)
RETURNS TABLE (
    id UUID, code TEXT, name TEXT, current_stock NUMERIC, last_out_date TIMESTAMPTZ
) 
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        wm.id, wm.code, wm.name, wm.stock_vincons + wm.stock_vinalpha,
        (SELECT MAX(it.created_at) FROM inventory_transactions it WHERE it.material_id = wm.id AND it.transaction_type = 'OUT') as last_out_date
    FROM warehouse_materials wm
    WHERE (wm.stock_vincons + wm.stock_vinalpha) > 0
    AND (p_project_id IS NULL OR wm.project_id = p_project_id)
    AND NOT EXISTS (
        SELECT 1 FROM inventory_transactions it 
        WHERE it.material_id = wm.id AND it.transaction_type = 'OUT' AND it.created_at > (NOW() - INTERVAL '90 days')
    )
    ORDER BY (wm.stock_vincons + wm.stock_vinalpha) DESC;
END;
$$;

-- 3. RPC: Get Most Used Materials - Thêm tham số p_project_id
DROP FUNCTION IF EXISTS get_most_used_materials(INTEGER, BIGINT);
CREATE OR REPLACE FUNCTION get_most_used_materials(p_days INTEGER DEFAULT 7, p_project_id BIGINT DEFAULT NULL)
RETURNS TABLE (
    material_id UUID, code TEXT, name TEXT, total_used NUMERIC, transaction_count BIGINT
) 
LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
    RETURN QUERY
    SELECT wm.id, wm.code, wm.name, SUM(it.quantity) as total_used, COUNT(it.id) as transaction_count
    FROM warehouse_materials wm
    JOIN inventory_transactions it ON it.material_id = wm.id
    WHERE it.transaction_type = 'OUT' 
    AND it.created_at > (NOW() - (p_days || ' days')::INTERVAL)
    AND (p_project_id IS NULL OR wm.project_id = p_project_id)
    GROUP BY wm.id, wm.code, wm.name
    ORDER BY total_used DESC LIMIT 10;
END;
$$;
