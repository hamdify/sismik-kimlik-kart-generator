import { useState, useEffect } from 'react';
import MapPicker from './components/MapPicker.jsx';
import BuildingPanel from './components/BuildingPanel.jsx';
import SensorPanel from './components/SensorPanel.jsx';
import Card from './components/Card.jsx';
import PrintSheet from './components/PrintSheet.jsx';
import EventOverlay from './components/EventOverlay.jsx';
import HelpOverlay from './components/HelpOverlay.jsx';
import { loadSeismicData } from './lib/seismicData.js';
import { loadVs30, lookupVs30 } from './lib/vs30Lookup.js';
import { resolveT0 } from './lib/t0Resolver.js';
import { prepareEvents } from './lib/encoding.js';
import { useI18n, LANGS } from './lib/i18n.jsx';

// T₀ the pilot building ships with. This is an assumed value, not a
// measurement: it is plausible for a 12-storey concrete frame, but no
// sensor reading and no formula produced it. The resolver reports it
// as "assumed" so the card never presents it as measured.
const ASSUMED_PILOT_T0 = 0.72;

// Exhibition default — pilot building B-0421 Kadıköy
const PILOT_BUILDING = {
  osmId: null,
  centroid: [40.9818, 29.0288],
  polygon: null,
  floors: 12,
  height: 36,
  buildingType: 'residential',
  name: 'B-0421 Kadıköy',
  address: 'Kadıköy',
};

export default function App() {
  const { t, lang, setLang } = useI18n();
  const [allEvents, setAllEvents] = useState(null);
  const [vs30Data, setVs30Data] = useState(null);
  const [selectedBuilding, setSelectedBuilding] = useState(PILOT_BUILDING);
  const [manualT0, setManualT0] = useState(null);
  const [measuredT0, setMeasuredT0] = useState(null);  // measured through the UI
  const [sensorResult, setSensorResult] = useState(null);  // vibration chart for the PDF
  const [manualFloors, setManualFloors] = useState(null);
  const [buildingName, setBuildingName] = useState(PILOT_BUILDING.name);
  const [buildingNo, setBuildingNo] = useState('B-0421');
  const [system, setSystem] = useState('concrete');
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [markedEvent, setMarkedEvent] = useState(null);  // persistent epicentre marker
  const [loading, setLoading] = useState(true);
  const [helpOpen, setHelpOpen] = useState(false);

  // First load: earthquake catalogue + Vs30 grid
  useEffect(() => {
    Promise.all([loadSeismicData(), loadVs30()])
      .then(([events, vs30]) => {
        setAllEvents(events);
        setVs30Data(vs30);
        setLoading(false);
      })
      .catch((err) => {
        console.error(err);
        setLoading(false);
      });
  }, []);

  // Derived from the selected building
  const [lat, lon] = selectedBuilding.centroid;
  const vs30 = vs30Data ? lookupVs30(lat, lon, vs30Data) : null;

  // Effective floor count — manual entry overrides OSM
  const effectiveFloors = manualFloors ?? selectedBuilding.floors;

  // Enriched building object for the card / PDF
  const cardBuilding = {
    ...selectedBuilding,
    name: buildingName || selectedBuilding.name || t('print.unnamed'),
    buildingNo,
    floors: effectiveFloors,
  };

  const t0Resolved = resolveT0({
    measuredT0,  // sensor measurement taken in the UI — highest priority
    manualT0,    // typed by the user, overrides the assumed value
    assumedT0: selectedBuilding.osmId === null ? ASSUMED_PILOT_T0 : null,  // pilot only
    osmFloors: effectiveFloors,
    osmHeight: selectedBuilding.height,
    system,
  });

  // Prepare events for the card
  const events = allEvents && vs30 && t0Resolved
    ? prepareEvents(allEvents, { lat, lon, t0_seconds: t0Resolved.value }, vs30)
    : [];

  const canPrint = !loading && vs30 && t0Resolved;

  return (
    <>
    <div className="screen-root h-screen w-screen flex flex-col bg-paper">
      {/* Header bar */}
      <header className="flex items-center justify-between px-6 py-3 border-b border-hair bg-paper z-20">
        <div>
          <div className="text-[10px] tracking-[0.2em] font-semibold text-red">
            {t('app.brand')}
          </div>
          <h1 className="text-xl font-serif text-charcoal">
            {t('app.title')}
          </h1>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-[11px] text-muted italic">
            {t('app.phase')}
          </div>

          <button
            onClick={() => setHelpOpen(true)}
            className="w-6 h-6 flex items-center justify-center text-[11px] font-semibold border border-hair bg-white text-muted hover:text-charcoal hover:border-red"
            aria-label={t('help.openAria')}
            title={t('help.openAria')}
          >
            ?
          </button>

          {/* Language switch */}
          <div
            className="flex border border-hair"
            role="group"
            aria-label={t('app.lang.aria')}
          >
            {LANGS.map((code) => (
              <button
                key={code}
                onClick={() => setLang(code)}
                aria-pressed={lang === code}
                className={`px-2 py-1 text-[10px] font-semibold tracking-wider uppercase ${
                  lang === code
                    ? 'bg-red text-cream'
                    : 'bg-white text-muted hover:text-charcoal'
                }`}
              >
                {code}
              </button>
            ))}
          </div>

          <button
            onClick={() => window.print()}
            disabled={!canPrint}
            className="px-4 py-1.5 text-[11px] font-semibold tracking-wide border border-red bg-red text-cream hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {t('app.print')}
          </button>
        </div>
      </header>

      {/* Main content: map + panel + card */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left — map */}
        <div className="w-1/2 relative border-r border-hair">
          <MapPicker
            selectedBuilding={selectedBuilding}
            markedEvent={markedEvent}
            onBuildingSelect={(b) => {
              setSelectedBuilding(b);
              setManualT0(null);
              setMeasuredT0(null);
              setSensorResult(null);
              setManualFloors(null);
              setBuildingName(b.name || '');
              setBuildingNo('');
              setSelectedEvent(null);
              setMarkedEvent(null);
            }}
          />
        </div>

        {/* Right — panel + card */}
        <div className="w-1/2 flex flex-col overflow-y-auto">
          <BuildingPanel
            building={selectedBuilding}
            vs30={vs30}
            t0Resolved={t0Resolved}
            effectiveFloors={effectiveFloors}
            manualFloors={manualFloors}
            onManualFloorsChange={setManualFloors}
            manualT0={manualT0}
            onManualT0Change={setManualT0}
            system={system}
            onSystemChange={setSystem}
            buildingName={buildingName}
            onBuildingNameChange={setBuildingName}
            buildingNo={buildingNo}
            onBuildingNoChange={setBuildingNo}
          />

          <SensorPanel
            measuredT0={measuredT0}
            onMeasuredT0={setMeasuredT0}
            onClear={() => { setMeasuredT0(null); setSensorResult(null); }}
            onResult={setSensorResult}
          />

          {loading ? (
            <div className="flex-1 flex items-center justify-center text-muted">
              {t('app.loading')}
            </div>
          ) : t0Resolved && vs30 ? (
            <Card
              building={{ ...cardBuilding, t0: t0Resolved.value }}
              vs30={vs30}
              events={events}
              onEventClick={(ev) => { setSelectedEvent(ev); setMarkedEvent(ev); }}
            />
          ) : (
            <div className="flex-1 flex items-center justify-center text-muted text-sm p-6 text-center">
              {t('app.empty')}
            </div>
          )}
        </div>
      </div>

      {/* First-visit guide, reopened from the header */}
      <HelpOverlay open={helpOpen} onOpenChange={setHelpOpen} />

      {/* Earthquake node click overlay */}
      {selectedEvent && (
        <EventOverlay
          event={selectedEvent}
          building={selectedBuilding}
          onClose={() => setSelectedEvent(null)}
        />
      )}
    </div>

    {/* Print / PDF sheet — only visible when printing */}
    {canPrint && (
      <PrintSheet
        building={{ ...cardBuilding, t0: t0Resolved.value }}
        vs30={vs30}
        events={events}
        sensorResult={sensorResult}
        system={system}
        t0Resolved={t0Resolved}
      />
    )}
    </>
  );
}
