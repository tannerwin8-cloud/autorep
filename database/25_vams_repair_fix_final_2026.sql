-- ====================================================================
-- 25_VAMS_REPAIR_FIX_FINAL_2026.SQL
-- Mục tiêu: Sửa triệt để lỗi Status, Vật tư và Người ký.
-- Date: 2026-03-25
-- ====================================================================

-- 1. Xóa sạch tất cả các phiên bản cũ của hàm để tránh lỗi "function not unique"
DO $$
DECLARE
    _sql text;
BEGIN
    SELECT string_agg(format('DROP FUNCTION %s(%s);', oid::regproc, pg_get_function_identity_arguments(oid)), ' ')
    INTO _sql
    FROM pg_proc
    WHERE proname = 'update_repair_ticket_v3'
      AND pronamespace = 'public'::regnamespace;
    
    IF _sql IS NOT NULL THEN
        EXECUTE _sql;
    END IF;
END $$;

-- 2. Xóa hàm helper cũ
DROP FUNCTION IF EXISTS prepare_material_ticket(UUID);

-- 3. Tạo lại hàm helper
CREATE OR REPLACE FUNCTION prepare_material_ticket(p_repair_id UUID)
RETURNS UUID AS $$
DECLARE
    v_id UUID;
BEGIN
    SELECT id INTO v_id FROM material_tickets WHERE repair_ticket_id = p_repair_id ORDER BY created_at DESC LIMIT 1;
    IF v_id IS NULL THEN
        INSERT INTO material_tickets (repair_ticket_id, ticket_code, status)
        VALUES (p_repair_id, 'VT-' || SUBSTRING(p_repair_id::TEXT, 1, 8), 'pending')
        RETURNING id INTO v_id;
    END IF;
    RETURN v_id;
END;
$$ LANGUAGE plpgsql;

-- 3. HÀM CHÍNH: update_repair_ticket_v3
CREATE OR REPLACE FUNCTION update_repair_ticket_v3(
    p_ticket_id       UUID,
    p_status          TEXT,
    p_service_type    TEXT,
    p_operator_name   TEXT,
    p_repair_team     TEXT,    -- Danh sách thợ
    p_description     TEXT,    -- Nội dung hư hỏng
    p_solution        TEXT,    -- Kết quả xử lý
    p_odo_hours       NUMERIC,
    p_odo_km          NUMERIC,
    p_entry_time      TIMESTAMPTZ,
    p_completion_time TIMESTAMPTZ,
    p_image_url       TEXT,
    p_materials       JSONB,   -- Mảng vật tư [{material_name, material_code, unit, quantity_requested, quantity_issued, quantity_returned, notes}]
    p_team_leader     TEXT DEFAULT NULL,
    p_warehouse_keeper TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_machine_id     UUID;
    v_machine        RECORD;
    v_mat_ticket_id  UUID;
    v_item           JSONB;
    v_hours_diff     NUMERIC;
BEGIN
    -- 1. Lấy thông tin tài sản & Khóa để tránh race condition
    SELECT machine_id INTO v_machine_id FROM repair_tickets WHERE id = p_ticket_id;
    SELECT * INTO v_machine FROM machines WHERE id = v_machine_id FOR UPDATE;
    
    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'Không tìm thấy thông tin thiết bị.');
    END IF;

    -- 2. Validate ODO (Nếu hoàn thành thì số giờ không được lùi)
    IF p_status = 'completed' AND p_odo_hours < COALESCE(v_machine.current_hours, 0) THEN
        RETURN jsonb_build_object('success', false, 'error', 
            'Số giờ máy (' || p_odo_hours || ') không thể thấp hơn số giờ hiện tại của máy (' || v_machine.current_hours || ').');
    END IF;

    -- 3. Cập nhật Phiếu sửa chữa (BM02)
    UPDATE repair_tickets SET
        status            = p_status::ticket_status,
        type              = p_service_type::maintenance_type,
        operator_name     = p_operator_name,
        repair_team       = p_repair_team,
        description       = p_description,
        solution          = p_solution,
        odo_hours         = p_odo_hours,
        odo_km            = p_odo_km,
        entry_time        = p_entry_time,
        completion_time   = p_completion_time,
        image_url         = p_image_url,
        team_leader       = p_team_leader,
        warehouse_keeper  = p_warehouse_keeper,
        updated_at        = NOW()
    WHERE id = p_ticket_id;

    -- 4. Cập nhật/Tạo Vật tư (BM01)
    v_mat_ticket_id := prepare_material_ticket(p_ticket_id);
    
    -- Xóa items cũ và chèn lại (Atomic Sync)
    DELETE FROM material_ticket_items WHERE material_ticket_id = v_mat_ticket_id;
    
    IF p_materials IS NOT NULL AND jsonb_array_length(p_materials) > 0 THEN
        FOR v_item IN SELECT * FROM jsonb_array_elements(p_materials) LOOP
            INSERT INTO material_ticket_items (
                material_ticket_id, material_name, material_code, unit,
                quantity_requested, quantity_issued, quantity_recovered, notes
            ) VALUES (
                v_mat_ticket_id,
                v_item->>'material_name',
                v_item->>'material_code',
                v_item->>'unit',
                COALESCE((v_item->>'quantity_requested')::NUMERIC, 0),
                COALESCE((v_item->>'quantity_issued')::NUMERIC, 0),
                COALESCE((v_item->>'quantity_returned')::NUMERIC, (v_item->>'quantity_recovered')::NUMERIC, 0),
                v_item->>'notes'
            );

            -- 5. Khấu trừ kho (Chỉ khi status = 'completed')
            IF p_status = 'completed' AND (v_item->>'material_code') IS NOT NULL AND (v_item->>'material_code') != '' THEN
                DECLARE
                    v_mat_id UUID;
                    v_qty_out NUMERIC := COALESCE((v_item->>'quantity_issued')::NUMERIC, 0);
                    v_txn_ref TEXT := 'REPAIR-' || p_ticket_id;
                BEGIN
                    IF v_qty_out > 0 THEN
                        -- Tìm vật tư trong kho (ưu tiên theo mã)
                        SELECT id INTO v_mat_id FROM warehouse_materials 
                        WHERE code = v_item->>'material_code' OR oem_code = v_item->>'material_code' LIMIT 1;

                        -- Chỉ trừ kho nếu chưa có transaction tương ứng (idempotency)
                        IF v_mat_id IS NOT NULL AND NOT EXISTS (
                            SELECT 1 FROM inventory_transactions WHERE material_id = v_mat_id AND reference_code = v_txn_ref
                        ) THEN
                            INSERT INTO inventory_transactions (material_id, transaction_type, quantity, reference_code, company)
                            VALUES (v_mat_id, 'OUT', v_qty_out, v_txn_ref, 
                                   CASE WHEN v_machine.project_name ILIKE '%VINALPHA%' THEN 'VINALPHA' ELSE 'VINCONS' END);

                            UPDATE warehouse_materials SET 
                                stock = stock - v_qty_out
                            WHERE id = v_mat_id;
                        END IF;
                    END IF;
                END;
            END IF;
        END LOOP;
    END IF;

    -- 6. Cập nhật số giờ máy & Nhật ký
    v_hours_diff := p_odo_hours - COALESCE(v_machine.current_hours, 0);
    IF v_hours_diff > 0 THEN
        -- Cập nhật machines
        UPDATE machines SET
            current_hours = p_odo_hours,
            current_km = GREATEST(current_km, p_odo_km),
            updated_at = NOW()
        WHERE id = v_machine_id;

        -- Ghi log giờ máy
        INSERT INTO hour_logs (machine_id, machine_code, old_hours, new_hours, source, reference_id, note)
        VALUES (v_machine_id, v_machine.code, v_machine.current_hours, p_odo_hours, 'repair', p_ticket_id::TEXT, 'Cập nhật từ phiếu sửa chữa');
    END IF;

    -- 7. Nếu là bảo dưỡng → Reset hạn bảo dưỡng
    IF p_service_type = 'maintenance' AND p_status = 'completed' THEN
        UPDATE machines SET
            last_maintenance_hours = p_odo_hours,
            next_maintenance_hours = p_odo_hours + COALESCE(maintenance_interval, 500),
            last_maintenance_date = NOW(),
            maintenance_status = 'HOẠT ĐỘNG'
        WHERE id = v_machine_id;
    END IF;

    RETURN jsonb_build_object('success', true);
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$;

-- 8. Cấp quyền
GRANT EXECUTE ON FUNCTION update_repair_ticket_v3 TO anon, authenticated, service_role;

SELECT 'Migration 25 (Final Fix) deployed' as status;
