import os
import requests

supabase_url = 'https://qbchhbnjwmddcbnnoter.supabase.co'
service_key = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFiY2hoYm5qd21kZGNibm5vdGVyIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2NTg4MzE4MSwiZXhwIjoyMDgxNDU5MTgxfQ.9XHs6ik1qfQ5qAS0x70mqAtBKLUsYLO-bk_qVRnnyc0'

headers = {
    'apikey': service_key,
    'Authorization': f'Bearer {service_key}',
    'Content-Type': 'application/json'
}

# Query pg_policies via REST if possible? No, REST doesn't expose pg_policies by default.
# But we can try to use RPC if there's any.
# Let's query using the database password instead via psycopg2!
import psycopg2

conn = psycopg2.connect(
    dbname='postgres',
    user='postgres',
    password='g0KLLNpoU6dyyy54',
    host='db.qbchhbnjwmddcbnnoter.supabase.co',
    port=5432
)

cur = conn.cursor()
cur.execute("SELECT * FROM pg_policies WHERE tablename = 'report_signers';")
rows = cur.fetchall()
print("Policies:")
for row in rows:
    print(row)

conn.close()
