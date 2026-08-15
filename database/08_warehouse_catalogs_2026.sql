-- ====================================================================
-- 08_WAREHOUSE_CATALOGS_2026.SQL
-- BOM & OEM PARTS CATALOG (DANH MỤC PHỤ TÙNG THEO MODEL MÁY)
-- ====================================================================

-- 1. Thêm Phân loại và Mảng Model Thiết bị tương thích vào Vật tư
ALTER TABLE warehouse_materials
ADD COLUMN IF NOT EXISTS category TEXT DEFAULT 'Vật tư chung',
ADD COLUMN IF NOT EXISTS compatible_models TEXT[] DEFAULT '{}';

-- 2. Đánh GIN Index để băm mảng Text Array, tăng tốc độ Search Model cực nhanh
CREATE INDEX IF NOT EXISTS idx_warehouse_materials_compatible_models 
ON warehouse_materials USING GIN (compatible_models);

-- 3. Script Seed Data (Dữ liệu Đề-mô thông minh để test tính năng ngay)
-- Bất cứ cái gì là "Lọc" thì gán cho Liugong và Cat
UPDATE warehouse_materials
SET compatible_models = ARRAY['Liugong ZL50C', 'Liugong 836', 'Caterpillar 320D'],
    category = 'Lọc - Nhớt'
WHERE name ILIKE '%Lọc%' OR name ILIKE '%Filter%';

-- Cái gì là Bơm Thủy Lực thì gán cho Máy Xúc Komatsu/Hitachi
UPDATE warehouse_materials
SET compatible_models = ARRAY['Komatsu PC200', 'Hitachi EX200', 'Bơm Bê Tông Sany', 'Bơm Bê Tông Howo'],
    category = 'Hệ thống Thủy Lực'
WHERE name ILIKE '%Bơm%' OR name ILIKE '%Pump%';

-- Dầu nhớt là các loại máy xài chung (Universal)
UPDATE warehouse_materials
SET compatible_models = ARRAY['Universal - Dùng chung'],
    category = 'Lọc - Nhớt'
WHERE name ILIKE '%Dầu%' OR name ILIKE '%Nhớt%' OR name ILIKE '%Oil%';

-- Điện / Cảm biến
UPDATE warehouse_materials
SET compatible_models = ARRAY['Liugong 836', 'Komatsu PC200'],
    category = 'Điện - Cảm biến'
WHERE name ILIKE '%Đèn%' OR name ILIKE '%Cảm biến%' OR name ILIKE '%Cầu chì%';
