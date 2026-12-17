import { useRef, useState } from 'react';
import {
  parseSensorCsv,
  parseSerialLines,
  analyzeVibration,
} from '../lib/sensorPipeline.js';
import SpectrumChart from './SpectrumChart.jsx';
import MeasurementMethod from './MeasurementMethod.jsx';
import { useI18n } from '../lib/i18n.jsx';

const WEB_SERIAL = typeof navigator !== 'undefined' && 'serial' in navigator;

// Errors thrown by the pipeline carry a code, translated here
const ERROR_KEYS = {
  ERR_TOO_FEW_SAMPLES: 'sensor.err.tooFewSamples',
};

export default function SensorPanel({ measuredT0, onMeasuredT0, onClear, onResult }) {
  const { t } = useI18n();
  const [result, setResult] = useState(null);
  // Errors are stored as { key, params } so they follow the active language
  const [error, setError] = useState(null);
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [sampleCount, setSampleCount] = useState(0);
  const [loadingSample, setLoadingSample] = useState(false);
  const [methodOpen, setMethodOpen] = useState(false);
  const fileRef = useRef(null);
  const stopRef = useRef(false);

  function pipelineError(err, fallbackKey) {
    const key = ERROR_KEYS[err?.message];
    return key ? { key } : { key: fallbackKey };
  }

  // ---- Bundled sample measurement ----
  // Most visitors have neither a CSV nor an Arduino to hand, which left
  // the two buttons below unusable and the measurement side of the
  // project invisible. This runs the real recording shipped with the
  // repo through the same pipeline a live measurement would take.
  async function loadSample() {
    setError(null);
    setLoadingSample(true);
    try {
      const url = `${import.meta.env.BASE_URL}data/sample-vibration-taskisla.csv`;
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const text = await response.text();
      const samples = parseSensorCsv(text);
      const res = analyzeVibration(samples);
      const tagged = { ...res, srcKey: 'sensor.srcSample', isSample: true };
      setResult(tagged);
      onResult?.(tagged);
    } catch (err) {
      setError(pipelineError(err, 'sensor.err.sample'));
      setResult(null);
    } finally {
      setLoadingSample(false);
    }
  }

  // ---- CSV upload ----
  async function handleFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const text = await file.text();
      const samples = parseSensorCsv(text);
      const res = analyzeVibration(samples);
      const tagged = { ...res, srcKey: 'sensor.srcCsv', srcParams: { name: file.name } };
      setResult(tagged);
      onResult?.(tagged);
    } catch (err) {
      setError(pipelineError(err, 'sensor.err.csv'));
      setResult(null);
    }
  }

  // ---- Live Web Serial measurement ----
  async function startLive() {
    if (!WEB_SERIAL) {
      setError({ key: 'sensor.err.noSerial' });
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
      setError({ key: 'sensor.err.port', params: { msg: err.message || err } });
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
      setError({ key: 'sensor.err.read', params: { msg: err.message || err } });
    } finally {
      try { await reader.cancel(); } catch {}
      try { reader.releaseLock(); } catch {}
      try { await port.close(); } catch {}
      setRecording(false);
    }

    // Analyse the collected lines
    try {
      const samples = parseSerialLines(lines);
      const res = analyzeVibration(samples);
      const tagged = { ...res, srcKey: 'sensor.srcLive', srcParams: { n: lines.length } };
      setResult(tagged);
      onResult?.(tagged);
    } catch (err) {
      setError(pipelineError(err, 'sensor.err.live'));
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
        <div className="flex items-baseline gap-2">
          <div className="text-[10px] tracking-[0.2em] font-semibold text-red">
            {t('sensor.title')}
          </div>
          <button
            onClick={() => setMethodOpen(true)}
            className="text-[10px] text-red underline decoration-dotted underline-offset-2 hover:decoration-solid"
          >
            {t('method.open')}
          </button>
        </div>
        {measuredT0 != null && (
          <button
            onClick={onClear}
            className="text-[10px] text-hint hover:text-charcoal underline"
          >
            {t('sensor.clear')}
          </button>
        )}
      </div>

      <div className="flex items-center gap-2 mb-3">
        <button
          onClick={loadSample}
          disabled={loadingSample}
          title={t('sensor.sampleTitle')}
          className="px-3 py-1.5 text-[11px] font-semibold border border-red bg-red text-cream hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {loadingSample ? t('sensor.sampleLoading') : t('sensor.loadSample')}
        </button>

        <button
          onClick={() => fileRef.current?.click()}
          className="px-3 py-1.5 text-[11px] border border-hair bg-white text-charcoal hover:border-red"
        >
          {t('sensor.uploadCsv')}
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
            title={WEB_SERIAL ? t('sensor.liveTitle') : t('sensor.noSerialTitle')}
            className="px-3 py-1.5 text-[11px] border border-hair bg-white text-charcoal hover:border-red disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {t('sensor.startLive')}
          </button>
        ) : (
          <button
            onClick={stopLive}
            className="px-3 py-1.5 text-[11px] border border-red bg-red text-cream"
          >
            {t('sensor.stop', { s: elapsed, n: sampleCount })}
          </button>
        )}
      </div>

      {error && (
        <div className="text-[11px] text-red italic mb-2">
          {t(error.key, error.params)}
        </div>
      )}

      {result && (
        <div className="border border-hair bg-white px-3 py-2.5">
          <div className="flex items-baseline justify-between mb-2">
            <div className="text-[10px] tracking-wide text-muted uppercase">
              {t(result.srcKey, result.srcParams)}
            </div>
            <div className="text-[10px] text-hint">
              {result.fs} Hz · {result.durationS}s · {t('sensor.samples', { n: result.samples })}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 mb-2">
            <Metric label={t('sensor.dominantFreq')} value={result.dominantFreqHz ? `${result.dominantFreqHz} Hz` : '—'} />
            <Metric label={t('sensor.period')} value={result.periodS ? `${result.periodS} s` : '—'} />
            <Metric label={t('sensor.resolution')} value={`${result.freqResHz} Hz`} />
          </div>

          {result.isSample && (
            <div className="text-[11px] text-charcoal bg-cream border border-hair px-2.5 py-1.5 mb-2 leading-relaxed">
              {t('sensor.sampleNote')}
            </div>
          )}

          {/* Mini spectrum chart */}
          {result.spectrum && <SpectrumChart data={result.spectrum} peaks={result.peaks} />}

          {/* Peak list — clicking one sets it as T₀ */}
          <div className="mt-2">
            <div className="text-[9px] tracking-wider font-semibold text-muted uppercase mb-1">
              {t('sensor.peaks')}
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
              {usingThis
                ? t('sensor.usingDominant')
                : t('sensor.useDominant', { v: result.periodS })}
            </button>
          )}
        </div>
      )}

      {!WEB_SERIAL && (
        <div className="text-[10px] text-hint italic mt-2">
          {t('sensor.noSerialNote')}
        </div>
      )}

      <MeasurementMethod open={methodOpen} onClose={() => setMethodOpen(false)} />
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
