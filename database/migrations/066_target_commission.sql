-- Target-based commission and revenue sharing columns
ALTER TABLE staff ADD COLUMN IF NOT EXISTS commission_target DECIMAL(12, 2) DEFAULT NULL;
ALTER TABLE staff ADD COLUMN IF NOT EXISTS commission_rate_above_target DECIMAL(5, 2) DEFAULT NULL;
ALTER TABLE staff ADD COLUMN IF NOT EXISTS commission_rate_below_target DECIMAL(5, 2) DEFAULT NULL;
ALTER TABLE staff ADD COLUMN IF NOT EXISTS revenue_share_percentage DECIMAL(5, 2) DEFAULT NULL;
