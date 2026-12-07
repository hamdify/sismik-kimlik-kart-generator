import {
  polarXY,
  vs30Color,
  vs30Code,
  RESO_WIN,
  MAX_DIST_KM,
} from '../lib/encoding.js';
import { useI18n } from '../lib/i18n.jsx';

// Card layout constants
const CX = 240;
const CY = 295;
const R_VS30 = [20, 38];
const R_RESO = [46, 72];
const R_FIELD = [95, 200];

// Upper bound of the period axis — 1.5s by default, widened when
// the events or T₀ go past it
function computeTMax(events, t0) {
  const maxEvent = events.reduce((m, e) => Math.max(m, e.site_period || 0), 0);
  const raw = Math.max(1.5, t0 + RESO_WIN, maxEvent);
  return Math.ceil(raw / 0.5) * 0.5;   // round up to a multiple of 0.5
}

// Tick list from 0 to tMax in 0.5 steps
function axisTicks(tMax) {
  const ticks = [];
  for (let T = 0; T <= tMax + 1e-9; T += 0.5) ticks.push(+T.toFixed(1));
  return ticks;
}

export default function Card({ building, vs30, events, onEventClick }) {
  const t0 = building.t0;
  const nMatches = events.filter((e) => e.resonance_match).length;
  const tMax = computeTMax(events, t0);

  return (
    <div className="flex-1 bg-paper p-4">
      <svg
        viewBox="0 0 680 620"
        className="w-full h-auto"
        style={{ maxHeight: '85vh' }}
      >
        <Header
          building={building}
          vs30={vs30}
          t0={t0}
          nMatches={nMatches}
        />

        <Portrait
          building={building}
          vs30={vs30}
          events={events}
          onEventClick={onEventClick}
          tMax={tMax}
        />

        <Annotations building={building} vs30={vs30} t0={t0} tMax={tMax} />

        <SpectralStrip events={events} t0={t0} tMax={tMax} />
      </svg>
    </div>
  );
}

// Readable label for the OSM building tag.
// Generic values such as 'yes' or an empty tag are hidden, and any
// tag without a dictionary entry falls back to the raw value.
const BUILDING_TYPES = [
  'residential', 'apartments', 'house', 'commercial', 'office',
  'retail', 'industrial', 'school', 'hospital', 'public',
  'church', 'mosque', 'hotel', 'garage', 'warehouse',
];

function buildingTypeLabel(type, t) {
  if (!type || type === 'yes') return null;
  return BUILDING_TYPES.includes(type) ? t(`btype.${type}`) : type;
}

// ============================================================
// HEADER
// ============================================================
function Header({ building, vs30, t0, nMatches }) {
  const { t } = useI18n();
  const risk =
    nMatches >= 3 ? t('card.risk.high')
    : nMatches >= 1 ? t('card.risk.medium')
    : t('card.risk.low');
  const subLine = [
    `${building.centroid[0].toFixed(4)}°N ${building.centroid[1].toFixed(4)}°E`,
    building.floors ? t('card.floors', { n: building.floors }) : null,
    buildingTypeLabel(building.buildingType, t),
  ].filter(Boolean).join(' · ');

  return (
    <g>
      <text x="40" y="12" className="card-title">
        {t('card.brand')} · {building.name || t('card.unnamed')}
      </text>
      <text x="40" y="30" className="card-sub">{subLine}</text>

      <text x="40" y="60" className="card-sub">{t('card.t0')}</text>
      <text x="62" y="60" className="card-title">{t0.toFixed(2)} s</text>

      <text x="152" y="60" className="card-sub">{t('card.vs30')}</text>
      <text x="186" y="60" className="card-title">
        {Math.round(vs30)} · {vs30Code(vs30)} · {t(`vs30.${vs30Code(vs30)}`)}
      </text>

      <text x="338" y="60" className="card-sub">{t('card.riskLabel')}</text>
      <text x="427" y="60" className="card-title">
        {risk} · {t('card.matches', { n: nMatches })}
      </text>

      <line x1="40" y1="72" x2="640" y2="72" stroke="#888780" strokeWidth="0.5" opacity="0.5" />

      <style>{`
        .card-title { fill: #2C2C2A; font: 500 14px Cambria, Georgia, serif; }
        .card-sub   { fill: #5F5E5A; font: 12px Inter, sans-serif; }
      `}</style>
    </g>
  );
}

// ============================================================
// CENTRAL PORTRAIT
// ============================================================
function Portrait({ building, vs30, events, onEventClick, tMax }) {
  const t0 = building.t0;

  // Distance grid (100, 150, 200 px → 25, 75, 150 km)
  const gridRings = [
    [100, 0.40, '25 km'],
    [150, 0.32, '75 km'],
    [200, 0.22, '150 km'],
  ];

  // Vs30 ring
  const vsThick = R_VS30[1] - R_VS30[0];
  const vsMid = (R_VS30[0] + R_VS30[1]) / 2;

  // Resonance ring
  const rsThick = R_RESO[1] - R_RESO[0];
  const rsMid = (R_RESO[0] + R_RESO[1]) / 2;

  // Resonance arc (T0 ± RESO_WIN)
  const aLo = ((t0 - RESO_WIN) / tMax) * 360;
  const aHi = ((t0 + RESO_WIN) / tMax) * 360;
  const [sx, sy] = polarXY(aLo % 360, rsMid, CX, CY);
  const [ex, ey] = polarXY(aHi % 360, rsMid, CX, CY);
  const span = (aHi - aLo + 360) % 360;
  const largeArc = span > 180 ? 1 : 0;

  // T0 needle
  const t0Angle = (t0 / tMax) * 360;
  const [nxIn, nyIn] = polarXY(t0Angle, R_RESO[0] - 4, CX, CY);
  const [nxOut, nyOut] = polarXY(t0Angle, R_RESO[1] + 4, CX, CY);

  // Resonance wedge — extended into the event field so it covers the nodes inside it
  const wIn = R_RESO[1];
  const wOut = R_FIELD[1]-10;
  const [w1x, w1y] = polarXY(aLo % 360, wOut, CX, CY);
  const [w2x, w2y] = polarXY(aHi % 360, wOut, CX, CY);
  const [w3x, w3y] = polarXY(aHi % 360, wIn, CX, CY);
  const [w4x, w4y] = polarXY(aLo % 360, wIn, CX, CY);
  const wedgePath =
    `M ${w1x} ${w1y} A ${wOut} ${wOut} 0 ${largeArc} 1 ${w2x} ${w2y} ` +
    `L ${w3x} ${w3y} A ${wIn} ${wIn} 0 ${largeArc} 0 ${w4x} ${w4y} Z`;

  return (
    <g>
      {/* Resonance wedge — low opacity arc reaching into the field */}
      <path d={wedgePath} fill="#E24B4A" opacity="0.08" stroke="none" />

      {/* Distance grid */}
      {gridRings.map(([r, op, label]) => (
        <g key={r}>
          <circle cx={CX} cy={CY} r={r} fill="none" stroke="#888780"
                  strokeWidth="0.5" strokeDasharray="2 4" opacity={op} />
          <text x={CX} y={CY - r + 8} className="card-tick"
                textAnchor="middle" opacity={op + 0.15}>
            {label}
          </text>
        </g>
      ))}

      {/* Vs30 ring */}
      <circle cx={CX} cy={CY} r={vsMid} fill="none"
              stroke={vs30Color(vs30)} strokeWidth={vsThick} opacity="0.45" />

      {/* Resonance band base */}
      <circle cx={CX} cy={CY} r={rsMid} fill="none"
              stroke="#888780" strokeWidth={rsThick} opacity="0.22" />

      {/* Resonance hot arc */}
      <path
        d={`M ${sx} ${sy} A ${rsMid} ${rsMid} 0 ${largeArc} 1 ${ex} ${ey}`}
        fill="none" stroke="#E24B4A" strokeWidth={rsThick} opacity="0.58"
      />

      {/* T₀ needle */}
      <line x1={nxIn} y1={nyIn} x2={nxOut} y2={nyOut}
            stroke="#791F1F" strokeWidth="2.5" strokeLinecap="round" />

      {/* Period ticks (dynamic axis) */}
      {axisTicks(tMax).map((T) => {
        const ang = (T / tMax) * 360;
        const [tInX, tInY] = polarXY(ang, R_RESO[1] + 1, CX, CY);
        const [tOutX, tOutY] = polarXY(ang, R_RESO[1] + 5, CX, CY);
        const [lx, ly] = polarXY(ang, R_RESO[1] + 8, CX, CY);
        const anchor =
          ang > 22 && ang < 158 ? 'start' :
          ang > 202 && ang < 338 ? 'end' :
          'middle';
        return (
          <g key={T}>
            <line x1={tInX} y1={tInY} x2={tOutX} y2={tOutY}
                  stroke="#5F5E5A" strokeWidth="1" />
            <text x={lx} y={ly + 4} className="card-tick" textAnchor={anchor}>
              {T === 0 ? '0' : `${T}s`}
            </text>
          </g>
        );
      })}

      {/* Building centre — small 2D plan */}
      <BuildingPlan building={building} />

      {/* Earthquake nodes */}
      {events.map((ev, idx) => (
        <EarthquakeNode
          key={`${ev.tarih_saat}-${idx}`}
          event={ev}
          tMax={tMax}
          onClick={() => onEventClick(ev)}
        />
      ))}

      <style>{`
        .card-tick { fill: #5F5E5A; font: 12px Inter, sans-serif; }
      `}</style>
    </g>
  );
}

// ============================================================
// BUILDING 2D PLAN (OSM polygon, scaled down)
// ============================================================
function BuildingPlan({ building }) {
  if (!building.polygon || building.polygon.length < 3) {
    // Fallback for the pilot building — a simple square
    return (
      <g>
        <circle cx={CX} cy={CY} r="12" fill="#2C2C2A" />
        <rect x={CX - 6} y={CY - 6} width="12" height="12"
              fill="none" stroke="#F1EFE8" strokeWidth="0.5" opacity="0.6" />
      </g>
    );
  }

  // Polygon centroid
  const polygon = building.polygon;
  const latMean = polygon.reduce((s, p) => s + p[0], 0) / polygon.length;
  const lonMean = polygon.reduce((s, p) => s + p[1], 0) / polygon.length;

  // Lat/lon → relative metres (against the centroid)
  const mPerLat = 111320;
  const mPerLon = 111320 * Math.cos((latMean * Math.PI) / 180);
  const points = polygon.map(([lat, lon]) => [
    (lon - lonMean) * mPerLon,
    -(lat - latMean) * mPerLat,  // SVG Y points down
  ]);

  // Bounding box and scale (15 px max radius so the plan fits)
  const maxAbs = Math.max(...points.flat().map(Math.abs));
  const targetRadius = 13;
  const scale = maxAbs > 0 ? targetRadius / maxAbs : 1;

  const scaled = points.map(([x, y]) => [
    CX + x * scale,
    CY + y * scale,
  ]);

  const path = scaled.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p[0]} ${p[1]}`).join(' ') + ' Z';

  return (
    <g>
      <path d={path} fill="#2C2C2A" stroke="#F1EFE8" strokeWidth="0.6" />
    </g>
  );
}

// ============================================================
// EARTHQUAKE NODE
// ============================================================
function EarthquakeNode({ event, onClick, tMax }) {
  const angle = (event.site_period / tMax) * 360;
  const distNorm = Math.min(event.distance_km / MAX_DIST_KM, 1.0);
  const r = R_FIELD[0] + distNorm * (R_FIELD[1] - R_FIELD[0]);
  const [x, y] = polarXY(angle, r, CX, CY);

  const coreR = event.core_r;
  const color = event.node_color;
  const op = event.age_opacity;

  return (
    <g opacity={op} className="cursor-pointer" onClick={onClick}>
      {/* Larger hit area */}
      <circle cx={x} cy={y} r={coreR + 8} fill="transparent" />

      {/* Resonance halo */}
       {event.resonance_match && (
        <>
          <circle cx={x} cy={y} r={coreR * 2.6} fill="#E24B4A" opacity="0.05" />
          <circle cx={x} cy={y} r={coreR * 1.8} fill="#E24B4A" opacity="0.1" />
        </>
      )} 

      {/* Core */}
      <circle cx={x} cy={y} r={coreR} fill={color} />

      {/* Depth rings */}
      {Array.from({ length: event.depth_rings }, (_, i) => (
        <circle
          key={i}
          cx={x} cy={y}
          r={coreR + (i + 1) * 3}
          stroke={color} strokeWidth="0.5" fill="none"
        />
      ))}
    </g>
  );
}

// ============================================================
// ANNOTATIONS (right-hand labels + legend)
// ============================================================
function Annotations({ building, vs30, t0, tMax }) {
  const { t } = useI18n();
  return (
    <g>
      {/* Building */}
      <text x="490" y="120" className="ann-title">{t('card.ann.building')}</text>
      <text x="490" y="136" className="ann-body">T₀ = {t0.toFixed(2)} s</text>
      <line x1="490" y1="151" x2="640" y2="151" stroke="#888780" strokeWidth="0.5" opacity="0.3" />

      {/* Soil */}
      <text x="490" y="175" className="ann-title">{t('card.ann.soil')}</text>
      <text x="490" y="191" className="ann-body">
        Vs30 = {Math.round(vs30)} m/s · {vs30Code(vs30)} · {t(`vs30.${vs30Code(vs30)}`)}
      </text>
      {/* Vs30 class colour scale — rock (green) → very soft (red) */}
      {[
        { c: '#3B6D11', code: 'ZA' },
        { c: '#97C459', code: 'ZB' },
        { c: '#BA7517', code: 'ZC' },
        { c: '#993C1D', code: 'ZD–E' },
      ].map(({ c, code }, i) => {
        const x = 490 + i * 39;
        return (
          <g key={code}>
            <rect x={x} y="200" width="9" height="9" fill={c} opacity="0.85" />
            <text x={x + 12} y="208" className="ann-body">{code}</text>
          </g>
        );
      })}
      <line x1="490" y1="224" x2="640" y2="224" stroke="#888780" strokeWidth="0.5" opacity="0.3" />


      {/* Resonance band */}
      <text x="490" y="245" className="ann-title">{t('card.ann.resonance')}</text>
      <text x="490" y="261" className="ann-body">
        {t('card.ann.angle', { w: RESO_WIN })}
      </text>
      <line x1="490" y1="276" x2="640" y2="276" stroke="#888780" strokeWidth="0.5" opacity="0.3" />

      {/* Magnitude */}
      <text x="490" y="296" className="ann-title">{t('card.ann.magnitude')}</text>
      <circle cx="497" cy="315" r="3" fill="#EF9F27" />
      <text x="508" y="319" className="ann-body">Mw 2–3</text>
      <circle cx="560" cy="315" r="5" fill="#D85A30" />
      <text x="573" y="319" className="ann-body">3–4</text>
      <circle cx="610" cy="315" r="7" fill="#A32D2D" />
      <text x="623" y="319" className="ann-body">4+</text>
      <line x1="490" y1="334" x2="640" y2="334" stroke="#888780" strokeWidth="0.5" opacity="0.3" />

      {/* Depth — ring count grows as the event gets shallower (0/1/2/3) */}
      <text x="490" y="354" className="ann-title">{t('card.ann.depth')}</text>
      {[
        { x: 500, rings: 0, label: '>50' },
        { x: 545, rings: 1, label: '25–50' },
        { x: 592, rings: 2, label: '10–25' },
        { x: 632, rings: 3, label: '<10' },
      ].map(({ x, rings, label }) => (
        <g key={label}>
          <circle cx={x} cy="378" r="3" fill="#D85A30" />
          {Array.from({ length: rings }, (_, i) => (
            <circle key={i} cx={x} cy="378" r={3 + (i + 1) * 3}
                    stroke="#D85A30" strokeWidth="0.5" fill="none" />
          ))}
          <text x={x} y="400" className="ann-body" textAnchor="middle">{label}</text>
        </g>
      ))}
      <line x1="490" y1="415" x2="640" y2="415" stroke="#888780" strokeWidth="0.5" opacity="0.3" />


      {/* Time */}
      <text x="490" y="439" className="ann-title">{t('card.ann.fade')}</text>
      <circle cx="498" cy="456" r="5" fill="#D85A30" />
      <text x="510" y="460" className="ann-body">{t('card.ann.recent')}</text>
      <circle cx="552" cy="456" r="5" fill="#D85A30" opacity="0.55" />
      <text x="564" y="460" className="ann-body">{t('card.ann.oneYear')}</text>
      <circle cx="605" cy="456" r="5" fill="#D85A30" opacity="0.22" />
      <text x="618" y="460" className="ann-body">{t('card.ann.old')}</text>

      <style>{`
        .ann-title { fill: #2C2C2A; font: 500 13px Cambria, Georgia, serif; }
        .ann-body  { fill: #5F5E5A; font: 11px Inter, sans-serif; }
      `}</style>
    </g>
  );
}

// ============================================================
// SPECTRAL OVERLAY STRIP — bottom of the card, full width
// ============================================================
function SpectralStrip({ events, t0, tMax }) {
  const { t } = useI18n();
  const x0 = 60, x1 = 620;
  const yTop = 520, yBot = 600;
  const h = yBot - yTop;
  const width = x1 - x0;

  const tToX = (T) => x0 + (T / tMax) * width;

  // Hazard band
  const xLo = tToX(Math.max(0, t0 - RESO_WIN));
  const xHi = tToX(Math.min(tMax, t0 + RESO_WIN));

  // Top 18 events
  const topEvents = [...events]
    .sort((a, b) => b.impact - a.impact)
    .slice(0, 18);

  const curves = topEvents.map((ev) => ({
    Td: ev.site_period,
    Sa_peak: Math.max((ev.buyukluk - 1.5) / Math.pow(1 + ev.distance_km / 30, 0.8), 0.05),
    sigma: 0.12 + 0.04 * (ev.site_period / 0.5),
    Mw: ev.buyukluk,
    opacity: ev.age_opacity,
    is_match: ev.resonance_match,
  }));

  const saMax = Math.max(...curves.map((c) => c.Sa_peak), 1.0);

  const xT0 = tToX(t0);

  return (
    <g>
      <text x="40" y="500" className="strip-title">{t('card.strip.title')}</text>
      <text x="220" y="500" className="strip-sub">
        {t('card.strip.sub')}
      </text>

      {/* Hazard band */}
      <rect x={xLo} y={yTop} width={xHi - xLo} height={h}
            fill="#E24B4A" opacity="0.07" />

      {/* Curves */}
      {curves.map((c, idx) => {
        const points = [];
        for (let i = 0; i <= 60; i++) {
          const T = (i / 60) * tMax;
          const sa = c.Sa_peak * Math.exp(-Math.pow((T - c.Td) / c.sigma, 2));
          points.push(`${tToX(T).toFixed(1)},${(yBot - (sa / saMax) * h * 0.92).toFixed(1)}`);
        }
        let stroke, sw, opMult;
        if (c.Mw >= 4.0) [stroke, sw, opMult] = ['#A32D2D', 1.8, 1.0];
        else if (c.Mw >= 3.5) [stroke, sw, opMult] = [c.is_match ? '#A32D2D' : '#D85A30', 1.3, 0.85];
        else [stroke, sw, opMult] = ['#888780', 0.7, 0.5];
        return (
          <polyline
            key={idx}
            points={points.join(' ')}
            fill="none"
            stroke={stroke}
            strokeWidth={sw}
            opacity={(c.opacity * opMult).toFixed(2)}
          />
        );
      })}

      {/* T₀ vertical line */}
      <line x1={xT0} y1={yTop} x2={xT0} y2={yBot}
            stroke="#A32D2D" strokeWidth="2" />
      <text x={xT0} y={yTop - 4} className="strip-title" textAnchor="middle">T₀</text>

      {/* Period axis */}
      <line x1={x0} y1={yBot} x2={x1} y2={yBot}
            stroke="#888780" strokeWidth="0.5" />
      {axisTicks(tMax).map((T) => {
        const x = tToX(T);
        return (
          <g key={T}>
            <line x1={x} y1={yBot} x2={x} y2={yBot + 4} stroke="#888780" strokeWidth="0.5" />
            <text x={x} y={yBot + 18} className="strip-tick" textAnchor="middle">
              {T === 0 ? '0' : `${T}s`}
            </text>
          </g>
        );
      })}

      <style>{`
        .strip-title { fill: #2C2C2A; font: 500 14px Cambria, Georgia, serif; }
        .strip-sub   { fill: #888780; font: italic 11px Inter, sans-serif; }
        .strip-tick  { fill: #5F5E5A; font: 12px Inter, sans-serif; }
      `}</style>
    </g>
  );
}
