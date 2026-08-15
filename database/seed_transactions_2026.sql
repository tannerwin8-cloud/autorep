-- ====================================================================
-- SEED DATA FOR INVENTORY TRANSACTIONS (FOR TESTING)
-- ====================================================================

-- 1. Insert some dummy transactions
-- We use a CROSS JOIN to get some material IDs and then insert 10-20 random-ish records

INSERT INTO inventory_transactions (material_id, transaction_type, quantity, reference_code, company, created_by)
SELECT 
    wm.id, 
    CASE WHEN (random() > 0.4) THEN 'IN' ELSE 'OUT' END as transaction_type,
    (floor(random() * 50) + 1)::NUMERIC as quantity,
    CASE 
        WHEN (random() > 0.5) THEN 'PO-' || (floor(random() * 9000) + 1000)::TEXT
        ELSE 'RT-' || (floor(random() * 9000) + 1000)::TEXT
    END as reference_code,
    CASE WHEN (random() > 0.3) THEN 'VINCONS' ELSE 'VINALPHA' END as company,
    NULL as created_by -- Use NULL if no auth user available
FROM warehouse_materials wm
ORDER BY random()
LIMIT 20;

-- 2. Update the materials stock based on transactions
-- Note: Simplified update for demo purposes
UPDATE warehouse_materials wm
SET stock = (
    SELECT COALESCE(SUM(CASE WHEN transaction_type = 'IN' THEN quantity ELSE -quantity END), 0)
    FROM inventory_transactions it
    WHERE it.material_id = wm.id
)
WHERE id IN (SELECT material_id FROM inventory_transactions);
