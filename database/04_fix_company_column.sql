-- Add company column to inventory_transactions table
ALTER TABLE inventory_transactions 
ADD COLUMN IF NOT EXISTS company TEXT DEFAULT 'VINCONS';
