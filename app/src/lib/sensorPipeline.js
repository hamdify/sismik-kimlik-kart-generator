// ============================================================
// Sensor pipeline — natural frequency / T₀ detection with an FFT
// JS port of FAZ-1/sensor-pipeline/sensor_pipeline.ipynb
//
// Flow: CSV / serial data → fs from dt → remove DC (gravity) →
//       Hanning window → FFT → find peaks in the 0.3-15 Hz band →
//       dominant frequency → T₀ = 1/f
// ============================================================

// ---- CSV parsing (skips comment / header lines) ----
// Arduino logger CSV: a few '#'/'=' comment lines + header + data
export function parseSensorCsv(text) {
  const lines = text.split(/\r?\n/);
  const dataLines = [];
  let header = null;

  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('#') || line.startsWith('=')) continue;
    // Header line: non-numeric line containing timestamp or similar
    if (header === null && /[a-zA-Z]/.test(line) && /timestamp|az/i.test(line)) {
      header = line.split(',').map((s) => s.trim().toLowerCase());
      continue;
    }
    dataLines.push(line);
  }

  // Resolve column indices from the header, fall back to the default order
  const col = (name, fallback) => {
    if (header) {
      const i = header.indexOf(name);
      if (i >= 0) return i;
    }
    return fallback;
  };
  const iT = col('timestamp_ms', 0);
  const iAz = col('az_g', 3);

  return rowsToSamples(dataLines, iT, iAz);
}

// ---- Build samples from live serial lines ----
// lines assumed as "timestamp_ms,ax_g,ay_g,az_g,..." (to be confirmed with the sketch)
export function parseSerialLines(lines, { iT = 0, iAz = 3 } = {}) {
  const dataLines = lines
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#') && !l.startsWith('=') && /\d/.test(l) && !/[a-zA-Z]{3,}/.test(l));
  return rowsToSamples(dataLines, iT, iAz);
}

function rowsToSamples(dataLines, iT, iAz) {
  const t = [];
  const az = [];
  for (const line of dataLines) {
    const parts = line.split(',');
    if (parts.length <= Math.max(iT, iAz)) continue;
    const tv = parseFloat(parts[iT]);
    const av = parseFloat(parts[iAz]);
    if (Number.isFinite(tv) && Number.isFinite(av)) {
      t.push(tv);
      az.push(av);
    }
  }
  return { t, az };
}

// ---- Main analysis ----
export function analyzeVibration({ t, az }) {
  if (!az || az.length < 64) {
    throw new Error('ERR_TOO_FEW_SAMPLES');
  }

  // Sampling rate — from the median dt
  const dts = [];
  for (let i = 1; i < t.length; i++) dts.push((t[i] - t[i - 1]) / 1000);
  const medianDt = median(dts.filter((d) => d > 0));
  const fs = medianDt > 0 ? 1 / medianDt : 200;
  const durationS = (t[t.length - 1] - t[0]) / 1000;

  // Remove the DC (gravity) offset
  const mean = az.reduce((s, v) => s + v, 0) / az.length;
  const ac = az.map((v) => v - mean);

  // Hanning window
  const N = ac.length;
  const windowed = ac.map((v, i) => v * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (N - 1))));

  // FFT (zero-pad to a power of two)
  const M = nextPow2(N);
  const re = new Float64Array(M);
  const im = new Float64Array(M);
  for (let i = 0; i < N; i++) re[i] = windowed[i];
  fftInPlace(re, im);

  // One-sided amplitude spectrum
  const half = M / 2;
  const freqs = new Float64Array(half);
  const mag = new Float64Array(half);
  for (let k = 1; k < half; k++) {
    freqs[k] = (k * fs) / M;
    mag[k] = (2 / N) * Math.hypot(re[k], im[k]);
  }

  // Band of interest: 0.3 - 15 Hz
  const peaks = findPeaks(freqs, mag, 0.3, 15.0);
  const dominant = peaks[0] || null;

  return {
    fs: round(fs, 1),
    durationS: round(durationS, 1),
    samples: N,
    freqResHz: round(fs / M, 4),
    dominantFreqHz: dominant ? round(dominant.freq, 3) : null,
    periodS: dominant ? round(1 / dominant.freq, 3) : null,
    peaks: peaks.slice(0, 5).map((p) => ({
      freq: round(p.freq, 3),
      period: round(1 / p.freq, 3),
      amp: round(p.amp, 6),
    })),
    // lightly sampled spectrum for the chart (within the band)
    spectrum: sampleSpectrum(freqs, mag, 0.3, 15.0, 240),
  };
}

// ---- Peak finding (find_peaks equivalent) ----
function findPeaks(freqs, mag, fLo, fHi) {
  // Max amplitude within the band
  let bandMax = 0;
  for (let k = 1; k < freqs.length; k++) {
    if (freqs[k] >= fLo && freqs[k] <= fHi && mag[k] > bandMax) bandMax = mag[k];
  }
  const heightThr = bandMax * 0.08;
  const peaks = [];
  for (let k = 2; k < freqs.length - 2; k++) {
    if (freqs[k] < fLo || freqs[k] > fHi) continue;
    const m = mag[k];
    if (m < heightThr) continue;
    // local maximum (±2 neighbours)
    if (m >= mag[k - 1] && m >= mag[k + 1] && m > mag[k - 2] && m > mag[k + 2]) {
      peaks.push({ freq: freqs[k], amp: m });
    }
  }
  peaks.sort((a, b) => b.amp - a.amp);
  // drop peaks that sit too close together (min 0.3 Hz apart)
  const filtered = [];
  for (const p of peaks) {
    if (filtered.every((q) => Math.abs(q.freq - p.freq) > 0.3)) filtered.push(p);
  }
  return filtered;
}

function sampleSpectrum(freqs, mag, fLo, fHi, n) {
  let maxM = 1e-12;
  for (let k = 1; k < freqs.length; k++) {
    if (freqs[k] >= fLo && freqs[k] <= fHi && mag[k] > maxM) maxM = mag[k];
  }
  const out = [];
  let j = 1;
  for (let i = 0; i < n; i++) {
    const f = fLo + ((fHi - fLo) * i) / (n - 1);
    while (j < freqs.length - 1 && freqs[j] < f) j++;
    out.push([round(f, 3), round(mag[j] / maxM, 4)]);
  }
  return out;
}

// ---- FFT helpers (iterative radix-2) ----
function nextPow2(n) {
  let p = 1;
  while (p < n) p <<= 1;
  return p;
}

function fftInPlace(re, im) {
  const n = re.length;
  // bit-reversal
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wRe = Math.cos(ang);
    const wIm = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let curRe = 1, curIm = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k;
        const b = i + k + len / 2;
        const tRe = re[b] * curRe - im[b] * curIm;
        const tIm = re[b] * curIm + im[b] * curRe;
        re[b] = re[a] - tRe;
        im[b] = im[a] - tIm;
        re[a] += tRe;
        im[a] += tIm;
        const nRe = curRe * wRe - curIm * wIm;
        curIm = curRe * wIm + curIm * wRe;
        curRe = nRe;
      }
    }
  }
}

function median(arr) {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function round(v, d) {
  const f = 10 ** d;
  return Math.round(v * f) / f;
}
