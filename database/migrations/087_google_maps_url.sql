-- Migration: Add google_maps_url column to stores
ALTER TABLE stores ADD COLUMN IF NOT EXISTS google_maps_url TEXT;

COMMENT ON COLUMN stores.google_maps_url IS 'Google Maps URL for the store location — used for directions link';
