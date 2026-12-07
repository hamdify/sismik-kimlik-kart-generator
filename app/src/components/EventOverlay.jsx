import { useEffect } from 'react';
import { useI18n } from '../lib/i18n.jsx';

const DIRECTION_KEYS = [
  'dir.n', 'dir.ne', 'dir.e', 'dir.se',
  'dir.s', 'dir.sw', 'dir.w', 'dir.nw',
];

export default function EventOverlay({ event, building, onClose }) {
  const { t, locale } = useI18n();

  // Close with ESC
  useEffect(() => {
    const handleKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const dt = new Date(event.tarih_saat);
  const dateStr = dt.toLocaleString(locale, {
    year: 'numeric', month: 'long', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });

  // Building-centred bearing
  const bearing = computeBearing(
    building.centroid[0], building.centroid[1],
    event.enlem, event.boylam
  );
  const direction = t(DIRECTION_KEYS[Math.round(bearing / 45) % 8]);

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-ink/40 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="bg-paper border border-hair shadow-2xl max-w-md w-full mx-4"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="border-b border-hair px-5 py-4 flex justify-between items-start">
          <div>
            <div className="text-[10px] tracking-[0.2em] font-semibold text-red mb-1">
              {t('event.title')}
            </div>
            <h3 className="text-xl font-serif text-charcoal leading-tight">
              {event.yer || t('event.unknownPlace')}
            </h3>
            {event.il && (
              <div className="text-[12px] text-muted mt-0.5">{event.il}</div>
            )}
          </div>
          <button
            onClick={onClose}
            className="text-hint hover:text-charcoal text-2xl leading-none px-2"
            aria-label={t('event.close')}
          >
            ×
          </button>
        </div>

        {/* Body */}
        <div className="px-5 py-4 space-y-4">
          {/* Magnitude — large, up front */}
          <div className="flex items-baseline gap-3">
            <div
              className="text-5xl font-serif"
              style={{ color: event.node_color }}
            >
              {event.buyukluk.toFixed(1)}
            </div>
            <div className="text-sm text-muted italic">
              {t('event.measuredBy', { src: event.kaynak === 'afad' ? 'AFAD' : 'Kandilli' })}
            </div>
            {event.resonance_match && (
              <div className="ml-auto px-2 py-1 bg-red text-cream text-[10px] tracking-wider font-semibold">
                {t('event.resonance')}
              </div>
            )}
          </div>

          {/* Grid */}
          <div className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
            <Field label={t('event.date')} value={dateStr} />
            <Field label={t('event.depth')} value={`${event.derinlik_km.toFixed(1)} km`} />
            <Field
              label={t('event.epicenter')}
              value={`${event.enlem.toFixed(4)}°N ${event.boylam.toFixed(4)}°E`}
            />
            <Field
              label={t('event.distance')}
              value={`${event.distance_km.toFixed(1)} km · ${direction}`}
            />
            <Field
              label={t('event.sitePeriod')}
              value={`${event.site_period.toFixed(2)} s`}
              hint={t('event.periodGap', {
                v: Math.abs(event.site_period - (building.t0 ?? 0)).toFixed(2),
              })}
            />
            <Field
              label={t('event.impact')}
              value={event.impact.toFixed(2)}
              hint={t('event.impactHint')}
            />
          </div>

          {/* Resonance note */}
          {event.resonance_match && (
            <div className="border-t border-hair pt-3 text-[12px] text-charcoal italic">
              {t('event.resonanceNote', {
                sp: event.site_period.toFixed(2),
                t0: (building.t0 ?? 0).toFixed(2),
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Field({ label, value, hint }) {
  return (
    <div>
      <div className="text-[9px] tracking-wider font-semibold text-muted uppercase mb-0.5">
        {label}
      </div>
      <div className="text-charcoal">{value}</div>
      {hint && <div className="text-[10px] italic text-hint mt-0.5">{hint}</div>}
    </div>
  );
}

function computeBearing(lat1, lon1, lat2, lon2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const toDeg = (r) => (r * 180) / Math.PI;
  const dLon = toRad(lon2 - lon1);
  const y = Math.sin(dLon) * Math.cos(toRad(lat2));
  const x = Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
            Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(dLon);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}
