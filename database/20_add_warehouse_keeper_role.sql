-- Migration: Add Warehouse Keeper Role and Permissions
-- Created: 2026-03-23

-- 1. Insert the new role into system_roles
INSERT INTO system_roles (role_code, label, description, is_system) VALUES
('warehouse_keeper', 'Thủ kho (Warehouse)', 'Quản lý kho bãi, cấp phát vật tư, thu hồi linh kiện cũ và kiểm kê tồn kho theo dự án.', true)
ON CONFLICT (role_code) DO UPDATE SET 
    label = EXCLUDED.label, 
    description = EXCLUDED.description;

-- 2. Define the new permissions for Warehouse Keeper
DO $$
DECLARE
    perm_code TEXT;
    warehouse_perms TEXT[] := ARRAY[
        'warehouse:view',
        'warehouse:approve',
        'warehouse:recover',
        'warehouse:stocktake',
        'warehouse:history',
        'machine:view_all',
        'repair:view',
        'repair:edit',
        'technical:view',
        'projects:view'
    ];
    admin_roles TEXT[] := ARRAY['super_admin', 'admin', 'admin_tong'];
BEGIN
    -- Assign permissions to Warehouse Keeper
    FOR perm_code IN SELECT unnest(warehouse_perms) LOOP
        INSERT INTO role_permissions (role_code, permission_code) 
        VALUES ('warehouse_keeper', perm_code)
        ON CONFLICT DO NOTHING;
    END LOOP;

    -- Also ensure Super Admins have these new warehouse permissions
    FOR perm_code IN SELECT unnest(warehouse_perms) LOOP
        FOR i IN 1..array_length(admin_roles, 1) LOOP
            INSERT INTO role_permissions (role_code, permission_code) 
            VALUES (admin_roles[i], perm_code)
            ON CONFLICT DO NOTHING;
        END LOOP;
    END LOOP;
    
    -- Update existing warehouse_keeper roles if they exist to have these custom_permissions by default
    -- (This applies if the system uses custom_permissions column in users table)
    UPDATE users 
    SET custom_permissions = (
        SELECT jsonb_agg(permission_code) 
        FROM role_permissions 
        WHERE role_code = 'warehouse_keeper'
    )
    WHERE role = 'warehouse_keeper';
    
END $$;
