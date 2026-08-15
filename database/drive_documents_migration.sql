-- ===================================================
-- Drive Documents Library Migration
-- Thư viện Tài liệu lưu trên Google Drive
-- Run this in Supabase SQL Editor
-- ===================================================

-- Bước 1: Xoá bảng cũ nếu có
DROP TABLE IF EXISTS drive_documents CASCADE;
DROP FUNCTION IF EXISTS drive_documents_update_search() CASCADE;

-- Bước 2: Tạo bảng
CREATE TABLE drive_documents (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  tags TEXT[] DEFAULT '{}',
  category TEXT DEFAULT 'Chung',
  brand TEXT DEFAULT 'Vincons',
  file_type TEXT,                    -- 'PDF', 'DOCX', 'XLSX', 'PNG'...
  file_size_bytes BIGINT,
  file_size_label TEXT,              -- '2.4 MB'
  language TEXT DEFAULT 'Vietnamese',
  drive_file_id TEXT NOT NULL,       -- Google Drive file ID
  view_link TEXT NOT NULL,           -- webViewLink để xem online
  download_link TEXT,                -- webContentLink để tải về
  thumbnail_link TEXT,               -- thumbnail từ Drive
  uploaded_by TEXT,
  uploaded_by_name TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  search_vector TSVECTOR             -- cập nhật qua trigger
);

-- Bước 3: Indexes
CREATE INDEX drive_documents_search_idx ON drive_documents USING GIN(search_vector);
CREATE INDEX drive_documents_tags_idx ON drive_documents USING GIN(tags);
CREATE INDEX drive_documents_category_idx ON drive_documents(category);
CREATE INDEX drive_documents_brand_idx ON drive_documents(brand);
CREATE INDEX drive_documents_file_type_idx ON drive_documents(file_type);
CREATE INDEX drive_documents_created_idx ON drive_documents(created_at DESC);

-- Bước 4: Trigger function
CREATE OR REPLACE FUNCTION drive_documents_update_search()
RETURNS TRIGGER AS $$
BEGIN
  NEW.search_vector := to_tsvector('simple',
    coalesce(NEW.title, '') || ' ' ||
    coalesce(NEW.description, '') || ' ' ||
    coalesce(NEW.category, '') || ' ' ||
    coalesce(NEW.brand, '') || ' ' ||
    coalesce(NEW.file_type, '') || ' ' ||
    coalesce(NEW.language, '') || ' ' ||
    coalesce(array_to_string(NEW.tags, ' '), '')
  );
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Bước 5: Gắn trigger
CREATE TRIGGER drive_documents_search_trigger
  BEFORE INSERT OR UPDATE ON drive_documents
  FOR EACH ROW EXECUTE FUNCTION drive_documents_update_search();

-- Bước 6: Tắt RLS
ALTER TABLE drive_documents DISABLE ROW LEVEL SECURITY;

-- Verify
SELECT 'drive_documents table created successfully' AS status;
