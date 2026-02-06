-- Store the actual pricing shown to customer at registration time
ALTER TABLE business_entities
ADD COLUMN IF NOT EXISTS registration_pricing JSONB;

-- Comment explaining the column
COMMENT ON COLUMN business_entities.registration_pricing IS 'JSON containing the pricing breakdown shown to customer at registration time';
