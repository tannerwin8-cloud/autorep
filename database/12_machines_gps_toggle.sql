
-- [MACHINES] - Add CTMS sync toggle and current state
ALTER TABLE machines ADD COLUMN IF NOT EXISTS ctms_sync_enabled BOOLEAN DEFAULT FALSE;
ALTER TABLE machines ADD COLUMN IF NOT EXISTS last_gps_update TIMESTAMPTZ;

-- Comment for FMS logic
COMMENT ON COLUMN machines.ctms_sync_enabled IS 'Liệu xe có được đồng bộ tự động từ CTMS/GPS không?';
