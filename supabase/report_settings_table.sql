CREATE TABLE IF NOT EXISTS public.report_settings (
    key         text PRIMARY KEY,          -- VD: "report_config_GLOBAL", "report_config_Vinalpha"
    value       jsonb NOT NULL DEFAULT '{}'::jsonb,  -- Toàn bộ ReportConfig object
    updated_at  timestamptz DEFAULT now()
);

-- Cho phép tất cả user (authenticated + anon) đọc/ghi
-- (Adjust nếu cần restrict quyền)
ALTER TABLE public.report_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow all for report_settings"
    ON public.report_settings
    FOR ALL
    USING (true)
    WITH CHECK (true);

-- Index để query nhanh theo pattern key
CREATE INDEX IF NOT EXISTS idx_report_settings_key ON public.report_settings(key);

-- Seed dữ liệu mặc định (GLOBAL config)
INSERT INTO public.report_settings (key, value, updated_at)
VALUES (
    'report_config_GLOBAL',
    '{
        "project_key": "GLOBAL",
        "display_name": "Mặc định (tất cả dự án)",
        "company_name": "CÔNG TY CỔ PHẦN PHÁT TRIỂN\nVÀ ĐẦU TƯ XÂY DỰNG VINCONS",
        "department_name": "PHÒNG KỸ THUẬT SỬA CHỮA",
        "logo_url": "/logo_vincons.png",
        "bm01_title": "ĐỀ NGHỊ CẤP VẬT TƯ SỬA CHỮA & BẢO DƯỠNG",
        "bm01_form_code": "BM01-ĐNCVT",
        "bm01_project_label": "DA: HN - Cổ Loa",
        "bm02_title": "ĐỀ NGHỊ SỬA CHỮA/ BẢO DƯỠNG",
        "bm02_form_code": "BM02-ĐNSCNT"
    }',
    now()
)
ON CONFLICT (key) DO NOTHING;
