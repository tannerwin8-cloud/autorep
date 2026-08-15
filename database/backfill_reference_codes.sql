-- ============================================================
-- BACKFILL: Đồng bộ reference_code cũ trong inventory_transactions
-- Mục đích: Thay thế các UUID/REPAIR-xxxx cũ bằng ticket_code
--           do người dùng nhập từ bảng material_tickets
-- Chạy 1 lần để sửa toàn bộ dữ liệu cũ
-- ============================================================

-- Xem preview trước khi chạy (bỏ comment để kiểm tra)
/*
SELECT 
    t.id,
    t.reference_code AS old_code,
    mt.ticket_code   AS new_code,
    mt.id            AS material_ticket_id
FROM inventory_transactions t
JOIN material_tickets mt
    ON mt.id = REPLACE(t.reference_code, 'REPAIR-', '')::UUID
WHERE 
    t.reference_code LIKE 'REPAIR-%'
    AND mt.ticket_code IS NOT NULL
    AND mt.ticket_code != ''
ORDER BY t.created_at DESC;
*/

-- ============================================================
-- BƯỚC 1: Cập nhật reference_code có dạng "REPAIR-{uuid}"
-- Dò khớp với material_tickets.id sau khi bỏ tiền tố REPAIR-
-- ============================================================
UPDATE inventory_transactions t
SET reference_code = mt.ticket_code
FROM material_tickets mt
WHERE 
    t.reference_code LIKE 'REPAIR-%'
    AND mt.ticket_code IS NOT NULL
    AND mt.ticket_code != ''
    AND (
        -- Thử extract UUID sau "REPAIR-"
        REPLACE(t.reference_code, 'REPAIR-', '') = mt.id::TEXT
    );

-- ============================================================
-- BƯỚC 2: Cập nhật reference_code là UUID thuần (không có tiền tố)
-- Khớp trực tiếp với material_tickets.id
-- ============================================================
UPDATE inventory_transactions t
SET reference_code = mt.ticket_code
FROM material_tickets mt
WHERE 
    -- UUID dạng "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
    t.reference_code ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
    AND mt.ticket_code IS NOT NULL
    AND mt.ticket_code != ''
    AND t.reference_code = mt.id::TEXT;

-- ============================================================
-- BƯỚC 3: Thử khớp qua repair_ticket_id (backup path)
-- Dành cho các giao dịch reference_code = repair_ticket.id
-- ============================================================
UPDATE inventory_transactions t
SET reference_code = mt.ticket_code
FROM repair_tickets rt
JOIN material_tickets mt ON mt.repair_ticket_id = rt.id
WHERE 
    t.reference_code = rt.id::TEXT
    AND mt.ticket_code IS NOT NULL
    AND mt.ticket_code != ''
    AND t.reference_code !~ '^[A-Z]'; -- Tránh ghi đè các mã đã đẹp

-- ============================================================
-- Kiểm tra kết quả sau khi chạy
-- ============================================================
SELECT 
    COUNT(*) FILTER (WHERE reference_code IS NULL)           AS "Không có mã",
    COUNT(*) FILTER (WHERE reference_code LIKE 'REPAIR-%')   AS "Còn REPAIR- prefix",
    COUNT(*) FILTER (WHERE reference_code ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}') AS "Còn UUID thuần",
    COUNT(*) FILTER (WHERE reference_code IS NOT NULL 
                       AND reference_code NOT LIKE 'REPAIR-%'
                       AND reference_code !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}') AS "Mã đẹp (đã đồng bộ)",
    COUNT(*) AS "Tổng giao dịch"
FROM inventory_transactions;
