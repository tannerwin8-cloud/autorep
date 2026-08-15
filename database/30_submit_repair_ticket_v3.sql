-- ====================================================================
-- 30_SUBMIT_REPAIR_TICKET_V3.SQL
-- HIGH-PERFORMANCE CONSOLIDATED TRANSACTION-SAFE TICKET SUBMISSION
-- ====================================================================

-- 1. CLEAN UP DUPLICATE DAILY LOGS (to prevent constraint failure)
DELETE FROM public.daily_logs a USING public.daily_logs b
WHERE a.id < b.id 
  AND a.machine_id = b.machine_id 
  AND a.date = b.date;

-- 2. SCHEMA ALIGNMENT (Ensure all columns & constraints exist)
ALTER TABLE public.repair_tickets 
ADD COLUMN IF NOT EXISTS project_id BIGINT REFERENCES public.projects(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS project_name TEXT,
ADD COLUMN IF NOT EXISTS machine_code TEXT;

ALTER TABLE public.material_tickets
ADD COLUMN IF NOT EXISTS project_id BIGINT REFERENCES public.projects(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS project_name TEXT,
ADD COLUMN IF NOT EXISTS machine_id UUID REFERENCES public.machines(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS machine_code TEXT;

ALTER TABLE public.inventory_purchase_requests
ADD COLUMN IF NOT EXISTS material_ticket_id UUID REFERENCES public.material_tickets(id) ON DELETE SET NULL;

-- Create/Recreate the unique constraint safely
ALTER TABLE public.daily_logs 
DROP CONSTRAINT IF EXISTS unique_machine_date;

ALTER TABLE public.daily_logs 
ADD CONSTRAINT unique_machine_date UNIQUE (machine_id, date);

-- 3. CREATE OR REPLACE THE RPC FUNCTION
CREATE OR REPLACE FUNCTION public.submit_repair_ticket_v3(
    p_machine_id                 UUID,
    p_machine_code               TEXT,
    p_entry_time                 TIMESTAMPTZ,
    p_odo_hours                  NUMERIC,
    p_odo_km                     NUMERIC,
    p_operator_name              TEXT,
    p_description                TEXT,
    p_service_type               TEXT, -- 'repair' or 'maintenance'
    p_image_url                  TEXT,
    p_signature_url              TEXT,
    p_project_id                 BIGINT,
    p_project_name               TEXT,
    p_materials                  JSONB, -- Array of items [{material_name, material_code, unit, quantity_requested, notes}]
    p_ticket_code                TEXT,
    p_is_workshop_mode           BOOLEAN,
    p_is_external_purchase_mode  BOOLEAN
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
    v_remaining NUMERIC;
    v_mt_id UUID;
    v_item JSONB;
    v_idx INT := 1;
    v_qty_rec NUMERIC;
BEGIN
    -- 1. Lock machine row for update to prevent concurrent race conditions
    SELECT * INTO v_machine FROM public.machines WHERE id = p_machine_id FOR UPDATE;
    IF NOT FOUND THEN 
        RETURN jsonb_build_object('success', false, 'error', 'Không tìm thấy thiết bị này'); 
    END IF;

    -- 2. Validation Logic: cannot log hours lower than current hours
    IF p_odo_hours < COALESCE(v_machine.current_hours, 0) THEN
        RETURN jsonb_build_object('success', false, 'error', 'Số giờ mới (' || p_odo_hours || ') không thể thấp hơn số giờ hiện tại (' || v_machine.current_hours || ')');
    END IF;

    -- 3. Insert into repair_tickets
    INSERT INTO public.repair_tickets (
        machine_id,
        machine_code,
        entry_time,
        request_date,
        odo_hours,
        odo_km,
        operator_name,
        description,
        status,
        type,
        image_url,
        signature_requester,
        signature_url,
        project_id,
        project_name
    ) VALUES (
        p_machine_id,
        p_machine_code,
        p_entry_time,
        p_entry_time,
        p_odo_hours,
        p_odo_km,
        p_operator_name,
        p_description,
        'pending',
        p_service_type::maintenance_type,
        p_image_url,
        p_signature_url,
        p_signature_url,
        p_project_id,
        p_project_name
    ) RETURNING id INTO v_ticket_id;

    -- 4. Insert into repair_ticket_items (Request description)
    INSERT INTO public.repair_ticket_items (ticket_id, request_content, item_order) 
    VALUES (v_ticket_id, p_description, 1);

    -- 5. Update Machine Hours & Daily Logs
    v_hours_added := p_odo_hours - COALESCE(v_machine.current_hours, 0);
    IF v_hours_added > 0 THEN
        INSERT INTO public.daily_logs (machine_id, machine_code, date, hours_added, note) 
        VALUES (p_machine_id, v_machine.code, p_entry_time::DATE, v_hours_added, 'Tự động từ phiếu ' || p_service_type || ' #' || SUBSTRING(v_ticket_id::TEXT, 1, 8))
        ON CONFLICT ON CONSTRAINT unique_machine_date DO UPDATE SET hours_added = daily_logs.hours_added + EXCLUDED.hours_added;
        
        -- Audit Hour Log (if hour_logs exists)
        BEGIN
            INSERT INTO public.hour_logs (machine_id, machine_code, old_hours, new_hours, source, reference_id, note)
            VALUES (p_machine_id, v_machine.code, COALESCE(v_machine.current_hours, 0), p_odo_hours, 'repair_ticket', v_ticket_id::TEXT, 'Bắt đầu phiếu ' || p_service_type);
        EXCEPTION WHEN OTHERS THEN
            -- Fallback in case hour_logs table doesn't exist
            NULL;
        END;
    END IF;

    -- 6. Update Machine Maintenance Status & Current ODO
    v_new_hours := p_odo_hours;
    v_interval := COALESCE(v_machine.maintenance_interval, 500);

    IF p_service_type = 'maintenance' THEN
        v_next_maint := v_new_hours + v_interval;
        UPDATE public.machines SET 
            last_maintenance_date = p_entry_time::DATE, 
            odo_gio_thuc_hien_bd = v_new_hours,
            last_maintenance_hours = v_new_hours, 
            next_maintenance_hours = v_next_maint, 
            odo_gio_bd_ke_tiep = v_next_maint,
            maintenance_status = 'HOẠT ĐỘNG', 
            status = 'active', 
            current_hours = v_new_hours,
            current_km = GREATEST(current_km, p_odo_km), 
            updated_at = NOW()
        WHERE id = p_machine_id;
    ELSE
        v_next_maint := COALESCE(v_machine.next_maintenance_hours, 0);
        IF v_next_maint = 0 THEN 
            v_next_maint := CEIL((v_new_hours + 1) / v_interval) * v_interval; 
        END IF;
        v_remaining := v_next_maint - v_new_hours;
        UPDATE public.machines SET 
            next_maintenance_hours = v_next_maint, 
            odo_gio_bd_ke_tiep = v_next_maint,
            maintenance_status = CASE WHEN v_remaining <= 0 THEN 'QUÁ HẠN' WHEN v_remaining <= 50 THEN 'SẮP ĐẾN HẠN' ELSE 'HOẠT ĐỘNG' END,
            current_hours = v_new_hours,
            current_km = GREATEST(current_km, p_odo_km), 
            updated_at = NOW() 
        WHERE id = p_machine_id;
    END IF;

    -- 7. Insert Materials (if provided)
    IF p_materials IS NOT NULL AND jsonb_array_length(p_materials) > 0 THEN
        -- Insert into material_tickets (BM01)
        INSERT INTO public.material_tickets (
            repair_ticket_id,
            ticket_code,
            status,
            receiver_name,
            department,
            project_id,
            project_name,
            machine_id,
            machine_code
        ) VALUES (
            v_ticket_id,
            COALESCE(p_ticket_code, 'VT-' || SUBSTRING(v_ticket_id::TEXT, 1, 8)),
            'pending',
            COALESCE(p_operator_name, 'Người nhận'),
            COALESCE(p_project_name, 'BCH'),
            p_project_id,
            COALESCE(p_project_name, 'BCH'),
            p_machine_id,
            p_machine_code
        ) RETURNING id INTO v_mt_id;

        -- Loop and insert items into material_ticket_items
        FOR v_item IN SELECT * FROM jsonb_array_elements(p_materials) LOOP
            -- Support both field names: quantity_returned (frontend) OR quantity_recovered (legacy)
            v_qty_rec := COALESCE(
                NULLIF((v_item->>'quantity_returned')::NUMERIC, 0),
                (v_item->>'quantity_recovered')::NUMERIC,
                0
            );

            INSERT INTO public.material_ticket_items (
                material_ticket_id,
                material_name,
                material_code,
                unit,
                quantity_requested,
                quantity_issued,
                quantity_recovered,
                quantity_returned,
                notes,
                item_order
            ) VALUES (
                v_mt_id,
                v_item->>'material_name',
                v_item->>'material_code',
                v_item->>'unit',
                COALESCE((v_item->>'quantity_requested')::NUMERIC, 0),
                COALESCE((v_item->>'quantity_issued')::NUMERIC, (v_item->>'quantity_approved')::NUMERIC, 0),
                v_qty_rec,  -- quantity_recovered
                v_qty_rec,  -- quantity_returned (both columns kept in sync)
                v_item->>'notes',
                v_idx
            );
            v_idx := v_idx + 1;
        END LOOP;

        -- 8. If external purchase mode is active, insert into inventory_purchase_requests
        IF p_is_external_purchase_mode THEN
            INSERT INTO public.inventory_purchase_requests (
                project_id,
                status,
                part_id,
                part_name,
                quantity_request,
                quantity_suggested,
                vendor_id,
                unit_price,
                material_ticket_id
            )
            SELECT
                p_project_id,
                'PENDING',
                COALESCE(item->>'material_code', item->>'material_name'),
                item->>'material_name',
                COALESCE((item->>'quantity_requested')::NUMERIC, 0),
                COALESCE((item->>'quantity_requested')::NUMERIC, 0),
                'Chưa xác định',
                0,
                v_mt_id
            FROM jsonb_array_elements(p_materials) AS item;
        END IF;
    END IF;

    RETURN jsonb_build_object('success', true, 'ticket_id', v_ticket_id);
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$;
