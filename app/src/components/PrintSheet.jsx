// Yazdırma/PDF sayfası — sadece @media print'te görünür.
// Kartı + yapı kimliğini + (varsa) sensör titreşim ölçümünü içerir.
// Butonlar (CSV yükle / Canlı ölçüm) burada YOK.
import Card from './Card.jsx';
import SpectrumChart from './SpectrumChart.jsx';
import { vs30Class } from '../lib/encoding.js';

const SYSTEM_LABEL = {
  concrete: 'Betonarme',
  steel: 'Çelik',
  masonry: 'Yığma',
  composite: 'Karma',
};

export default function PrintSheet({ building, vs30, events, sensorResult, system, t0Resolved }) {
  const today = new Date().toLocaleDateString('tr-TR', {
    year: 'numeric', month: 'long', day: 'numeric',
  });

  return (
    <div className="print-sheet px-6 py-4" style={{ fontFamily: 'Inter, sans-serif' }}>
      {/* Başlık bandı */}
      <div style={{ borderBottom: '2px solid #791F1F', paddingBottom: 8, marginBottom: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <div>
            <div style={{ fontSize: 10, letterSpacing: '0.2em', fontWeight: 600, color: '#A32D2D' }}>
              SİSMİK KİMLİK KARTI · İSTANBUL
            </div>
            <div style={{ fontSize: 22, fontFamily: 'Cambria, Georgia, serif', color: '#2C2C2A', marginTop: 2 }}>
              {building.name || 'İsimsiz yapı'}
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
          {'  ·  '}Vs30 {vs30 ? `${Math.round(vs30)} (${vs30Class(vs30)})` : '—'}
          {'  ·  '}Sistem: {SYSTEM_LABEL[system] || system}
          {'  ·  '}T₀ {building.t0?.toFixed(2)}s {t0Resolved ? `(${t0Resolved.label})` : ''}
        </div>
      </div>

      {/* İnfografik kart */}
      <Card building={building} vs30={vs30} events={events} onEventClick={() => {}} />

      {/* Sensör titreşim ölçümü — varsa */}
      {sensorResult && (
        <div style={{ marginTop: 8, borderTop: '1px solid #D3D1C7', paddingTop: 8, breakInside: 'avoid' }}>
          <div style={{ fontSize: 12, fontFamily: 'Cambria, Georgia, serif', color: '#2C2C2A', marginBottom: 4 }}>
            Sensör titreşim ölçümü (MPU6050 · FFT)
          </div>
          <div style={{ fontSize: 10, color: '#5F5E5A', marginBottom: 4 }}>
            {sensorResult.src} · {sensorResult.fs} Hz · {sensorResult.durationS}s · {sensorResult.samples} örnek
            {'  ·  '}Baskın frekans: <b>{sensorResult.dominantFreqHz} Hz</b>
            {'  ·  '}Periyot: <b>{sensorResult.periodS} s</b>
          </div>
          <SpectrumChart data={sensorResult.spectrum} peaks={sensorResult.peaks} height="h-20" />
        </div>
      )}

      {/* Alt bilgi */}
      <div style={{ marginTop: 10, fontSize: 9, color: '#888780', fontStyle: 'italic' }}>
        Bu kart, USGS Vs30 zemin verisi + Kandilli/AFAD deprem kataloğu + (varsa) MPU6050 ambient titreşim ölçümü
        kullanılarak üretilmiştir. Yapı takip kimliği: {building.buildingNo || '—'}.
      </div>
    </div>
  );
}
