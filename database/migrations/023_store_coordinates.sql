-- ============================================================================
-- Migration 023: Add real coordinates to Kerala stores
-- ============================================================================
-- Updates existing stores with actual GPS coordinates for distance calculation
-- ============================================================================

-- SaloniG MG Road, Kochi (MG Road area)
UPDATE stores
SET latitude = 9.9674,
    longitude = 76.2924,
    operating_hours = '{"openTime": "09:00", "closeTime": "21:00"}'::jsonb
WHERE store_code = 'SG-MG01' OR store_name LIKE '%MG Road%';

-- SaloniG Kakkanad, Kochi (InfoPark area)
UPDATE stores
SET latitude = 10.0182,
    longitude = 76.3524,
    operating_hours = '{"openTime": "09:00", "closeTime": "21:00"}'::jsonb
WHERE store_code = 'SG-KK01' OR store_name LIKE '%Kakkanad%';

-- SaloniG Edappally, Kochi (LuLu Mall area)
UPDATE stores
SET latitude = 10.0261,
    longitude = 76.3083,
    operating_hours = '{"openTime": "10:00", "closeTime": "22:00"}'::jsonb
WHERE store_code = 'SG-ED01' OR store_name LIKE '%Edappally%';

-- Urban Cuts Trivandrum (Statue Junction)
UPDATE stores
SET latitude = 8.5020,
    longitude = 76.9570,
    operating_hours = '{"openTime": "09:00", "closeTime": "20:00"}'::jsonb
WHERE store_code = 'UC-TV01' OR store_name LIKE '%Trivandrum%';

-- Urban Cuts Calicut (SM Street, Kozhikode)
UPDATE stores
SET latitude = 11.2478,
    longitude = 75.7697,
    operating_hours = '{"openTime": "09:00", "closeTime": "20:00"}'::jsonb
WHERE store_code = 'UC-CL01' OR store_name LIKE '%Calicut%';

-- Log the update
DO $$
DECLARE
    updated_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO updated_count FROM stores WHERE latitude IS NOT NULL;
    RAISE NOTICE 'Updated % stores with coordinates', updated_count;
END $$;
