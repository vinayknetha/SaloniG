-- Subscription Choice for Registration
-- Tracks if tenant chose free trial or paid subscription

ALTER TABLE business_entities
ADD COLUMN IF NOT EXISTS subscription_type VARCHAR(50) DEFAULT 'free_trial',
ADD COLUMN IF NOT EXISTS trial_started_at TIMESTAMP,
ADD COLUMN IF NOT EXISTS trial_ends_at TIMESTAMP,
ADD COLUMN IF NOT EXISTS planned_stores INTEGER DEFAULT 1,
ADD COLUMN IF NOT EXISTS planned_employees INTEGER DEFAULT 5;

-- Comment explaining values
COMMENT ON COLUMN business_entities.subscription_type IS 'free_trial or paid_subscription';
