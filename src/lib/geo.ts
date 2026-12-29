export interface GeoPoint {
  lat: number;
  lng: number;
}

export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'] as const;
export type BloodGroup = (typeof BLOOD_GROUPS)[number];

/**
 * Which donor blood groups can safely donate red blood cells to a recipient group.
 */
export const COMPATIBLE_DONORS: Record<BloodGroup, BloodGroup[]> = {
  'O-': ['O-'],
  'O+': ['O-', 'O+'],
  'A-': ['O-', 'A-'],
  'A+': ['O-', 'O+', 'A-', 'A+'],
  'B-': ['O-', 'B-'],
  'B+': ['O-', 'O+', 'B-', 'B+'],
  'AB-': ['O-', 'A-', 'B-', 'AB-'],
  'AB+': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
};

const BASE32 = '0123456789bcdefghjkmnpqrstuvwxyz';

export function encodeGeohash(lat: number, lng: number, precision = 9): string {
  let idx = 0;
  let bit = 0;
  let evenBit = true;
  let geohash = '';
  let latMin = -90;
  let latMax = 90;
  let lngMin = -180;
  let lngMax = 180;

  while (geohash.length < precision) {
    if (evenBit) {
      const mid = (lngMin + lngMax) / 2;
      if (lng >= mid) {
        idx = idx * 2 + 1;
        lngMin = mid;
      } else {
        idx *= 2;
        lngMax = mid;
      }
    } else {
      const mid = (latMin + latMax) / 2;
      if (lat >= mid) {
        idx = idx * 2 + 1;
        latMin = mid;
      } else {
        idx *= 2;
        latMax = mid;
      }
    }
    evenBit = !evenBit;
    if (++bit === 5) {
      geohash += BASE32.charAt(idx);
      bit = 0;
      idx = 0;
    }
  }
  return geohash;
}

export function haversineDistanceKm(a: GeoPoint, b: GeoPoint): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function formatDistance(km: number): string {
  if (km < 1) {
    return `${Math.round(km * 1000)} m`;
  }
  return `${km.toFixed(1)} km`;
}

export function getBearingDegrees(from: GeoPoint, to: GeoPoint): number {
  const lat1 = (from.lat * Math.PI) / 180;
  const lat2 = (to.lat * Math.PI) / 180;
  const dLng = ((to.lng - from.lng) * Math.PI) / 180;
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

export function getCompassCardinal(deg: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(deg / 45) % 8];
}

export function getDirectionsUrl(lat: number, lng: number): string {
  const isApple = typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.userAgent);
  if (isApple) {
    return `https://maps.apple.com/?daddr=${lat},${lng}`;
  }
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}

export async function reverseGeocode(lat: number, lng: number): Promise<string | null> {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat.toFixed(5)}&lon=${lng.toFixed(5)}&zoom=14`;
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const data = await res.json();
    const addr = data?.address || {};
    const area = addr.suburb || addr.neighbourhood || addr.city_district || addr.town || addr.village;
    const city = addr.city || addr.state_district || addr.county || addr.state;
    if (area && city && area !== city) return `${area}, ${city}`;
    return city || area || (typeof data?.display_name === 'string' ? data.display_name.split(',').slice(0, 2).join(', ') : null);
  } catch {
    return null;
  }
}

export interface NearbyPlace {
  id: string;
  name: string;
  address: string;
  phone: string;
  lat: number;
  lng: number;
  distanceKm: number;
  isBloodBank: boolean;
  isOpen247: boolean;
  emergency: boolean;
  source: 'osm' | 'firestore';
  inventory?: Record<string, string>;
}

/**
 * Fetches real hospitals and blood banks around the user's GPS coordinates from OpenStreetMap Overpass API.
 */
export async function fetchNearbyHospitals(center: GeoPoint, radiusMeters = 10000): Promise<NearbyPlace[]> {
  const query = `[out:json][timeout:12];(
    node["amenity"="hospital"](around:${radiusMeters},${center.lat},${center.lng});
    way["amenity"="hospital"](around:${radiusMeters},${center.lat},${center.lng});
    node["healthcare"="blood_bank"](around:${radiusMeters},${center.lat},${center.lng});
    way["healthcare"="blood_bank"](around:${radiusMeters},${center.lat},${center.lng});
    node["amenity"="clinic"]["emergency"="yes"](around:${radiusMeters},${center.lat},${center.lng});
  );out center tags 40;`;

  const res = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    body: new URLSearchParams({ data: query }),
  });
  if (!res.ok) {
    throw new Error(`Overpass API returned ${res.status}`);
  }
  const data = await res.json();
  const elements: any[] = Array.isArray(data?.elements) ? data.elements : [];

  const seen = new Set<string>();
  const places: NearbyPlace[] = [];

  for (const el of elements) {
    const lat = typeof el.lat === 'number' ? el.lat : el.center?.lat;
    const lng = typeof el.lon === 'number' ? el.lon : el.center?.lon;
    if (typeof lat !== 'number' || typeof lng !== 'number') continue;
    const tags = el.tags || {};
    const name: string = tags.name || tags['name:en'] || '';
    if (!name) continue;
    const dedupeKey = name.toLowerCase().trim();
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const addrParts = [
      tags['addr:street'],
      tags['addr:suburb'] || tags['addr:neighbourhood'],
      tags['addr:city'],
    ].filter(Boolean);

    const opening = String(tags.opening_hours || '');
    const isBloodBank = tags.healthcare === 'blood_bank' || /blood/i.test(name);

    places.push({
      id: `osm-${el.type}-${el.id}`,
      name,
      address: addrParts.length > 0 ? addrParts.join(', ') : `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
      phone: tags.phone || tags['contact:phone'] || tags['emergency:phone'] || 'Not listed',
      lat,
      lng,
      distanceKm: haversineDistanceKm(center, { lat, lng }),
      isBloodBank,
      isOpen247: opening.includes('24/7') || tags.emergency === 'yes',
      emergency: tags.emergency === 'yes',
      source: 'osm',
    });
  }

  return places.sort((a, b) => a.distanceKm - b.distanceKm);
}
