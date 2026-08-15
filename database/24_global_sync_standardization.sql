-- ====================================================================
-- 24_GLOBAL_SYNC_STANDARDIZATION.SQL
-- Mục tiêu: Đồng bộ tham số lọc, chuẩn hóa pháp nhân, chống trùng lặp
-- Date: 2026-03-25
-- ====================================================================

-- =================================================================
-- PHẦN 1: BẢNG DANH MỤC PHÁP NHÂN (Companies Catalog)
-- Thay thế text thủ công bằng FK để tránh sai chính tả
-- =================================================================
CREATE TABLE IF NOT EXISTS companies (
    id   SERIAL PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,   -- 'VINCONS', 'VINALPHA'
    name TEXT NOT NULL,          -- 'Công ty TNHH VINCONS', ...
    color TEXT DEFAULT '#64748b' -- Optional: màu nhãn hiển thị UI
);

-- Seed data
INSERT INTO companies (code, name, color) VALUES
    ('VINCONS',  'Công ty TNHH VINCONS',  '#2563eb'),
    ('VINALPHA', 'Công ty TNHH VINALPHA', '#ea580c')
ON CONFLICT (code) DO NOTHING;

-- =================================================================
-- PHẦN 2: CHUẨN HÓA CỘT COMPANY TRONG CÁC BẢNG CHÍNH
-- =================================================================

-- 2a. Chuẩn hóa bảng report_signers: thêm cột company_code (FK)
ALTER TABLE report_signers ADD COLUMN IF NOT EXISTS company_name TEXT;

-- Cạnh: xử lý các bản ghi cũ có tên viết thường / sai chính tả
UPDATE report_signers SET company_name = UPPER(TRIM(company_name))
    WHERE company_name IS NOT NULL AND company_name NOT IN ('VINCONS','VINALPHA','Chung');

-- Thêm unique constraint để tránh trùng (department, role, company_name)
ALTER TABLE report_signers DROP CONSTRAINT IF EXISTS uq_signer_dept_role_company;
ALTER TABLE report_signers ADD CONSTRAINT uq_signer_dept_role_company
    UNIQUE (department, role, company_name);

-- 2b. Chuẩn hóa inventory_transactions.company
UPDATE inventory_transactions SET company = UPPER(TRIM(company))
    WHERE company IS NOT NULL;

-- =================================================================
-- PHẦN 3: UNIQUE CONSTRAINTS CHỐNG TRÙNG LẶP
-- =================================================================

-- 3a. Vật tư kho: unique theo mã vật tư trong cùng một dự án
-- (Cho phép cùng mã vật tư ở nhiều dự án khác nhau)
ALTER TABLE warehouse_materials DROP CONSTRAINT IF EXISTS uq_material_code_project;
ALTER TABLE warehouse_materials ADD CONSTRAINT uq_material_code_project
    UNIQUE (code, project_id);

-- =================================================================
-- PHẦN 4: XỬ LÝ BẢN GHI TRÙNG LẶP HIỆN CÓ (De-duplication)
-- =================================================================

-- 4a. Gộp vật tư trùng mã vật tư trong cùng dự án:
-- Giữ bản ghi có updated_at mới nhất, xóa các bản cũ hơn
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN (
        SELECT code, project_id, COUNT(*) as cnt
        FROM warehouse_materials
        WHERE code IS NOT NULL
        GROUP BY code, project_id
        HAVING COUNT(*) > 1
    ) LOOP
        -- Xóa bản ghi trùng, giữ lại bản mới nhất
        DELETE FROM warehouse_materials
        WHERE code = r.code
          AND (project_id = r.project_id OR (project_id IS NULL AND r.project_id IS NULL))
          AND id NOT IN (
              SELECT id FROM warehouse_materials
              WHERE code = r.code
                AND (project_id = r.project_id OR (project_id IS NULL AND r.project_id IS NULL))
              ORDER BY updated_at DESC NULLS LAST
              LIMIT 1
          );
    END LOOP;
END $$;

-- 4b. Gộp bản ghi người ký (report_signers) trùng (department, role, company_name)
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN (
        SELECT department, role, company_name, COUNT(*) as cnt
        FROM report_signers
        GROUP BY department, role, company_name
        HAVING COUNT(*) > 1
    ) LOOP
        DELETE FROM report_signers
        WHERE department = r.department
          AND role = r.role
          AND (company_name = r.company_name OR (company_name IS NULL AND r.company_name IS NULL))
          AND id NOT IN (
              SELECT id FROM report_signers
              WHERE department = r.department
                AND role = r.role
                AND (company_name = r.company_name OR (company_name IS NULL AND r.company_name IS NULL))
              ORDER BY created_at DESC NULLS LAST
              LIMIT 1
          );
    END LOOP;
END $$;

-- =================================================================
-- PHẦN 5: XÓA SẠCH CÁC PHIÊN BẢN HÀM update_repair_ticket_v3
-- =================================================================
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN (
        SELECT n.nspname, p.proname, oidvectortypes(p.proargtypes) as args
        FROM pg_proc p
        JOIN pg_namespace n ON p.pronamespace = n.oid
        WHERE p.proname = 'update_repair_ticket_v3' AND n.nspname = 'public'
    ) LOOP
        EXECUTE 'DROP FUNCTION ' || r.nspname || '.' || r.proname || '(' || r.args || ')';
        RAISE NOTICE 'Dropped: %(%)', r.proname, r.args;
    END LOOP;
END $$;

-- =================================================================
-- PHẦN 6: CỘT MỚI CHO repair_tickets (Signers)
-- =================================================================
ALTER TABLE repair_tickets ADD COLUMN IF NOT EXISTS team_leader      TEXT;
ALTER TABLE repair_tickets ADD COLUMN IF NOT EXISTS warehouse_keeper TEXT;
ALTER TABLE repair_tickets ADD COLUMN IF NOT EXISTS project_name     TEXT;
ALTER TABLE repair_tickets ADD COLUMN IF NOT EXISTS solution         TEXT;

-- =================================================================
-- PHẦN 7: HÀM CHUẨN update_repair_ticket_v3 (Phiên bản cuối cùng)
-- =================================================================
CREATE FUNCTION update_repair_ticket_v3(
    p_ticket_id       UUID,
    p_status          TEXT,
    p_service_type    TEXT,
    p_operator_name   TEXT,
    p_repair_team     TEXT,
    p_description     TEXT,
    p_solution        TEXT,
    p_odo_hours       NUMERIC,
    p_odo_km          NUMERIC,
    p_entry_time      TIMESTAMPTZ,
    p_completion_time TIMESTAMPTZ,
    p_image_url       TEXT,
    p_materials       JSONB,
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
    v_hours_added    NUMERIC;
    v_new_hours      NUMERIC;
    v_next_maint     NUMERIC;
    v_interval       NUMERIC;
    v_remaining      NUMERIC;
    v_mat_ticket_id  UUID;
    v_item           JSONB;
    v_qty_rec        NUMERIC;
BEGIN
    -- Lấy thông tin tài sản
    SELECT machine_id INTO v_machine_id FROM repair_tickets WHERE id = p_ticket_id;
    SELECT * INTO v_machine FROM machines WHERE id = v_machine_id FOR UPDATE;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'Machine not found');
    END IF;

    -- Kiểm tra số giờ khi hoàn thành
    IF p_odo_hours < COALESCE(v_machine.current_hours, 0) AND p_status = 'completed' THEN
        RETURN jsonb_build_object('success', false, 'error',
            'Số giờ mới (' || p_odo_hours || ') không thể thấp hơn số giờ hiện tại (' || v_machine.current_hours || ')');
    END IF;

    -- Cập nhật Phiếu sửa chữa chính (BM02)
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

    -- Cập nhật Nội dung kỹ thuật
    UPDATE repair_ticket_items
    SET request_content    = p_description,
        technical_solution = p_solution
    WHERE ticket_id = p_ticket_id;

    -- Đồng bộ Vật tư (BM01)
    IF p_materials IS NOT NULL THEN
        SELECT id INTO v_mat_ticket_id
        FROM material_tickets
        WHERE repair_ticket_id = p_ticket_id
        ORDER BY created_at DESC LIMIT 1;

        IF v_mat_ticket_id IS NULL THEN
            INSERT INTO material_tickets (repair_ticket_id, ticket_code, status)
            VALUES (p_ticket_id, 'VT-' || SUBSTRING(p_ticket_id::TEXT, 1, 8), 'pending')
            RETURNING id INTO v_mat_ticket_id;
        END IF;

        DELETE FROM material_ticket_items WHERE material_ticket_id = v_mat_ticket_id;

        FOR v_item IN SELECT * FROM jsonb_array_elements(p_materials) LOOP
            v_qty_rec := COALESCE((v_item->>'quantity_returned')::NUMERIC, (v_item->>'quantity_recovered')::NUMERIC, 0);
            INSERT INTO material_ticket_items (
                material_ticket_id, material_name, material_code,
                unit, quantity_requested, quantity_issued, quantity_recovered, notes
            ) VALUES (
                v_mat_ticket_id,
                v_item->>'material_name',
                v_item->>'material_code',
                v_item->>'unit',
                COALESCE((v_item->>'quantity_requested')::NUMERIC, 0),
                COALESCE((v_item->>'quantity_issued')::NUMERIC, 0),
                v_qty_rec,
                v_item->>'notes'
            );

            -- Khấu trừ kho khi hoàn thành phiếu
            IF p_status = 'completed'
               AND (v_item->>'material_code') IS NOT NULL
               AND (v_item->>'material_code') != ''
            THEN
                DECLARE
                    v_mat_id  UUID;
                    v_qty_out NUMERIC;
                    v_txn_ref TEXT := 'REPAIR-' || p_ticket_id::TEXT;
                BEGIN
                    v_qty_out := COALESCE((v_item->>'quantity_issued')::NUMERIC, 0);
                    IF v_qty_out > 0 THEN
                        SELECT id INTO v_mat_id
                        FROM warehouse_materials
                        WHERE code = v_item->>'material_code'
                           OR oem_code = v_item->>'material_code'
                        LIMIT 1;

                        IF v_mat_id IS NOT NULL
                           AND NOT EXISTS (
                               SELECT 1 FROM inventory_transactions
                               WHERE material_id = v_mat_id AND reference_code = v_txn_ref
                           )
                        THEN
                            INSERT INTO inventory_transactions
                                (material_id, transaction_type, quantity, reference_code, company)
                            VALUES (v_mat_id, 'OUT', v_qty_out, v_txn_ref, 'VINCONS');

                            UPDATE warehouse_materials
                            SET stock          = stock - v_qty_out,
                                stock_vincons  = stock_vincons - v_qty_out
                            WHERE id = v_mat_id;
                        END IF;
                    END IF;
                END;
            END IF;
        END LOOP;
    END IF;

    -- Cập nhật số giờ máy
    v_hours_added := p_odo_hours - COALESCE(v_machine.current_hours, 0);
    IF v_hours_added > 0 THEN
        INSERT INTO daily_logs (machine_id, machine_code, date, hours_added, note)
        VALUES (
            v_machine_id, v_machine.code, p_entry_time::DATE, v_hours_added,
            'Cập nhật từ phiếu #' || SUBSTRING(p_ticket_id::TEXT, 1, 8)
        )
        ON CONFLICT (machine_id, date)
        DO UPDATE SET hours_added = daily_logs.hours_added + EXCLUDED.hours_added;

        INSERT INTO hour_logs (machine_id, machine_code, old_hours, new_hours, source, reference_id, note)
        VALUES (
            v_machine_id, v_machine.code,
            COALESCE(v_machine.current_hours, 0), p_odo_hours,
            'repair_ticket', p_ticket_id::TEXT, 'Cập nhật/Hoàn thành phiếu'
        );
    END IF;

    -- Cập nhật trạng thái bảo dưỡng máy
    v_new_hours  := GREATEST(COALESCE(v_machine.current_hours, 0), p_odo_hours);
    v_interval   := COALESCE(v_machine.maintenance_interval, 500);

    IF p_service_type = 'maintenance' THEN
        v_next_maint := v_new_hours + v_interval;
        UPDATE machines SET
            last_maintenance_date  = p_entry_time::DATE,
            odo_gio_thuc_hien_bd   = v_new_hours,
            last_maintenance_hours = v_new_hours,
            next_maintenance_hours = v_next_maint,
            odo_gio_bd_ke_tiep     = v_next_maint,
            maintenance_status     = 'HOẠT ĐỘNG',
            status                 = 'active',
            current_km             = GREATEST(current_km, p_odo_km),
            current_hours          = v_new_hours,
            updated_at             = NOW()
        WHERE id = v_machine_id;
    ELSE
        v_next_maint := COALESCE(v_machine.next_maintenance_hours, 0);
        IF v_next_maint = 0 THEN
            v_next_maint := CEIL((v_new_hours + 1) / v_interval) * v_interval;
        END IF;
        v_remaining := v_next_maint - v_new_hours;
        UPDATE machines SET
            current_hours      = v_new_hours,
            current_km         = GREATEST(current_km, p_odo_km),
            maintenance_status = CASE
                WHEN v_remaining <= 0  THEN 'QUÁ HẠN'
                WHEN v_remaining <= 50 THEN 'SẮP ĐẾN HẠN'
                ELSE 'HOẠT ĐỘNG'
            END,
            updated_at = NOW()
        WHERE id = v_machine_id;
    END IF;

    RETURN jsonb_build_object('success', true);
END;
$$;

-- Cấp quyền thực thi
GRANT EXECUTE ON FUNCTION update_repair_ticket_v3 TO anon, authenticated, service_role;

-- =================================================================
-- PHẦN 8: HÀM HỖ TRỢ TOÀN CỤC - get_filtered_signers
-- Lấy danh sách người ký đã được lọc theo dự án và pháp nhân
-- =================================================================
DROP FUNCTION IF EXISTS get_filtered_signers(TEXT, TEXT);
CREATE OR REPLACE FUNCTION get_filtered_signers(
    p_project_name TEXT DEFAULT NULL,
    p_company      TEXT DEFAULT NULL  -- 'VINCONS' | 'VINALPHA' | NULL = all
)
RETURNS TABLE (
    id            UUID,
    name          TEXT,
    role          TEXT,
    department    TEXT,
    company_name  TEXT,
    signature_url TEXT
)
LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
    RETURN QUERY
    SELECT
        rs.id, rs.name, rs.role, rs.department, rs.company_name, rs.signature_url
    FROM report_signers rs
    WHERE
        -- Lọc theo pháp nhân (nếu có)
        (p_company IS NULL
            OR rs.company_name = p_company
            OR rs.company_name IS NULL
            OR rs.company_name = 'Chung')
        -- Lọc theo dự án: nếu department khớp với project_name thì ưu tiên
        AND (p_project_name IS NULL
            OR rs.department ILIKE '%' || p_project_name || '%'
            OR rs.department IS NULL
            OR rs.department = 'Chung')
    ORDER BY
        -- Ưu tiên: đúng pháp nhân trước
        CASE WHEN rs.company_name = p_company THEN 0 ELSE 1 END,
        rs.role, rs.name;
END;
$$;

GRANT EXECUTE ON FUNCTION get_filtered_signers TO anon, authenticated, service_role;

-- Xác nhận hoàn thành
SELECT 'Migration 24 completed successfully' AS status;
