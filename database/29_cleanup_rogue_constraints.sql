-- ====================================================================
-- MIGRATION 29: FAILSAFE CONSTRAINT CLEANUP
-- Goal: Identify and drop ANY unique constraint on (machine_id, date) 
-- that might have rogue names (like "unique_ machine_date" with a space).
-- ====================================================================

DO $$ 
DECLARE 
    r RECORD;
BEGIN
    -- 1. Find all UNIQUE constraints on the daily_logs table
    -- and drop them if they cover the (machine_id, date) columns
    FOR r IN (
        SELECT conname, pg_get_constraintdef(c.oid) as def
        FROM pg_constraint c
        JOIN pg_namespace n ON n.oid = c.connamespace
        WHERE n.nspname = 'public' 
        AND c.conrelid = 'public.daily_logs'::regclass
        AND c.contype = 'u'
    ) LOOP
        -- If the definition mentions both machine_id and date
        IF r.def ~* 'machine_id' AND r.def ~* 'date' THEN
            EXECUTE 'ALTER TABLE public.daily_logs DROP CONSTRAINT IF EXISTS ' || quote_ident(r.conname) || ' CASCADE';
            RAISE NOTICE 'Dropped constraint: %', r.conname;
        END IF;
    END LOOP;

    -- 2. Re-establish the clean, standardized constraint
    BEGIN
        ALTER TABLE public.daily_logs ADD CONSTRAINT unique_machine_date UNIQUE (machine_id, date);
    EXCEPTION WHEN OTHERS THEN
        RAISE NOTICE 'Standard constraint already exists or could not be created: %', SQLERRM;
    END;
END $$;

-- 3. Re-verify RPC uses the standard name (consistent with Migration 28)
CREATE OR REPLACE FUNCTION public.submit_vehicle_log(
    p_machine_id              UUID,
    p_machine_code            TEXT,
    p_date                    DATE,
    p_hours_added             NUMERIC,
    p_odo_km                  NUMERIC,
    p_note                    TEXT,
    p_is_maintenance          BOOLEAN,
    p_maintenance_task        TEXT,
    p_current_hours           NUMERIC,
    p_next_maintenance_hours  NUMERIC
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_log_id UUID;
BEGIN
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

    RETURN jsonb_build_object('success', true, 'log_id', v_log_id);
END;
$$;
