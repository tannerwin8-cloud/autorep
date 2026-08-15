-- ====================================================================
-- 23_HEAL_CORRUPTED_MAINTENANCE_AND_MACHINES.SQL
-- KHÔI PHỤC VÀ TỰ ĐỘNG SỬA DỮ LIỆU BỊ LỖI GIỜ MÁY LỚN (TIMESTAMP)
-- ====================================================================

-- 1. Xóa các bản ghi bảo dưỡng bị lỗi giờ máy lớn hơn 10 triệu
DELETE FROM public.maintenance_history 
WHERE hours_at_maintenance > 10000000;

-- 2. Tự động tính toán lại và sửa chữa các máy bị lỗi giờ máy
DO $$
DECLARE
    r RECORD;
    v_max_maint_hours NUMERIC;
    v_max_repair_hours NUMERIC;
    v_max_ticket_hours NUMERIC;
    v_max_daily_hours NUMERIC;
    v_max_hour_logs NUMERIC;
    v_correct_hours NUMERIC;
    v_last_maint_hours NUMERIC;
    v_interval NUMERIC;
    v_next_maint NUMERIC;
    v_remaining NUMERIC;
    v_status TEXT;
BEGIN
    FOR r IN 
        SELECT id, code, current_hours, maintenance_interval, status 
        FROM public.machines 
        WHERE current_hours > 10000000
    LOOP
        RAISE NOTICE '🔧 Đang khôi phục dữ liệu cho máy: % (ID: %)', r.code, r.id;

        -- Lấy giờ lớn nhất từ lịch sử bảo dưỡng hợp lệ (< 10 triệu)
        SELECT COALESCE(MAX(hours_at_maintenance), 0) INTO v_max_maint_hours
        FROM public.maintenance_history
        WHERE machine_id = r.id AND hours_at_maintenance < 10000000;

        -- Lấy giờ lớn nhất từ lịch sử sửa chữa hợp lệ (< 10 triệu)
        SELECT COALESCE(MAX(hours_at_repair), 0) INTO v_max_repair_hours
        FROM public.repair_history
        WHERE machine_id = r.id AND hours_at_repair < 10000000;

        -- Lấy giờ lớn nhất từ phiếu sửa chữa hợp lệ (< 10 triệu)
        SELECT COALESCE(MAX(odo_hours), 0) INTO v_max_ticket_hours
        FROM public.repair_tickets
        WHERE machine_id = r.id AND odo_hours < 10000000;

        -- Lấy giờ lớn nhất từ nhật ký hàng ngày hợp lệ (< 10 triệu)
        SELECT COALESCE(MAX(khai_bao_ca_ngay), 0) INTO v_max_daily_hours
        FROM public.daily_logs
        WHERE machine_id = r.id AND khai_bao_ca_ngay < 10000000;

        -- Lấy giờ lớn nhất từ lịch sử thay đổi đồng hồ giờ (< 10 triệu)
        SELECT COALESCE(MAX(new_hours), 0) INTO v_max_hour_logs
        FROM public.hour_logs
        WHERE machine_id = r.id AND new_hours < 10000000;

        -- Tính giờ máy đúng nhất hiện tại bằng cách chọn số lớn nhất từ các nguồn hợp lệ
        v_correct_hours := GREATEST(v_max_maint_hours, v_max_repair_hours, v_max_ticket_hours, v_max_daily_hours, v_max_hour_logs);

        -- Lấy mốc bảo dưỡng gần nhất
        v_last_maint_hours := v_max_maint_hours;

        -- Tính mốc bảo dưỡng kế tiếp
        v_interval := COALESCE(r.maintenance_interval, 500);
        v_next_maint := v_last_maint_hours + v_interval;
        
        -- Nếu chưa từng bảo dưỡng, tính mốc bảo dưỡng kế tiếp bằng bội số của chu kỳ bảo dưỡng
        IF v_next_maint = v_interval THEN
            v_next_maint := CEIL((v_correct_hours + 1) / v_interval) * v_interval;
        END IF;

        v_remaining := v_next_maint - v_correct_hours;
        
        -- Xác định lại trạng thái bảo dưỡng của thiết bị
        IF v_remaining <= 0 THEN
            v_status := 'QUÁ HẠN';
        ELSIF v_remaining <= 50 THEN
            v_status := 'SẮP ĐẾN HẠN';
        ELSE
            v_status := 'HOẠT ĐỘNG';
        END IF;

        IF r.status = 'maintenance' THEN
            v_status := 'ĐANG BẢO DƯỠNG';
        END IF;

        -- Cập nhật lại thông tin máy về mốc chuẩn
        UPDATE public.machines
        SET 
            current_hours = v_correct_hours,
            last_maintenance_hours = v_last_maint_hours,
            odo_gio_thuc_hien_bd = v_last_maint_hours,
            next_maintenance_hours = v_next_maint,
            odo_gio_bd_ke_tiep = v_next_maint,
            gio_con_lai = v_remaining,
            maintenance_status = v_status,
            updated_at = NOW()
        WHERE id = r.id;

        RAISE NOTICE '✅ Khôi phục thành công máy: % -> Giờ hiện tại: %h, Mốc BD cuối: %h, Mốc BD kế: %h (Còn lại: %h, Trạng thái: %s)', 
            r.code, v_correct_hours, v_last_maint_hours, v_next_maint, v_remaining, v_status;
    END LOOP;
END $$;
