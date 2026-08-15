-- ====================================================================
-- 09_AUTO_MAP_WAREHOUSE_MODELS.SQL
-- ĐỒNG BỘ TỰ ĐỘNG DANH MỤC THIẾT BỊ VÀO KHO (TỪ MAINTENANCE STANDARDS)
-- ====================================================================

-- Hàm RPC này sẽ tự động lùng sục dữ liệu bảo dưỡng (Maintenance Standards)
-- Lấy tất cả các mã vật tư đang được khai báo cho "Máy nào / Model nào"
-- Sau đó tự động map (gắn thẻ) ngược lại vào bảng warehouse_materials.

DROP FUNCTION IF EXISTS sync_warehouse_models_from_maintenance();
CREATE OR REPLACE FUNCTION sync_warehouse_models_from_maintenance()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_updated_count INT := 0;
BEGIN
    -- Sử dụng CTE (Bảng tạm) để tối ưu hóa hiệu suất (Tránh Full Table Scan gây Timeout)
    WITH mapped_data AS (
       SELECT 
           LOWER(m.part_code) as p_code,
           LOWER(m.donaldson_code) as d_code,
           m.model_ref,
           m.machine_code
       FROM maintenance_standards m
       WHERE m.part_code IS NOT NULL OR m.donaldson_code IS NOT NULL
    ),
    grouped_data AS (
       SELECT 
           w.id as w_id,
           array_agg(DISTINCT md.model_ref) FILTER (WHERE md.model_ref IS NOT NULL) as models,
           array_agg(DISTINCT md.machine_code) FILTER (WHERE md.machine_code IS NOT NULL) as machines
       FROM warehouse_materials w
       JOIN mapped_data md ON (LOWER(w.code) = md.p_code OR LOWER(w.code) = md.d_code)
       GROUP BY w.id
    )
    UPDATE warehouse_materials w
    SET compatible_models = ARRAY(
        SELECT DISTINCT unnest(
            COALESCE(w.compatible_models, '{}'::text[]) || 
            COALESCE(g.models, '{}'::text[]) ||
            COALESCE(g.machines, '{}'::text[])
        )
    )
    FROM grouped_data g
    WHERE w.id = g.w_id;

    GET DIAGNOSTICS v_updated_count = ROW_COUNT;

    RETURN jsonb_build_object(
        'success', true,
        'message', 'Đã tự động Extract và Map Model Thiết Bị vào Vật tư kho!',
        'updated_count', v_updated_count
    );
END;
$$;
