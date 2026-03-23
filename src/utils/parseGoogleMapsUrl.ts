/**
 * Parse Google Maps URLs to extract coordinates.
 *
 * Supports:
 * - https://www.google.com/maps/place/.../@lat,lng,zoom/...
 * - https://www.google.com/maps/place/...!3dlat!4dlng...
 * - https://www.google.com/maps/@lat,lng,zoom
 * - https://maps.google.com/?q=lat,lng
 * - https://goo.gl/maps/... or https://maps.app.goo.gl/... (short links, need server resolve)
 */

export interface ParsedMapCoords {
  lat: number;
  lng: number;
}

/**
 * Check if a string looks like a Google Maps URL
 */
export function isGoogleMapsUrl(url: string): boolean {
  return /google\.com\/maps|goo\.gl\/maps|maps\.app\.goo\.gl|maps\.google\.com/i.test(url.trim());
}

/**
 * Check if a URL is a short Google Maps link that needs server-side redirect resolution
 */
export function isShortMapsUrl(url: string): boolean {
  return /goo\.gl\/maps|maps\.app\.goo\.gl/i.test(url.trim());
}

/**
 * Parse coordinates from a full Google Maps URL (not short links)
 */
export function parseCoordsFromMapsUrl(url: string): ParsedMapCoords | null {
  try {
    // 1. Try !3d and !4d params (most accurate — actual place coords)
    const d3Match = url.match(/!3d(-?\d+\.?\d*)/);
    const d4Match = url.match(/!4d(-?\d+\.?\d*)/);
    if (d3Match && d4Match) {
      const lat = parseFloat(d3Match[1]);
      const lng = parseFloat(d4Match[1]);
      if (isValidCoord(lat, lng)) return { lat, lng };
    }

    // 2. Try @lat,lng pattern (map view center)
    const atMatch = url.match(/@(-?\d+\.?\d+),(-?\d+\.?\d+)/);
    if (atMatch) {
      const lat = parseFloat(atMatch[1]);
      const lng = parseFloat(atMatch[2]);
      if (isValidCoord(lat, lng)) return { lat, lng };
    }

    // 3. Try ?q=lat,lng pattern
    const qMatch = url.match(/[?&]q=(-?\d+\.?\d+),(-?\d+\.?\d+)/);
    if (qMatch) {
      const lat = parseFloat(qMatch[1]);
      const lng = parseFloat(qMatch[2]);
      if (isValidCoord(lat, lng)) return { lat, lng };
    }

    return null;
  } catch {
    return null;
  }
}

function isValidCoord(lat: number, lng: number): boolean {
  return lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180 && !isNaN(lat) && !isNaN(lng);
}
