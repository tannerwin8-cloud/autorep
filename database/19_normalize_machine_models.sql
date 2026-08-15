-- NORMALIZE MACHINE MODELS WITH SPECIFICATIONS (FIXED)
-- Chuyên gia Kiến trúc dữ liệu: Chuẩn hóa danh mục chủng loại, loại bỏ tham chiếu cột 'brand' không tồn tại.

-- 1. Bổ sung cột specification và description cho machine_models
ALTER TABLE machine_models ADD COLUMN IF NOT EXISTS specification TEXT;
ALTER TABLE machine_models ADD COLUMN IF NOT EXISTS description TEXT;

-- 2. Cập nhật dữ liệu từ bảng machines vào machine_models
DO $$
DECLARE
    m_rec RECORD;
BEGIN
    -- Chỉ select những cột thực sự tồn tại trong bảng machines (kiểm tra qua types/index.ts)
    -- Sử dụng 'supplier' làm giá trị tạm cho brand nếu cần
    FOR m_rec IN SELECT DISTINCT model, name, category, supplier FROM machines WHERE model IS NOT NULL LOOP
        -- Cập nhật hoặc chèn nếu chưa có
        INSERT INTO machine_models (model_name, specification, category, brand)
        VALUES (m_rec.model, m_rec.name, m_rec.category, m_rec.supplier)
        ON CONFLICT (model_name) DO UPDATE 
        SET specification = EXCLUDED.specification,
            category = COALESCE(machine_models.category, EXCLUDED.category),
            brand = COALESCE(machine_models.brand, EXCLUDED.brand);
    END LOOP;
END $$;
