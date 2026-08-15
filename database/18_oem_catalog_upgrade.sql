-- UPGRADE OEM CATALOG - MACHINE MODEL LINKAGE
-- Chuyên gia Kiến trúc dữ liệu: Thiết lập quan hệ Phụ tùng - Chủng loại máy (N-N)

-- 1. Bảng danh mục Model máy (Chủng loại)
CREATE TABLE IF NOT EXISTS machine_models (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    brand TEXT, -- Hãng: Sany, Liugong, Komatsu...
    model_name TEXT UNIQUE NOT NULL, -- SY310, 836, etc.
    category TEXT, -- Bơm, Xúc, Đào...
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Bảng liên kết Vật tư - Model máy (Compatibility)
CREATE TABLE IF NOT EXISTS part_machine_compatibility (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    part_id UUID REFERENCES warehouse_materials(id) ON DELETE CASCADE,
    machine_model_id UUID REFERENCES machine_models(id) ON DELETE CASCADE,
    is_oem_standard BOOLEAN DEFAULT false, -- Phụ tùng chuẩn hãng
    compatibility_level TEXT DEFAULT 'Equivalent', -- OEM Standard, Equivalent, Common
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(part_id, machine_model_id)
);

-- 3. Cấu hình RLS
ALTER TABLE machine_models ENABLE ROW LEVEL SECURITY;
ALTER TABLE part_machine_compatibility ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public read machine_models" ON machine_models FOR SELECT USING (true);
CREATE POLICY "Allow public read part_machine_compatibility" ON part_machine_compatibility FOR SELECT USING (true);

-- 4. Migration dữ liệu ban đầu từ String sang Table
DO $$
DECLARE
    model_rec RECORD;
    part_rec RECORD;
    m_id UUID;
    model_str TEXT;
BEGIN
    -- Lấy model từ bảng machines
    FOR model_rec IN SELECT DISTINCT model FROM machines WHERE model IS NOT NULL LOOP
        INSERT INTO machine_models (model_name) 
        VALUES (model_rec.model)
        ON CONFLICT (model_name) DO NOTHING;
    END LOOP;

    -- Lấy model từ mảng compatible_models trong warehouse_materials
    FOR part_rec IN SELECT id, compatible_models FROM warehouse_materials WHERE compatible_models IS NOT NULL AND array_length(compatible_models, 1) > 0 LOOP
        FOREACH model_str IN ARRAY part_rec.compatible_models LOOP
            -- Đảm bảo model có trong bảng machine_models
            INSERT INTO machine_models (model_name) VALUES (model_str) ON CONFLICT (model_name) DO NOTHING;
            
            -- Lấy id của model
            SELECT id INTO m_id FROM machine_models WHERE model_name = model_str;
            
            -- Chèn vào bảng trung gian
            INSERT INTO part_machine_compatibility (part_id, machine_model_id)
            VALUES (part_rec.id, m_id)
            ON CONFLICT DO NOTHING;
        END LOOP;
    END LOOP;
END $$;
