// ============================================================
// T₀ resolver — source hierarchy
//
// The natural period of a structure can come from four places, and
// they are not equally trustworthy. The resolver picks the best one
// available and, just as importantly, reports which one it used so
// the interface can show it:
//
// 1. Sensor measurement taken through the app (CSV or Web Serial)
// 2. Manual entry by the user
// 3. An assumed value carried by the pilot building
// 4. The TBDY empirical formula applied to the OSM height
//
// Confidence drops down that list, and the UI colours the source
// badge accordingly. A number is never presented as a measurement
// unless it came from one.
//
// Labels are returned as i18n keys (+ params) so the caller can
// render them in the active language.
// ============================================================

import { estimateT0FromHeight, heightFromFloors } from './encoding.js';

export const T0_SOURCE = {
  SENSOR: 'sensor',
  MANUAL: 'manual',
  ASSUMED: 'assumed',
  ESTIMATED: 'estimated',
};

export function resolveT0({ measuredT0, manualT0, assumedT0, osmFloors, osmHeight, system = 'concrete' }) {
  // Sensor measurement taken through the UI — the only real measurement
  if (measuredT0 != null && measuredT0 > 0) {
    return {
      value: measuredT0,
      source: T0_SOURCE.SENSOR,
      labelKey: 't0.sensorUi',
      confidence: 'high',
    };
  }
  // Typed by the user, so it overrides any value the app assumed
  if (manualT0 != null && manualT0 > 0) {
    return {
      value: manualT0,
      source: T0_SOURCE.MANUAL,
      labelKey: 't0.manual',
      confidence: 'medium',
    };
  }
  // Assumed value the pilot building ships with. Plausible for a
  // 12-storey concrete frame, but not measured and not derived.
  if (assumedT0 != null && assumedT0 > 0) {
    return {
      value: assumedT0,
      source: T0_SOURCE.ASSUMED,
      labelKey: 't0.assumed',
      confidence: 'low',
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
    case T0_SOURCE.ASSUMED:   return '#BA7517';  // amber
    case T0_SOURCE.ESTIMATED: return '#888780';  // grey
    default: return '#888780';
  }
}
