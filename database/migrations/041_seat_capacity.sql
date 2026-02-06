-- Add seat capacity column to track what customer entered during registration
ALTER TABLE business_entities
ADD COLUMN IF NOT EXISTS planned_seat_capacity INTEGER DEFAULT 0;

-- Add comment
COMMENT ON COLUMN business_entities.planned_seat_capacity IS 'Number of seats the customer specified during registration';
