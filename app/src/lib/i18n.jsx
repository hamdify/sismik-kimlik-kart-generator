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
    'panel.sensorNote': 'pilot building · T₀ assumed, not measured',

    // ---- structural system ----
    'system.concrete': 'Reinforced concrete',
    'system.steel': 'Steel',
    'system.masonry': 'Masonry',
    'system.composite': 'Composite',

    // ---- T₀ source labels ----
    't0.sensorUi': 'MPU6050 · in-app measurement',
    't0.manual': 'manual entry',
    't0.assumed': 'assumed · not measured',
    't0.estimated': 'TBDY estimate · {h}m',

    // ---- sensor panel ----
    'sensor.title': 'SENSOR MEASUREMENT · COMPUTE T₀',
    'sensor.clear': 'clear measurement',
    'sensor.uploadCsv': 'Upload CSV',
    'sensor.loadSample': 'Sample measurement',
    'sensor.sampleLoading': 'Running FFT...',
    'sensor.sampleTitle': 'Run a real accelerometer recording through the pipeline',
    'sensor.srcSample': 'sample recording · Taşkışla, Istanbul',
    'sensor.sampleNote': 'Recorded with an MPU6050 on a third-floor slab at Taşkışla, Istanbul. At 7.5 Hz this is a slab mode, not the fundamental period of a whole building, so read it as a demonstration of the measurement pipeline rather than a structure\u2019s own T₀.',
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
    'sensor.err.sample': 'Could not load the sample recording',
    'sensor.err.live': 'Could not process the live data',
    'sensor.err.tooFewSamples': 'Not enough samples (at least ~64 lines required)',

    // ---- first-visit guide ----
    'help.openAria': 'What is this?',
    'help.title': 'What is this?',
    'help.intro': 'Every building has a natural period, the rhythm it sways at. When ground shaking arrives with that same rhythm the two resonate and the structure takes far more punishment. This page builds one card per building from its own soil, height and period, instead of colouring a whole district the same shade.',
    'help.step1': 'A card is already drawn for the pilot building in Kadıköy. The ring is the soil, the red arc is its resonance band, and every dot is a recorded earthquake placed by period, distance and magnitude. Click a dot for the record behind it.',
    'help.step2': 'Click any building on the map. Its outline, floor count and height come from OpenStreetMap and the card is rebuilt for that structure.',
    'help.step3': 'Press "Sample measurement" to run a real accelerometer recording through the FFT and watch T₀, and the card with it, change.',
    'help.sourcesTitle': 'Where T₀ comes from',
    'help.src.sensor': 'Green: measured in the app from an accelerometer recording.',
    'help.src.manual': 'Amber: typed in, or assumed for the pilot building. Plausible, but not measured.',
    'help.src.estimated': 'Grey: the TBDY empirical formula applied to the building height.',
    'help.dataNote': 'Soil from USGS Vs30, earthquakes from the AFAD and Kandilli catalogues, building geometry from OpenStreetMap. Period measurements use an Arduino with an MPU6050 accelerometer.',
    'help.dismiss': 'Start exploring',

    // ---- term tooltips ----
    'tip.floors': 'Number of storeys. Taken from OpenStreetMap where tagged, otherwise typed in below.',
    'tip.height': 'Building height. Taken from OpenStreetMap where tagged, otherwise estimated at 3 m per storey.',
    'tip.vs30': 'Average shear-wave velocity in the top 30 m of soil, in m/s. Lower means softer ground and stronger shaking.',
    'tip.t0': 'Natural period: how long the building takes to complete one sway. Earthquakes arriving at a similar period are the dangerous ones.',

    // ---- measurement method ----
    'method.open': 'how it works',
    'method.kicker': 'MEASUREMENT METHOD',
    'method.title': 'How the period is measured',
    'method.intro': 'The soil and earthquake data on this page are public datasets. The period is not. It comes from a vibration recording made with a sensor built for this project. A building is always moving a little, pushed by wind and traffic, and it moves most willingly at its own natural period. Record that ambient motion for long enough and the period shows up as a peak in the frequency spectrum.',
    'method.rigTitle': 'The rig',
    'method.rig.sensor': 'Accelerometer',
    'method.rig.range': 'Range',
    'method.rig.filter': 'On-chip low-pass',
    'method.rig.rate': 'Sampling',
    'method.rig.serial': 'Serial',
    'method.rigNote': 'An Arduino reads the accelerometer and streams raw 16-bit counts over the serial port; the conversion to g (count ÷ 16384) happens off the board so that logging stays fast. A push button starts and stops the recording and three LEDs show the current vibration level.',
    'method.chainTitle': 'From recording to T₀',
    'method.chain1': 'The sampling rate is derived from the median time step between samples rather than assumed.',
    'method.chain2': 'The DC component, which is gravity, is subtracted and a Hanning window is applied to what is left.',
    'method.chain3': 'An FFT, zero-padded to a power of two, gives the one-sided amplitude spectrum. Peaks are searched between 0.3 and 15 Hz, the band where buildings and floors sit.',
    'method.chain4': 'The strongest peak is the dominant frequency f, and the period is T₀ = 1/f. Every peak found is listed, so another one can be chosen when the strongest is not the mode you are after.',
    'method.recordingTitle': 'The recording in this app',
    'method.recordingBody': 'The "Sample measurement" button does not replay a stored result. It fetches a real recording made on 29 April 2026 and runs it through the same code a live measurement would take: 3596 samples, 19.3 seconds, about 200 Hz, strongest peak at 7.52 Hz.',
    'method.recordingCaveat': 'The sensor sat on a third-floor slab at Taşkışla, Istanbul. At 7.5 Hz that is the slab responding, not a whole building swaying; a twelve-storey block answers nearer 1 Hz. The recording shows that the measurement chain works end to end, and it is not the natural period of any building on the map.',
    'method.linksTitle': 'Check it yourself',
    'method.link.sketch': 'Arduino sketch · vibration_logger_v3.ino',
    'method.link.notebook': 'Signal processing notebook · sensor_pipeline.ipynb',
    'method.link.recording': 'The raw recording · CSV, 3596 rows',
    'method.dismiss': 'Close',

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
    'panel.sensorNote': 'pilot bina · T₀ varsayılan, ölçüm değil',

    // ---- structural system ----
    'system.concrete': 'Betonarme',
    'system.steel': 'Çelik',
    'system.masonry': 'Yığma',
    'system.composite': 'Karma',

    // ---- T₀ source labels ----
    't0.sensorUi': 'MPU6050 · arayüz ölçümü',
    't0.manual': 'manuel giriş',
    't0.assumed': 'varsayılan · ölçüm değil',
    't0.estimated': 'TBDY tahmin · {h}m',

    // ---- sensor panel ----
    'sensor.title': 'SENSÖR ÖLÇÜMÜ · T₀ HESAPLA',
    'sensor.clear': 'ölçümü temizle',
    'sensor.uploadCsv': 'CSV yükle',
    'sensor.loadSample': 'Örnek ölçüm',
    'sensor.sampleLoading': 'FFT çalışıyor...',
    'sensor.sampleTitle': 'Gerçek bir ivmeölçer kaydını pipeline\u2019dan geçir',
    'sensor.srcSample': 'örnek kayıt · Taşkışla, İstanbul',
    'sensor.sampleNote': 'Taşkışla\u2019da üçüncü kat döşemesine konan MPU6050 ile alındı. 7.5 Hz bir döşeme modu, bütün bir binanın temel periyodu değil; bunu bir yapının kendi T₀\u2019ı olarak değil, ölçüm hattının çalıştığının gösterimi olarak oku.',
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
    'sensor.err.sample': 'Örnek kayıt yüklenemedi',
    'sensor.err.live': 'Canlı veri işlenemedi',
    'sensor.err.tooFewSamples': 'Yetersiz örnek (en az ~64 satır gerekir)',

    // ---- first-visit guide ----
    'help.openAria': 'Bu nedir?',
    'help.title': 'Bu nedir?',
    'help.intro': 'Her binanın bir doğal periyodu, yani salınırken tuttuğu bir ritmi vardır. Yer hareketi aynı ritimle geldiğinde ikisi rezonansa girer ve yapı çok daha fazla zorlanır. Bu sayfa, koca bir ilçeyi tek renge boyamak yerine her bina için kendi zemini, yüksekliği ve periyoduyla ayrı bir kart üretir.',
    'help.step1': 'Kadıköy\u2019deki pilot bina için kart hazır çizili. Halka zemini, kırmızı yay rezonans bandını gösteriyor; her nokta periyoduna, uzaklığına ve büyüklüğüne göre yerleştirilmiş bir deprem kaydı. Kaydın ayrıntısı için noktaya tıkla.',
    'help.step2': 'Haritada herhangi bir binaya tıkla. Sınırı, kat sayısı ve yüksekliği OpenStreetMap\u2019ten gelir, kart o yapı için yeniden üretilir.',
    'help.step3': '"Örnek ölçüm" düğmesi gerçek bir ivmeölçer kaydını FFT\u2019den geçirir; T₀\u2019ın ve onunla birlikte kartın değişmesini izle.',
    'help.sourcesTitle': 'T₀ nereden geliyor',
    'help.src.sensor': 'Yeşil: bir ivmeölçer kaydından, uygulama içinde ölçüldü.',
    'help.src.manual': 'Amber: elle girildi ya da pilot bina için varsayıldı. Makul, ama ölçüm değil.',
    'help.src.estimated': 'Gri: bina yüksekliğine uygulanan TBDY ampirik formülü.',
    'help.dataNote': 'Zemin USGS Vs30\u2019dan, depremler AFAD ve Kandilli kataloglarından, bina geometrisi OpenStreetMap\u2019ten. Periyot ölçümleri Arduino ve MPU6050 ivmeölçer ile yapılıyor.',
    'help.dismiss': 'Keşfetmeye başla',

    // ---- term tooltips ----
    'tip.floors': 'Kat sayısı. Etiketliyse OpenStreetMap\u2019ten gelir, değilse aşağıdan elle girilir.',
    'tip.height': 'Bina yüksekliği. Etiketliyse OpenStreetMap\u2019ten gelir, değilse kat başına 3 m sayılır.',
    'tip.vs30': 'Zeminin üst 30 m\u2019sindeki ortalama kayma dalgası hızı, m/s. Düşük değer daha yumuşak zemin ve daha şiddetli sarsıntı demek.',
    'tip.t0': 'Doğal periyot: binanın bir salınımı tamamlama süresi. Tehlikeli olan, benzer periyotla gelen depremler.',

    // ---- measurement method ----
    'method.open': 'nasıl yapılıyor',
    'method.kicker': 'ÖLÇÜM YÖNTEMİ',
    'method.title': 'Periyot nasıl ölçülüyor',
    'method.intro': 'Bu sayfadaki zemin ve deprem verileri hazır, açık veri setleri. Periyot değil. O, bu proje için kurulan bir sensörle alınan titreşim kaydından geliyor. Bir bina hiçbir zaman tam durmaz; rüzgâr ve trafik onu sürekli iter, ve bina en kolay kendi doğal periyodunda hareket eder. Bu ortam titreşimini yeterince uzun kaydedersen, periyot frekans spektrumunda bir tepe olarak ortaya çıkar.',
    'method.rigTitle': 'Düzenek',
    'method.rig.sensor': 'İvmeölçer',
    'method.rig.range': 'Ölçüm aralığı',
    'method.rig.filter': 'Yonga içi alçak geçiren',
    'method.rig.rate': 'Örnekleme',
    'method.rig.serial': 'Seri port',
    'method.rigNote': 'Arduino ivmeölçeri okuyup ham 16 bit değerleri seri porttan akıtıyor; g\u2019ye çevirme (değer ÷ 16384) kart dışında yapılıyor, böylece kayıt hızlı kalıyor. Bir buton kaydı başlatıp durduruyor, üç LED o anki titreşim seviyesini gösteriyor.',
    'method.chainTitle': 'Kayıttan T₀\u2019a',
    'method.chain1': 'Örnekleme hızı varsayılmıyor, örnekler arasındaki zaman farkının medyanından hesaplanıyor.',
    'method.chain2': 'DC bileşeni, yani yerçekimi çıkarılıyor ve kalan sinyale Hanning penceresi uygulanıyor.',
    'method.chain3': 'İkinin kuvvetine sıfır doldurulmuş bir FFT tek taraflı genlik spektrumunu veriyor. Tepeler 0.3 ile 15 Hz arasında, yani binaların ve döşemelerin bulunduğu bantta aranıyor.',
    'method.chain4': 'En güçlü tepe baskın frekans f, periyot da T₀ = 1/f. Bulunan bütün tepeler listeleniyor; en güçlüsü aradığın mod değilse başka birini seçebilirsin.',
    'method.recordingTitle': 'Uygulamadaki kayıt',
    'method.recordingBody': '"Örnek ölçüm" düğmesi kayıtlı bir sonucu geri oynatmıyor. 29 Nisan 2026\u2019da alınmış gerçek bir kaydı indirip canlı ölçümün geçeceği kodun aynısından geçiriyor: 3596 örnek, 19.3 saniye, yaklaşık 200 Hz, en güçlü tepe 7.52 Hz.',
    'method.recordingCaveat': 'Sensör Taşkışla\u2019da üçüncü kat döşemesinin üstündeydi. 7.5 Hz\u2019de tepki veren döşemenin kendisi, salınan bütün bir bina değil; on iki katlı bir blok 1 Hz civarında cevap verir. Yani kayıt ölçüm zincirinin baştan sona çalıştığını gösteriyor, haritadaki herhangi bir binanın doğal periyodu değil.',
    'method.linksTitle': 'Kendin doğrula',
    'method.link.sketch': 'Arduino sketch\u2019i · vibration_logger_v3.ino',
    'method.link.notebook': 'Sinyal işleme not defteri · sensor_pipeline.ipynb',
    'method.link.recording': 'Ham kayıt · CSV, 3596 satır',
    'method.dismiss': 'Kapat',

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
