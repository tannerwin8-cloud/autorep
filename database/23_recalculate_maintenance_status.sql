-- ====================================================================
-- RECALCULATE MAINTENANCE STATUS
-- Goal: Ensure machine hours/KM are synchronized and maintenance status is correctly calculated.
-- ====================================================================

CREATE OR REPLACE FUNCTION public.recalculate_maintenance_status(p_machine_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_current_hours NUMERIC;
    v_next_maint_hours NUMERIC;
    v_maint_interval NUMERIC;
    v_last_maint_hours NUMERIC;
    v_remaining NUMERIC;
    v_status TEXT;
    v_maint_status TEXT;
BEGIN
    -- 1. Fetch current machine data
    SELECT 
        current_hours, 
        COALESCE(odo_gio_bd_ke_tiep, next_maintenance_hours, 0),
        COALESCE(maintenance_interval, 500),
        COALESCE(odo_gio_thuc_hien_bd, last_maintenance_hours, 0),
        status
    INTO 
        v_current_hours, 
        v_next_maint_hours,
        v_maint_interval,
        v_last_maint_hours,
        v_status
    FROM public.machines
    WHERE id = p_machine_id;

    -- 2. Smart Calculation of Next Maintenance if not set
    IF v_next_maint_hours = 0 OR v_next_maint_hours IS NULL THEN
        IF v_last_maint_hours > 0 THEN
            v_next_maint_hours := v_last_maint_hours + v_maint_interval;
        ELSE
            -- Round up to nearest interval based on current hours
            v_next_maint_hours := CEIL((v_current_hours + 1) / v_maint_interval) * v_maint_interval;
        END IF;
    END IF;

    -- 3. Calculate remaining hours and status
    v_remaining := v_next_maint_hours - v_current_hours;
    
    IF v_remaining <= 0 THEN
        v_maint_status := 'QUÁ HẠN';
    ELSIF v_remaining <= 50 THEN
        v_maint_status := 'SẮP ĐẾN HẠN';
    ELSE
        v_maint_status := 'HOẠT ĐỘNG';
    END IF;

    -- 4. Update the machine record
    UPDATE public.machines
    SET 
        gio_con_lai = v_remaining,
        maintenance_status = v_maint_status,
        odo_gio_bd_ke_tiep = v_next_maint_hours,
        next_maintenance_hours = v_next_maint_hours,
        updated_at = NOW()
    WHERE id = p_machine_id;

END;
$$;
