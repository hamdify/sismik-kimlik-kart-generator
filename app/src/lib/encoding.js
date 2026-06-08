// ============================================================
// Sismik Kimlik — Encoding Modülü (JS portu)
// Python svg_generator.py'den birebir uyarlama
// ============================================================

export const T_MAX = 2.0;       // Periyot ekseni üst sınır (saniye)
export const RESO_WIN = 0.2;    // T0 ± rezonans penceresi
export const MAX_DIST_KM = 150;
export const MIN_MW = 2.0;
export const N_PORTRAIT = 40;

// ============================================================
// Coğrafi mesafe
// ============================================================
export function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371.0;
  const toRad = (d) => (d * Math.PI) / 180;
  const p1 = toRad(lat1);
  const p2 = toRad(lat2);
  const dp = toRad(lat2 - lat1);
  const dl = toRad(lon2 - lon1);
  const a = Math.sin(dp / 2) ** 2 +
            Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

// Açıdan SVG koordinatına (12 yön = 0°, saat yönünde)
export function polarXY(angleDeg, r, cx, cy) {
  const rad = (angleDeg * Math.PI) / 180;
  return [cx + r * Math.sin(rad), cy - r * Math.cos(rad)];
}

// ============================================================
// Deprem nodu görsel parametreleri
// ============================================================
export function nodeRadius(mw) {
  return Math.max(2.0, 2.0 + (mw - 2.0) * 2.2);
}

export function nodeColor(mw) {
  if (mw < 3.0) return '#EF9F27';   // amber
  if (mw < 4.0) return '#D85A30';   // coral
  return '#A32D2D';                  // red
}

export function depthRingsCount(depthKm) {
  if (depthKm > 50) return 0;
  if (depthKm > 25) return 1;
  if (depthKm > 10) return 2;
  return 3;
}

export function ageOpacity(eventDateMs, refDateMs, maxYears = 2.5) {
  const days = (refDateMs - eventDateMs) / 86400000;
  if (days < 0) return 1.0;
  const years = days / 365.25;
  if (years >= maxYears) return 0.22;
  return 1.0 - (years / maxYears) * 0.78;
}

// ============================================================
// Vs30 sınıfı
// ============================================================
export function vs30Color(vs30) {
  if (vs30 >= 800) return '#3B6D11';
  if (vs30 >= 360) return '#97C459';
  if (vs30 >= 180) return '#BA7517';
  return '#993C1D';
}

export function vs30Class(vs30) {
  if (vs30 >= 800) return 'ZA · kaya';
  if (vs30 >= 360) return 'ZB · sert';
  if (vs30 >= 180) return 'ZC · orta';
  if (vs30 >= 100) return 'ZD · yumuşak';
  return 'ZE · çok yumuşak';
}

// ============================================================
// Empirik baskın periyot (Python ile aynı)
// Kaynak corner periyodu × Vs30 amplifikasyonu × deterministik jitter
// ============================================================
export function sitePeriod(mw, vs30, depthKm = 10, seed = 0) {
  const base = 0.08 + 0.15 * Math.max(mw - 2.0, 0);
  const soilFactor = Math.sqrt(800.0 / Math.max(vs30, 100));
  const depthFactor = 1.0 + 0.015 * Math.max(0, depthKm - 10);
  // Hash-based deterministik jitter 0.55..1.45
  const rng = ((seed * 2654435761) >>> 0) / 0xFFFFFFFF;
  const jitter = 0.55 + 0.90 * rng;
  return base * soilFactor * depthFactor * jitter;
}

// ============================================================
// TBDY 2018 empirik T₀ tahmini
// T ≈ Ct · H^x, BA için Ct=0.075, x=0.75
// Kullanıcı sensör değeri vermediğinde fallback
// ============================================================
export function estimateT0FromHeight(heightM, system = 'concrete') {
  const params = {
    concrete: { Ct: 0.075, x: 0.75 },
    steel:    { Ct: 0.085, x: 0.75 },
    masonry:  { Ct: 0.050, x: 0.75 },
    // Karma (betonarme + çelik kompozit) — ikisinin arası, daha esnek davranış
    composite: { Ct: 0.080, x: 0.75 },
  };
  const p = params[system] || params.concrete;
  return p.Ct * Math.pow(Math.max(heightM, 3), p.x);
}

// Kat sayısından yükseklik tahmini (kat başı 3m varsayımı)
export function heightFromFloors(floors) {
  return floors * 3.0;
}

// ============================================================
// Etki skoru (impact) — sıralama için
// ============================================================
export function impactScore(mw, distanceKm, depthKm) {
  return mw
    - 0.7 * Math.log10(Math.max(distanceKm, 5))
    - 0.4 * Math.log10(Math.max(depthKm, 1));
}

// ============================================================
// Tüm depremler için filtreleme ve zenginleştirme
// ============================================================
export function prepareEvents(rawEvents, building, vs30) {
  // 1. Mesafe hesapla
  const withDistance = rawEvents.map((ev) => ({
    ...ev,
    distance_km: haversineKm(
      building.lat, building.lon,
      ev.enlem, ev.boylam
    ),
  }));

  // 2. Filtrele
  const filtered = withDistance.filter(
    (ev) => ev.distance_km <= MAX_DIST_KM && ev.buyukluk >= MIN_MW
  );

  // 3. Impact skoru
  const scored = filtered.map((ev) => ({
    ...ev,
    impact: impactScore(ev.buyukluk, ev.distance_km, ev.derinlik_km),
  }));

  // 4. Top N portrait için
  scored.sort((a, b) => b.impact - a.impact);
  const portrait = scored.slice(0, N_PORTRAIT);

  // 5. Referans tarih
  const refMs = Math.max(...portrait.map((ev) => new Date(ev.tarih_saat).getTime()));

  // 6. Site periyodu, rezonans eşleşmesi, age opacity
  return portrait.map((ev, idx) => {
    const eventMs = new Date(ev.tarih_saat).getTime();
    const Td = sitePeriod(ev.buyukluk, vs30, ev.derinlik_km, idx + 1);
    return {
      ...ev,
      site_period: Td,
      resonance_match: Math.abs(Td - building.t0_seconds) <= RESO_WIN,
      age_opacity: ageOpacity(eventMs, refMs),
      node_color: nodeColor(ev.buyukluk),
      core_r: nodeRadius(ev.buyukluk),
      depth_rings: depthRingsCount(ev.derinlik_km),
    };
  });
}
