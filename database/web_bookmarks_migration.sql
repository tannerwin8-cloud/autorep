-- BƯỚC 1: Xoá bảng cũ nếu có (bao gồm cả cột generated bị lỗi)
DROP TABLE IF EXISTS web_bookmarks CASCADE;
DROP FUNCTION IF EXISTS web_bookmarks_update_search() CASCADE;
DROP FUNCTION IF EXISTS update_web_bookmarks_updated_at() CASCADE;

-- BƯỚC 2: Tạo bảng mới - KHÔNG có GENERATED ALWAYS AS
CREATE TABLE web_bookmarks (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  url TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT,
  tags TEXT[] DEFAULT '{}',
  category TEXT DEFAULT 'Chung',
  favicon_url TEXT,
  og_image TEXT,
  domain TEXT,
  created_by TEXT,
  created_by_name TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  search_vector TSVECTOR
);

-- BƯỚC 3: Tạo indexes
CREATE INDEX web_bookmarks_search_idx ON web_bookmarks USING GIN(search_vector);
CREATE INDEX web_bookmarks_tags_idx ON web_bookmarks USING GIN(tags);
CREATE INDEX web_bookmarks_category_idx ON web_bookmarks(category);
CREATE INDEX web_bookmarks_domain_idx ON web_bookmarks(domain);
CREATE INDEX web_bookmarks_created_idx ON web_bookmarks(created_at DESC);

-- BƯỚC 4: Trigger function cập nhật search_vector
CREATE OR REPLACE FUNCTION web_bookmarks_update_search()
RETURNS TRIGGER AS $$
BEGIN
  NEW.search_vector := to_tsvector('simple',
    coalesce(NEW.title, '') || ' ' ||
    coalesce(NEW.description, '') || ' ' ||
    coalesce(NEW.url, '') || ' ' ||
    coalesce(NEW.domain, '') || ' ' ||
    coalesce(NEW.category, '') || ' ' ||
    coalesce(array_to_string(NEW.tags, ' '), '')
  );
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- BƯỚC 5: Gắn trigger
CREATE TRIGGER web_bookmarks_search_trigger
  BEFORE INSERT OR UPDATE ON web_bookmarks
  FOR EACH ROW EXECUTE FUNCTION web_bookmarks_update_search();

-- BƯỚC 6: Tắt RLS (dùng chung toàn team)
ALTER TABLE web_bookmarks DISABLE ROW LEVEL SECURITY;

-- BƯỚC 7: Thêm dữ liệu mẫu
INSERT INTO web_bookmarks (url, title, description, tags, category, domain, created_by_name) VALUES
('https://nextjs.org/docs', 'Next.js Documentation', 'The official Next.js documentation', ARRAY['nextjs','react','frontend'], 'Tài liệu kỹ thuật', 'nextjs.org', 'Admin'),
('https://supabase.com/docs', 'Supabase Documentation', 'Open source Firebase alternative with PostgreSQL', ARRAY['supabase','database','backend'], 'Tài liệu kỹ thuật', 'supabase.com', 'Admin'),
('https://tailwindcss.com/docs', 'Tailwind CSS Documentation', 'Rapidly build modern websites without leaving HTML', ARRAY['tailwind','css','styling'], 'Tài liệu kỹ thuật', 'tailwindcss.com', 'Admin');

-- BƯỚC 8: Kiểm tra kết quả
SELECT id, title, domain, search_vector IS NOT NULL as has_search FROM web_bookmarks;
