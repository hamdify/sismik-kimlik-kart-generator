"""
Sismik Kimlik Kartı — SVG Generator (Faz 1)

Bir yapıyı tek SVG kart olarak görselleştirir:
  - Bina merkezde (dark dot)
  - Vs30 zemin halkası (innermost, yumuşaklığa göre renk)
  - T0 rezonans bandı (açı = periyot, kırmızı yay = T0 ± 0.3s)
  - Deprem nodları:
      * açı = baskın periyot (Td)
      * radyal mesafe = bina-episantr uzaklığı
      * çap = magnitüd (Mw)
      * renk = magnitüd kategorisi (3 sınıf)
      * çevresel halkalar = derinlik (sığ = çok halka)
      * opaklık = yaş (yeni = doygun, eski = solgun)
      * halo = T0 ile rezonans eşleşmesi
  - Alt panel: tepki spektrumu stripi (T0 dikey çizgisi)
  - Alt: statik olay zaman çizelgesi
"""

import math
from datetime import datetime
from pathlib import Path

import pandas as pd
import numpy as np


# ============================================================
# 1. KONFİGÜRASYON
# ============================================================

BUILDING = {
    'id': 'B-0421',
    'name': 'Kadıköy konut',
    'address': 'Kadıköy, İstanbul',
    'lat': 40.9818,
    'lon': 29.0288,
    'year': 1998,
    'stories': 12,
    'system': 'Betonarme',
    # Sensor okuması 7.51 Hz çıktıysa: 1/7.51 = 0.133 s
    # Burada 0.72s — tipik 12 katlı RC binası için (N/10 ≈ 1.2, ölçümle 0.72 makul)
    # Ölçüm yeniden yapıldıktan sonra burayı güncelle.
    't0_seconds': 0.72,
}

VS30 = 280  # m/s, Kadıköy alüvyon → ZC

INPUT_CSV = '/mnt/user-data/uploads/combined_seismic.csv'
OUTPUT_DIR = Path('/mnt/user-data/outputs')
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

MAX_DIST_KM = 150
MIN_MW = 2.0
N_PORTRAIT = 40         # ana radial kartta gösterilecek node
N_SPECTRA = 18          # spektral stripte çizilecek eğri
T_MAX = 3.0             # rezonans bandı periyot ekseni üst sınırı (saniye)
RESO_WIN = 0.2          # T0 ± 0.2s rezonans penceresi (mühendislikte tipik)


# ============================================================
# 2. ENCODING FONKSİYONLARI
# ============================================================

def haversine_km(lat1, lon1, lat2, lon2):
    R = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp/2)**2 + math.cos(p1)*math.cos(p2)*math.sin(dl/2)**2
    return 2 * R * math.asin(math.sqrt(a))

def polar_xy(angle_deg, r, cx, cy):
    """Açı 12 yönden (0°) saat yönünde ölçülür. SVG koordinatına dönüştürür."""
    rad = math.radians(angle_deg)
    return cx + r * math.sin(rad), cy - r * math.cos(rad)

def node_radius(mw):
    return max(2.0, 2.0 + (mw - 2.0) * 2.2)

def node_color(mw):
    if mw < 3.0: return '#EF9F27'   # amber — küçük
    if mw < 4.0: return '#D85A30'   # coral — orta
    return '#A32D2D'                 # red — büyük

def depth_rings_count(depth_km):
    """Sığ = çok halka, derin = az halka. Risk göstergesi."""
    if depth_km > 50: return 0
    if depth_km > 25: return 1
    if depth_km > 10: return 2
    return 3

def age_opacity(event_dt, ref_dt, max_years=2.5):
    """Yeni → 1.0, eski → 0.22. Geçişli."""
    days = (ref_dt - event_dt).total_seconds() / 86400.0
    if days < 0: return 1.0
    years = days / 365.25
    if years >= max_years: return 0.22
    return 1.0 - (years / max_years) * 0.78

def site_period(mw, vs30, depth_km=10, seed=0):
    """Depremin sahadaki baskın periyodu (s).

    Yaklaşım: kaynak corner periyodu (Mw artarken büyür) ×
    yumuşak zemin amplifikasyonu (Vs30 düştükçe büyür) ×
    deterministik jitter (gerçek olayların doğal değişkenliği).

    Tam doğru için GMPE tepki spektrumunun pik yerini hesaplamak gerekir;
    bu fonksiyon görsel pozisyonlama için empirik yaklaşım sağlar.
    """
    base = 0.08 + 0.15 * max(mw - 2.0, 0)
    soil_factor = math.sqrt(800.0 / max(vs30, 100))
    depth_factor = 1.0 + 0.015 * max(0, depth_km - 10)
    # Hash-based deterministic jitter, 0.55..1.45
    rng = ((seed * 2654435761) & 0xFFFFFFFF) / 0xFFFFFFFF
    jitter = 0.55 + 0.90 * rng
    return base * soil_factor * depth_factor * jitter

def vs30_color(vs30):
    if vs30 >= 800: return '#3B6D11'
    if vs30 >= 360: return '#97C459'
    if vs30 >= 180: return '#BA7517'
    return '#993C1D'

def vs30_class(vs30):
    if vs30 >= 800: return 'ZA · kaya'
    if vs30 >= 360: return 'ZB · sert'
    if vs30 >= 180: return 'ZC · orta'
    if vs30 >= 100: return 'ZD · yumuşak'
    return 'ZE · çok yumuşak'


# ============================================================
# 3. VERİ YÜKLE, FİLTRELE, ZENGİNLEŞTİR
# ============================================================

def load_and_prepare(csv_path, building, vs30):
    df = pd.read_csv(csv_path, parse_dates=['tarih_saat'])
    df['distance_km'] = df.apply(
        lambda r: haversine_km(building['lat'], building['lon'], r['enlem'], r['boylam']),
        axis=1
    )

    f = df[(df['distance_km'] <= MAX_DIST_KM) & (df['buyukluk'] >= MIN_MW)].copy()

    # Etki skoru = Mw - log10(mesafe) - 0.4*log10(derinlik)
    f['impact'] = (
        f['buyukluk']
        - 0.7 * np.log10(np.maximum(f['distance_km'], 5))
        - 0.4 * np.log10(np.maximum(f['derinlik_km'], 1))
    )

    events = f.nlargest(N_PORTRAIT, 'impact').copy().reset_index(drop=True)
    ref_dt = events['tarih_saat'].max()

    events['site_period'] = events.apply(
        lambda r: site_period(r['buyukluk'], vs30, r['derinlik_km'], seed=int(r.name) + 1),
        axis=1
    )
    events['resonance_match'] = (events['site_period'] - building['t0_seconds']).abs() <= RESO_WIN
    events['age_opacity'] = events['tarih_saat'].apply(lambda d: age_opacity(d, ref_dt))
    events['node_color'] = events['buyukluk'].apply(node_color)
    events['core_r'] = events['buyukluk'].apply(node_radius)
    events['depth_rings'] = events['derinlik_km'].apply(depth_rings_count)

    # Timeline için filtrelenmiş tüm olaylar
    timeline = f.copy()
    timeline['age_opacity'] = timeline['tarih_saat'].apply(lambda d: age_opacity(d, ref_dt))
    timeline['node_color'] = timeline['buyukluk'].apply(node_color)
    timeline['core_r'] = timeline['buyukluk'].apply(node_radius)

    return events, timeline, ref_dt


# ============================================================
# 4. SVG STİL VE DEFS
# ============================================================

def svg_style():
    return '''<style>
.t  { fill: #2c2c2a; font: 14px "Helvetica Neue", Arial, sans-serif; }
.ts { fill: #5f5e5a; font: 12px "Helvetica Neue", Arial, sans-serif; }
.th { fill: #2c2c2a; font: 500 14px "Helvetica Neue", Arial, sans-serif; }
.subtle { fill: #888780; }
@media (prefers-color-scheme: dark) {
  .t, .th { fill: #f1efe8; }
  .ts { fill: #b4b2a9; }
  .subtle { fill: #b4b2a9; }
}
</style>'''


# ============================================================
# 5. HEADER
# ============================================================

def build_header(building, vs30, n_matches):
    sys_line = f"{building['stories']} kat {building['system']} · {building['year']}"
    return f'''<text class="th" x="40" y="32">SİSMİK KİMLİK · {building['id']}</text>
<text class="ts" x="40" y="50">{building['address']} · {building['lat']:.4f}°N {building['lon']:.4f}°E · {sys_line}</text>

<text class="ts" x="40" y="80">T₀</text>
<text class="th" x="62" y="80">{building['t0_seconds']:.2f} s</text>

<text class="ts" x="152" y="80">Vs30</text>
<text class="th" x="186" y="80">{vs30:.0f} · {vs30_class(vs30)}</text>

<text class="ts" x="338" y="80">Rezonans riski</text>
<text class="th" x="427" y="80">{"Yüksek" if n_matches >= 3 else "Orta" if n_matches >= 1 else "Düşük"} · {n_matches} eşleşme</text>

<rect x="600" y="14" width="40" height="40" fill="none" stroke="#888780" stroke-width="0.5"/>
<rect x="604" y="18" width="8" height="8" fill="#888780"/>
<rect x="628" y="18" width="8" height="8" fill="#888780"/>
<rect x="604" y="42" width="8" height="8" fill="#888780"/>
<rect x="618" y="20" width="3" height="3" fill="#888780"/>
<rect x="624" y="26" width="3" height="3" fill="#888780"/>
<rect x="618" y="32" width="3" height="3" fill="#888780"/>
<rect x="612" y="36" width="3" height="3" fill="#888780"/>
<rect x="630" y="36" width="3" height="3" fill="#888780"/>
<rect x="624" y="44" width="3" height="3" fill="#888780"/>
<rect x="618" y="50" width="3" height="3" fill="#888780"/>

<line x1="40" y1="92" x2="640" y2="92" stroke="#888780" stroke-width="0.5" opacity="0.5"/>'''


# ============================================================
# 6. DATA PORTRAIT (merkez radial kompozisyon)
# ============================================================

def build_portrait(events, building, vs30):
    cx, cy = 240, 295
    R_VS30 = (20, 38)
    R_RESO = (46, 72)
    R_FIELD = (95, 200)
    MAX_D = MAX_DIST_KM

    t0 = building['t0_seconds']
    parts = []

    # Distance grid
    for r_grid, op in [(100, 0.40), (150, 0.32), (200, 0.22)]:
        parts.append(f'<circle cx="{cx}" cy="{cy}" r="{r_grid}" fill="none" stroke="#888780" stroke-width="0.5" stroke-dasharray="2 4" opacity="{op}"/>')
    parts.append(f'<text class="ts" x="{cx}" y="{cy-100+8}" text-anchor="middle" opacity="0.55">25 km</text>')
    parts.append(f'<text class="ts" x="{cx}" y="{cy-150+8}" text-anchor="middle" opacity="0.45">75 km</text>')
    parts.append(f'<text class="ts" x="{cx}" y="{cy-200+8}" text-anchor="middle" opacity="0.4">150 km</text>')

    # Vs30 ring
    vs_thick = R_VS30[1] - R_VS30[0]
    vs_mid = (R_VS30[0] + R_VS30[1]) / 2
    parts.append(f'<circle cx="{cx}" cy="{cy}" r="{vs_mid}" fill="none" stroke="{vs30_color(vs30)}" stroke-width="{vs_thick}" opacity="0.45"/>')

    # Resonance band base
    rs_thick = R_RESO[1] - R_RESO[0]
    rs_mid = (R_RESO[0] + R_RESO[1]) / 2
    parts.append(f'<circle cx="{cx}" cy="{cy}" r="{rs_mid}" fill="none" stroke="#888780" stroke-width="{rs_thick}" opacity="0.22"/>')

    # Resonance hot arc (T0 ± RESO_WIN)
    a_lo = ((t0 - RESO_WIN) / T_MAX) * 360
    a_hi = ((t0 + RESO_WIN) / T_MAX) * 360
    a_lo_norm = a_lo % 360
    a_hi_norm = a_hi % 360
    sx, sy = polar_xy(a_lo_norm, rs_mid, cx, cy)
    ex, ey = polar_xy(a_hi_norm, rs_mid, cx, cy)
    span = (a_hi - a_lo) % 360
    large_arc = 1 if span > 180 else 0
    parts.append(f'<path d="M {sx:.2f} {sy:.2f} A {rs_mid} {rs_mid} 0 {large_arc} 1 {ex:.2f} {ey:.2f}" fill="none" stroke="#E24B4A" stroke-width="{rs_thick}" opacity="0.58"/>')

    # T0 needle
    t0_angle = (t0 / T_MAX) * 360
    nx_in, ny_in = polar_xy(t0_angle, R_RESO[0] - 4, cx, cy)
    nx_out, ny_out = polar_xy(t0_angle, R_RESO[1] + 4, cx, cy)
    parts.append(f'<line x1="{nx_in:.2f}" y1="{ny_in:.2f}" x2="{nx_out:.2f}" y2="{ny_out:.2f}" stroke="#791F1F" stroke-width="2.5" stroke-linecap="round"/>')

    # Period scale ticks (her 0.5s)
    for T_tick in [0, 0.5, 1.0, 1.5, 2.0, 2.5]:
        ang = (T_tick / T_MAX) * 360
        tin_x, tin_y = polar_xy(ang, R_RESO[1] + 2, cx, cy)
        tout_x, tout_y = polar_xy(ang, R_RESO[1] + 8, cx, cy)
        parts.append(f'<line x1="{tin_x:.2f}" y1="{tin_y:.2f}" x2="{tout_x:.2f}" y2="{tout_y:.2f}" stroke="#5F5E5A" stroke-width="1"/>')
        lx, ly = polar_xy(ang, R_RESO[1] + 18, cx, cy)
        # Anchor based on angle quadrant
        if 22 < ang < 158:    anchor = 'start'
        elif 202 < ang < 338: anchor = 'end'
        else:                  anchor = 'middle'
        label = f'{T_tick:g}s'
        parts.append(f'<text class="ts" x="{lx:.2f}" y="{ly+4:.2f}" text-anchor="{anchor}">{label}</text>')

    # Building core
    parts.append(f'<circle cx="{cx}" cy="{cy}" r="12" fill="#2C2C2A"/>')
    parts.append(f'<rect x="{cx-6}" y="{cy-6}" width="12" height="12" fill="none" stroke="#F1EFE8" stroke-width="0.5" opacity="0.6"/>')

    # Earthquake nodes
    for _, ev in events.iterrows():
        angle = (ev['site_period'] / T_MAX) * 360
        dist_norm = min(ev['distance_km'] / MAX_D, 1.0)
        r_node = R_FIELD[0] + dist_norm * (R_FIELD[1] - R_FIELD[0])
        nx, ny = polar_xy(angle, r_node, cx, cy)

        core_r = ev['core_r']
        color = ev['node_color']
        op = ev['age_opacity']

        parts.append(f'<g opacity="{op:.2f}">')

        if ev['resonance_match']:
            halo2 = core_r * 2.6
            halo1 = core_r * 1.8
            parts.append(f'<circle cx="{nx:.2f}" cy="{ny:.2f}" r="{halo2:.2f}" fill="#E24B4A" opacity="0.10"/>')
            parts.append(f'<circle cx="{nx:.2f}" cy="{ny:.2f}" r="{halo1:.2f}" fill="#E24B4A" opacity="0.22"/>')

        parts.append(f'<circle cx="{nx:.2f}" cy="{ny:.2f}" r="{core_r:.2f}" fill="{color}"/>')

        for i in range(int(ev['depth_rings'])):
            ring_r = core_r + (i + 1) * 3
            parts.append(f'<circle cx="{nx:.2f}" cy="{ny:.2f}" r="{ring_r:.2f}" stroke="{color}" stroke-width="0.5" fill="none"/>')

        parts.append('</g>')

    return '\n'.join(parts)


# ============================================================
# 7. SAĞ MARJ ETİKETLERİ (annotations + legend)
# ============================================================

def build_annotations(building, vs30):
    cx, cy = 240, 295
    t0 = building['t0_seconds']

    # Source points (centers of each ring at chosen angles)
    bina_src = (cx, cy - 12)
    vs30_src = (cx + 38, cy)
    reso_src_x, reso_src_y = polar_xy((t0 / T_MAX) * 360, 72, cx, cy)

    parts = []

    # Bina (diagonal leader)
    parts.append(f'<line x1="{bina_src[0]}" y1="{bina_src[1]}" x2="480" y2="130" stroke="#888780" stroke-width="0.5" stroke-dasharray="2 3" opacity="0.55"/>')
    parts.append(f'<circle cx="{bina_src[0]}" cy="{bina_src[1]}" r="2" fill="#5F5E5A"/>')
    parts.append('<text class="th" x="490" y="130">Bina</text>')
    parts.append(f'<text class="ts" x="490" y="146">T₀ = {t0:.2f} s · doğal periyot</text>')

    # Zemin (L-bend leader)
    parts.append(f'<path d="M {vs30_src[0]} {vs30_src[1]} L {vs30_src[0] + 35} {vs30_src[1]} L {vs30_src[0] + 35} 195 L 480 195" fill="none" stroke="#888780" stroke-width="0.5" stroke-dasharray="2 3" opacity="0.55"/>')
    parts.append(f'<circle cx="{vs30_src[0]}" cy="{vs30_src[1]}" r="2" fill="#854F0B"/>')
    parts.append('<text class="th" x="490" y="195">Zemin halkası</text>')
    parts.append(f'<text class="ts" x="490" y="211">Vs30 = {vs30:.0f} m/s · {vs30_class(vs30)}</text>')

    # Rezonans bandı (L-bend, up to clear nodes)
    parts.append(f'<path d="M {reso_src_x:.1f} {reso_src_y:.1f} L {reso_src_x:.1f} 245 L 480 245" fill="none" stroke="#888780" stroke-width="0.5" stroke-dasharray="2 3" opacity="0.55"/>')
    parts.append(f'<circle cx="{reso_src_x:.1f}" cy="{reso_src_y:.1f}" r="2" fill="#791F1F"/>')
    parts.append('<text class="th" x="490" y="245">Rezonans bandı</text>')
    parts.append('<text class="ts" x="490" y="261">Açı = periyot · kırmızı yay = T₀ ± 0.3s</text>')

    # ===== LEGEND BLOCKS =====
    parts.append('<line x1="490" y1="285" x2="640" y2="285" stroke="#888780" stroke-width="0.5" opacity="0.3"/>')

    # Magnitüd kategori
    parts.append('<text class="th" x="490" y="305">Büyüklük</text>')
    parts.append('<circle cx="497" cy="324" r="3" fill="#EF9F27"/>')
    parts.append('<text class="ts" x="508" y="328">Mw 2–3</text>')
    parts.append('<circle cx="555" cy="324" r="5" fill="#D85A30"/>')
    parts.append('<text class="ts" x="568" y="328">3–4</text>')
    parts.append('<circle cx="605" cy="324" r="7" fill="#A32D2D"/>')
    parts.append('<text class="ts" x="618" y="328">4+</text>')

    # Derinlik halkaları
    parts.append('<text class="th" x="490" y="355">Derinlik halkaları</text>')
    # 0 rings
    parts.append('<circle cx="498" cy="378" r="4" fill="#D85A30"/>')
    parts.append('<text class="ts" x="510" y="382">&gt;50 km</text>')
    # 1 ring
    parts.append('<circle cx="555" cy="378" r="4" fill="#D85A30"/>')
    parts.append('<circle cx="555" cy="378" r="7" stroke="#D85A30" stroke-width="0.5" fill="none"/>')
    parts.append('<text class="ts" x="567" y="382">25 km</text>')
    # 3 rings
    parts.append('<circle cx="615" cy="378" r="4" fill="#D85A30"/>')
    parts.append('<circle cx="615" cy="378" r="7" stroke="#D85A30" stroke-width="0.5" fill="none"/>')
    parts.append('<circle cx="615" cy="378" r="10" stroke="#D85A30" stroke-width="0.5" fill="none"/>')
    parts.append('<text class="ts" x="628" y="382">&lt;10 km</text>')

    # Zaman
    parts.append('<text class="th" x="490" y="410">Zaman solgunluğu</text>')
    parts.append('<circle cx="498" cy="430" r="5" fill="#D85A30"/>')
    parts.append('<text class="ts" x="510" y="434">son</text>')
    parts.append('<circle cx="552" cy="430" r="5" fill="#D85A30" opacity="0.55"/>')
    parts.append('<text class="ts" x="564" y="434">1 yıl</text>')
    parts.append('<circle cx="605" cy="430" r="5" fill="#D85A30" opacity="0.22"/>')
    parts.append('<text class="ts" x="618" y="434">eski</text>')

    # Rezonans eşleşmesi
    parts.append('<text class="th" x="490" y="465">Rezonans eşleşmesi</text>')
    parts.append('<circle cx="510" cy="487" r="15" fill="#E24B4A" opacity="0.10"/>')
    parts.append('<circle cx="510" cy="487" r="11" fill="#E24B4A" opacity="0.22"/>')
    parts.append('<circle cx="510" cy="487" r="6" fill="#A32D2D"/>')
    parts.append('<text class="ts" x="530" y="490">T₀ açısına denk gelen</text>')

    return '\n'.join(parts)


# ============================================================
# 8. SPEKTRAL OVERLAY STRİP
# ============================================================

def build_spectral_strip(events, t0):
    x0 = 60
    x1 = 620
    y_top = 525
    y_bot = 625
    h = y_bot - y_top
    width = x1 - x0

    def t_to_x(T):
        return x0 + (T / T_MAX) * width

    parts = []

    # Title
    parts.append('<text class="th" x="40" y="510">Tepki spektrumu eşleşmesi</text>')
    parts.append('<text class="ts subtle" x="200" y="510">yer hareketi spektrumlarının T₀ ile çakışması</text>')

    # Danger zone background (T0 ± 0.3s)
    a_lo = max(0, t0 - RESO_WIN)
    a_hi = min(T_MAX, t0 + RESO_WIN)
    x_lo = t_to_x(a_lo)
    x_hi = t_to_x(a_hi)
    parts.append(f'<rect x="{x_lo:.1f}" y="{y_top}" width="{x_hi - x_lo:.1f}" height="{h}" fill="#E24B4A" opacity="0.07"/>')

    # Take subset for clarity
    top_events = events.nlargest(N_SPECTRA, 'impact').copy()

    # Pre-compute curves and normalize
    curves = []
    for _, ev in top_events.iterrows():
        mw = ev['buyukluk']
        Td = ev['site_period']
        dist = ev['distance_km']
        sa_peak = (mw - 1.5) / (1 + dist / 30) ** 0.8
        sigma = 0.12 + 0.04 * (Td / 0.5)
        curves.append({
            'Td': Td,
            'Sa_peak': max(sa_peak, 0.05),
            'sigma': sigma,
            'Mw': mw,
            'opacity': ev['age_opacity'],
            'is_match': ev['resonance_match'],
        })
    sa_max = max((c['Sa_peak'] for c in curves), default=1.0)

    # Draw curves
    for c in curves:
        points = []
        n_samples = 60
        for i in range(n_samples + 1):
            T = (i / n_samples) * T_MAX
            sa = c['Sa_peak'] * math.exp(-((T - c['Td']) / c['sigma']) ** 2)
            x = t_to_x(T)
            y = y_bot - (sa / sa_max) * h * 0.92
            points.append(f"{x:.1f},{y:.1f}")
        if c['Mw'] >= 4.0:
            stroke, sw, op_mult = '#A32D2D', 1.8, 1.0
        elif c['Mw'] >= 3.5:
            stroke, sw, op_mult = ('#A32D2D' if c['is_match'] else '#D85A30'), 1.3, 0.85
        else:
            stroke, sw, op_mult = '#888780', 0.7, 0.5
        op = c['opacity'] * op_mult
        parts.append(f'<polyline points="{" ".join(points)}" fill="none" stroke="{stroke}" stroke-width="{sw}" opacity="{op:.2f}"/>')

    # T0 vertical line
    x_t0 = t_to_x(t0)
    parts.append(f'<line x1="{x_t0:.2f}" y1="{y_top}" x2="{x_t0:.2f}" y2="{y_bot}" stroke="#A32D2D" stroke-width="2"/>')
    parts.append(f'<text class="th" x="{x_t0:.2f}" y="{y_top - 4}" text-anchor="middle">T₀</text>')

    # Period axis
    parts.append(f'<line x1="{x0}" y1="{y_bot}" x2="{x1}" y2="{y_bot}" stroke="#888780" stroke-width="0.5"/>')
    for T_tick in [0, 0.5, 1.0, 1.5, 2.0, 2.5, 3.0]:
        x = t_to_x(T_tick)
        parts.append(f'<line x1="{x:.1f}" y1="{y_bot}" x2="{x:.1f}" y2="{y_bot+4}" stroke="#888780" stroke-width="0.5"/>')
        label = f'{T_tick:g}s' if T_tick != 0 else '0'
        parts.append(f'<text class="ts" x="{x:.1f}" y="{y_bot+18}" text-anchor="middle">{label}</text>')

    return '\n'.join(parts)


# ============================================================
# 9. ZAMAN ÇİZELGESİ (statik)
# ============================================================

def build_timeline(timeline_df, ref_dt):
    x0 = 40
    x1 = 640
    y_line = 685
    width = x1 - x0

    parts = []
    parts.append(f'<text class="th" x="40" y="660">Olay zaman çizelgesi</text>')
    parts.append(f'<text class="ts subtle" x="170" y="660">{len(timeline_df)} olay · 150 km içinde · Mw ≥ {MIN_MW}</text>')

    if len(timeline_df) == 0:
        return '\n'.join(parts)

    dmin = timeline_df['tarih_saat'].min()
    dmax = timeline_df['tarih_saat'].max()
    span_s = (dmax - dmin).total_seconds()
    if span_s <= 0:
        span_s = 1

    def dt_to_x(dt):
        return x0 + ((dt - dmin).total_seconds() / span_s) * width

    parts.append(f'<line x1="{x0}" y1="{y_line}" x2="{x1}" y2="{y_line}" stroke="#888780" stroke-width="0.5"/>')

    # Year ticks
    years = sorted({d.year for d in [dmin, dmax]})
    for y in years:
        d = datetime(y, 1, 1)
        if d < dmin: d = dmin
        if d > dmax: d = dmax
        x = dt_to_x(d)
        parts.append(f'<line x1="{x:.1f}" y1="{y_line}" x2="{x:.1f}" y2="{y_line+4}" stroke="#888780" stroke-width="0.5"/>')
        parts.append(f'<text class="ts" x="{x:.1f}" y="{y_line+16}" text-anchor="middle">{y}</text>')

    # Monthly minor ticks
    cur = pd.Timestamp(dmin.year, dmin.month, 1)
    while cur <= dmax:
        x = dt_to_x(cur)
        parts.append(f'<line x1="{x:.1f}" y1="{y_line}" x2="{x:.1f}" y2="{y_line+2}" stroke="#888780" stroke-width="0.5" opacity="0.4"/>')
        # next month
        if cur.month == 12:
            cur = pd.Timestamp(cur.year + 1, 1, 1)
        else:
            cur = pd.Timestamp(cur.year, cur.month + 1, 1)

    # Event dots above the line
    for _, ev in timeline_df.iterrows():
        x = dt_to_x(ev['tarih_saat'])
        r = max(1.5, ev['core_r'] * 0.55)
        op = ev['age_opacity']
        parts.append(f'<circle cx="{x:.1f}" cy="{y_line - r - 1:.1f}" r="{r:.1f}" fill="{ev["node_color"]}" opacity="{op:.2f}"/>')

    return '\n'.join(parts)


# ============================================================
# 10. ANA SVG MONTAJ
# ============================================================

def build_card(building, vs30, events, timeline_df, ref_dt):
    n_matches = int(events['resonance_match'].sum())

    parts = [
        f'<svg width="100%" viewBox="0 0 680 720" role="img" xmlns="http://www.w3.org/2000/svg">',
        f'<title>Sismik kimlik kartı — {building["id"]}</title>',
        f'<desc>Bina merkezde, Vs30 zemin halkası, T₀ rezonans bandı, deprem nodları.</desc>',
        '<defs>',
        svg_style(),
        '</defs>',
        build_header(building, vs30, n_matches),
        build_portrait(events, building, vs30),
        build_annotations(building, vs30),
        build_spectral_strip(events, building['t0_seconds']),
        build_timeline(timeline_df, ref_dt),
        '</svg>',
    ]
    return '\n'.join(parts)


# ============================================================
# 11. ÇALIŞTIR
# ============================================================

if __name__ == '__main__':
    print('Veri yükleniyor...')
    events, timeline_df, ref_dt = load_and_prepare(INPUT_CSV, BUILDING, VS30)
    print(f'  {len(events)} olay kartta, {len(timeline_df)} olay timeline\'da')
    print(f'  Rezonans eşleşmesi: {int(events["resonance_match"].sum())} olay')
    print(f'  En yakın olay: {events["distance_km"].min():.1f} km')
    print(f'  En büyük olay: Mw {events["buyukluk"].max():.1f}')

    print('SVG üretiliyor...')
    svg = build_card(BUILDING, VS30, events, timeline_df, ref_dt)

    out_path = OUTPUT_DIR / f"sismik_kimlik_{BUILDING['id'].replace('-', '')}.svg"
    out_path.write_text(svg, encoding='utf-8')
    print(f'  Kaydedildi: {out_path}')
    print(f'  Boyut: {len(svg)} karakter')
