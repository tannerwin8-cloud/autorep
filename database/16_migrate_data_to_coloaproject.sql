-- SQL Script: Di chuyển toàn bộ dữ liệu đang ở trạng thái "Tất cả dự án" (project_id IS NULL) về dự án "HN-Cổ Loa" (ID 4)
-- Chuyên gia Hệ thống: Thực thi mapping dữ liệu cho môi trường Demo

DO $$
DECLARE 
    target_project_id BIGINT := 4; -- ID mặc định của dự án Cổ Loa
BEGIN
    -- 1. Kiểm tra xem Dự án 4 có thực sự tồn tại không
    IF EXISTS (SELECT 1 FROM projects WHERE id = target_project_id) THEN
        
        -- 2. Cập nhật thiết bị (Machines)
        UPDATE machines 
        SET project_id = target_project_id 
        WHERE project_id IS NULL OR project_name ILIKE '%Cổ Loa%';
        
        -- 3. Cập nhật vật tư (Materials)
        UPDATE warehouse_materials 
        SET project_id = target_project_id 
        WHERE project_id IS NULL;
        
        -- 4. Cập nhật lịch sử giao dịch (Transactions)
        UPDATE inventory_transactions 
        SET project_id = target_project_id 
        WHERE project_id IS NULL;

        RAISE NOTICE 'Đã di chuyển dữ liệu thành công sang dự án Cổ Loa (ID: %)', target_project_id;
    ELSE
        RAISE NOTICE 'Dự án Cổ Loa (ID 4) không tồn tại. Vui lòng kiểm tra lại bảng projects.';
    END IF;
END $$;
