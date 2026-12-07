// ============================================================
// Vs30 lookup — nearest neighbour over a static JSON grid
//
// Format of data/vs30_istanbul.json:
// {
//   "bounds": [27.5, 40.6, 30.0, 41.6],   // [minLon, minLat, maxLon, maxLat]
//   "resolution": 0.00833,                 // ~30 arcsec = ~900m
//   "values": [[280, 310, ...], [...], ...] // 2D array, [row=lat, col=lon]
// }
//
// This JSON is produced from the Vs30 raster in the Colab
// notebook with rasterio + a bbox crop.
// ============================================================

let vs30Data = null;

export async function loadVs30() {
  if (vs30Data) return vs30Data;
  // import.meta.env.BASE_URL keeps the GitHub Pages base path working
  const url = `${import.meta.env.BASE_URL}data/vs30_istanbul.json`;
  const response = await fetch(url);
  if (!response.ok) throw new Error('Failed to load the Vs30 data');
  vs30Data = await response.json();
  return vs30Data;
}

export function lookupVs30(lat, lon, data) {
  if (!data) return null;
  const [minLon, minLat, maxLon, maxLat] = data.bounds;
  const res = data.resolution;

  if (lat < minLat || lat > maxLat || lon < minLon || lon > maxLon) {
    return null;  // outside Istanbul
  }

  const col = Math.floor((lon - minLon) / res);
  const row = Math.floor((maxLat - lat) / res);

  if (row < 0 || row >= data.values.length) return null;
  if (col < 0 || col >= data.values[row].length) return null;

  const val = data.values[row][col];
  return val != null && val > 0 ? val : null;
}
