// Print / PDF sheet — only visible under @media print.
// Holds the card, the structure identity and (when present) the
// sensor vibration measurement. No buttons here.
import Card from './Card.jsx';
import SpectrumChart from './SpectrumChart.jsx';
import { vs30Code } from '../lib/encoding.js';
import { useI18n } from '../lib/i18n.jsx';

export default function PrintSheet({ building, vs30, events, sensorResult, system, t0Resolved }) {
  const { t, locale } = useI18n();

  const today = new Date().toLocaleDateString(locale, {
    year: 'numeric', month: 'long', day: 'numeric',
  });

  const vs30Label = vs30
    ? `${Math.round(vs30)} (${vs30Code(vs30)} · ${t(`vs30.${vs30Code(vs30)}`)})`
    : '—';

  return (
    <div className="print-sheet px-6 py-4" style={{ fontFamily: 'Inter, sans-serif' }}>
      {/* Title band */}
      <div style={{ borderBottom: '2px solid #791F1F', paddingBottom: 8, marginBottom: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <div>
            <div style={{ fontSize: 10, letterSpacing: '0.2em', fontWeight: 600, color: '#A32D2D' }}>
              {t('print.brand')}
            </div>
            <div style={{ fontSize: 22, fontFamily: 'Cambria, Georgia, serif', color: '#2C2C2A', marginTop: 2 }}>
              {building.name || t('print.unnamed')}
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: 20, fontFamily: 'Cambria, Georgia, serif', color: '#A32D2D', fontWeight: 600 }}>
              {building.buildingNo || '—'}
            </div>
            <div style={{ fontSize: 10, color: '#5F5E5A' }}>{today}</div>
          </div>
        </div>
        <div style={{ fontSize: 11, color: '#5F5E5A', marginTop: 4 }}>
          {building.address || `${building.centroid[0].toFixed(4)}°N ${building.centroid[1].toFixed(4)}°E`}
          {'  ·  '}Vs30 {vs30Label}
          {'  ·  '}{t('print.system')}: {t(`system.${system}`)}
          {'  ·  '}T₀ {building.t0?.toFixed(2)}s{' '}
          {t0Resolved ? `(${t(t0Resolved.labelKey, t0Resolved.labelParams)})` : ''}
        </div>
      </div>

      {/* Infographic card */}
      <Card building={building} vs30={vs30} events={events} onEventClick={() => {}} />

      {/* Sensor vibration measurement, when present */}
      {sensorResult && (
        <div style={{ marginTop: 8, borderTop: '1px solid #D3D1C7', paddingTop: 8, breakInside: 'avoid' }}>
          <div style={{ fontSize: 12, fontFamily: 'Cambria, Georgia, serif', color: '#2C2C2A', marginBottom: 4 }}>
            {t('print.sensorTitle')}
          </div>
          <div style={{ fontSize: 10, color: '#5F5E5A', marginBottom: 4 }}>
            {t(sensorResult.srcKey, sensorResult.srcParams)} · {sensorResult.fs} Hz · {sensorResult.durationS}s
            {'  ·  '}{t('sensor.samples', { n: sensorResult.samples })}
            {'  ·  '}{t('print.dominantFreq')}: <b>{sensorResult.dominantFreqHz} Hz</b>
            {'  ·  '}{t('print.period')}: <b>{sensorResult.periodS} s</b>
          </div>
          <SpectrumChart data={sensorResult.spectrum} peaks={sensorResult.peaks} height="h-20" />
        </div>
      )}

      {/* Footer */}
      <div style={{ marginTop: 10, fontSize: 9, color: '#888780', fontStyle: 'italic' }}>
        {t('print.footer', { no: building.buildingNo || '—' })}
      </div>
    </div>
  );
}
