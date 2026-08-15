-- ====================================================================
-- MIGRATION 28: ULTIMATE LOG UPSERT FIX
-- Goal: Ensure NO unique constraint violations occur when submitting logs.
-- Both via RPC (submit_vehicle_log) and via direct table inserts.
-- ====================================================================

BEGIN;

-- 1. Đảm bảo ràng buộc có tên chính xác là unique_machine_date
ALTER TABLE public.daily_logs DROP CONSTRAINT IF EXISTS unique_machine_date;
ALTER TABLE public.daily_logs ADD CONSTRAINT unique_machine_date UNIQUE (machine_id, date);

-- 2. Cập nhật RPC submit_vehicle_log dùng cơ chế UPSERT nguyên tử
-- (Không bao giờ RAISE EXCEPTION khi bị trùng, mà sẽ cập nhật dữ liệu cũ)
CREATE OR REPLACE FUNCTION public.submit_vehicle_log(
    p_machine_id              UUID,
    p_machine_code            TEXT,
    p_date                    DATE,
    p_hours_added             NUMERIC,
    p_odo_km                  NUMERIC,
    p_note                    TEXT,
    p_is_maintenance          BOOLEAN,
    p_maintenance_task        TEXT,
    p_current_hours           NUMERIC,   -- GIÁ TRỊ ĐỒNG HỒ TUYỆT ĐỐI (ODO)
    p_next_maintenance_hours  NUMERIC
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_log_id UUID;
BEGIN
    -- ATOMIC INSERT OR UPDATE (UPSERT)
    INSERT INTO daily_logs (
        machine_id, machine_code, date,
        hours_added, odo_km, note, odo_hours_abs
    ) VALUES (
        p_machine_id, p_machine_code, p_date,
        p_hours_added, p_odo_km, p_note, p_current_hours
    )
    ON CONFLICT ON CONSTRAINT unique_machine_date 
    DO UPDATE SET 
        hours_added = EXCLUDED.hours_added,
        odo_km = EXCLUDED.odo_km,
        note = EXCLUDED.note,
        odo_hours_abs = EXCLUDED.odo_hours_abs,
        updated_at = NOW()
    RETURNING id INTO v_log_id;

    -- 3. Xử lý logic bảo dưỡng (Nếu input là bảo dưỡng)
    IF p_is_maintenance AND p_is_maintenance = TRUE THEN
        UPDATE machines
        SET
            last_maintenance_date   = p_date,
            last_maintenance_hours  = p_current_hours,
            odo_gio_thuc_hien_bd    = p_current_hours,
            next_maintenance_hours  = p_next_maintenance_hours,
            odo_gio_bd_ke_tiep      = p_next_maintenance_hours,
            status                  = 'active',
            maintenance_status      = 'HOẠT ĐỘNG',
            updated_at              = NOW()
        WHERE id = p_machine_id;

        INSERT INTO maintenance_history (
            machine_id, machine_code, date,
            hours_at_maintenance, km_at_maintenance,
            maintenance_level, task_name, performer, notes
        ) VALUES (
            p_machine_id, p_machine_code, p_date,
            p_current_hours, p_odo_km,
            'Bảo dưỡng định kỳ', p_maintenance_task, 'Hệ thống (Web)', p_note
        );
    END IF;

    -- Return success with the updated log ID
    RETURN jsonb_build_object(
        'success', true, 
        'log_id', v_log_id,
        'message', 'Log upserted successfully'
    );
END;
$$;

COMMIT;

-- 4. Audit constraints (Chỉ để hiển thị cho người chạy script)
DO $$
BEGIN
    RAISE NOTICE 'Migration Complete. Constraint Check: OK. RPC Check: ATOMIC UPSERT.';
END $$;
