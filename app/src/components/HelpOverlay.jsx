// First-visit guide. The app opens on a finished card, which looks
// self-explanatory to whoever built it and opaque to everyone else,
// so this says what the page is and what to click. It appears once
// per browser and can be reopened from the "?" in the header.
import { useEffect } from 'react';
import { useI18n } from '../lib/i18n.jsx';

const STORAGE_KEY = 'sismik-kimlik:help-seen';

function hasSeenHelp() {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    // Private mode or blocked storage: treat as seen, so a viewer who
    // cannot persist the flag is not shown the guide on every render.
    return true;
  }
}

function markHelpSeen() {
  try {
    localStorage.setItem(STORAGE_KEY, '1');
  } catch {
    /* ignore, the guide simply reappears next visit */
  }
}

export default function HelpOverlay({ open, onOpenChange }) {
  const { t } = useI18n();

  // Open automatically on a first visit
  useEffect(() => {
    if (!hasSeenHelp()) onOpenChange(true);
  }, [onOpenChange]);

  // Close with ESC
  useEffect(() => {
    if (!open) return;
    const handleKey = (e) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  });

  function close() {
    markHelpSeen();
    onOpenChange(false);
  }

  if (!open) return null;

  const steps = ['help.step1', 'help.step2', 'help.step3'];

  return (
    <div
      className="fixed inset-0 z-[9998] flex items-center justify-center bg-ink/40 backdrop-blur-sm p-4"
      onClick={close}
    >
      <div
        className="bg-paper border border-hair shadow-2xl max-w-lg w-full max-h-full overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={t('help.title')}
      >
        {/* Header */}
        <div className="border-b border-hair px-6 py-4 flex justify-between items-start">
          <div>
            <div className="text-[10px] tracking-[0.2em] font-semibold text-red mb-1">
              {t('app.brand')}
            </div>
            <h2 className="text-xl font-serif text-charcoal leading-tight">
              {t('help.title')}
            </h2>
          </div>
          <button
            onClick={close}
            className="text-hint hover:text-charcoal text-2xl leading-none px-2"
            aria-label={t('event.close')}
          >
            ×
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-4 space-y-4">
          <p className="text-[13px] text-charcoal leading-relaxed">
            {t('help.intro')}
          </p>

          {/* What to do */}
          <ol className="space-y-2.5">
            {steps.map((key, i) => (
              <li key={key} className="flex gap-3 text-[13px] text-charcoal leading-relaxed">
                <span className="flex-none w-5 h-5 mt-0.5 flex items-center justify-center bg-red text-cream text-[10px] font-semibold">
                  {i + 1}
                </span>
                <span>{t(key)}</span>
              </li>
            ))}
          </ol>

          {/* Where T₀ comes from — the honest bit, worth stating up front */}
          <div className="border-t border-hair pt-3">
            <div className="text-[9px] tracking-wider font-semibold text-muted uppercase mb-2">
              {t('help.sourcesTitle')}
            </div>
            <ul className="space-y-1.5">
              {[
                ['#3B6D11', 'help.src.sensor'],
                ['#BA7517', 'help.src.manual'],
                ['#888780', 'help.src.estimated'],
              ].map(([color, key]) => (
                <li key={key} className="flex gap-2.5 items-start text-[12px] text-charcoal">
                  <span
                    className="flex-none w-2 h-2 mt-1.5 rounded-full"
                    style={{ backgroundColor: color }}
                  />
                  <span>{t(key)}</span>
                </li>
              ))}
            </ul>
          </div>

          <p className="text-[11px] text-hint italic leading-relaxed">
            {t('help.dataNote')}
          </p>
        </div>

        {/* Footer */}
        <div className="border-t border-hair px-6 py-3 flex justify-end">
          <button
            onClick={close}
            className="px-5 py-1.5 text-[11px] font-semibold tracking-wide border border-red bg-red text-cream hover:opacity-90"
          >
            {t('help.dismiss')}
          </button>
        </div>
      </div>
    </div>
  );
}
