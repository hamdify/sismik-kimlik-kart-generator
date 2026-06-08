import { useEffect } from 'react';
import { haversineKm } from '../lib/encoding.js';

export default function EventOverlay({ event, building, onClose }) {
  // ESC ile kapama
  useEffect(() => {
    const handleKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const dt = new Date(event.tarih_saat);
  const dateStr = dt.toLocaleString('tr-TR', {
    year: 'numeric', month: 'long', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });

  // Bina-merkezli azimut hesabı
  const bearing = computeBearing(
    building.centroid[0], building.centroid[1],
    event.enlem, event.boylam
  );
  const direction = bearingToDirection(bearing);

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
              DEPREM OLAYI
            </div>
            <h3 className="text-xl font-serif text-charcoal leading-tight">
              {event.yer || 'Konum belirtilmemiş'}
            </h3>
            {event.il && (
              <div className="text-[12px] text-muted mt-0.5">{event.il}</div>
            )}
          </div>
          <button
            onClick={onClose}
            className="text-hint hover:text-charcoal text-2xl leading-none px-2"
            aria-label="Kapat"
          >
            ×
          </button>
        </div>

        {/* Body */}
        <div className="px-5 py-4 space-y-4">
          {/* Magnitüd — büyük ön plan */}
          <div className="flex items-baseline gap-3">
            <div
              className="text-5xl font-serif"
              style={{ color: event.node_color }}
            >
              {event.buyukluk.toFixed(1)}
            </div>
            <div className="text-sm text-muted italic">
              {event.kaynak === 'afad' ? 'AFAD' : 'Kandilli'} ölçümü
            </div>
            {event.resonance_match && (
              <div className="ml-auto px-2 py-1 bg-red text-cream text-[10px] tracking-wider font-semibold">
                REZONANS
              </div>
            )}
          </div>

          {/* Grid */}
          <div className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
            <Field label="Tarih" value={dateStr} />
            <Field label="Derinlik" value={`${event.derinlik_km.toFixed(1)} km`} />
            <Field
              label="Episantr"
              value={`${event.enlem.toFixed(4)}°N ${event.boylam.toFixed(4)}°E`}
            />
            <Field
              label="Binaya uzaklık"
              value={`${event.distance_km.toFixed(1)} km · ${direction}`}
            />
            <Field
              label="Tahmini baskın periyot"
              value={`${event.site_period.toFixed(2)} s`}
              hint={`Bina T₀ ile fark: ${Math.abs(event.site_period - (building.t0 ?? 0)).toFixed(2)}s`}
            />
            <Field
              label="Etki skoru"
              value={event.impact.toFixed(2)}
              hint="büyüklük − mesafe − derinlik"
            />
          </div>

          {/* Rezonans yorumu */}
          {event.resonance_match && (
            <div className="border-t border-hair pt-3 text-[12px] text-charcoal italic">
              Bu olayın baskın periyodu (~{event.site_period.toFixed(2)}s),
              binanın doğal periyoduna (T₀ = {(building.t0 ?? 0).toFixed(2)}s)
              yeterince yakın — bu yapı için rezonans riski taşıyan bir kayıt.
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

function bearingToDirection(b) {
  const dirs = ['kuzey', 'kuzeydoğu', 'doğu', 'güneydoğu',
                'güney', 'güneybatı', 'batı', 'kuzeybatı'];
  return dirs[Math.round(b / 45) % 8];
}
