// ============================================================
// T₀ resolver — source hierarchy
//
// The project keeps relying on the sensor value, because the
// Arduino rig of this project produces exactly that. A web user
// cannot bring a sensor along, so the order is:
//
// 1. Sensor (calibrated, most reliable) ─── 0.72s for the pilot building
// 2. Manual user entry (override)
// 3. TBDY formula from the OSM height (fallback, estimate)
//
// The UI always shows a "source badge" → transparency.
//
// Labels are returned as i18n keys (+ params) so the caller can
// render them in the active language.
// ============================================================

import { estimateT0FromHeight, heightFromFloors } from './encoding.js';

export const T0_SOURCE = {
  SENSOR: 'sensor',
  MANUAL: 'manual',
  ESTIMATED: 'estimated',
};

export function resolveT0({ measuredT0, sensorT0, manualT0, osmFloors, osmHeight, system = 'concrete' }) {
  // Live / CSV sensor measurement taken through the UI — most reliable
  if (measuredT0 != null && measuredT0 > 0) {
    return {
      value: measuredT0,
      source: T0_SOURCE.SENSOR,
      labelKey: 't0.sensorUi',
      confidence: 'high',
    };
  }
  if (sensorT0 != null && sensorT0 > 0) {
    return {
      value: sensorT0,
      source: T0_SOURCE.SENSOR,
      labelKey: 't0.sensor',
      confidence: 'high',
    };
  }
  if (manualT0 != null && manualT0 > 0) {
    return {
      value: manualT0,
      source: T0_SOURCE.MANUAL,
      labelKey: 't0.manual',
      confidence: 'medium',
    };
  }
  // From OSM
  const heightM = osmHeight != null ? osmHeight :
                  osmFloors != null ? heightFromFloors(osmFloors) :
                  null;
  if (heightM != null && heightM > 0) {
    return {
      value: estimateT0FromHeight(heightM, system),
      source: T0_SOURCE.ESTIMATED,
      labelKey: 't0.estimated',
      labelParams: { h: heightM.toFixed(0) },
      confidence: 'low',
    };
  }
  return null;
}

// Colour of the confidence badge
export function sourceColor(source) {
  switch (source) {
    case T0_SOURCE.SENSOR:    return '#3B6D11';  // green
    case T0_SOURCE.MANUAL:    return '#BA7517';  // amber
    case T0_SOURCE.ESTIMATED: return '#888780';  // grey
    default: return '#888780';
  }
}
