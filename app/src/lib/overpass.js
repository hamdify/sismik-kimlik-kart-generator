// ============================================================
// Overpass API integration
// When the user clicks a location on the map, the building at that
// point is fetched together with its polygon and tags.
//
// The main instance (overpass-api.de) is not reachable from every
// network and its own usage policy discourages app traffic, so the
// query is sent to the first endpoint that answers. Whichever one
// works is remembered for the rest of the session, so only the first
// click pays for the failover.
// ============================================================

const OVERPASS_ENDPOINTS = [
  'https://overpass.openstreetmap.fr/api/interpreter',
  'https://maps.vk.com/osm/tools/overpass/api/interpreter',
  'https://overpass-api.de/api/interpreter',
];

// A dead endpoint should not hold the click for long; the ones that
// do answer come back in roughly one second.
const ENDPOINT_TIMEOUT_MS = 9000;

// Endpoint that answered last, tried first on the next click
let preferredEndpoint = null;

// Small cache so re-clicking the same building does not re-query.
// The key rounds to ~11m, which is below the search radius.
const cache = new Map();
const CACHE_LIMIT = 60;

/**
 * Posts one query to a single endpoint and returns the parsed JSON.
 * Throws when the endpoint times out, answers with an error status,
 * or returns something that is not an Overpass JSON result (some
 * mirrors answer 200 with an HTML runtime-error page).
 */
async function postOverpass(endpoint, query) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ENDPOINT_TIMEOUT_MS);

  let response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      body: 'data=' + encodeURIComponent(query),
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  const text = await response.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('not an Overpass JSON response');
  }
  if (!Array.isArray(data.elements)) {
    throw new Error(data.remark ? `remark: ${data.remark}` : 'no elements in response');
  }
  return data;
}

/**
 * Queries the buildings around a given location.
 * @param {number} lat
 * @param {number} lon
 * @param {number} radiusM - search radius in metres
 * @returns {Promise<Array>}
 */
export async function queryBuildings(lat, lon, radiusM = 30) {
  const cacheKey = `${lat.toFixed(4)},${lon.toFixed(4)},${radiusM}`;
  if (cache.has(cacheKey)) return cache.get(cacheKey);

  const query = `
    [out:json][timeout:25];
    (
      way["building"](around:${radiusM},${lat},${lon});
      relation["building"](around:${radiusM},${lat},${lon});
    );
    out body geom;
  `;

  // Last known good endpoint first, then the rest in order
  const ordered = preferredEndpoint
    ? [preferredEndpoint, ...OVERPASS_ENDPOINTS.filter((e) => e !== preferredEndpoint)]
    : [...OVERPASS_ENDPOINTS];

  const failures = [];
  for (const endpoint of ordered) {
    try {
      const data = await postOverpass(endpoint, query);
      preferredEndpoint = endpoint;
      const buildings = data.elements.map(parseElement).filter(Boolean);

      if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value);
      cache.set(cacheKey, buildings);

      return buildings;
    } catch (err) {
      failures.push(`${new URL(endpoint).host}: ${err.name === 'AbortError' ? 'timeout' : err.message}`);
      if (preferredEndpoint === endpoint) preferredEndpoint = null;
    }
  }

  throw new Error(`No Overpass endpoint answered. ${failures.join(' | ')}`);
}

function parseElement(el) {
  if (!el.geometry || el.geometry.length < 3) return null;

  const polygon = el.geometry.map((pt) => [pt.lat, pt.lon]);
  const tags = el.tags || {};

  // Floor count — may live in more than one tag
  const floorsRaw = tags['building:levels'] || tags['levels'] || null;
  const floors = floorsRaw ? parseInt(floorsRaw, 10) : null;

  // Height — in metres, but sometimes written as "12 m"
  const heightRaw = tags['height'] || tags['building:height'] || null;
  const height = heightRaw ? parseFloat(heightRaw) : null;

  // Centroid (plain average, accurate enough for small polygons)
  const cx = polygon.reduce((s, p) => s + p[0], 0) / polygon.length;
  const cy = polygon.reduce((s, p) => s + p[1], 0) / polygon.length;

  return {
    osmId: el.id,
    osmType: el.type,
    polygon,
    centroid: [cx, cy],
    tags,
    floors,
    height,
    name: tags.name || null,
    buildingType: tags.building || 'yes',
    address: [tags['addr:street'], tags['addr:housenumber']]
      .filter(Boolean).join(' ') || null,
  };
}

/**
 * Returns the approximate area of the polygon (m²).
 * Good enough for small polygons; precision is not critical here.
 */
export function polygonAreaM2(polygon) {
  if (polygon.length < 3) return 0;
  // Lat/lon → metre conversion (small-scale approximation)
  const latMean = polygon.reduce((s, p) => s + p[0], 0) / polygon.length;
  const mPerLat = 111320;
  const mPerLon = 111320 * Math.cos((latMean * Math.PI) / 180);

  let area = 0;
  for (let i = 0; i < polygon.length; i++) {
    const j = (i + 1) % polygon.length;
    const xi = polygon[i][1] * mPerLon;
    const yi = polygon[i][0] * mPerLat;
    const xj = polygon[j][1] * mPerLon;
    const yj = polygon[j][0] * mPerLat;
    area += xi * yj - xj * yi;
  }
  return Math.abs(area) / 2;
}
