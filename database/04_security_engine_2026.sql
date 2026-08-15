-- ====================================================================
-- 04_SECURITY_ENGINE_2026.SQL
-- LOGIN ACTIVITY TRACKING AND IP BLOCKING
-- ====================================================================

-- 1. LOGIN ACTIVITIES TABLE
CREATE TABLE IF NOT EXISTS login_activities (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id BIGINT REFERENCES users(id) ON DELETE CASCADE,
    ip_address TEXT NOT NULL,
    user_agent TEXT,
    device_info TEXT, -- OS, Browser info distilled
    login_at TIMESTAMPTZ DEFAULT NOW(),
    last_active_at TIMESTAMPTZ DEFAULT NOW(),
    is_active BOOLEAN DEFAULT true,
    location TEXT, -- Optional city/country if geocoded
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. BLOCKED IPS TABLE
CREATE TABLE IF NOT EXISTS blocked_ips (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    ip_address TEXT UNIQUE NOT NULL,
    reason TEXT,
    blocked_at TIMESTAMPTZ DEFAULT NOW(),
    blocked_by BIGINT REFERENCES users(id),
    expires_at TIMESTAMPTZ -- Optional: temporary block
);

-- 3. INDEXES
CREATE INDEX IF NOT EXISTS idx_login_activities_user ON login_activities(user_id);
CREATE INDEX IF NOT EXISTS idx_login_activities_ip ON login_activities(ip_address);
CREATE INDEX IF NOT EXISTS idx_blocked_ips_ip ON blocked_ips(ip_address);

-- 4. RLS POLICIES
ALTER TABLE login_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE blocked_ips ENABLE ROW LEVEL SECURITY;

-- Super Admins can see and manage everything
-- Others can only see their own login activity (but not block anybody)

DROP POLICY IF EXISTS "login_activities_policy" ON login_activities;
CREATE POLICY "login_activities_policy" ON login_activities
    FOR ALL
    USING (
        (auth.uid() IN (SELECT auth_user_id FROM users WHERE role IN ('super_admin', 'admin_tong', 'Admin Tổng'))) OR
        (user_id IN (SELECT id FROM users WHERE auth_user_id = auth.uid()))
    );

DROP POLICY IF EXISTS "blocked_ips_policy" ON blocked_ips;
CREATE POLICY "blocked_ips_policy" ON blocked_ips
    FOR ALL
    USING (
        auth.uid() IN (SELECT auth_user_id FROM users WHERE role IN ('super_admin', 'admin_tong', 'Admin Tổng'))
    );

-- 5. FUNCTION TO LOG ACTIVITY (To be called from Server components/Middleware/API)
CREATE OR REPLACE FUNCTION log_user_activity(
    p_user_id BIGINT,
    p_ip TEXT,
    p_ua TEXT,
    p_device TEXT DEFAULT NULL
) RETURNS VOID AS $$
BEGIN
    -- Update existing active session for same user/ip/ua if it was active in last 30 mins
    UPDATE login_activities 
    SET last_active_at = NOW()
    WHERE user_id = p_user_id 
      AND ip_address = p_ip 
      AND user_agent = p_ua
      AND is_active = true
      AND last_active_at > NOW() - INTERVAL '30 minutes';

    -- If no update was made, insert new record
    IF NOT FOUND THEN
        INSERT INTO login_activities (user_id, ip_address, user_agent, device_info)
        VALUES (p_user_id, p_ip, p_ua, p_device);
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
