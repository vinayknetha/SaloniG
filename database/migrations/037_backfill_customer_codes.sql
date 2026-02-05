-- Backfill customer_code for existing clients that don't have one
-- Generates a 6-char alphanumeric code from phone number + random suffix

UPDATE client_profiles
SET customer_code = UPPER(
  SUBSTRING(
    MD5(client_phone || profile_id::text),
    1, 6
  )
)
WHERE customer_code IS NULL;
