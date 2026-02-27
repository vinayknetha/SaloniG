/**
 * Geocode an address to lat/lng using OpenStreetMap Nominatim (free, no API key).
 * Returns null if geocoding fails — callers should handle gracefully.
 */
export async function geocodeAddress(
  address: string,
  city: string,
  state: string,
  pincode: string
): Promise<{ lat: number; lng: number } | null> {
  try {
    const parts = [address, city, state, pincode].filter(Boolean).join(', ');
    if (!parts.trim()) return null;

    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(parts)}`;
    const response = await fetch(url, {
      headers: { 'User-Agent': 'SalonMate/1.0' }
    });

    if (!response.ok) return null;

    const results = await response.json();
    if (results.length > 0) {
      return {
        lat: parseFloat(results[0].lat),
        lng: parseFloat(results[0].lon)
      };
    }
    return null;
  } catch (error) {
    console.error('Geocoding failed (non-fatal):', error);
    return null;
  }
}
