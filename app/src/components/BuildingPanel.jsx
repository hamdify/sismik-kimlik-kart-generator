import { vs30Code, heightFromFloors } from '../lib/encoding.js';
import { sourceColor, T0_SOURCE } from '../lib/t0Resolver.js';
import { useI18n } from '../lib/i18n.jsx';

const SYSTEMS = ['concrete', 'steel', 'masonry', 'composite'];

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
  const { t } = useI18n();

  return (
    <div className="bg-paper border-b border-hair px-5 py-4">
      {/* Top — editable structure name + number */}
      <div className="mb-3">
        <div className="text-[10px] tracking-[0.2em] font-semibold text-red mb-1">
          {t('panel.selected')}
        </div>
        <div className="flex gap-2 items-center">
          <input
            type="text"
            value={buildingName ?? ''}
            onChange={(e) => onBuildingNameChange(e.target.value)}
            placeholder={t('panel.namePlaceholder')}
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

      {/* Stat strip — 4 columns */}
      <div className="grid grid-cols-4 gap-2 mb-3">
        <Stat
          label={t('panel.floors')}
          tip={t('tip.floors')}
          value={effectiveFloors ?? '?'}
          hint={
            manualFloors != null ? t('panel.hint.manual')
            : building.floors ? t('panel.hint.osm')
            : t('panel.hint.unknown')
          }
        />
        <Stat
          label={t('panel.height')}
          tip={t('tip.height')}
          value={
            building.height ? `${Math.round(building.height)}m`
            : effectiveFloors ? `${Math.round(heightFromFloors(effectiveFloors))}m`
            : '?'
          }
          hint={
            building.height ? t('panel.hint.osm')
            : effectiveFloors ? t('panel.hint.derived', { n: effectiveFloors })
            : t('panel.hint.noFloors')
          }
        />
        <Stat
          label={t('panel.vs30')}
          tip={t('tip.vs30')}
          value={vs30 ? `${Math.round(vs30)}` : '?'}
          hint={vs30 ? vs30Code(vs30) : t('panel.hint.querying')}
        />
        <Stat
          label={t('panel.t0')}
          tip={t('tip.t0')}
          value={t0Resolved ? `${t0Resolved.value.toFixed(2)}s` : '?'}
          hint={
            t0Resolved
              ? t(t0Resolved.labelKey, t0Resolved.labelParams)
              : t('panel.hint.noEstimate')
          }
          hintColor={t0Resolved ? sourceColor(t0Resolved.source) : '#888780'}
        />
      </div>

      {/* T₀ override + system selection */}
      <div className="flex items-center gap-3 text-[11px]">
        <label className="flex items-center gap-2">
          <span className="text-muted">{t('panel.floorCount')}</span>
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
          <span className="text-muted">{t('panel.manualT0')}</span>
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
          <span className="text-muted">{t('panel.system')}</span>
          <select
            value={system}
            onChange={(e) => onSystemChange(e.target.value)}
            className="px-1.5 py-0.5 border border-hair bg-white text-charcoal text-[11px] focus:outline-none focus:border-red"
          >
            {SYSTEMS.map((key) => (
              <option key={key} value={key}>{t(`system.${key}`)}</option>
            ))}
          </select>
        </label>
        {t0Resolved?.source === T0_SOURCE.ASSUMED && (
          <span className="ml-auto text-[10px] text-amber italic">
            {t('panel.sensorNote')}
          </span>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value, hint, tip, hintColor = '#888780' }) {
  return (
    <div className="border border-hair bg-white px-2 py-1.5">
      <div
        className={`text-[9px] tracking-wider font-semibold text-muted uppercase ${
          tip ? 'underline decoration-dotted decoration-hint underline-offset-2 cursor-help' : ''
        }`}
        title={tip || undefined}
      >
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
