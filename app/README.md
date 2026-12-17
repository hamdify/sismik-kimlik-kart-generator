# Seismic Identity · Istanbul

A low-cost, scalable data pipeline for building-scale seismic analysis.

It produces a **seismic identity card** for every building, read from that building's own location, soil and natural period. Existing seismic risk maps generalise at city or district scale; this system goes down to the structure itself.

**Phase 2 — web platform.** OSM building picker + live card generation + interactive earthquake details. Istanbul coverage, static dataset, deployed to GitHub Pages.

ITÜ Architectural Design Computing MSc · final project of the Special Topics course.

## Running it

```bash
npm install
npm run dev          # http://localhost:5173/sismik-kimlik-kart-generator/
npm run build        # static build → dist/
npm run preview      # serves dist/ with the production base path
```

Deployment runs on CI: every push to `master` builds this folder and publishes `dist/` to GitHub Pages through `.github/workflows/deploy.yml`. The `npm run deploy` script (gh-pages branch) is kept only as a manual fallback.

The base path is set in `vite.config.js` and must match the repository name.

## Language

The interface ships in English and switches to Turkish from the EN / TR control in the header. The choice is remembered per browser and mirrored onto `<html lang>`.

All interface strings live in a single flat dictionary in `src/lib/i18n.jsx`. Components never hold literal text, and library modules return i18n keys rather than labels (`vs30Code()` returns `ZB`, the readable description comes from `vs30.ZB`). Place names inside earthquake records stay in Turkish, because they come from the AFAD/Kandilli catalogue and are data, not interface text.

## Where T₀ comes from

The natural period drives the resonance band, the earthquake angles and the risk line on the card, so the app never shows it without saying where it came from. `lib/t0Resolver.js` picks the best source available and returns a badge with it:

| Source | Badge | Meaning |
|---|---|---|
| Sensor | green | Measured in the app from an accelerometer recording (CSV upload, bundled sample, or Web Serial). |
| Manual | amber | Typed in by the user. |
| Assumed | amber | The value the pilot building ships with. Plausible for a 12-storey concrete frame, but not measured and not derived. |
| Estimated | grey | TBDY empirical formula `T = Ct · H^0.75` applied to the OSM height. |

The **how it works** link in the sensor panel opens a short account of the measurement side: the rig (MPU6050 over I²C, ±2 g, on-chip low-pass at ~44 Hz, 500 Hz internal rate logged at ~200 Hz, raw 16-bit counts over serial at 115200 baud, converted off the board as `count / 16384`), the signal chain (median time step to sampling rate, DC removal, Hanning window, zero-padded FFT, peak search in 0.3-15 Hz, T₀ = 1/f) and the provenance of the bundled recording, with links to the sketch, the notebook and the raw CSV so a reader can check the numbers.

The **Sample measurement** button runs `public/data/sample-vibration-taskisla.csv` through the same FFT a live measurement would take. That recording is an MPU6050 on a third-floor slab at Taşkışla, Istanbul; its 7.5 Hz peak is a slab mode, not the fundamental period of a building, and the interface says so when it loads. It is there to demonstrate the measurement pipeline on real data, since most visitors have neither a CSV nor an Arduino to hand.

## Data preparation

The app depends on two static data files:

- `public/data/combined_seismic.csv` — merged AFAD + Kandilli earthquake data, produced by the notebooks under `pipeline/01_seismic_catalog/`.
- `public/data/vs30_istanbul.json` — a grid cropped from the USGS Global Vs30 raster to the Istanbul bbox, produced in `notebooks/vs30_zemin-gmpe_hesap.ipynb` with the step below:

```python
import rasterio
import json
import numpy as np

with rasterio.open('global_vs30.tif') as src:
    # Istanbul bbox: lon 27.5–30.0, lat 40.6–41.6
    window = src.window(27.5, 40.6, 30.0, 41.6)
    data = src.read(1, window=window)
    transform = src.window_transform(window)

# JSON shape expected by the app
out = {
    "bounds": [27.5, 40.6, 30.0, 41.6],
    "resolution": float(abs(transform.a)),
    "values": data.tolist(),
}
with open('public/data/vs30_istanbul.json', 'w') as f:
    json.dump(out, f)
```

## Visual encoding (card anatomy)

| Element | Visual encoding | Data source |
|---|---|---|
| Centre | Building 2D plan (OSM polygon) | Overpass API |
| 1st ring | Vs30 soil (colour = class) | USGS Global Vs30 |
| 2nd ring | Resonance band (red arc = T₀ ± 0.2s) | TBDY or sensor |
| Earthquake node diameter | Magnitude (Mw) | AFAD + Kandilli |
| Node angle | Estimated dominant period of the event (empirical) | computed |
| Node distance | Epicentre → building distance (km) | computed |
| Node colour | Mw category (3 classes) | computed |
| Node rings | Depth (shallower = more rings) | AFAD + Kandilli |
| Node saturation | Age (recent = saturated, old = faded) | tarih_saat |
| Halo | Resonance match with T₀ | computed |
| Bottom panel | Response spectrum curves + T₀ line | computed |

## Submission files (final assignment · 2.a–f)

| Item | File |
|---|---|
| a) Cleaned dataset | `../teslim/dataset.pkl` |
| b) Data dictionary | `../teslim/dataDictionary.json` |
| c) Metadata | `../teslim/metadata.json` |
| d) Requirements | `../teslim/requirements.txt` (Python) · `package.json` (JS) |
| e) README | this file |
| f) Audit | `../teslim/04_audit.ipynb` |

## File structure

```
app/
├── data/                      Static data kept for the submission
├── public/data/               Served by Vite (included in the build)
├── notebooks/                 Vs30 / GMPE Colab notebook
├── src/
│   ├── App.jsx                Main application + state
│   ├── components/
│   │   ├── MapPicker.jsx      Leaflet map + OSM picking
│   │   ├── BuildingPanel.jsx  Building stat strip
│   │   ├── SensorPanel.jsx    CSV / Web Serial measurement + FFT results
│   │   ├── Card.jsx           SVG seismic identity card
│   │   ├── PrintSheet.jsx     Print / PDF layout
│   │   ├── HelpOverlay.jsx    First-visit guide
│   │   ├── MeasurementMethod.jsx  How the period is measured
│   │   ├── SpectrumChart.jsx  Mini FFT spectrum chart
│   │   └── EventOverlay.jsx   Earthquake node detail panel
│   └── lib/
│       ├── i18n.jsx           EN/TR dictionary + language context
│       ├── encoding.js        Visual mathematics (ported from Python)
│       ├── overpass.js        OSM Overpass API
│       ├── vs30Lookup.js      Vs30 grid lookup
│       ├── t0Resolver.js      T₀ source hierarchy
│       ├── sensorPipeline.js  CSV / serial parsing + FFT
│       └── seismicData.js     CSV loader
├── package.json
├── vite.config.js
└── tailwind.config.js
```

## External services

The build is fully static and needs no backend and no API key. The sample vibration recording is bundled, so the measurement demonstration works offline too. At runtime the page talks to:

- **Overpass API** for the building polygon and its tags, on each map click. Public endpoint, no key, so the first click can take a few seconds under load.
- **OpenStreetMap tiles** for the basemap. No key; the tiles are desaturated with the `.basemap-muted` CSS filter to match the card palette.
- **unpkg** for the Leaflet stylesheet and **rsms.me** for the Inter typeface.

## Roadmap

- **Phase 1** — Static card, single building (Python generator). _Done._
- **Phase 2** — Web platform, OSM picker, interactive card. _This folder._
- **Phase 3** — City-scale database, permanent links, QR codes, live data.
- **Phase 4** — Design advisor mode (period-aware design guidance).

## License

MIT
