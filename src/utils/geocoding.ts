/**
 * Geocoding utility using OpenStreetMap Nominatim API (free, no API key required)
 * Rate limited to 1 request per second as per Nominatim usage policy
 */

export interface GeocodingResult {
  latitude: number;
  longitude: number;
  displayName: string;
  city?: string;
  state?: string;
  country?: string;
  postcode?: string;
}

export interface GeocodingError {
  error: string;
  message: string;
}

// Cache to avoid repeated API calls for the same address
const geocodeCache = new Map<string, GeocodingResult>();

// Debounce delay for geocoding requests (ms)
export const GEOCODE_DEBOUNCE_MS = 1000;

/**
 * Geocode an address to get coordinates
 * Uses OpenStreetMap Nominatim API
 */
export async function geocodeAddress(address: string): Promise<GeocodingResult | null> {
  if (!address || address.trim().length < 5) {
    return null;
  }

  const normalizedAddress = address.trim().toLowerCase();

  // Check cache first
  if (geocodeCache.has(normalizedAddress)) {
    return geocodeCache.get(normalizedAddress)!;
  }

  try {
    const encodedAddress = encodeURIComponent(address);
    const response = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&q=${encodedAddress}&limit=1&addressdetails=1`,
      {
        headers: {
          'User-Agent': 'SalonMate/1.0 (salon management app)',
          'Accept-Language': 'en'
        }
      }
    );

    if (!response.ok) {
      console.error('Geocoding API error:', response.status);
      return null;
    }

    const data = await response.json();

    if (!data || data.length === 0) {
      console.log('No geocoding results for:', address);
      return null;
    }

    const result = data[0];
    const geocodingResult: GeocodingResult = {
      latitude: parseFloat(result.lat),
      longitude: parseFloat(result.lon),
      displayName: result.display_name,
      city: result.address?.city || result.address?.town || result.address?.village,
      state: result.address?.state,
      country: result.address?.country,
      postcode: result.address?.postcode
    };

    // Cache the result
    geocodeCache.set(normalizedAddress, geocodingResult);

    return geocodingResult;
  } catch (error) {
    console.error('Geocoding error:', error);
    return null;
  }
}

/**
 * Reverse geocode coordinates to get an address
 */
export async function reverseGeocode(lat: number, lng: number): Promise<string | null> {
  try {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`,
      {
        headers: {
          'User-Agent': 'SalonMate/1.0 (salon management app)',
          'Accept-Language': 'en'
        }
      }
    );

    if (!response.ok) {
      return null;
    }

    const data = await response.json();
    return data.display_name || null;
  } catch (error) {
    console.error('Reverse geocoding error:', error);
    return null;
  }
}

/**
 * Generate a static map URL for preview
 * Uses OpenStreetMap static map service
 */
export function getStaticMapUrl(lat: number, lng: number, zoom: number = 15, width: number = 400, height: number = 200): string {
  // Using OpenStreetMap tile server with a marker
  return `https://staticmap.openstreetmap.de/staticmap.php?center=${lat},${lng}&zoom=${zoom}&size=${width}x${height}&markers=${lat},${lng},red-pushpin`;
}

/**
 * Generate Google Maps directions URL
 */
export function getGoogleMapsUrl(lat: number, lng: number, address?: string): string {
  if (address) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
  }
  return `https://www.google.com/maps?q=${lat},${lng}`;
}

/**
 * Validate coordinates are within valid ranges
 */
export function isValidCoordinate(lat: number, lng: number): boolean {
  return (
    !isNaN(lat) && !isNaN(lng) &&
    lat >= -90 && lat <= 90 &&
    lng >= -180 && lng <= 180
  );
}

/**
 * Format coordinates for display
 */
export function formatCoordinates(lat: number, lng: number, precision: number = 6): string {
  return `${lat.toFixed(precision)}, ${lng.toFixed(precision)}`;
}
