# Sismik Kimlik · İstanbul

Yapı bazlı sismik analiz için düşük maliyetli, ölçeklenebilir veri pipeline'ı.

Her bina için kendi konumu, zemini ve doğal periyoduna göre okunan **sismik kimlik kartı** üretir. Mevcut sismik risk haritaları şehir veya ilçe bazında genelleme yaparken bu sistem yapı seviyesine iner.

**Faz 2 — Web platformu.** OSM bina seçimi + canlı kart üretimi + interaktif deprem detayları. İstanbul kapsamı, statik veri seti, GitHub Pages dağıtımı.

İTÜ Mimari Tasarımda Bilişim YL · Özel Konular dersi final projesi.

## Çalıştırma

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # statik build → dist/
npm run deploy       # GitHub Pages'e (gh-pages branch)
```

## Veri hazırlık (final teslim öncesi)

Repo iki statik veri dosyasına bağımlı:

- `public/data/combined_seismic.csv` — AFAD + Kandilli birleşik deprem verisi. Notebook `notebooks/01_scraping.ipynb` ile üretilir.
- `public/data/vs30_istanbul.json` — USGS Global Vs30 raster'ından İstanbul bbox'una kırpılmış grid. Notebook `notebooks/02_vs30_gmpe.ipynb` içinde aşağıdaki adımla üretilecek:

```python
import rasterio
import json
import numpy as np

with rasterio.open('global_vs30.tif') as src:
    # İstanbul bbox: lon 27.5–30.0, lat 40.6–41.6
    window = src.window(27.5, 40.6, 30.0, 41.6)
    data = src.read(1, window=window)
    transform = src.window_transform(window)

# JSON formatı App'in beklediği şekilde
out = {
    "bounds": [27.5, 40.6, 30.0, 41.6],
    "resolution": float(abs(transform.a)),
    "values": data.tolist(),
}
with open('public/data/vs30_istanbul.json', 'w') as f:
    json.dump(out, f)
```

## Görsel kodlama (kart anatomisi)

| Öğe | Görsel kodlama | Veri kaynağı |
|---|---|---|
| Merkez | Bina 2D plan (OSM poligonu) | Overpass API |
| 1. halka | Vs30 zemin (renk = sınıf) | USGS Global Vs30 |
| 2. halka | Rezonans bandı (kırmızı yay = T₀ ± 0.2s) | TBDY veya sensör |
| Deprem nodu çapı | Magnitüd (Mw) | AFAD + Kandilli |
| Nodun açısı | Olayın tahmini baskın periyodu (empirik) | hesaplama |
| Nodun mesafesi | Episantr → bina uzaklığı (km) | hesaplama |
| Nodun rengi | Mw kategorisi (3 sınıf) | hesaplama |
| Nodun halkaları | Derinlik (sığ = çok halka) | AFAD + Kandilli |
| Nodun doygunluğu | Yaş (yeni = doygun, eski = solgun) | tarih_saat |
| Halo | T₀ ile rezonans eşleşmesi | hesaplama |
| Alt panel | Tepki spektrumu eğrileri + T₀ çizgisi | hesaplama |

## Teslim dosyaları (final ödevi · 2.a–f)

| Madde | Dosya |
|---|---|
| a) Cleaned dataset | `data/dataset.pkl` (notebook üretir) |
| b) Data dictionary | `data/dataDictionary.json` |
| c) Metadata | `data/metadata.json` |
| d) Requirements | `requirements.txt` (Python) · `package.json` (JS) |
| e) README | bu dosya |
| f) Audit | `notebooks/04_audit.ipynb` + PDF çıktısı |

## Dosya yapısı

```
sismik-kimlik/
├── data/                      Final teslim için statik veri
├── public/data/               Vite serve eder (build'e dahil)
├── notebooks/                 Veri toplama + denetim Colab'leri
├── src/
│   ├── App.jsx                Ana uygulama + state
│   ├── components/
│   │   ├── MapPicker.jsx      Leaflet harita + OSM seçimi
│   │   ├── BuildingPanel.jsx  Bina stat strip
│   │   ├── Card.jsx           SVG sismik kimlik kartı
│   │   └── EventOverlay.jsx   Deprem nodu tıklama paneli
│   └── lib/
│       ├── encoding.js        Görsel matematik (Python'dan port)
│       ├── overpass.js        OSM Overpass API
│       ├── vs30Lookup.js      Vs30 grid sorgusu
│       ├── t0Resolver.js      T₀ kaynak hiyerarşisi
│       └── seismicData.js     CSV yükleyici
├── package.json
├── vite.config.js
└── tailwind.config.js
```

## Yol haritası

- **Faz 1** — Statik kart, tek bina (Python jeneratör). _Tamamlandı._
- **Faz 2** — Web platformu, OSM seçimi, interaktif kart. _Bu repo._
- **Faz 3** — Şehir ölçeği veri tabanı, kalıcı linkler, QR kod, canlı veri.
- **Faz 4** — Tasarım danışmanı modu (periyot-kararlı tasarım rehberi).

## Lisans

MIT
