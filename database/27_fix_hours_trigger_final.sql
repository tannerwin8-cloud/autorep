-- ====================================================================
-- MIGRATION 27: FIX HOURS TRIGGER - DÙNG GIÁ TRỊ TUYỆT ĐỐI (ABSOLUTE ODO)
-- Issue: Trigger cũ dùng hours_added (tương đối) + filter note → dễ sai
-- Solution: Trigger mới dùng odo_hours_abs (tuyệt đối) → không thể double-count
-- Khi odo_hours_abs = NULL (CreateLogDialog cũ) → fallback cộng hours_added
-- ====================================================================

BEGIN;

-- ============================================================
-- BƯỚC 1: Đảm bảo cột odo_hours_abs tồn tại
-- ============================================================
ALTER TABLE public.daily_logs
ADD COLUMN IF NOT EXISTS odo_hours_abs NUMERIC;

-- ============================================================
-- BƯỚC 2: Xóa tất cả trigger cũ liên quan đến giờ máy
-- ============================================================
DROP TRIGGER IF EXISTS trg_update_hours          ON public.daily_logs;
DROP TRIGGER IF EXISTS trg_sync_machine_on_log   ON public.daily_logs;
DROP TRIGGER IF EXISTS trg_master_machine_sync   ON public.daily_logs;

-- ============================================================
-- BƯỚC 3: Tạo lại function trigger chuẩn hóa
-- Logic:
--   Nếu odo_hours_abs có giá trị → ghi đè tuyệt đối (chuẩn nhất, không thể double-count)
--   Nếu odo_hours_abs = NULL    → cộng delta hours_added (backward compat với CreateLogDialog)
-- ============================================================
CREATE OR REPLACE FUNCTION public.sync_machine_hours_on_log_change()
RETURNS TRIGGER AS $$
DECLARE
    v_hours_delta NUMERIC := 0;
    v_km_new      NUMERIC := NEW.odo_km;
BEGIN
    -- 1. Nếu odo_hours_abs (tuyệt đối) có giá trị -> ghi đè thẳng (DriverLog / RPC)
    IF NEW.odo_hours_abs IS NOT NULL THEN
        UPDATE public.machines
        SET
            current_hours = NEW.odo_hours_abs,
            current_km    = COALESCE(NEW.odo_km, current_km),
            updated_at    = NOW()
        WHERE id = NEW.machine_id;
        
    -- 2. Fallback: sử dụng hours_added (tương đối) -> cộng dồn delta (CreateLogDialog / Excel)
    ELSIF NEW.hours_added IS NOT NULL THEN
        IF (TG_OP = 'INSERT') THEN
            v_hours_delta := NEW.hours_added;
        ELSIF (TG_OP = 'UPDATE') THEN
            v_hours_delta := NEW.hours_added - COALESCE(OLD.hours_added, 0);
        END IF;

        IF v_hours_delta <> 0 OR (v_km_new IS NOT NULL AND (TG_OP = 'INSERT' OR v_km_new <> COALESCE(OLD.odo_km, 0))) THEN
            UPDATE public.machines
            SET
                current_hours = COALESCE(current_hours, 0) + v_hours_delta,
                current_km    = COALESCE(v_km_new, current_km),
                updated_at    = NOW()
            WHERE id = NEW.machine_id;
        END IF;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Gắn trigger mới (cả INSERT và UPDATE)
DROP TRIGGER IF EXISTS trg_sync_hours_on_insert ON public.daily_logs;
DROP TRIGGER IF EXISTS trg_sync_hours_on_change ON public.daily_logs;

CREATE TRIGGER trg_sync_hours_on_change
AFTER INSERT OR UPDATE ON public.daily_logs
FOR EACH ROW
EXECUTE FUNCTION public.sync_machine_hours_on_log_change();

COMMENT ON FUNCTION public.sync_machine_hours_on_log_change() IS
'Đồng bộ current_hours cho máy móc khi có log mới hoặc cập nhật.
- Nếu odo_hours_abs có giá trị: ghi đè tuyệt đối (từ DriverLogForm / RPC).
- Nếu chỉ có hours_added: cộng/trừ delta (từ CreateLogDialog / Excel).
- Trigger này CHẠY khi cả INSERT và UPDATE.';

-- ============================================================
-- BƯỚC 5: Cập nhật RPC submit_vehicle_log (bản mới nhất)
-- Đảm bảo điền odo_hours_abs để trigger dùng đúng nhánh
-- ============================================================
CREATE OR REPLACE FUNCTION public.submit_vehicle_log(
    p_machine_id              UUID,
    p_machine_code            TEXT,
    p_date                    DATE,
    p_hours_added             NUMERIC,
    p_odo_km                  NUMERIC,
    p_note                    TEXT,
    p_is_maintenance          BOOLEAN,
    p_maintenance_task        TEXT,
    p_current_hours           NUMERIC,   -- GIÁ TRỊ ĐỒNG HỒ TUYỆT ĐỐI
    p_next_maintenance_hours  NUMERIC
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_log_id UUID;
BEGIN
    -- 1. Insert log với ON CONFLICT để tránh lỗi unique_machine_date
    -- Nếu đã có log cho ngày này -> Cập nhật giá trị mới (Upsert)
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

    -- 3. Nếu là bảo dưỡng → cập nhật thêm lịch sử bảo dưỡng
    IF p_is_maintenance THEN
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
            'Bảo dưỡng định kỳ', p_maintenance_task, 'Lái xe (Mobile App)', p_note
        );
    END IF;

    RETURN jsonb_build_object('success', true, 'log_id', v_log_id);
END;
$$;

DO $$
BEGIN
    RAISE NOTICE '✅ Migration 27 hoàn tất:';
    RAISE NOTICE '   - Xóa trigger cũ (trg_update_hours, trg_sync_machine_on_log)';
    RAISE NOTICE '   - Tạo trigger mới: trg_sync_hours_on_insert';
    RAISE NOTICE '   - Logic: dùng odo_hours_abs (tuyệt đối) nếu có, fallback delta';
    RAISE NOTICE '   - Cập nhật RPC submit_vehicle_log (bản chuẩn)';
END $$;

COMMIT;
