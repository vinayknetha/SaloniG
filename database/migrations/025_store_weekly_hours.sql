-- Migration: 025_store_weekly_hours.sql
-- Description: Update operating_hours to include per-day timings
-- ============================================================================

-- Update SaloniG MG Road (9 AM - 9 PM, closed Sunday)
UPDATE stores SET operating_hours = '{
  "monday": {"open": "09:00", "close": "21:00", "isOpen": true},
  "tuesday": {"open": "09:00", "close": "21:00", "isOpen": true},
  "wednesday": {"open": "09:00", "close": "21:00", "isOpen": true},
  "thursday": {"open": "09:00", "close": "21:00", "isOpen": true},
  "friday": {"open": "09:00", "close": "21:00", "isOpen": true},
  "saturday": {"open": "09:00", "close": "21:00", "isOpen": true},
  "sunday": {"open": "10:00", "close": "18:00", "isOpen": true}
}'::jsonb
WHERE store_id = '51000001-0000-0000-0000-000000000001';

-- Update SaloniG Kakkanad
UPDATE stores SET operating_hours = '{
  "monday": {"open": "09:00", "close": "21:00", "isOpen": true},
  "tuesday": {"open": "09:00", "close": "21:00", "isOpen": true},
  "wednesday": {"open": "09:00", "close": "21:00", "isOpen": true},
  "thursday": {"open": "09:00", "close": "21:00", "isOpen": true},
  "friday": {"open": "09:00", "close": "21:00", "isOpen": true},
  "saturday": {"open": "10:00", "close": "22:00", "isOpen": true},
  "sunday": {"open": "10:00", "close": "18:00", "isOpen": true}
}'::jsonb
WHERE store_id = '51000002-0000-0000-0000-000000000002';

-- Update SaloniG Edappally (Mall hours - 10 AM - 10 PM)
UPDATE stores SET operating_hours = '{
  "monday": {"open": "10:00", "close": "22:00", "isOpen": true},
  "tuesday": {"open": "10:00", "close": "22:00", "isOpen": true},
  "wednesday": {"open": "10:00", "close": "22:00", "isOpen": true},
  "thursday": {"open": "10:00", "close": "22:00", "isOpen": true},
  "friday": {"open": "10:00", "close": "22:00", "isOpen": true},
  "saturday": {"open": "10:00", "close": "22:00", "isOpen": true},
  "sunday": {"open": "10:00", "close": "22:00", "isOpen": true}
}'::jsonb
WHERE store_id = '51000003-0000-0000-0000-000000000003';

-- Update Urban Cuts Trivandrum
UPDATE stores SET operating_hours = '{
  "monday": {"open": "09:00", "close": "20:00", "isOpen": true},
  "tuesday": {"open": "09:00", "close": "20:00", "isOpen": true},
  "wednesday": {"open": "09:00", "close": "20:00", "isOpen": true},
  "thursday": {"open": "09:00", "close": "20:00", "isOpen": true},
  "friday": {"open": "09:00", "close": "20:00", "isOpen": true},
  "saturday": {"open": "09:00", "close": "20:00", "isOpen": true},
  "sunday": {"open": "00:00", "close": "00:00", "isOpen": false}
}'::jsonb
WHERE store_id = '51000004-0000-0000-0000-000000000004';

-- Update Urban Cuts Calicut
UPDATE stores SET operating_hours = '{
  "monday": {"open": "09:00", "close": "20:00", "isOpen": true},
  "tuesday": {"open": "09:00", "close": "20:00", "isOpen": true},
  "wednesday": {"open": "09:00", "close": "20:00", "isOpen": true},
  "thursday": {"open": "09:00", "close": "20:00", "isOpen": true},
  "friday": {"open": "09:00", "close": "20:00", "isOpen": true},
  "saturday": {"open": "09:00", "close": "21:00", "isOpen": true},
  "sunday": {"open": "00:00", "close": "00:00", "isOpen": false}
}'::jsonb
WHERE store_id = '51000005-0000-0000-0000-000000000005';
