-- ====================================================================
-- 02_WAREHOUSE_WMS_2026.SQL
-- WAREHOUSE MANAGEMENT SYSTEM (WMS) LOGIC
-- ====================================================================

-- 1. RPC: Get Urgent Reorders (ROP Calculation)
DROP FUNCTION IF EXISTS get_urgent_reorders();
CREATE OR REPLACE FUNCTION get_urgent_reorders()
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
    AND wm.min_stock > 0 -- Tránh các mã không cài ngưỡng ROP
    ORDER BY ((COALESCE(wm.stock_vincons, 0) + COALESCE(wm.stock_vinalpha, 0)) - wm.min_stock) ASC;
END;
$$;

-- 2. RPC: Get Deadstock Materials (No OUT in 90 days)
DROP FUNCTION IF EXISTS get_deadstock_materials();
CREATE OR REPLACE FUNCTION get_deadstock_materials()
RETURNS TABLE (
    id UUID, code TEXT, name TEXT, current_stock NUMERIC, last_out_date TIMESTAMPTZ
) 
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        wm.id, wm.code, wm.name, wm.stock,
        (SELECT MAX(it.created_at) FROM inventory_transactions it WHERE it.material_id = wm.id AND it.transaction_type = 'OUT') as last_out_date
    FROM warehouse_materials wm
    WHERE wm.stock > 0
    AND NOT EXISTS (
        SELECT 1 FROM inventory_transactions it 
        WHERE it.material_id = wm.id AND it.transaction_type = 'OUT' AND it.created_at > (NOW() - INTERVAL '90 days')
    )
    ORDER BY wm.stock DESC;
END;
$$;

-- 3. RPC: Assign Material Location
DROP FUNCTION IF EXISTS assign_material_location(UUID, TEXT);
CREATE OR REPLACE FUNCTION assign_material_location(p_material_id UUID, p_location_code TEXT)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
    v_loc_id UUID;
    v_parts TEXT[] := string_to_array(p_location_code, '-');
BEGIN
    INSERT INTO inventory_locations (code, zone, aisle, shelf)
    VALUES (
        UPPER(p_location_code), 
        UPPER(COALESCE(v_parts[1], 'ZONE-1')), 
        UPPER(COALESCE(v_parts[2], 'AISLE-1')), 
        UPPER(COALESCE(v_parts[3], 'SHELF-1'))
    )
    ON CONFLICT (code) DO UPDATE SET updated_at = NOW()
    RETURNING id INTO v_loc_id;

    UPDATE warehouse_materials SET location_id = v_loc_id, location = p_location_code WHERE id = p_material_id;
END;
$$;

-- 4. RPC: Get Most Used Materials
DROP FUNCTION IF EXISTS get_most_used_materials(INTEGER);
CREATE OR REPLACE FUNCTION get_most_used_materials(p_days INTEGER DEFAULT 7)
RETURNS TABLE (
    material_id UUID, code TEXT, name TEXT, total_used NUMERIC, transaction_count BIGINT
) 
LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
    RETURN QUERY
    SELECT wm.id, wm.code, wm.name, SUM(it.quantity) as total_used, COUNT(it.id) as transaction_count
    FROM warehouse_materials wm
    JOIN inventory_transactions it ON it.material_id = wm.id
    WHERE it.transaction_type = 'OUT' AND it.created_at > (NOW() - (p_days || ' days')::INTERVAL)
    GROUP BY wm.id, wm.code, wm.name
    ORDER BY total_used DESC LIMIT 10;
END;
$$;

-- 5. Trigger for Daily Usage Forecast (Optimized to run only on OUT transactions)
CREATE OR REPLACE FUNCTION calculate_daily_usage() RETURNS TRIGGER AS $$
BEGIN
    IF (NEW.transaction_type = 'OUT') THEN
        UPDATE warehouse_materials SET daily_usage = (
            SELECT COALESCE(SUM(quantity), 0) / 30.0 FROM inventory_transactions
            WHERE material_id = NEW.material_id AND transaction_type = 'OUT' AND created_at > (NOW() - INTERVAL '30 days')
        ) WHERE id = NEW.material_id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_calc_usage ON inventory_transactions;
CREATE TRIGGER trg_calc_usage AFTER INSERT ON inventory_transactions FOR EACH ROW EXECUTE FUNCTION calculate_daily_usage();
