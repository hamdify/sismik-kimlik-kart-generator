// ============================================================
// Overpass API integration
// When the user clicks a location on the map, the building at that
// point is fetched together with its polygon and tags.
// ============================================================

const OVERPASS_ENDPOINT = 'https://overpass-api.de/api/interpreter';

/**
 * Queries the buildings around a given location.
 * @param {number} lat
 * @param {number} lon
 * @param {number} radiusM - search radius in metres
 * @returns {Promise<Array>}
 */
export async function queryBuildings(lat, lon, radiusM = 30) {
  const query = `
    [out:json][timeout:25];
    (
      way["building"](around:${radiusM},${lat},${lon});
      relation["building"](around:${radiusM},${lat},${lon});
    );
    out body geom;
  `;

  const response = await fetch(OVERPASS_ENDPOINT, {
    method: 'POST',
    body: 'data=' + encodeURIComponent(query),
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  });

  if (!response.ok) {
    throw new Error(`Overpass error: ${response.status}`);
  }

  const data = await response.json();
  return data.elements.map(parseElement).filter(Boolean);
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
