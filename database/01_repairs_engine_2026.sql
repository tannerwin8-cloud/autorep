-- ====================================================================
-- 01_REPAIRS_ENGINE_2026.SQL
-- CONSOLIDATED REPAIR BUSINESS LOGIC (BM01 & BM02)
-- ====================================================================

-- 1. SUBMISSION LOGIC (Create Ticket)
CREATE OR REPLACE FUNCTION submit_repair_ticket_v2(
    p_machine_id UUID,
    p_entry_time TIMESTAMPTZ,
    p_odo_hours NUMERIC,
    p_odo_km NUMERIC,
    p_operator_name TEXT,
    p_description TEXT,
    p_service_type TEXT, -- 'repair' or 'maintenance'
    p_image_url TEXT DEFAULT NULL,
    p_signature_url TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_ticket_id UUID;
    v_machine RECORD;
    v_hours_added NUMERIC;
    v_new_hours NUMERIC;
    v_next_maint NUMERIC;
    v_interval NUMERIC;
    v_status TEXT;
    v_remaining NUMERIC;
BEGIN
    SELECT * INTO v_machine FROM machines WHERE id = p_machine_id FOR UPDATE;
    IF NOT FOUND THEN RETURN jsonb_build_object('success', false, 'error', 'Machine not found'); END IF;

    -- 1. Validation Logic
    IF p_odo_hours < COALESCE(v_machine.current_hours, 0) THEN
        RETURN jsonb_build_object('success', false, 'error', 'Số giờ mới (' || p_odo_hours || ') không thể thấp hơn số giờ hiện tại (' || v_machine.current_hours || ')');
    END IF;

    -- Create Repair Ticket
    INSERT INTO repair_tickets (
        machine_id, entry_time, request_date, odo_hours, odo_km, operator_name, description, status, type, image_url, signature_requester
    ) VALUES (
        p_machine_id, p_entry_time, p_entry_time, p_odo_hours, p_odo_km, p_operator_name, p_description, 'pending', p_service_type::maintenance_type, p_image_url, p_signature_url
    ) RETURNING id INTO v_ticket_id;

    INSERT INTO repair_ticket_items (ticket_id, request_content) VALUES (v_ticket_id, p_description);

    -- Update Machine Stats
    v_hours_added := p_odo_hours - COALESCE(v_machine.current_hours, 0);
    IF v_hours_added > 0 THEN
        INSERT INTO daily_logs (machine_id, machine_code, date, hours_added, note) 
        VALUES (p_machine_id, v_machine.code, p_entry_time::DATE, v_hours_added, 'Tự động từ phiếu ' || p_service_type || ' #' || SUBSTRING(v_ticket_id::TEXT, 1, 8))
        ON CONFLICT ON CONSTRAINT unique_machine_date DO UPDATE SET hours_added = daily_logs.hours_added + EXCLUDED.hours_added;
        
        -- Audit Log
        INSERT INTO hour_logs (machine_id, machine_code, old_hours, new_hours, source, reference_id, note)
        VALUES (p_machine_id, v_machine.code, COALESCE(v_machine.current_hours, 0), p_odo_hours, 'repair_ticket', v_ticket_id::TEXT, 'Bắt đầu phiếu ' || p_service_type);
    END IF;

    v_new_hours := p_odo_hours;
    v_interval := COALESCE(v_machine.maintenance_interval, 500);

    IF p_service_type = 'maintenance' THEN
        v_next_maint := v_new_hours + v_interval;
        UPDATE machines SET last_maintenance_date = p_entry_time::DATE, odo_gio_thuc_hien_bd = v_new_hours,
            last_maintenance_hours = v_new_hours, next_maintenance_hours = v_next_maint, odo_gio_bd_ke_tiep = v_next_maint,
            maintenance_status = 'HOẠT ĐỘNG', status = 'active', current_km = GREATEST(current_km, p_odo_km), updated_at = NOW()
        WHERE id = p_machine_id;
    ELSE
        v_next_maint := COALESCE(v_machine.next_maintenance_hours, 0);
        IF v_next_maint = 0 THEN v_next_maint := CEIL((v_new_hours + 1) / v_interval) * v_interval; END IF;
        v_remaining := v_next_maint - v_new_hours;
        UPDATE machines SET next_maintenance_hours = v_next_maint, odo_gio_bd_ke_tiep = v_next_maint,
            maintenance_status = CASE WHEN v_remaining <= 0 THEN 'QUÁ HẠN' WHEN v_remaining <= 50 THEN 'SẮP ĐẾN HẠN' ELSE 'HOẠT ĐỘNG' END,
            current_km = GREATEST(current_km, p_odo_km), updated_at = NOW() WHERE id = p_machine_id;
    END IF;

    RETURN jsonb_build_object('success', true, 'ticket_id', v_ticket_id);
END;
$$;

-- 2. UPDATE & COMPLETION LOGIC (BM02 + Material Sync BM01 + Stock Deduction)
DROP FUNCTION IF EXISTS update_repair_ticket_v3;
CREATE OR REPLACE FUNCTION update_repair_ticket_v3(
    p_ticket_id UUID,
    p_status TEXT,
    p_service_type TEXT,
    p_operator_name TEXT,
    p_repair_team TEXT,
    p_description TEXT,
    p_solution TEXT,
    p_odo_hours NUMERIC,
    p_odo_km NUMERIC,
    p_entry_time TIMESTAMPTZ,
    p_completion_time TIMESTAMPTZ,
    p_image_url TEXT,
    p_materials JSONB -- Array of material items
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_machine_id UUID;
    v_machine RECORD;
    v_hours_added NUMERIC;
    v_new_hours NUMERIC;
    v_next_maint NUMERIC;
    v_interval NUMERIC;
    v_status TEXT;
    v_remaining NUMERIC;
    v_mat_ticket_id UUID;
    v_item JSONB;
    v_qty_rec NUMERIC;
BEGIN
    SELECT machine_id INTO v_machine_id FROM repair_tickets WHERE id = p_ticket_id;
    SELECT * INTO v_machine FROM machines WHERE id = v_machine_id FOR UPDATE;
    IF NOT FOUND THEN RETURN jsonb_build_object('success', false, 'error', 'Machine not found'); END IF;

    -- 1. Validation Logic
    IF p_odo_hours < COALESCE(v_machine.current_hours, 0) AND p_status = 'completed' THEN
        RETURN jsonb_build_object('success', false, 'error', 'Số giờ mới (' || p_odo_hours || ') không thể thấp hơn số giờ hiện tại (' || v_machine.current_hours || ') khi hoàn thành');
    END IF;

    -- Update Ticket Core
    UPDATE repair_tickets SET
        status = p_status::ticket_status, type = p_service_type::maintenance_type, operator_name = p_operator_name,
        repair_team = p_repair_team, description = p_description, odo_hours = p_odo_hours, odo_km = p_odo_km,
        entry_time = p_entry_time, completion_time = p_completion_time, image_url = p_image_url, updated_at = NOW()
    WHERE id = p_ticket_id;

    UPDATE repair_ticket_items SET request_content = p_description, technical_solution = p_solution WHERE ticket_id = p_ticket_id;

    -- Sync Materials (BM01)
    IF p_materials IS NOT NULL THEN
        SELECT id INTO v_mat_ticket_id FROM material_tickets WHERE repair_ticket_id = p_ticket_id ORDER BY created_at DESC LIMIT 1;
        IF v_mat_ticket_id IS NULL THEN
            INSERT INTO material_tickets (repair_ticket_id, ticket_code, status) VALUES (p_ticket_id, 'VT-' || SUBSTRING(p_ticket_id::TEXT, 1, 8), 'pending') RETURNING id INTO v_mat_ticket_id;
        END IF;

        DELETE FROM material_ticket_items WHERE material_ticket_id = v_mat_ticket_id;
        
        FOR v_item IN SELECT * FROM jsonb_array_elements(p_materials) LOOP
            v_qty_rec := COALESCE((v_item->>'quantity_returned')::NUMERIC, (v_item->>'quantity_recovered')::NUMERIC, 0);
            INSERT INTO material_ticket_items (material_ticket_id, material_name, material_code, unit, quantity_requested, quantity_issued, quantity_recovered, notes)
            VALUES (v_mat_ticket_id, v_item->>'material_name', v_item->>'material_code', v_item->>'unit', 
                   COALESCE((v_item->>'quantity_requested')::NUMERIC, 0), COALESCE((v_item->>'quantity_issued')::NUMERIC, 0), v_qty_rec, v_item->>'notes');

                    -- Deduct stock if COMPLETED
                    IF p_status = 'completed' AND (v_item->>'material_code') IS NOT NULL THEN
                        DECLARE
                            v_mat_id UUID;
                            v_qty_out NUMERIC;
                            v_current_stock NUMERIC;
                            v_txn_ref TEXT := 'REPAIR-' || p_ticket_id::TEXT;
                        BEGIN
                            v_qty_out := COALESCE((v_item->>'quantity_issued')::NUMERIC, 0);
                            IF v_qty_out > 0 THEN
                                SELECT id, stock INTO v_mat_id, v_current_stock FROM warehouse_materials 
                                WHERE code = v_item->>'material_code' OR oem_code = v_item->>'material_code' LIMIT 1;
                                
                                IF v_mat_id IS NOT NULL THEN
                                    -- Stock Validation
                                    IF v_current_stock < v_qty_out THEN
                                        RAISE EXCEPTION 'Mã vật tư % không đủ tồn kho (Hiện có: %, Cần: %)', 
                                            v_item->>'material_code', v_current_stock, v_qty_out;
                                    END IF;

                                    IF NOT EXISTS (SELECT 1 FROM inventory_transactions WHERE material_id = v_mat_id AND reference_code = v_txn_ref) THEN
                                        INSERT INTO inventory_transactions (material_id, transaction_type, quantity, reference_code, company)
                                        VALUES (v_mat_id, 'OUT', v_qty_out, v_txn_ref, 'VINCONS');
                                        UPDATE warehouse_materials SET stock = stock - v_qty_out, stock_vincons = stock_vincons - v_qty_out WHERE id = v_mat_id;
                                    END IF;
                                END IF;
                            END IF;
                        END;
                    END IF;
        END LOOP;
    END IF;

    -- Update Machine Counters
    v_hours_added := p_odo_hours - COALESCE(v_machine.current_hours, 0);
    IF v_hours_added > 0 THEN
        INSERT INTO daily_logs (machine_id, machine_code, date, hours_added, note) 
        VALUES (v_machine_id, v_machine.code, p_entry_time::DATE, v_hours_added, 'Cập nhật từ phiếu #' || SUBSTRING(p_ticket_id::TEXT, 1, 8))
        ON CONFLICT ON CONSTRAINT unique_machine_date DO UPDATE SET hours_added = daily_logs.hours_added + EXCLUDED.hours_added;

        -- Audit Log
        INSERT INTO hour_logs (machine_id, machine_code, old_hours, new_hours, source, reference_id, note)
        VALUES (v_machine_id, v_machine.code, COALESCE(v_machine.current_hours, 0), p_odo_hours, 'repair_ticket', p_ticket_id::TEXT, 'Cập nhật/Hoàn thành phiếu');
    END IF;

    v_new_hours := GREATEST(COALESCE(v_machine.current_hours, 0), p_odo_hours);
    v_interval := COALESCE(v_machine.maintenance_interval, 500);

    IF p_service_type = 'maintenance' THEN
        v_next_maint := v_new_hours + v_interval;
        UPDATE machines SET last_maintenance_date = p_entry_time::DATE, odo_gio_thuc_hien_bd = v_new_hours,
            last_maintenance_hours = v_new_hours, next_maintenance_hours = v_next_maint, odo_gio_bd_ke_tiep = v_next_maint,
            maintenance_status = 'HOẠT ĐỘNG', status = 'active', current_km = GREATEST(current_km, p_odo_km), current_hours = v_new_hours, updated_at = NOW()
        WHERE id = v_machine_id;
    ELSE
        v_next_maint := COALESCE(v_machine.next_maintenance_hours, 0);
        IF v_next_maint = 0 THEN v_next_maint := CEIL((v_new_hours + 1) / v_interval) * v_interval; END IF;
        v_remaining := v_next_maint - v_new_hours;
        UPDATE machines SET current_hours = v_new_hours, current_km = GREATEST(current_km, p_odo_km),
            maintenance_status = CASE WHEN v_remaining <= 0 THEN 'QUÁ HẠN' WHEN v_remaining <= 50 THEN 'SẮP ĐẾN HẠN' ELSE 'HOẠT ĐỘNG' END, updated_at = NOW()
        WHERE id = v_machine_id;
    END IF;

    RETURN jsonb_build_object('success', true);
END;
$$;
