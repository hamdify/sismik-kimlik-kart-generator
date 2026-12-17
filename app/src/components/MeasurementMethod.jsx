// How the period measurement actually works: the rig, the signal chain
// and the recording bundled with the app. The sensor side is the part of
// this project that is not data processing, so it is worth showing that
// a real test feeds it rather than leaving a button labelled "sample".
import { useEffect } from 'react';
import { useI18n } from '../lib/i18n.jsx';

const REPO = 'https://github.com/hamdify/sismik-kimlik-kart-generator/blob/master';

const LINKS = [
  ['method.link.sketch', `${REPO}/pipeline/03_sensor/vibration_logger_v3/vibration_logger_v3.ino`],
  ['method.link.notebook', `${REPO}/pipeline/03_sensor/sensor_pipeline.ipynb`],
  ['method.link.recording', `${REPO}/pipeline/03_sensor/sample-29.04.26/vibration_2026-04-29_12-43-31.csv`],
];

// Sketch settings, read from vibration_logger_v3.ino
const RIG = [
  ['method.rig.sensor', 'MPU6050 · I²C (A4/A5)'],
  ['method.rig.range', '±2 g'],
  ['method.rig.filter', 'DLPF ≈ 44 Hz'],
  ['method.rig.rate', '500 Hz → ≈200 Hz logged'],
  ['method.rig.serial', '115200 baud'],
];

export default function MeasurementMethod({ open, onClose }) {
  const { t } = useI18n();

  useEffect(() => {
    if (!open) return;
    const handleKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const chain = ['method.chain1', 'method.chain2', 'method.chain3', 'method.chain4'];

  return (
    <div
      className="fixed inset-0 z-[9998] flex items-center justify-center bg-ink/40 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="bg-paper border border-hair shadow-2xl max-w-lg w-full max-h-full overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={t('method.title')}
      >
        {/* Header */}
        <div className="border-b border-hair px-6 py-4 flex justify-between items-start">
          <div>
            <div className="text-[10px] tracking-[0.2em] font-semibold text-red mb-1">
              {t('method.kicker')}
            </div>
            <h2 className="text-xl font-serif text-charcoal leading-tight">
              {t('method.title')}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="text-hint hover:text-charcoal text-2xl leading-none px-2"
            aria-label={t('event.close')}
          >
            ×
          </button>
        </div>

        <div className="px-6 py-4 space-y-5">
          <p className="text-[13px] text-charcoal leading-relaxed">
            {t('method.intro')}
          </p>

          {/* The rig */}
          <div>
            <div className="text-[9px] tracking-wider font-semibold text-muted uppercase mb-2">
              {t('method.rigTitle')}
            </div>
            <dl className="border border-hair bg-white divide-y divide-hair">
              {RIG.map(([key, value]) => (
                <div key={key} className="flex justify-between gap-3 px-2.5 py-1.5">
                  <dt className="text-[11px] text-muted">{t(key)}</dt>
                  <dd className="text-[11px] text-charcoal font-medium text-right">{value}</dd>
                </div>
              ))}
            </dl>
            <p className="text-[11px] text-hint italic mt-1.5 leading-relaxed">
              {t('method.rigNote')}
            </p>
          </div>

          {/* Recording to T₀ */}
          <div>
            <div className="text-[9px] tracking-wider font-semibold text-muted uppercase mb-2">
              {t('method.chainTitle')}
            </div>
            <ol className="space-y-2">
              {chain.map((key, i) => (
                <li key={key} className="flex gap-3 text-[12px] text-charcoal leading-relaxed">
                  <span className="flex-none w-5 h-5 mt-0.5 flex items-center justify-center bg-charcoal text-cream text-[10px] font-semibold">
                    {i + 1}
                  </span>
                  <span>{t(key)}</span>
                </li>
              ))}
            </ol>
          </div>

          {/* The bundled recording */}
          <div className="border-t border-hair pt-3">
            <div className="text-[9px] tracking-wider font-semibold text-muted uppercase mb-2">
              {t('method.recordingTitle')}
            </div>
            <p className="text-[12px] text-charcoal leading-relaxed mb-2">
              {t('method.recordingBody')}
            </p>
            <p className="text-[12px] text-charcoal leading-relaxed">
              {t('method.recordingCaveat')}
            </p>
          </div>

          {/* Verify it yourself */}
          <div className="border-t border-hair pt-3">
            <div className="text-[9px] tracking-wider font-semibold text-muted uppercase mb-2">
              {t('method.linksTitle')}
            </div>
            <ul className="space-y-1">
              {LINKS.map(([key, href]) => (
                <li key={key}>
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[12px] text-red underline decoration-dotted underline-offset-2 hover:decoration-solid"
                  >
                    {t(key)}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="border-t border-hair px-6 py-3 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-1.5 text-[11px] font-semibold tracking-wide border border-red bg-red text-cream hover:opacity-90"
          >
            {t('method.dismiss')}
          </button>
        </div>
      </div>
    </div>
  );
}
