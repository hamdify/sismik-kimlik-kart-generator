// ============================================================
// i18n — English (default) / Turkish
//
// Flat key dictionary + a tiny {placeholder} interpolator.
// Language is kept in React context, persisted per browser and
// mirrored onto <html lang> so the document stays correct.
// ============================================================

import { createContext, useContext, useEffect, useMemo, useState } from 'react';

export const LANGS = ['en', 'tr'];
const STORAGE_KEY = 'sismik-kimlik:lang';

const DICT = {
  en: {
    // ---- shell ----
    'app.brand': 'SEISMIC IDENTITY · ISTANBUL',
    'app.title': 'Building-scale seismic analysis',
    'app.phase': 'Phase 2 · OSM building picker + live card generation',
    'app.print': 'PDF / Print',
    'app.loading': 'Loading...',
    'app.empty': 'Pick a building and fill in the required fields to generate its card.',
    'app.lang.aria': 'Language',

    // ---- map ----
    'map.click': 'Click a building',
    'map.zoomIn': 'Zoom in to pick a building (zoom ≥ 17)',
    'map.querying': 'Querying buildings...',
    'map.noBuilding': 'No OSM building here, you can enter the floor count manually',
    'map.overpassFail': 'Overpass unreachable, you can enter the floor count manually',
    'map.infoTitle': 'ISTANBUL · OSM',
    'map.infoHint': 'Click a building · floors & height come from OSM',
    'map.pickedPoint': 'Selected location',

    // ---- building panel ----
    'panel.selected': 'SELECTED STRUCTURE',
    'panel.namePlaceholder': 'Structure name (e.g. B-0421 Kadıköy residential)',
    'panel.floors': 'Floors',
    'panel.height': 'Height',
    'panel.vs30': 'Vs30',
    'panel.t0': 'T₀',
    'panel.hint.manual': 'manual',
    'panel.hint.osm': 'OSM',
    'panel.hint.unknown': 'no data',
    'panel.hint.derived': '{n} floors × 3m',
    'panel.hint.noFloors': 'no floor count',
    'panel.hint.querying': 'querying',
    'panel.hint.noEstimate': 'no estimate',
    'panel.floorCount': 'Floor count:',
    'panel.manualT0': 'Manual T₀ (s):',
    'panel.system': 'System:',
    'panel.sensorNote': 'sensor measurement · 7.51 Hz',

    // ---- structural system ----
    'system.concrete': 'Reinforced concrete',
    'system.steel': 'Steel',
    'system.masonry': 'Masonry',
    'system.composite': 'Composite',

    // ---- T₀ source labels ----
    't0.sensorUi': 'MPU6050 · in-app measurement',
    't0.sensor': 'MPU6050 measurement',
    't0.manual': 'manual entry',
    't0.estimated': 'TBDY estimate · {h}m',

    // ---- sensor panel ----
    'sensor.title': 'SENSOR MEASUREMENT · COMPUTE T₀',
    'sensor.clear': 'clear measurement',
    'sensor.uploadCsv': 'Upload CSV',
    'sensor.startLive': '● Start live measurement',
    'sensor.stop': '■ Stop · {s}s / {n} lines',
    'sensor.liveTitle': 'Live measurement from the Arduino serial port',
    'sensor.noSerialTitle': 'Web Serial not supported (Chrome/Edge required)',
    'sensor.srcCsv': 'CSV · {name}',
    'sensor.srcLive': 'live · {n} lines',
    'sensor.samples': '{n} samples',
    'sensor.dominantFreq': 'Dominant frequency',
    'sensor.period': 'Period (T₀)',
    'sensor.resolution': 'Resolution',
    'sensor.peaks': 'Detected peaks (click → set T₀)',
    'sensor.useDominant': 'Use dominant T₀ = {v}s',
    'sensor.usingDominant': '✓ Using dominant T₀',
    'sensor.noSerialNote': 'Live measurement needs Chrome/Edge. Share the sketch and the serial parser will be matched to it.',
    'sensor.err.noSerial': 'Web Serial is unavailable in this browser, use Chrome/Edge or upload a CSV',
    'sensor.err.port': 'Could not open the serial port: {msg}',
    'sensor.err.read': 'Read error: {msg}',
    'sensor.err.csv': 'Could not process the CSV',
    'sensor.err.live': 'Could not process the live data',
    'sensor.err.tooFewSamples': 'Not enough samples (at least ~64 lines required)',

    // ---- event overlay ----
    'event.title': 'EARTHQUAKE EVENT',
    'event.unknownPlace': 'Location not specified',
    'event.close': 'Close',
    'event.measuredBy': '{src} measurement',
    'event.resonance': 'RESONANCE',
    'event.date': 'Date',
    'event.depth': 'Depth',
    'event.epicenter': 'Epicenter',
    'event.distance': 'Distance to building',
    'event.sitePeriod': 'Estimated dominant period',
    'event.periodGap': 'Gap to building T₀: {v}s',
    'event.impact': 'Impact score',
    'event.impactHint': 'magnitude − distance − depth',
    'event.resonanceNote': 'The dominant period of this event (~{sp}s) is close enough to the natural period of the building (T₀ = {t0}s), so this record carries resonance risk for this structure.',

    // ---- compass ----
    'dir.n': 'north',
    'dir.ne': 'northeast',
    'dir.e': 'east',
    'dir.se': 'southeast',
    'dir.s': 'south',
    'dir.sw': 'southwest',
    'dir.w': 'west',
    'dir.nw': 'northwest',

    // ---- Vs30 soil classes ----
    'vs30.ZA': 'rock',
    'vs30.ZB': 'stiff',
    'vs30.ZC': 'medium',
    'vs30.ZD': 'soft',
    'vs30.ZE': 'very soft',

    // ---- OSM building types ----
    'btype.residential': 'residential',
    'btype.apartments': 'apartments',
    'btype.house': 'detached house',
    'btype.commercial': 'commercial',
    'btype.office': 'office',
    'btype.retail': 'retail',
    'btype.industrial': 'industrial',
    'btype.school': 'school',
    'btype.hospital': 'hospital',
    'btype.public': 'public',
    'btype.church': 'place of worship',
    'btype.mosque': 'mosque',
    'btype.hotel': 'hotel',
    'btype.garage': 'garage',
    'btype.warehouse': 'warehouse',

    // ---- card ----
    'card.brand': 'SEISMIC IDENTITY',
    'card.unnamed': 'STRUCTURE',
    'card.floors': '{n} floors',
    'card.t0': 'T₀',
    'card.vs30': 'Vs30',
    'card.riskLabel': 'Resonance risk',
    'card.risk.high': 'High',
    'card.risk.medium': 'Medium',
    'card.risk.low': 'Low',
    'card.matches': '{n} matches',
    'card.ann.building': 'Building',
    'card.ann.soil': 'Soil ring',
    'card.ann.resonance': 'Resonance band',
    'card.ann.angle': 'Angle = period · ±{w}s',
    'card.ann.magnitude': 'Magnitude',
    'card.ann.depth': 'Depth rings (km)',
    'card.ann.fade': 'Time fade',
    'card.ann.recent': 'recent',
    'card.ann.oneYear': '1 year',
    'card.ann.old': 'old',
    'card.strip.title': 'Response spectrum match',
    'card.strip.sub': 'overlap of ground motion spectra with T₀',

    // ---- print sheet ----
    'print.brand': 'SEISMIC IDENTITY CARD · ISTANBUL',
    'print.unnamed': 'Unnamed structure',
    'print.system': 'System',
    'print.sensorTitle': 'Sensor vibration measurement (MPU6050 · FFT)',
    'print.dominantFreq': 'Dominant frequency',
    'print.period': 'Period',
    'print.footer': 'This card was produced from USGS Vs30 soil data, the Kandilli/AFAD earthquake catalogue and, where available, an MPU6050 ambient vibration measurement. Structure tracking ID: {no}.',
  },

  tr: {
    // ---- shell ----
    'app.brand': 'SİSMİK KİMLİK · İSTANBUL',
    'app.title': 'Bina bazlı sismik analiz',
    'app.phase': 'Faz 2 · OSM bina seçimi + canlı kart üretimi',
    'app.print': 'PDF / Yazdır',
    'app.loading': 'Yükleniyor...',
    'app.empty': 'Bir bina seç ve gerekli bilgileri doldurarak kartını üret.',
    'app.lang.aria': 'Dil',

    // ---- map ----
    'map.click': 'Bir binaya tıkla',
    'map.zoomIn': 'Bina seçmek için yakınlaştır (zoom ≥ 17)',
    'map.querying': 'Yapılar sorgulanıyor...',
    'map.noBuilding': 'OSM bina bulamadı, kat sayısını elle girebilirsin',
    'map.overpassFail': 'Overpass erişilemedi, kat sayısını elle girebilirsin',
    'map.infoTitle': 'İSTANBUL · OSM',
    'map.infoHint': 'Bir binaya tıkla · kat & yükseklik OSM\'den çekilir',
    'map.pickedPoint': 'Seçilen konum',

    // ---- building panel ----
    'panel.selected': 'SEÇİLİ YAPI',
    'panel.namePlaceholder': 'Yapı adı (örn. B-0421 Kadıköy konut)',
    'panel.floors': 'Kat',
    'panel.height': 'Yükseklik',
    'panel.vs30': 'Vs30',
    'panel.t0': 'T₀',
    'panel.hint.manual': 'manuel',
    'panel.hint.osm': 'OSM',
    'panel.hint.unknown': 'bilgi yok',
    'panel.hint.derived': '{n} kat × 3m',
    'panel.hint.noFloors': 'kat girilmedi',
    'panel.hint.querying': 'sorgulanıyor',
    'panel.hint.noEstimate': 'tahmin yok',
    'panel.floorCount': 'Kat sayısı:',
    'panel.manualT0': 'Manuel T₀ (sn):',
    'panel.system': 'Sistem:',
    'panel.sensorNote': 'sensör ölçümü · 7.51 Hz',

    // ---- structural system ----
    'system.concrete': 'Betonarme',
    'system.steel': 'Çelik',
    'system.masonry': 'Yığma',
    'system.composite': 'Karma',

    // ---- T₀ source labels ----
    't0.sensorUi': 'MPU6050 · arayüz ölçümü',
    't0.sensor': 'MPU6050 ölçümü',
    't0.manual': 'manuel giriş',
    't0.estimated': 'TBDY tahmin · {h}m',

    // ---- sensor panel ----
    'sensor.title': 'SENSÖR ÖLÇÜMÜ · T₀ HESAPLA',
    'sensor.clear': 'ölçümü temizle',
    'sensor.uploadCsv': 'CSV yükle',
    'sensor.startLive': '● Canlı ölçüm başlat',
    'sensor.stop': '■ Durdur · {s}s / {n} satır',
    'sensor.liveTitle': 'Arduino seri portundan canlı ölçüm',
    'sensor.noSerialTitle': 'Web Serial desteklenmiyor (Chrome/Edge gerekir)',
    'sensor.srcCsv': 'CSV · {name}',
    'sensor.srcLive': 'canlı · {n} satır',
    'sensor.samples': '{n} örnek',
    'sensor.dominantFreq': 'Baskın frekans',
    'sensor.period': 'Periyot (T₀)',
    'sensor.resolution': 'Çözünürlük',
    'sensor.peaks': 'Tespit edilen tepeler (tıkla → T₀ seç)',
    'sensor.useDominant': 'Baskın T₀ = {v}s olarak kullan',
    'sensor.usingDominant': '✓ Baskın T₀ kullanılıyor',
    'sensor.noSerialNote': 'Canlı ölçüm için Chrome/Edge gerekir. Sketch\'i paylaştığında seri parser\'ı ona göre ayarlanacak.',
    'sensor.err.noSerial': 'Web Serial bu tarayıcıda yok, Chrome/Edge kullan veya CSV yükle',
    'sensor.err.port': 'Seri port açılamadı: {msg}',
    'sensor.err.read': 'Okuma hatası: {msg}',
    'sensor.err.csv': 'CSV işlenemedi',
    'sensor.err.live': 'Canlı veri işlenemedi',
    'sensor.err.tooFewSamples': 'Yetersiz örnek (en az ~64 satır gerekir)',

    // ---- event overlay ----
    'event.title': 'DEPREM OLAYI',
    'event.unknownPlace': 'Konum belirtilmemiş',
    'event.close': 'Kapat',
    'event.measuredBy': '{src} ölçümü',
    'event.resonance': 'REZONANS',
    'event.date': 'Tarih',
    'event.depth': 'Derinlik',
    'event.epicenter': 'Episantr',
    'event.distance': 'Binaya uzaklık',
    'event.sitePeriod': 'Tahmini baskın periyot',
    'event.periodGap': 'Bina T₀ ile fark: {v}s',
    'event.impact': 'Etki skoru',
    'event.impactHint': 'büyüklük − mesafe − derinlik',
    'event.resonanceNote': 'Bu olayın baskın periyodu (~{sp}s), binanın doğal periyoduna (T₀ = {t0}s) yeterince yakın, bu yapı için rezonans riski taşıyan bir kayıt.',

    // ---- compass ----
    'dir.n': 'kuzey',
    'dir.ne': 'kuzeydoğu',
    'dir.e': 'doğu',
    'dir.se': 'güneydoğu',
    'dir.s': 'güney',
    'dir.sw': 'güneybatı',
    'dir.w': 'batı',
    'dir.nw': 'kuzeybatı',

    // ---- Vs30 soil classes ----
    'vs30.ZA': 'kaya',
    'vs30.ZB': 'sert',
    'vs30.ZC': 'orta',
    'vs30.ZD': 'yumuşak',
    'vs30.ZE': 'çok yumuşak',

    // ---- OSM building types ----
    'btype.residential': 'konut',
    'btype.apartments': 'apartman',
    'btype.house': 'müstakil ev',
    'btype.commercial': 'ticari',
    'btype.office': 'ofis',
    'btype.retail': 'perakende',
    'btype.industrial': 'endüstriyel',
    'btype.school': 'okul',
    'btype.hospital': 'hastane',
    'btype.public': 'kamu',
    'btype.church': 'ibadethane',
    'btype.mosque': 'cami',
    'btype.hotel': 'otel',
    'btype.garage': 'garaj',
    'btype.warehouse': 'depo',

    // ---- card ----
    'card.brand': 'SİSMİK KİMLİK',
    'card.unnamed': 'YAPI',
    'card.floors': '{n} kat',
    'card.t0': 'T₀',
    'card.vs30': 'Vs30',
    'card.riskLabel': 'Rezonans riski',
    'card.risk.high': 'Yüksek',
    'card.risk.medium': 'Orta',
    'card.risk.low': 'Düşük',
    'card.matches': '{n} eşleşme',
    'card.ann.building': 'Bina',
    'card.ann.soil': 'Zemin halkası',
    'card.ann.resonance': 'Rezonans bandı',
    'card.ann.angle': 'Açı = periyot · ±{w}s',
    'card.ann.magnitude': 'Büyüklük',
    'card.ann.depth': 'Derinlik halkaları (km)',
    'card.ann.fade': 'Zaman solgunluğu',
    'card.ann.recent': 'son',
    'card.ann.oneYear': '1 yıl',
    'card.ann.old': 'eski',
    'card.strip.title': 'Tepki spektrumu eşleşmesi',
    'card.strip.sub': 'yer hareketi spektrumlarının T₀ ile çakışması',

    // ---- print sheet ----
    'print.brand': 'SİSMİK KİMLİK KARTI · İSTANBUL',
    'print.unnamed': 'İsimsiz yapı',
    'print.system': 'Sistem',
    'print.sensorTitle': 'Sensör titreşim ölçümü (MPU6050 · FFT)',
    'print.dominantFreq': 'Baskın frekans',
    'print.period': 'Periyot',
    'print.footer': 'Bu kart, USGS Vs30 zemin verisi + Kandilli/AFAD deprem kataloğu + (varsa) MPU6050 ambient titreşim ölçümü kullanılarak üretilmiştir. Yapı takip kimliği: {no}.',
  },
};

// Locale used for dates and number formatting
export const LOCALE = { en: 'en-GB', tr: 'tr-TR' };

function interpolate(template, params) {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, key) =>
    params[key] != null ? String(params[key]) : match
  );
}

function readStoredLang() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored && LANGS.includes(stored)) return stored;
  } catch {
    /* private mode or blocked storage, fall through */
  }
  return 'en';
}

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(readStoredLang);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      /* ignore, language still works for this session */
    }
    document.documentElement.lang = lang;
  }, [lang]);

  const value = useMemo(() => {
    const table = DICT[lang] || DICT.en;
    const t = (key, params) => {
      const template = table[key] ?? DICT.en[key] ?? key;
      return interpolate(template, params);
    };
    return { lang, setLang, t, locale: LOCALE[lang] || LOCALE.en };
  }, [lang]);

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useI18n() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useI18n must be used inside <LanguageProvider>');
  return ctx;
}
