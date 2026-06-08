import { vs30Class, heightFromFloors } from '../lib/encoding.js';
import { sourceColor, T0_SOURCE } from '../lib/t0Resolver.js';

export default function BuildingPanel({
  building,
  vs30,
  t0Resolved,
  effectiveFloors,
  manualFloors,
  onManualFloorsChange,
  manualT0,
  onManualT0Change,
  system,
  onSystemChange,
  buildingName,
  onBuildingNameChange,
  buildingNo,
  onBuildingNoChange,
}) {
  return (
    <div className="bg-paper border-b border-hair px-5 py-4">
      {/* Üst — düzenlenebilir yapı adı + numarası */}
      <div className="mb-3">
        <div className="text-[10px] tracking-[0.2em] font-semibold text-red mb-1">
          SEÇİLİ YAPI
        </div>
        <div className="flex gap-2 items-center">
          <input
            type="text"
            value={buildingName ?? ''}
            onChange={(e) => onBuildingNameChange(e.target.value)}
            placeholder="Yapı adı (örn. B-0421 Kadıköy konut)"
            className="flex-1 min-w-0 text-base font-serif text-charcoal bg-white border border-hair px-2 py-1 focus:outline-none focus:border-red"
          />
          <input
            type="text"
            value={buildingNo ?? ''}
            onChange={(e) => onBuildingNoChange(e.target.value)}
            placeholder="B-xxxx"
            className="w-24 text-sm font-serif text-red bg-white border border-hair px-2 py-1 text-center focus:outline-none focus:border-red"
          />
        </div>
        <div className="text-[11px] text-muted truncate mt-1">
          {building.address || `${building.centroid[0].toFixed(4)}°N ${building.centroid[1].toFixed(4)}°E`}
          {building.osmId && ` · OSM #${building.osmId}`}
        </div>
      </div>

      {/* Stat strip — 4 sütun */}
      <div className="grid grid-cols-4 gap-2 mb-3">
        <Stat
          label="Kat"
          value={effectiveFloors ?? '?'}
          hint={
            manualFloors != null ? 'manuel'
            : building.floors ? 'OSM'
            : 'bilgi yok'
          }
        />
        <Stat
          label="Yükseklik"
          value={
            building.height ? `${Math.round(building.height)}m`
            : effectiveFloors ? `${Math.round(heightFromFloors(effectiveFloors))}m`
            : '?'
          }
          hint={
            building.height ? 'OSM'
            : effectiveFloors ? `${effectiveFloors} kat × 3m`
            : 'kat girilmedi'
          }
        />
        <Stat
          label="Vs30"
          value={vs30 ? `${Math.round(vs30)}` : '?'}
          hint={vs30 ? vs30Class(vs30).split('·')[0].trim() : 'sorgulanıyor'}
        />
        <Stat
          label="T₀"
          value={t0Resolved ? `${t0Resolved.value.toFixed(2)}s` : '?'}
          hint={t0Resolved?.label || 'tahmin yok'}
          hintColor={t0Resolved ? sourceColor(t0Resolved.source) : '#888780'}
        />
      </div>

      {/* T₀ override + sistem seçimi */}
      <div className="flex items-center gap-3 text-[11px]">
        <label className="flex items-center gap-2">
          <span className="text-muted">Kat sayısı:</span>
          <input
            type="number"
            step="1"
            min="1"
            max="80"
            placeholder={building.floors ?? '—'}
            value={manualFloors ?? ''}
            onChange={(e) =>
              onManualFloorsChange(e.target.value ? parseInt(e.target.value, 10) : null)
            }
            className="w-14 px-1.5 py-0.5 border border-hair bg-white text-charcoal text-[11px] focus:outline-none focus:border-red"
          />
        </label>
        <label className="flex items-center gap-2">
          <span className="text-muted">Manuel T₀ (sn):</span>
          <input
            type="number"
            step="0.05"
            min="0.05"
            max="3.0"
            placeholder={t0Resolved ? t0Resolved.value.toFixed(2) : '0.50'}
            value={manualT0 ?? ''}
            onChange={(e) =>
              onManualT0Change(e.target.value ? parseFloat(e.target.value) : null)
            }
            className="w-16 px-1.5 py-0.5 border border-hair bg-white text-charcoal text-[11px] focus:outline-none focus:border-red"
          />
        </label>
        <label className="flex items-center gap-2">
          <span className="text-muted">Sistem:</span>
          <select
            value={system}
            onChange={(e) => onSystemChange(e.target.value)}
            className="px-1.5 py-0.5 border border-hair bg-white text-charcoal text-[11px] focus:outline-none focus:border-red"
          >
            <option value="concrete">Betonarme</option>
            <option value="steel">Çelik</option>
            <option value="masonry">Yığma</option>
            <option value="composite">Karma</option>
          </select>
        </label>
        {building.osmId === null && (
          <span className="ml-auto text-[10px] text-amber italic">
            sensör ölçümü · 7.51 Hz
          </span>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value, hint, hintColor = '#888780' }) {
  return (
    <div className="border border-hair bg-white px-2 py-1.5">
      <div className="text-[9px] tracking-wider font-semibold text-muted uppercase">
        {label}
      </div>
      <div className="text-base font-serif text-charcoal leading-tight">
        {value}
      </div>
      <div className="text-[9px] italic truncate" style={{ color: hintColor }}>
        {hint}
      </div>
    </div>
  );
}
