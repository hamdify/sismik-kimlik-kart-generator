import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { queryBuildings, polygonAreaM2 } from '../lib/overpass.js';

// İstanbul sınırları
const ISTANBUL_BOUNDS = L.latLngBounds(
  [40.6, 27.5],
  [41.6, 30.0]
);

// Minimum zoom seviyesi — bina poligonu için
const MIN_BUILDING_ZOOM = 17;

export default function MapPicker({ selectedBuilding, markedEvent, onBuildingSelect }) {
  const mapRef = useRef(null);
  const mapInstance = useRef(null);
  const buildingLayerRef = useRef(null);
  const selectedLayerRef = useRef(null);
  const eventLayerRef = useRef(null);
  const [status, setStatus] = useState('Bir binaya tıkla');
  const [zoomTooLow, setZoomTooLow] = useState(false);

  // Harita kurulumu
  useEffect(() => {
    if (mapInstance.current) return;

    const map = L.map(mapRef.current, {
      center: selectedBuilding.centroid,
      zoom: 17,
      minZoom: 11,
      maxZoom: 19,
      maxBounds: ISTANBUL_BOUNDS,
      maxBoundsViscosity: 0.85,
      zoomControl: true,
    });

    // CartoDB Positron — kart paletiyle tutarlı, sade
    L.tileLayer(
      'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
      {
        attribution: '© OpenStreetMap · © CARTO',
        subdomains: 'abcd',
        maxZoom: 19,
      }
    ).addTo(map);

    mapInstance.current = map;

    const handleZoom = () => setZoomTooLow(map.getZoom() < MIN_BUILDING_ZOOM);
    map.on('zoomend', handleZoom);
    handleZoom();

    map.on('click', handleMapClick);

    return () => {
      map.off('click', handleMapClick);
      map.remove();
      mapInstance.current = null;
    };
  }, []);

  // Harita tıklama → Overpass sorgu
  async function handleMapClick(e) {
    const map = mapInstance.current;
    if (!map || map.getZoom() < MIN_BUILDING_ZOOM) {
      setStatus('Bina seçmek için yakınlaştır (zoom ≥ 17)');
      return;
    }

    setStatus('Yapılar sorgulanıyor...');

    try {
      const buildings = await queryBuildings(e.latlng.lat, e.latlng.lng, 40);

      if (buildings.length === 0) {
        // OSM'de bina yok — yine de noktayı seçilebilir kıl, kullanıcı katı elle girsin
        onBuildingSelect(pointBuilding(e.latlng.lat, e.latlng.lng));
        setStatus('OSM bina bulamadı — kat sayısını elle girebilirsin');
        return;
      }

      // Birden fazla bina varsa en yakını seç (centroid'e göre)
      const sorted = buildings.sort((a, b) => {
        const da = distance(a.centroid, [e.latlng.lat, e.latlng.lng]);
        const db = distance(b.centroid, [e.latlng.lat, e.latlng.lng]);
        return da - db;
      });

      const picked = sorted[0];
      picked.areaM2 = polygonAreaM2(picked.polygon);

      onBuildingSelect(picked);
      setStatus('');
    } catch (err) {
      console.error(err);
      // Overpass erişilemese de noktayı seçilebilir kıl
      onBuildingSelect(pointBuilding(e.latlng.lat, e.latlng.lng));
      setStatus('Overpass erişilemedi — kat sayısını elle girebilirsin');
    }
  }

  // Seçilen binayı haritada işaretle
  useEffect(() => {
    const map = mapInstance.current;
    if (!map) return;

    if (selectedLayerRef.current) {
      map.removeLayer(selectedLayerRef.current);
    }

    if (selectedBuilding.polygon) {
      const layer = L.polygon(selectedBuilding.polygon, {
        color: '#791F1F',
        weight: 2.5,
        fillColor: '#A32D2D',
        fillOpacity: 0.55,
      }).addTo(map);
      selectedLayerRef.current = layer;
    } else {
      // Pilot bina poligon yoksa marker ile göster
      const marker = L.circleMarker(selectedBuilding.centroid, {
        radius: 8,
        color: '#791F1F',
        weight: 2.5,
        fillColor: '#A32D2D',
        fillOpacity: 0.7,
      }).addTo(map);
      selectedLayerRef.current = marker;
    }
  }, [selectedBuilding]);

  // Seçilen depremin episantrını haritada göster
  useEffect(() => {
    const map = mapInstance.current;
    if (!map) return;

    if (eventLayerRef.current) {
      map.removeLayer(eventLayerRef.current);
      eventLayerRef.current = null;
    }
    if (!markedEvent) return;

    const epi = [markedEvent.enlem, markedEvent.boylam];
    const group = L.layerGroup();

    // Bina → episantr bağlantı çizgisi
    L.polyline([selectedBuilding.centroid, epi], {
      color: markedEvent.node_color || '#D85A30',
      weight: 1,
      dashArray: '4 4',
      opacity: 0.7,
    }).addTo(group);

    // Episantr noktası
    const marker = L.circleMarker(epi, {
      radius: 6,
      color: '#3A2D1A',
      weight: 1.5,
      fillColor: markedEvent.node_color || '#D85A30',
      fillOpacity: 0.9,
    }).addTo(group);

    marker.bindTooltip(
      `M${markedEvent.buyukluk?.toFixed(1) ?? '?'} · ${epi[0].toFixed(3)}°N ${epi[1].toFixed(3)}°E`,
      { permanent: true, direction: 'top', className: 'epi-tooltip', offset: [0, -6] }
    );

    group.addTo(map);
    eventLayerRef.current = group;

    // Bina + episantr ikisini de kapsayacak şekilde görünümü ayarla
    try {
      map.fitBounds(L.latLngBounds([selectedBuilding.centroid, epi]).pad(0.3), {
        maxZoom: 13,
        animate: true,
      });
    } catch {
      /* sınır dışıysa yoksay */
    }
  }, [markedEvent]);

  return (
    <div className="relative h-full w-full">
      <div ref={mapRef} className="h-full w-full" />

      {/* Status overlay */}
      <div className="absolute top-3 left-3 right-3 z-10 pointer-events-none">
        {(zoomTooLow || status) && (
          <div className="inline-block bg-paper border border-hair px-3 py-1.5 text-xs text-charcoal shadow-sm">
            {zoomTooLow ? 'Bina seçmek için yakınlaştır (zoom ≥ 17)' : status}
          </div>
        )}
      </div>

      {/* Bilgi */}
      <div className="absolute bottom-3 left-3 z-10 bg-paper/95 border border-hair px-3 py-2 text-[10px] tracking-wide text-muted leading-relaxed pointer-events-none">
        <div className="font-semibold text-red mb-1">İSTANBUL · OSM</div>
        Bir binaya tıkla · kat & yükseklik OSM'den çekilir
      </div>
    </div>
  );
}

// OSM binası bulunamadığında tıklanan noktadan minimal bina objesi üret
function pointBuilding(lat, lon) {
  return {
    osmId: undefined,        // null = pilot/sensör, undefined = manuel nokta
    centroid: [lat, lon],
    polygon: null,
    floors: null,
    height: null,
    buildingType: 'yes',
    name: 'Seçilen konum',
    address: null,
  };
}

function distance([a1, a2], [b1, b2]) {
  return Math.sqrt((a1 - b1) ** 2 + (a2 - b2) ** 2);
}
