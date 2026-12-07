import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { queryBuildings, polygonAreaM2 } from '../lib/overpass.js';
import { useI18n } from '../lib/i18n.jsx';

// Istanbul bounds
const ISTANBUL_BOUNDS = L.latLngBounds(
  [40.6, 27.5],
  [41.6, 30.0]
);

// Minimum zoom level for a building polygon
const MIN_BUILDING_ZOOM = 17;

export default function MapPicker({ selectedBuilding, markedEvent, onBuildingSelect }) {
  const { t } = useI18n();
  const mapRef = useRef(null);
  const mapInstance = useRef(null);
  const buildingLayerRef = useRef(null);
  const selectedLayerRef = useRef(null);
  const eventLayerRef = useRef(null);
  // Status is kept as an i18n key so it re-renders in the active language
  const [statusKey, setStatusKey] = useState('map.click');
  const [zoomTooLow, setZoomTooLow] = useState(false);

  // The map is built once, so keep a live reference to the translator
  const tRef = useRef(t);
  tRef.current = t;

  // Map setup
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

    // OpenStreetMap standard tiles, no API key required.
    // The `basemap-muted` class desaturates them so the map stays
    // consistent with the paper palette of the card.
    L.tileLayer(
      'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
      {
        attribution: '© OpenStreetMap contributors',
        className: 'basemap-muted',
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

  // Map click → Overpass query
  async function handleMapClick(e) {
    const map = mapInstance.current;
    if (!map || map.getZoom() < MIN_BUILDING_ZOOM) {
      setStatusKey('map.zoomIn');
      return;
    }

    setStatusKey('map.querying');

    try {
      const buildings = await queryBuildings(e.latlng.lat, e.latlng.lng, 40);

      if (buildings.length === 0) {
        // No building in OSM — still make the point selectable so the
        // user can type the floor count by hand
        onBuildingSelect(pointBuilding(e.latlng.lat, e.latlng.lng, tRef.current));
        setStatusKey('map.noBuilding');
        return;
      }

      // With several buildings, pick the nearest one (by centroid)
      const sorted = buildings.sort((a, b) => {
        const da = distance(a.centroid, [e.latlng.lat, e.latlng.lng]);
        const db = distance(b.centroid, [e.latlng.lat, e.latlng.lng]);
        return da - db;
      });

      const picked = sorted[0];
      picked.areaM2 = polygonAreaM2(picked.polygon);

      onBuildingSelect(picked);
      setStatusKey(null);
    } catch (err) {
      console.error(err);
      // Keep the point selectable even when Overpass is unreachable
      onBuildingSelect(pointBuilding(e.latlng.lat, e.latlng.lng, tRef.current));
      setStatusKey('map.overpassFail');
    }
  }

  // Mark the selected building on the map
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
      // The pilot building has no polygon, show a marker instead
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

  // Show the epicentre of the selected earthquake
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

    // Building → epicentre connector line
    L.polyline([selectedBuilding.centroid, epi], {
      color: markedEvent.node_color || '#D85A30',
      weight: 1,
      dashArray: '4 4',
      opacity: 0.7,
    }).addTo(group);

    // Epicentre point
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

    // Fit the view so both the building and the epicentre are visible
    try {
      map.fitBounds(L.latLngBounds([selectedBuilding.centroid, epi]).pad(0.3), {
        maxZoom: 13,
        animate: true,
      });
    } catch {
      /* ignore when out of bounds */
    }
  }, [markedEvent]);

  return (
    <div className="relative h-full w-full">
      <div ref={mapRef} className="h-full w-full" />

      {/* Status overlay */}
      <div className="absolute top-3 left-3 right-3 z-10 pointer-events-none">
        {(zoomTooLow || statusKey) && (
          <div className="inline-block bg-paper border border-hair px-3 py-1.5 text-xs text-charcoal shadow-sm">
            {zoomTooLow ? t('map.zoomIn') : t(statusKey)}
          </div>
        )}
      </div>

      {/* Info */}
      <div className="absolute bottom-3 left-3 z-10 bg-paper/95 border border-hair px-3 py-2 text-[10px] tracking-wide text-muted leading-relaxed pointer-events-none">
        <div className="font-semibold text-red mb-1">{t('map.infoTitle')}</div>
        {t('map.infoHint')}
      </div>
    </div>
  );
}

// Minimal building object built from the clicked point when OSM has none
function pointBuilding(lat, lon, t) {
  return {
    osmId: undefined,        // null = pilot/sensor, undefined = manual point
    centroid: [lat, lon],
    polygon: null,
    floors: null,
    height: null,
    buildingType: 'yes',
    name: t('map.pickedPoint'),
    address: null,
  };
}

function distance([a1, a2], [b1, b2]) {
  return Math.sqrt((a1 - b1) ** 2 + (a2 - b2) ** 2);
}
