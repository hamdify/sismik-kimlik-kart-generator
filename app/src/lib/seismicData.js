// ============================================================
// Earthquake catalogue loader
// combined_seismic.csv → JS object array
// ============================================================

import Papa from 'papaparse';

let cachedEvents = null;

export async function loadSeismicData() {
  if (cachedEvents) return cachedEvents;

  const url = `${import.meta.env.BASE_URL}data/combined_seismic.csv`;
  const response = await fetch(url);
  if (!response.ok) throw new Error('Failed to load the earthquake data');
  const csv = await response.text();

  const parsed = Papa.parse(csv, {
    header: true,
    dynamicTyping: true,
    skipEmptyLines: true,
  });

  if (parsed.errors.length > 0) {
    console.warn('CSV parse warnings:', parsed.errors);
  }

  // Keep only valid rows
  cachedEvents = parsed.data.filter(
    (row) =>
      row.tarih_saat &&
      typeof row.enlem === 'number' &&
      typeof row.boylam === 'number' &&
      typeof row.buyukluk === 'number' &&
      typeof row.derinlik_km === 'number'
  );

  return cachedEvents;
}
