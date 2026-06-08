import { useState, useEffect } from 'react';
import MapPicker from './components/MapPicker.jsx';
import BuildingPanel from './components/BuildingPanel.jsx';
import SensorPanel from './components/SensorPanel.jsx';
import Card from './components/Card.jsx';
import PrintSheet from './components/PrintSheet.jsx';
import EventOverlay from './components/EventOverlay.jsx';
import { loadSeismicData } from './lib/seismicData.js';
import { loadVs30, lookupVs30 } from './lib/vs30Lookup.js';
import { resolveT0 } from './lib/t0Resolver.js';
import { prepareEvents } from './lib/encoding.js';

// Sergi default — pilot bina B-0421 Kadıköy
const PILOT_BUILDING = {
  osmId: null,
  centroid: [40.9818, 29.0288],
  polygon: null,
  floors: 12,
  height: 36,
  buildingType: 'residential',
  name: 'B-0421 Kadıköy konut',
  address: 'Kadıköy',
};

export default function App() {
  const [allEvents, setAllEvents] = useState(null);
  const [vs30Data, setVs30Data] = useState(null);
  const [selectedBuilding, setSelectedBuilding] = useState(PILOT_BUILDING);
  const [sensorT0, setSensorT0] = useState(0.72);  // Pilot için sabit
  const [manualT0, setManualT0] = useState(null);
  const [measuredT0, setMeasuredT0] = useState(null);  // arayüz sensör ölçümü
  const [sensorResult, setSensorResult] = useState(null);  // PDF için titreşim grafiği
  const [manualFloors, setManualFloors] = useState(null);
  const [buildingName, setBuildingName] = useState(PILOT_BUILDING.name);
  const [buildingNo, setBuildingNo] = useState('B-0421');
  const [system, setSystem] = useState('concrete');
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [markedEvent, setMarkedEvent] = useState(null);  // haritada kalıcı episantr işareti
  const [loading, setLoading] = useState(true);

  // İlk yükleme: deprem verisi + Vs30 grid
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

  // Seçilen binadan türeyenler
  const [lat, lon] = selectedBuilding.centroid;
  const vs30 = vs30Data ? lookupVs30(lat, lon, vs30Data) : null;

  // Etkin kat sayısı — manuel giriş OSM verisini geçersiz kılar
  const effectiveFloors = manualFloors ?? selectedBuilding.floors;

  // Kart/PDF için zenginleştirilmiş bina objesi
  const cardBuilding = {
    ...selectedBuilding,
    name: buildingName || selectedBuilding.name || 'İsimsiz yapı',
    buildingNo,
    floors: effectiveFloors,
  };

  const t0Resolved = resolveT0({
    measuredT0,  // arayüzden CSV/canlı ölçüm — en yüksek öncelik
    sensorT0: selectedBuilding.osmId === null ? sensorT0 : null,  // Sadece pilot için sensör
    manualT0,
    osmFloors: effectiveFloors,
    osmHeight: selectedBuilding.height,
    system,
  });

  // Kart için olayları hazırla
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
            SİSMİK KİMLİK · İSTANBUL
          </div>
          <h1 className="text-xl font-serif text-charcoal">
            Bina bazlı sismik analiz
          </h1>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-[11px] text-muted italic">
            Faz 2 · OSM bina seçimi + canlı kart üretimi
          </div>
          <button
            onClick={() => window.print()}
            disabled={!canPrint}
            className="px-4 py-1.5 text-[11px] font-semibold tracking-wide border border-red bg-red text-cream hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            PDF / Yazdır
          </button>
        </div>
      </header>

      {/* Ana içerik: harita + panel + kart */}
      <div className="flex-1 flex overflow-hidden">
        {/* Sol — harita */}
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

        {/* Sağ — panel + kart */}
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
              Yükleniyor...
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
              Bir bina seç ve gerekli bilgileri doldurarak kartını üret.
            </div>
          )}
        </div>
      </div>

      {/* Deprem nodu tıklama overlay'i */}
      {selectedEvent && (
        <EventOverlay
          event={selectedEvent}
          building={selectedBuilding}
          onClose={() => setSelectedEvent(null)}
        />
      )}
    </div>

    {/* Yazdırma/PDF sayfası — sadece print'te görünür */}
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
