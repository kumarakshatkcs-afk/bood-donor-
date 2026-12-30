import { motion } from 'motion/react';
import { Search, MapPin, Phone, Activity, Clock, Loader2, Navigation, LocateFixed, Droplets } from 'lucide-react';
import { useState, useEffect, useMemo, useCallback } from 'react';
import { useLocation } from '../lib/LocationProvider';
import { useFirebase } from '../lib/FirebaseProvider';
import {
  fetchNearbyHospitals,
  formatDistance,
  getDirectionsUrl,
  haversineDistanceKm,
  NearbyPlace,
} from '../lib/geo';

export default function HospitalSearch() {
  const { user } = useFirebase();
  const { coords, placeName, status: locStatus, error: locError, refreshLocation } = useLocation();
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'hospital' | 'blood_bank'>('all');
  const [osmPlaces, setOsmPlaces] = useState<NearbyPlace[]>([]);
  const [loadingOsm, setLoadingOsm] = useState(false);
  const [osmError, setOsmError] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);

  // Use live GPS first; if not yet granted, fall back to the signed-in user's real saved GPS location
  const activeCenter = useMemo(() => {
    if (coords) return { lat: coords.lat, lng: coords.lng, isSavedFallback: false };
    if (user?.location && typeof user.location.lat === 'number' && typeof user.location.lng === 'number') {
      return { lat: user.location.lat, lng: user.location.lng, isSavedFallback: true };
    }
    return null;
  }, [coords, user?.location]);

  const latBucket = activeCenter ? Math.round(activeCenter.lat * 100) : null;
  const lngBucket = activeCenter ? Math.round(activeCenter.lng * 100) : null;

  const loadFacilities = useCallback(async (lat: number, lng: number) => {
    setLoadingOsm(true);
    setOsmError(null);
    try {
      const results = await fetchNearbyHospitals({ lat, lng }, 10000);
      setOsmPlaces(results);
    } catch (err) {
      console.error('Nearby hospital search failed:', err);
      setOsmError(err instanceof Error ? err.message : 'Could not load nearby hospitals from OpenStreetMap right now.');
    } finally {
      setLoadingOsm(false);
    }
  }, []);

  useEffect(() => {
    if (!activeCenter || latBucket === null || lngBucket === null) return;
    void loadFacilities(activeCenter.lat, activeCenter.lng);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latBucket, lngBucket, retryToken, loadFacilities]);

  const combinedHospitals = useMemo(() => {
    return osmPlaces
      .map((p) => ({
        ...p,
        distanceKm: activeCenter
          ? haversineDistanceKm(activeCenter, { lat: p.lat, lng: p.lng })
          : p.distanceKm,
      }))
      .filter((h) => {
        if (filterType === 'blood_bank' && !h.isBloodBank) return false;
        if (filterType === 'hospital' && h.isBloodBank) return false;
        const q = searchQuery.trim().toLowerCase();
        if (!q) return true;
        return h.name.toLowerCase().includes(q) || h.address.toLowerCase().includes(q);
      })
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, 12);
  }, [osmPlaces, activeCenter, searchQuery, filterType]);

  return (
    <section id="hospitals" className="py-24 px-6 bg-white overflow-hidden">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-end gap-8 mb-16">
          <div className="max-w-2xl">
            <h2 className="text-sm font-bold text-red-600 uppercase tracking-widest mb-4">Live Nearby Facilities</h2>
            <h3 className="text-4xl lg:text-5xl font-bold text-gray-900 tracking-tight leading-tight">
              Real Hospitals &amp; <span className="text-red-600 italic">Blood Banks</span>.
            </h3>
            <p className="text-gray-500 mt-3 text-sm">
              {activeCenter
                ? `Showing real facilities within 10 km of ${
                    !activeCenter.isSavedFallback && placeName
                      ? placeName
                      : `${activeCenter.lat.toFixed(4)}, ${activeCenter.lng.toFixed(4)}${activeCenter.isSavedFallback ? ' (saved donor location)' : ''}`
                  } via OpenStreetMap.`
                : 'Enable your GPS sensor to discover real hospitals and blood banks near you.'}
            </p>
          </div>

          <div className="w-full lg:w-auto flex flex-col sm:flex-row gap-3">
            <div className="relative group">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 group-focus-within:text-red-600 transition-colors" />
              <input
                type="text"
                placeholder="Filter hospital or street..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full sm:w-64 pl-12 pr-4 py-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-4 focus:ring-red-100 focus:border-red-400 transition-all text-sm font-medium"
              />
            </div>
            <div className="flex gap-2">
              {([
                ['all', 'All'],
                ['hospital', 'Hospitals'],
                ['blood_bank', 'Blood Banks'],
              ] as const).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setFilterType(value)}
                  className={`px-4 py-3 rounded-xl text-sm font-bold transition-all border shrink-0 ${
                    filterType === value
                      ? 'bg-red-600 text-white border-red-600 shadow-lg shadow-red-100'
                      : 'bg-white text-gray-600 border-gray-200 hover:border-red-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {!activeCenter ? (
          <div className="bg-gray-50 rounded-[2.5rem] p-12 border border-gray-100 text-center">
            <LocateFixed className="w-12 h-12 text-red-500 mx-auto mb-4" />
            <h4 className="text-xl font-bold text-gray-900 mb-2">
              {locStatus === 'locating' ? 'Sensing your GPS location...' : 'Location Access Needed'}
            </h4>
            <p className="text-gray-500 text-sm max-w-md mx-auto mb-6">
              {locError || 'Allow location access so we can fetch real nearby hospitals and blood banks from OpenStreetMap.'}
            </p>
            <button
              type="button"
              onClick={refreshLocation}
              className="px-6 py-3 bg-gray-900 text-white rounded-xl font-bold text-sm hover:bg-red-600 transition-colors"
            >
              Auto-Sense My Location
            </button>
          </div>
        ) : loadingOsm && combinedHospitals.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3 text-gray-500">
            <Loader2 className="w-10 h-10 text-red-600 animate-spin" />
            <p className="text-sm font-medium">Searching real hospitals within 10 km...</p>
          </div>
        ) : osmError && combinedHospitals.length === 0 ? (
          <div className="bg-red-50 border border-red-100 rounded-3xl p-8 text-red-700 text-sm font-medium text-center space-y-4">
            <p>{osmError}</p>
            <button
              type="button"
              onClick={() => setRetryToken((t) => t + 1)}
              className="px-5 py-2.5 bg-red-600 text-white rounded-xl font-bold text-xs hover:bg-red-700 transition-colors"
            >
              Retry Lookup
            </button>
          </div>
        ) : combinedHospitals.length === 0 ? (
          <div className="bg-gray-50 rounded-[2.5rem] p-12 border border-gray-100 text-center text-gray-500 text-sm">
            No facilities found matching your filter within 10 km.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {combinedHospitals.map((hospital, idx) => (
              <motion.div
                key={hospital.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(idx * 0.05, 0.3) }}
                viewport={{ once: true }}
                className="group p-8 rounded-[2.5rem] bg-gray-50/50 border border-transparent hover:border-red-100 hover:bg-white hover:shadow-2xl hover:shadow-red-50 transition-all relative overflow-hidden"
              >
                <div className="flex justify-between items-start mb-6 gap-2">
                  <div className="w-14 h-14 bg-white rounded-2xl flex items-center justify-center shadow-sm group-hover:scale-110 transition-transform shrink-0">
                    {hospital.isBloodBank ? (
                      <Droplets className="text-red-600 w-7 h-7" />
                    ) : (
                      <Activity className="text-emerald-600 w-7 h-7" />
                    )}
                  </div>
                  <div className={`px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest border ${hospital.isBloodBank ? 'text-red-600 bg-red-50 border-red-100' : 'text-emerald-700 bg-emerald-50 border-emerald-100'}`}>
                    {hospital.isBloodBank ? 'Blood Bank' : 'Hospital'}
                  </div>
                </div>

                <h4 className="text-lg font-bold text-gray-900 mb-3 group-hover:text-red-600 transition-colors tracking-tight">
                  {hospital.name}
                </h4>

                <div className="space-y-3 mb-8">
                  <div className="flex items-start gap-3 text-sm text-gray-500 font-medium">
                    <MapPin className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                    <span>
                      {hospital.address}
                      {activeCenter && (
                        <> · <span className="text-red-600 font-bold">{formatDistance(hospital.distanceKm)}</span></>
                      )}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-sm text-gray-500 font-medium font-mono">
                    <Phone className="w-4 h-4 text-red-400 shrink-0" />
                    {hospital.phone !== 'Not listed' ? (
                      <a href={`tel:${hospital.phone}`} className="hover:text-red-600 underline-offset-2 hover:underline">
                        {hospital.phone}
                      </a>
                    ) : (
                      <span className="font-sans text-xs text-gray-400">Phone not listed on OSM</span>
                    )}
                  </div>
                  <div className="flex items-center gap-3 text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                    <Clock className="w-4 h-4" />
                    {hospital.isOpen247 ? '24/7 / Emergency' : 'Verify Hours'} · OpenStreetMap
                  </div>
                </div>

                <a
                  href={getDirectionsUrl(hospital.lat, hospital.lng)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full bg-gray-900 text-white py-4 rounded-2xl font-bold flex items-center justify-center gap-2 hover:bg-red-600 transition-all active:scale-95"
                >
                  Get Directions <Navigation className="w-4 h-4" />
                </a>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
