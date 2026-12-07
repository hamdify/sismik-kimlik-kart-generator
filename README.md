# Sismik Kimlik · İstanbul

**Canlı demo → https://hamdify.github.io/sismik-kimlik-kart-generator/**

Yapı bazlı sismik analiz için düşük maliyetli, ölçeklenebilir bir veri pipeline'ı ve web platformu.

Her bina için kendi konumu, zemini ve doğal periyoduna göre okunan bir **sismik kimlik kartı** üretir. Mevcut deprem risk haritaları şehir veya ilçe ölçeğinde genelleme yaparken — aynı mahalledeki iki bina aynı renge boyanırken — bu sistem yapı seviyesine iner.

> **Araştırma sorusu:** Düşük maliyetli ve açık veriyle, bir yapının sismik davranışı bina ölçeğinde — şehir/bölge genellemesi yapmadan — karakterize edilebilir mi?

Açık deprem kataloğu (AFAD + Kandilli), zemin verisi (USGS Vs30) ve düşük maliyetli bir sensörle (Arduino + MPU6050) ölçülen bina doğal periyodu birleştirilerek tek bir yapıya özgü kimlik kartı üretilir.

İTÜ Mimari Tasarımda Bilişim YL · Mimari Tasarımda Bilişimde Özel Konular dersi final projesi · İstanbul, 2026.
Araştırmacı: Hamdi Çakır
Danışman: Doç. Dr. Can Uzun

---

## Repo yapısı

Repo üç bölümden oluşur.

```
sismik-kimlik/
├── app/          → Web platformu (Vite + React).
├── pipeline/     → Colab notebookları + ara çıktılar. Her aşama tekil koşturulabilir.
├── teslim/       → Veri seti + denetim teslim dokümanı.
└── docs/         → Ara sunum (PDF + PPTX) ve Final broşürü (PDF).
```

| Bölüm | Ne işe yarar | Nasıl çalıştırılır |
|---|---|---|
| **`app/`** | OSM bina seçimi + canlı kart üretimi + interaktif deprem detayları | `cd app && npm install && npm run dev` |
| **`pipeline/`** | Veri toplama, birleştirme, zemin/GMPE hesabı, sensör işleme, kart üretimi | Her `.ipynb`'yi Google Colab'de aç ve sırayla koştur |
| **`1-Teslim/`** | Final teslim için derlenmiş + denetlenmiş veri seti ve audit raporu | `1-Teslim/README.md` |

---

## `app/` — Web platformu

OSM bina seçimi, canlı kart üretimi, interaktif deprem detayları. İstanbul kapsamı, statik veri seti, GitHub Pages dağıtımı.

```bash
cd app
npm install
npm run dev          # http://localhost:5173/sismik-kimlik-kart-generator/
```

Uygulamanın kendi ayrıntılı dokümantasyonu (kart anatomisi, görsel kodlama tablosu, dosya yapısı): [`app/README.md`](app/README.md).

---

## `pipeline/` — Colab notebookları ve ara çıktılar

Her alt klasör pipeline'ın bir aşamasıdır ve **Google Colab'de tekil olarak** koşturulabilir. Süreçte üretilen tüm ara çıktılar (ham CSV/PKL, metadata, sensör örnekleri, derlenmiş Arduino firmware'i) korunmuştur ki her adım yeniden üretilebilir ve izlenebilir olsun.

| Aşama | İçerik | Ara çıktılar |
|---|---|---|
| **`01_seismic_catalog/`** | AFAD API + Kandilli scraper, birleştirme (`kandilli_scraper+afad_api.ipynb`) | `afad-outputs-*`, `kandilli-outputs-*` (ham CSV/PKL + `metadata.json`, `dataDictionary.json`), `combined-outputs-*` (`combined_seismic.csv/.pkl`) |
| **`02_vs30_gmpe/`** | USGS Vs30 zemin sorgusu + GMPE hesabı (`vs30_zemin-gmpe_hesap.ipynb`) | grid JSON (uygulamada `app/public/data/vs30_istanbul.json`) |
| **`03_sensor/`** | Arduino + MPU6050 titreşim kaydı ve doğal periyot çıkarımı | `vibration_logger_v3/` (`.ino` + derlenmiş `build/`), `serial_to_csv.py`, `sensor_pipeline.ipynb`, `sample-*` örnek ölçümler |
| **`04_card_generator/`** | Tek bina için statik SVG kimlik kartı jeneratörü | `Seismic Identity Card Generator.ipynb`, `svg_generator.py` |

> `combined_seismic.csv` `01_seismic_catalog`'taki AFAD ve Kandilli ham CSV'lerinden üretilir; aynı dosya uygulamada `app/public/data/` altında servis edilir. Ara çıktılar bilerek depoya dahil edilmiştir — pipeline'ın denetlenebilirliği için.

---

## `teslim/` — Veri seti ve denetim (dokunulmaz)

Final teslim dokümanı. Birleşik deprem kataloğunun (3.437 kayıt) temizlenmesi, denetlenmesi ve belgelenmesi. Tutarlılık, eksik veri, aykırı değer, dağılım, tekrar ve yanlılık analizleri.

İçerik: `dataset.pkl`, `dataDictionary.json`, `metadata.json`, `requirements.txt`, `04_audit.ipynb`, denetim figürleri ve ayrıntılı [`teslim/README.md`](1-Teslim/README.md).

---

## Yol haritası

- **Faz 1** — Statik kart, tek bina (Python jeneratör) + veri toplama pipeline'ı. _Tamamlandı → `pipeline/`._
- **Faz 2** — Web platformu, OSM seçimi, interaktif kart. _Tamamlandı → `app/`._
- **Faz 3** — Veri seti küratörlüğü ve denetimi. _Tamamlandı → `1-Teslim/`._
- **Faz 4** — Şehir ölçeği veri tabanı, kalıcı linkler, QR kod, canlı veri, tasarım danışmanı modu. _Planlanıyor._

Bu depo **1.0** sürümünde dondurulmuştur.

---

## Lisans

MIT
