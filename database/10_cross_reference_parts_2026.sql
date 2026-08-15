-- ====================================================================
-- 10_CROSS_REFERENCE_PARTS_2026.SQL
-- KHỞI TẠO TÍNH NĂNG "MÃ TƯƠNG ĐƯƠNG" (CROSS-REFERENCE OEM PARTS)
-- ====================================================================

-- 1. Thêm cột oem_code vào bảng warehouse_materials nếu chưa có (Backup)
ALTER TABLE warehouse_materials ADD COLUMN IF NOT EXISTS oem_code TEXT;

-- 2. Sinh ra mã Test chạy thử: 
-- Giả sử hiện tại Kho đang HẾT HÀNG mã lọc VI010804 (Dầu total)
-- Mình cập nhật lại số lượng = 0 cho chắc chắn nó hết hàng
UPDATE warehouse_materials 
SET stock_vincons = 0, stock_vinalpha = 0, current_stock = 0 
WHERE code IN ('VI010804', 'VI010584', 'VI009585');

-- 3. Tạo 2 mặt hàng Donaldson (OEM Thay Thế) tương ứng
-- Lọc Donaldson 1 thay cho Dầu Total (Giả tưởng)
INSERT INTO warehouse_materials (code, name, oem_code, category, stock_vincons, stock_vinalpha)
VALUES 
    ('OEM-DON-804', 'Dầu Nhớt OEM Tương đương Rubia Tir', 'VI010804', 'Lọc - Nhớt', 15, 0),
    ('OEM-DON-584', 'Lọc thô Donaldson (Thay thế FS36263)', 'VI010584', 'Lọc - Nhớt', 8, 2)
ON CONFLICT (code) DO UPDATE 
SET oem_code = EXCLUDED.oem_code, stock_vincons = EXCLUDED.stock_vincons;

-- 4. Map chéo cột oem_code lại vào cái mã gốc (Liên kết 2 chiều)
UPDATE warehouse_materials 
SET oem_code = 'OEM-DON-804'
WHERE code = 'VI010804';

UPDATE warehouse_materials 
SET oem_code = 'OEM-DON-584'
WHERE code = 'VI010584';

-- Hoàn tất! Về tải lại Giao diện để ngắm tính năng Gợi ý Mã Tương đương!
