const { Client } = require('pg');
require('dotenv').config({ path: '.env.local' });
require('dotenv').config(); // fallback

async function createAuditLogsTable() {
    const client = new Client({
        connectionString: process.env.DATABASE_URL,
    });

    try {
        await client.connect();
        
        const createTableQuery = `
            CREATE TABLE IF NOT EXISTS public.audit_logs (
                id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
                action TEXT NOT NULL,
                resource_id TEXT,
                resource_type TEXT,
                actor_username TEXT NOT NULL,
                actor_role TEXT NOT NULL,
                details JSONB,
                ip_address TEXT,
                created_at TIMESTAMPTZ DEFAULT NOW()
            );
            
            -- Enable RLS
            ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
            
            -- Service role can bypass RLS anyway, no policy needed for it.
            -- Prevent public anon access.
        `;
        
        await client.query(createTableQuery);
        console.log("audit_logs table created successfully!");
    } catch (err) {
        console.error("Error creating table:", err);
    } finally {
        await client.end();
    }
}

createAuditLogsTable();
