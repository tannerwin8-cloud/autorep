
-- [HOUR LOGS] - Tracking each change in machine hours for auditing
CREATE TABLE IF NOT EXISTS hour_logs (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    machine_id UUID REFERENCES machines(id) ON DELETE CASCADE,
    machine_code TEXT,
    old_hours NUMERIC DEFAULT 0,
    new_hours NUMERIC NOT NULL,
    hours_diff NUMERIC GENERATED ALWAYS AS (new_hours - old_hours) STORED,
    source TEXT NOT NULL, -- 'manual', 'repair_ticket', 'ctms', 'maintenance'
    reference_id TEXT, -- ID of repair ticket or sync batch
    updated_by UUID, -- Link to Supabase Auth if needed
    note TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- RLS Policy for hour_logs
ALTER TABLE hour_logs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Enable all for auth" ON hour_logs;
CREATE POLICY "Enable all for auth" ON hour_logs FOR ALL USING (true) WITH CHECK (true);

-- Index for performance
CREATE INDEX IF NOT EXISTS idx_hour_logs_machine_id ON hour_logs(machine_id);
CREATE INDEX IF NOT EXISTS idx_hour_logs_created_at ON hour_logs(created_at);
