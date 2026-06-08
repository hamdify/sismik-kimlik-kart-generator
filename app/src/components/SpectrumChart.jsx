// Sensör FFT spektrumu mini grafik — SensorPanel ve PrintSheet'te ortak
export default function SpectrumChart({ data, peaks, height = 'h-14' }) {
  if (!data || data.length === 0) return null;
  const W = 300, H = 56, pad = 4;
  const fLo = data[0][0], fHi = data[data.length - 1][0];
  const xToPx = (f) => pad + ((f - fLo) / (fHi - fLo)) * (W - 2 * pad);
  const pts = data
    .map(([f, m]) => `${xToPx(f).toFixed(1)},${(H - pad - m * (H - 2 * pad)).toFixed(1)}`)
    .join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={`w-full ${height} block`}>
      <polyline points={pts} fill="none" stroke="#534AB7" strokeWidth="1" />
      {(peaks || []).map((p, i) => (
        <line
          key={i}
          x1={xToPx(p.freq)} y1={pad}
          x2={xToPx(p.freq)} y2={H - pad}
          stroke={i === 0 ? '#E24B4A' : '#EF9F27'}
          strokeWidth="0.8"
          strokeDasharray="2 2"
          opacity="0.7"
        />
      ))}
    </svg>
  );
}
