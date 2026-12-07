# Seismic Identity · Istanbul

**Live demo → https://hamdify.github.io/sismik-kimlik-kart-generator/**

A low-cost, scalable data pipeline and web platform for building-scale seismic analysis.

It produces a **seismic identity card** for every building, read from that building's own location, soil and natural period. Existing seismic risk maps generalise at city or district scale, painting two buildings on the same street the same colour; this system goes down to the structure itself.

> **Research question:** Using low-cost and open data, can the seismic behaviour of a structure be characterised at building scale, without generalising over a city or a region?

An open earthquake catalogue (AFAD + Kandilli), soil data (USGS Vs30) and a building's natural period measured with a low-cost sensor (Arduino + MPU6050) are combined into an identity card specific to a single structure.

ITÜ Architectural Design Computing MSc · final project of the Special Topics in Architectural Design Computing course · Istanbul, 2026.
Researcher: Hamdi Çakır
Supervisor: Assoc. Prof. Dr. Can Uzun

---

## Repository layout

The repository has four parts.

```
sismik-kimlik/
├── app/          → Web platform (Vite + React).
├── pipeline/     → Colab notebooks + intermediate outputs. Each stage runs on its own.
├── teslim/       → Curated dataset + audit submission document.
└── docs/         → Interim presentation (PDF + PPTX) and final brochure (PDF).
```

| Part | What it does | How to run it |
|---|---|---|
| **`app/`** | OSM building picker + live card generation + interactive earthquake details | `cd app && npm install && npm run dev` |
| **`pipeline/`** | Data collection, merging, soil/GMPE computation, sensor processing, card generation | Open each `.ipynb` in Google Colab and run them in order |
| **`teslim/`** | Curated and audited dataset plus the audit report prepared for the final submission | [`teslim/README.md`](teslim/README.md) |

---

## `app/` — Web platform

OSM building picker, live card generation, interactive earthquake details. Istanbul coverage, static dataset, deployed to GitHub Pages.

The interface is in English by default and can be switched to Turkish from the EN / TR control in the header.

```bash
cd app
npm install
npm run dev          # http://localhost:5173/sismik-kimlik-kart-generator/
```

The app has its own detailed documentation (card anatomy, visual encoding table, file structure): [`app/README.md`](app/README.md).

Every push to `master` triggers [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml), which builds `app/` and publishes `app/dist` to GitHub Pages.

---

## `pipeline/` — Colab notebooks and intermediate outputs

Each subfolder is one stage of the pipeline and runs **on its own in Google Colab**. Every intermediate output produced along the way (raw CSV/PKL, metadata, sensor samples, compiled Arduino firmware) is kept, so that each step stays reproducible and traceable.

| Stage | Contents | Intermediate outputs |
|---|---|---|
| **`01_seismic_catalog/`** | AFAD API + Kandilli scraper, merging (`kandilli_scraper+afad_api.ipynb`) | `afad-outputs-*`, `kandilli-outputs-*` (raw CSV/PKL + `metadata.json`, `dataDictionary.json`), `combined-outputs-*` (`combined_seismic.csv/.pkl`) |
| **`02_vs30_gmpe/`** | USGS Vs30 soil query + GMPE computation (`vs30_zemin-gmpe_hesap.ipynb`) | grid JSON (served by the app as `app/public/data/vs30_istanbul.json`) |
| **`03_sensor/`** | Arduino + MPU6050 vibration logging and natural period extraction | `vibration_logger_v3/` (`.ino` + compiled `build/`), `serial_to_csv.py`, `sensor_pipeline.ipynb`, `sample-*` example measurements |
| **`04_card_generator/`** | Static SVG identity card generator for a single building | `Seismic Identity Card Generator.ipynb`, `svg_generator.py` |

> `combined_seismic.csv` is produced from the raw AFAD and Kandilli CSVs in `01_seismic_catalog`; the same file is served by the app from `app/public/data/`. The intermediate outputs are committed on purpose, so the pipeline can be audited.

---

## `teslim/` — Dataset and audit (frozen)

The final submission document: cleaning, auditing and documenting the merged earthquake catalogue (3,437 records). Covers consistency, missing data, outliers, distributions, duplicates and bias.

Contents: `dataset.pkl`, `dataDictionary.json`, `metadata.json`, `requirements.txt`, `04_audit.ipynb`, the audit figures and the detailed [`teslim/README.md`](teslim/README.md).

---

## Roadmap

- **Phase 1** — Static card, single building (Python generator) + data collection pipeline. _Done → `pipeline/`._
- **Phase 2** — Web platform, OSM picker, interactive card. _Done → `app/`._
- **Phase 3** — Dataset curation and audit. _Done → `teslim/`._
- **Phase 4** — City-scale database, permanent links, QR codes, live data, design advisor mode. _Planned._

This repository is frozen at version **1.0**.

---

## License

MIT
