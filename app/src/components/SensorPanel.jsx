import { useRef, useState } from 'react';
import {
  parseSensorCsv,
  parseSerialLines,
  analyzeVibration,
} from '../lib/sensorPipeline.js';
import SpectrumChart from './SpectrumChart.jsx';

const WEB_SERIAL = typeof navigator !== 'undefined' && 'serial' in navigator;

export default function SensorPanel({ measuredT0, onMeasuredT0, onClear, onResult }) {
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [sampleCount, setSampleCount] = useState(0);
  const fileRef = useRef(null);
  const stopRef = useRef(false);

  // ---- CSV yükleme ----
  async function handleFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const text = await file.text();
      const samples = parseSensorCsv(text);
      const res = analyzeVibration(samples);
      const tagged = { ...res, src: `CSV · ${file.name}` };
      setResult(tagged);
      onResult?.(tagged);
    } catch (err) {
      setError(err.message || 'CSV işlenemedi');
      setResult(null);
    }
  }

  // ---- Canlı Web Serial ölçümü ----
  async function startLive() {
    if (!WEB_SERIAL) {
      setError('Web Serial bu tarayıcıda yok — Chrome/Edge kullan veya CSV yükle');
      return;
    }
    setError(null);
    setResult(null);
    stopRef.current = false;
    let port;
    try {
      port = await navigator.serial.requestPort();
      await port.open({ baudRate: 115200 });
    } catch (err) {
      setError('Seri port açılamadı: ' + (err.message || err));
      return;
    }

    setRecording(true);
    const t0 = Date.now();
    const lines = [];
    let buffer = '';
    const decoder = new TextDecoderStream();
    const reader = port.readable.pipeThrough(decoder).getReader();

    try {
      while (!stopRef.current) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += value;
        let nl;
        while ((nl = buffer.indexOf('\n')) >= 0) {
          lines.push(buffer.slice(0, nl));
          buffer = buffer.slice(nl + 1);
        }
        setSampleCount(lines.length);
        setElapsed(((Date.now() - t0) / 1000).toFixed(0));
      }
    } catch (err) {
      setError('Okuma hatası: ' + (err.message || err));
    } finally {
      try { await reader.cancel(); } catch {}
      try { reader.releaseLock(); } catch {}
      try { await port.close(); } catch {}
      setRecording(false);
    }

    // Topladığımız satırları analiz et
    try {
      const samples = parseSerialLines(lines);
      const res = analyzeVibration(samples);
      const tagged = { ...res, src: `canlı · ${lines.length} satır` };
      setResult(tagged);
      onResult?.(tagged);
    } catch (err) {
      setError(err.message || 'Canlı veri işlenemedi');
    }
  }

  function stopLive() {
    stopRef.current = true;
  }

  const usingThis = result && measuredT0 != null &&
    Math.abs(measuredT0 - result.periodS) < 1e-6;

  return (
    <div className="bg-paper border-b border-hair px-5 py-4">
      <div className="flex items-center justify-between mb-2">
        <div className="text-[10px] tracking-[0.2em] font-semibold text-red">
          SENSÖR ÖLÇÜMÜ · T₀ HESAPLA
        </div>
        {measuredT0 != null && (
          <button
            onClick={onClear}
            className="text-[10px] text-hint hover:text-charcoal underline"
          >
            ölçümü temizle
          </button>
        )}
      </div>

      <div className="flex items-center gap-2 mb-3">
        <button
          onClick={() => fileRef.current?.click()}
          className="px-3 py-1.5 text-[11px] border border-hair bg-white text-charcoal hover:border-red"
        >
          CSV yükle
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".csv,text/csv"
          onChange={handleFile}
          className="hidden"
        />

        {!recording ? (
          <button
            onClick={startLive}
            disabled={!WEB_SERIAL}
            title={WEB_SERIAL ? 'Arduino seri portundan canlı ölçüm' : 'Web Serial desteklenmiyor (Chrome/Edge gerekir)'}
            className="px-3 py-1.5 text-[11px] border border-hair bg-white text-charcoal hover:border-red disabled:opacity-40 disabled:cursor-not-allowed"
          >
            ● Canlı ölçüm başlat
          </button>
        ) : (
          <button
            onClick={stopLive}
            className="px-3 py-1.5 text-[11px] border border-red bg-red text-cream"
          >
            ■ Durdur · {elapsed}s / {sampleCount} satır
          </button>
        )}
      </div>

      {error && (
        <div className="text-[11px] text-red italic mb-2">{error}</div>
      )}

      {result && (
        <div className="border border-hair bg-white px-3 py-2.5">
          <div className="flex items-baseline justify-between mb-2">
            <div className="text-[10px] tracking-wide text-muted uppercase">{result.src}</div>
            <div className="text-[10px] text-hint">
              {result.fs} Hz · {result.durationS}s · {result.samples} örnek
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 mb-2">
            <Metric label="Baskın frekans" value={result.dominantFreqHz ? `${result.dominantFreqHz} Hz` : '—'} />
            <Metric label="Periyot (T₀)" value={result.periodS ? `${result.periodS} s` : '—'} />
            <Metric label="Çözünürlük" value={`${result.freqResHz} Hz`} />
          </div>

          {/* Spektrum mini grafik */}
          {result.spectrum && <SpectrumChart data={result.spectrum} peaks={result.peaks} />}

          {/* Tepe listesi — tıklayınca o periyodu T₀ yap */}
          <div className="mt-2">
            <div className="text-[9px] tracking-wider font-semibold text-muted uppercase mb-1">
              Tespit edilen tepeler (tıkla → T₀ seç)
            </div>
            <div className="flex flex-wrap gap-1.5">
              {result.peaks.map((p, i) => {
                const active = measuredT0 != null && Math.abs(measuredT0 - p.period) < 1e-6;
                return (
                  <button
                    key={i}
                    onClick={() => onMeasuredT0(p.period)}
                    className={`px-2 py-1 text-[10px] border ${
                      active
                        ? 'border-red bg-red text-cream'
                        : 'border-hair bg-paper text-charcoal hover:border-red'
                    }`}
                  >
                    {p.freq} Hz · {p.period}s{i === 0 ? ' ★' : ''}
                  </button>
                );
              })}
            </div>
          </div>

          {result.periodS != null && (
            <button
              onClick={() => onMeasuredT0(result.periodS)}
              className={`mt-2.5 w-full px-3 py-1.5 text-[11px] font-semibold border ${
                usingThis
                  ? 'border-red bg-cream text-red'
                  : 'border-red bg-red text-cream hover:opacity-90'
              }`}
            >
              {usingThis ? '✓ Baskın T₀ kullanılıyor' : `Baskın T₀ = ${result.periodS}s olarak kullan`}
            </button>
          )}
        </div>
      )}

      {!WEB_SERIAL && (
        <div className="text-[10px] text-hint italic mt-2">
          Canlı ölçüm için Chrome/Edge gerekir. Sketch'i paylaştığında seri parser'ı ona göre ayarlanacak.
        </div>
      )}
    </div>
  );
}

function Metric({ label, value }) {
  return (
    <div>
      <div className="text-[9px] tracking-wider font-semibold text-muted uppercase">{label}</div>
      <div className="text-sm font-serif text-charcoal">{value}</div>
    </div>
  );
}

