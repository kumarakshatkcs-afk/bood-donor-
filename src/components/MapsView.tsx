import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Compass, LocateFixed, Radio, RefreshCw } from 'lucide-react';
import { useFirebase } from '../lib/FirebaseProvider';
import { useLocation } from '../lib/LocationProvider';
import {
  fetchNearbyHospitals,
  formatDistance,
  getCompassCardinal,
  getDirectionsUrl,
  haversineDistanceKm,
  NearbyPlace,
} from '../lib/geo';

interface MapDonor {
  uid: string;
  name: string;
  bloodGroup: string;
  lat: number;
  lng: number;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export default function MapsView() {
  const { dataVersion } = useFirebase();
  const {
    coords,
    placeName,
    status,
    error,
    isTracking,
    compassHeading,
    compassActive,
    refreshLocation,
    toggleTracking,
    enableCompass,
  } = useLocation();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const userLayerRef = useRef<L.LayerGroup | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const hasCenteredRef = useRef(false);

  const [hospitals, setHospitals] = useState<NearbyPlace[]>([]);
  const [donors, setDonors] = useState<MapDonor[]>([]);
  const [loadingPlaces, setLoadingPlaces] = useState(false);

  const latBucket = coords ? Math.round(coords.lat * 100) : null;
  const lngBucket = coords ? Math.round(coords.lng * 100) : null;

  // Initialize Leaflet map once and keep dimensions synced in Safari
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [21.1938, 81.3509],
      zoom: 5,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    userLayerRef.current = L.layerGroup().addTo(map);
    markersLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const timer = window.setTimeout(() => map.invalidateSize(), 200);
    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => map.invalidateSize())
        : null;
    observer?.observe(el);

    return () => {
      window.clearTimeout(timer);
      observer?.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Update user GPS marker + accuracy circle + auto-center on first fix
  useEffect(() => {
    const map = mapRef.current;
    const layer = userLayerRef.current;
    if (!map || !layer || !coords) return;

    layer.clearLayers();

    L.circle([coords.lat, coords.lng], {
      radius: Math.max(coords.accuracy, 20),
      color: '#2563eb',
      fillColor: '#3b82f6',
      fillOpacity: 0.14,
      weight: 1.5,
    }).addTo(layer);

    L.circleMarker([coords.lat, coords.lng], {
      radius: 9,
      color: '#ffffff',
      weight: 3,
      fillColor: '#2563eb',
      fillOpacity: 1,
    })
      .bindPopup(
        `<strong>You (Live GPS)</strong><br/>${escapeHtml(placeName || '')}<br/>${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)} (±${Math.round(coords.accuracy)}m)`
      )
      .addTo(layer);

    if (!hasCenteredRef.current) {
      map.setView([coords.lat, coords.lng], 13, { animate: true });
      hasCenteredRef.current = true;
    }
  }, [coords, placeName]);

  // Fetch real nearby hospitals from OpenStreetMap Overpass around live GPS
  useEffect(() => {
    if (!coords || latBucket === null || lngBucket === null) return;
    let cancelled = false;
    setLoadingPlaces(true);
    fetchNearbyHospitals({ lat: coords.lat, lng: coords.lng }, 10000)
      .then((results) => {
        if (!cancelled) setHospitals(results);
      })
      .catch((err) => {
        console.error('Map hospital fetch error:', err);
      })
      .finally(() => {
        if (!cancelled) setLoadingPlaces(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latBucket, lngBucket]);

  // Fetch real registered donors from backend API
  useEffect(() => {
    let cancelled = false;
    fetch('/api/donors', { credentials: 'same-origin' })
      .then((res) => (res.ok ? res.json() : { donors: [] }))
      .then((data) => {
        if (cancelled) return;
        const list: MapDonor[] = [];
        for (const d of Array.isArray(data?.donors) ? data.donors : []) {
          if (d?.location && typeof d.location.lat === 'number' && typeof d.location.lng === 'number') {
            list.push({
              uid: d.uid,
              name: d.name || 'Donor',
              bloodGroup: d.bloodGroup || '?',
              lat: d.location.lat,
              lng: d.location.lng,
            });
          }
        }
        setDonors(list);
      })
      .catch((err) => {
        console.error('Map donor fetch error:', err);
      });

    return () => {
      cancelled = true;
    };
  }, [dataVersion]);

  // Render real hospital & donor markers on map
  useEffect(() => {
    const layer = markersLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    for (const h of hospitals) {
      const color = h.isBloodBank ? '#dc2626' : '#059669';
      const icon = L.divIcon({
        className: 'custom-map-pin',
        html: `<div style="background:${color};color:#fff;width:28px;height:28px;border-radius:9999px;border:2px solid #fff;box-shadow:0 4px 10px rgba(0,0,0,0.25);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:13px;">${h.isBloodBank ? 'B' : 'H'}</div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });
      const distLabel = coords ? `${formatDistance(haversineDistanceKm(coords, { lat: h.lat, lng: h.lng }))} away` : '';
      L.marker([h.lat, h.lng], { icon })
        .bindPopup(
          `<div style="min-width:170px"><strong>${escapeHtml(h.name)}</strong><br/><span style="color:#6b7280;font-size:12px">${h.isBloodBank ? 'Blood Bank' : 'Hospital'} ${distLabel ? '· ' + escapeHtml(distLabel) : ''}</span><br/><a href="${getDirectionsUrl(h.lat, h.lng)}" target="_blank" rel="noopener noreferrer" style="color:#dc2626;font-weight:700;font-size:12px">Open Directions →</a></div>`
        )
        .addTo(layer);
    }

    for (const d of donors) {
      const safeGroup = escapeHtml(d.bloodGroup);
      const icon = L.divIcon({
        className: 'custom-donor-pin',
        html: `<div style="background:#b91c1c;color:#fff;padding:2px 6px;border-radius:9999px;border:2px solid #fff;box-shadow:0 4px 10px rgba(0,0,0,0.3);font-weight:900;font-size:11px;white-space:nowrap;">${safeGroup}</div>`,
        iconSize: [34, 24],
        iconAnchor: [17, 12],
      });
      const distLabel = coords ? `${formatDistance(haversineDistanceKm(coords, { lat: d.lat, lng: d.lng }))} away` : '';
      L.marker([d.lat, d.lng], { icon })
        .bindPopup(
          `<div style="min-width:150px"><strong>${escapeHtml(d.name)}</strong><br/><span style="color:#dc2626;font-weight:700">${safeGroup} Donor</span> ${distLabel ? '· ' + escapeHtml(distLabel) : ''}<br/><a href="${getDirectionsUrl(d.lat, d.lng)}" target="_blank" rel="noopener noreferrer" style="color:#2563eb;font-weight:700;font-size:12px">Directions →</a></div>`
        )
        .addTo(layer);
    }
  }, [hospitals, donors, coords]);

  const handleRecenter = () => {
    if (coords && mapRef.current) {
      mapRef.current.setView([coords.lat, coords.lng], 14, { animate: true });
    } else {
      refreshLocation();
    }
  };

  return (
    <section id="live-map" className="py-24 px-6 bg-white overflow-hidden">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 mb-10">
          <div>
            <h2 className="text-sm font-bold text-red-600 uppercase tracking-widest mb-3">Live Sensor Map</h2>
            <h3 className="text-4xl font-bold text-gray-900 tracking-tight">
              Real-time <span className="text-red-600 italic">OpenStreetMap</span> Discovery.
            </h3>
            <p className="text-gray-500 mt-2 text-sm">
              Auto-senses your GPS and plots real nearby hospitals, blood banks, and registered donors.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleRecenter}
              className="px-4 py-2.5 rounded-xl bg-gray-900 text-white text-xs font-bold flex items-center gap-2 hover:bg-red-600 transition-colors"
            >
              <LocateFixed className="w-4 h-4" /> My GPS
            </button>
            <button
              type="button"
              onClick={toggleTracking}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 border transition-colors ${
                isTracking
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-white text-gray-600 border-gray-200'
              }`}
            >
              <Radio className={`w-4 h-4 ${isTracking ? 'animate-pulse' : ''}`} />
              {isTracking ? 'Live Tracking On' : 'Live Tracking Off'}
            </button>
            <button
              type="button"
              onClick={() => {
                void enableCompass();
              }}
              className="px-4 py-2.5 rounded-xl bg-white text-gray-700 border border-gray-200 text-xs font-bold flex items-center gap-2 hover:border-red-200 transition-colors"
            >
              <Compass className="w-4 h-4" />
              {compassActive && compassHeading !== null
                ? `${Math.round(compassHeading)}° ${getCompassCardinal(compassHeading)}`
                : 'Compass'}
            </button>
          </div>
        </div>

        <div className="h-[560px] w-full rounded-[2.5rem] overflow-hidden shadow-2xl shadow-red-100 border-4 border-white bg-gray-100 relative z-0">
          <div ref={containerRef} className="w-full h-full" />

          <div className="absolute bottom-5 left-5 z-[400] bg-white/95 backdrop-blur-md p-5 rounded-2xl shadow-xl border border-gray-100 max-w-xs space-y-2.5">
            <div className="flex items-center justify-between gap-4">
              <span className="text-[10px] font-black uppercase tracking-widest text-gray-400">Live Telemetry</span>
              {loadingPlaces && <RefreshCw className="w-3.5 h-3.5 text-red-600 animate-spin" />}
            </div>

            {coords ? (
              <>
                <p className="text-sm font-bold text-gray-900 leading-snug">{placeName || 'Active GPS Fix'}</p>
                <p className="font-mono text-[11px] text-gray-500">
                  {coords.lat.toFixed(5)}°, {coords.lng.toFixed(5)}° · ±{Math.round(coords.accuracy)}m
                </p>
                <div className="flex flex-wrap gap-2 pt-1 text-[10px] font-bold">
                  <span className="px-2 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-100">
                    {hospitals.filter((h) => !h.isBloodBank).length} Hospitals
                  </span>
                  <span className="px-2 py-1 rounded-full bg-red-50 text-red-700 border border-red-100">
                    {hospitals.filter((h) => h.isBloodBank).length} Blood Banks
                  </span>
                  <span className="px-2 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-100">
                    {donors.length} Live Donors
                  </span>
                </div>
              </>
            ) : (
              <div className="space-y-2">
                <p className="text-xs font-medium text-amber-700">
                  {error || (status === 'locating' ? 'Acquiring real GPS coordinates...' : 'Enable location permission to auto-center map.')}
                </p>
                <button
                  type="button"
                  onClick={refreshLocation}
                  className="text-xs font-bold text-red-600 hover:underline"
                >
                  Retry Location Sensor →
                </button>
              </div>
            )}

            <div className="flex items-center gap-3 pt-1 border-t border-gray-100 text-[10px] font-semibold text-gray-500">
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-blue-600 inline-block" /> You</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block" /> Hospital</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-red-600 inline-block" /> Blood/Donor</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
