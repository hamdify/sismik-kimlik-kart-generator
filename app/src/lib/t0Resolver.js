// ============================================================
// T₀ Çözücü — kaynak hiyerarşisi
//
// Karar 4'e göre: sensor değerine bağımlı kalıyoruz, çünkü
// projenin Arduino kurulumu bunu üretiyor.
// Ama web UI'da kullanıcı sensör getiremez. Bu yüzden:
//
// 1. Sensor (kalibre, en güvenilir) ─── pilot bina için 0.72s
// 2. Kullanıcı manuel girişi (override)
// 3. OSM'den yüksekliğe göre TBDY formülü (fallback, tahmin)
//
// UI her durumda "kaynak rozeti" gösterir → şeffaflık.
// ============================================================

import { estimateT0FromHeight, heightFromFloors } from './encoding.js';

export const T0_SOURCE = {
  SENSOR: 'sensor',
  MANUAL: 'manual',
  ESTIMATED: 'estimated',
};

export function resolveT0({ measuredT0, sensorT0, manualT0, osmFloors, osmHeight, system = 'concrete' }) {
  // Arayüz üzerinden yapılan canlı/CSV sensör ölçümü — en güvenilir
  if (measuredT0 != null && measuredT0 > 0) {
    return {
      value: measuredT0,
      source: T0_SOURCE.SENSOR,
      label: 'MPU6050 · arayüz ölçümü',
      confidence: 'high',
    };
  }
  if (sensorT0 != null && sensorT0 > 0) {
    return {
      value: sensorT0,
      source: T0_SOURCE.SENSOR,
      label: 'MPU6050 ölçümü',
      confidence: 'high',
    };
  }
  if (manualT0 != null && manualT0 > 0) {
    return {
      value: manualT0,
      source: T0_SOURCE.MANUAL,
      label: 'manuel giriş',
      confidence: 'medium',
    };
  }
  // OSM'den
  const heightM = osmHeight != null ? osmHeight :
                  osmFloors != null ? heightFromFloors(osmFloors) :
                  null;
  if (heightM != null && heightM > 0) {
    return {
      value: estimateT0FromHeight(heightM, system),
      source: T0_SOURCE.ESTIMATED,
      label: `TBDY tahmin · ${heightM.toFixed(0)}m`,
      confidence: 'low',
    };
  }
  return null;
}

// Konfidans rozetinin rengini döner
export function sourceColor(source) {
  switch (source) {
    case T0_SOURCE.SENSOR:    return '#3B6D11';  // yeşil
    case T0_SOURCE.MANUAL:    return '#BA7517';  // amber
    case T0_SOURCE.ESTIMATED: return '#888780';  // gri
    default: return '#888780';
  }
}
