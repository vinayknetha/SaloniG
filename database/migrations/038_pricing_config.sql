-- Pricing Configuration Table
-- Stores configurable pricing for salon subscriptions

CREATE TABLE IF NOT EXISTS pricing_config (
    config_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    config_key VARCHAR(100) UNIQUE NOT NULL,
    config_value DECIMAL(12, 2) NOT NULL,
    description TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Insert default pricing values
INSERT INTO pricing_config (config_key, config_value, description) VALUES
    ('price_per_store', 5000.00, 'Monthly price per store in INR'),
    ('included_employees_per_store', 5, 'Number of employees included per store'),
    ('price_per_extra_employee', 500.00, 'Monthly price per additional employee in INR'),
    ('trial_days', 14, 'Number of free trial days')
ON CONFLICT (config_key) DO NOTHING;

-- Index for quick lookups
CREATE INDEX IF NOT EXISTS idx_pricing_config_key ON pricing_config(config_key);
