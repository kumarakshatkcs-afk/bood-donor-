import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Compass,
  Droplets,
  Loader2,
  LocateFixed,
  Navigation,
  RefreshCw,
  UserCheck,
  Users,
} from 'lucide-react';
import { useFirebase } from '../lib/FirebaseProvider';
import { useLocation } from '../lib/LocationProvider';
import {
  BLOOD_GROUPS,
  BloodGroup,
  COMPATIBLE_DONORS,
  encodeGeohash,
  formatDistance,
  getBearingDegrees,
  getCompassCardinal,
  getDirectionsUrl,
  haversineDistanceKm,
} from '../lib/geo';

interface DonorRecord {
  uid: string;
  name: string;
  email: string | null;
  bloodGroup: BloodGroup;
  isDonor: boolean;
  location: {
    lat: number;
    lng: number;
    geohash?: string;
  } | null;
  lastDonationDate: string | null;
}

interface FindDonorProps {
  selectedBloodGroup: string;
  onBloodGroupChange: (group: string) => void;
  onOpenLogin: () => void;
}

const RADII_KM = [2, 5, 10, 25, 50];

export default function FindDonor({
  selectedBloodGroup,
  onBloodGroupChange,
  onOpenLogin,
}: FindDonorProps) {
  const { user, dataVersion, bumpDataVersion, refreshUser } = useFirebase();
  const {
    coords,
    placeName,
    status,
    error: locationError,
    refreshLocation,
    compassHeading,
    enableCompass,
    compassActive,
  } = useLocation();

  const [radiusKm, setRadiusKm] = useState<number>(25);
  const [includeCompatible, setIncludeCompatible] = useState<boolean>(true);
  const [donors, setDonors] = useState<DonorRecord[]>([]);
  const [loadingDonors, setLoadingDonors] = useState<boolean>(false);
  const [donorError, setDonorError] = useState<string | null>(null);
  const [sharingLocation, setSharingLocation] = useState<boolean>(false);
  const [shareMessage, setShareMessage] = useState<string | null>(null);
  const [myBloodGroup, setMyBloodGroup] = useState<BloodGroup>('O+');

  useEffect(() => {
    if (user?.bloodGroup && BLOOD_GROUPS.includes(user.bloodGroup as BloodGroup)) {
      setMyBloodGroup(user.bloodGroup as BloodGroup);
    }
  }, [user?.bloodGroup]);

  const loadDonors = useCallback(async () => {
    setLoadingDonors(true);
    setDonorError(null);
    try {
      const res = await fetch('/api/donors', { credentials: 'same-origin' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || 'Could not load donors.');
      }
      setDonors(Array.isArray(data.donors) ? data.donors : []);
    } catch (err) {
      setDonorError(err instanceof Error ? err.message : 'Could not load donor directory.');
    } finally {
      setLoadingDonors(false);
    }
  }, []);

  useEffect(() => {
    void loadDonors();
  }, [loadDonors, dataVersion]);

  const handleShareMyLocation = async () => {
    if (!user) {
      onOpenLogin();
      return;
    }
    if (!coords) {
      refreshLocation();
      setShareMessage('Waiting for GPS location fix first. Please allow location access and try again.');
      return;
    }

    setSharingLocation(true);
    setShareMessage(null);
    try {
      const res = await fetch('/api/donors/me', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          bloodGroup: myBloodGroup,
          isDonor: true,
          location: {
            lat: coords.lat,
            lng: coords.lng,
            geohash: encodeGeohash(coords.lat, coords.lng),
          },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || 'Could not save live GPS location.');
      }
      await refreshUser();
      bumpDataVersion();
      setShareMessage(`Live GPS location saved (${placeName || `${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`}).`);
    } catch (err) {
      setShareMessage(err instanceof Error ? err.message : 'Could not save location.');
    } finally {
      setSharingLocation(false);
    }
  };

  const matchedDonors = useMemo(() => {
    const allowedGroups =
      selectedBloodGroup === 'ALL'
        ? BLOOD_GROUPS
        : includeCompatible
          ? COMPATIBLE_DONORS[selectedBloodGroup as BloodGroup] || [selectedBloodGroup as BloodGroup]
          : [selectedBloodGroup as BloodGroup];

    return donors
      .filter((d) => allowedGroups.includes(d.bloodGroup))
      .map((d) => {
        const hasLoc =
          d.location &&
          typeof d.location.lat === 'number' &&
          typeof d.location.lng === 'number';
        const distanceKm =
          coords && hasLoc
            ? haversineDistanceKm(coords, { lat: d.location!.lat, lng: d.location!.lng })
            : null;
        const bearing =
          coords && hasLoc
            ? getBearingDegrees(coords, { lat: d.location!.lat, lng: d.location!.lng })
            : null;
        return { ...d, distanceKm, bearing };
      })
      .filter((d) => d.distanceKm === null || d.distanceKm <= radiusKm)
      .sort((a, b) => {
        if (a.distanceKm === null && b.distanceKm === null) return 0;
        if (a.distanceKm === null) return 1;
        if (b.distanceKm === null) return -1;
        return a.distanceKm - b.distanceKm;
      });
  }, [donors, selectedBloodGroup, includeCompatible, coords, radiusKm]);

  return (
    <section id="find-donor" className="py-24 px-6 bg-gray-50">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-end gap-6 mb-12">
          <div>
            <h2 className="text-sm font-bold text-red-600 uppercase tracking-widest mb-3">Real-Time Donor Matching</h2>
            <h3 className="text-4xl lg:text-5xl font-bold text-gray-900 tracking-tight">
              Find Nearby <span className="text-red-600 italic">Donors</span>.
            </h3>
            <p className="text-gray-500 mt-3 max-w-xl">
              Uses your live GPS sensor to calculate distance and compass bearing to registered donors stored in the database.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={refreshLocation}
              className="px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm font-bold text-gray-700 hover:border-red-200 hover:text-red-600 transition-all flex items-center gap-2 shadow-sm"
            >
              <RefreshCw className={`w-4 h-4 ${status === 'locating' ? 'animate-spin text-red-600' : ''}`} />
              Re-sense GPS
            </button>
            <button
              type="button"
              onClick={() => {
                void enableCompass();
              }}
              className={`px-4 py-2.5 rounded-xl text-sm font-bold border transition-all flex items-center gap-2 shadow-sm ${
                compassActive
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  : 'bg-white border-gray-200 text-gray-700 hover:border-red-200'
              }`}
            >
              <Compass className="w-4 h-4" />
              {compassActive && compassHeading !== null
                ? `${Math.round(compassHeading)}° ${getCompassCardinal(compassHeading)}`
                : 'Enable Compass'}
            </button>
          </div>
        </div>

        {/* Sensor & Filter Bar */}
        <div className="bg-white rounded-[2rem] p-6 md:p-8 shadow-sm border border-gray-100 mb-10 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-gray-100">
            <div className="flex items-start gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${coords ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'}`}>
                <LocateFixed className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-gray-400">Live Sensor Location</p>
                {coords ? (
                  <p className="text-sm font-bold text-gray-900">
                    {placeName || 'Current Coordinates'} ·{' '}
                    <span className="font-mono text-gray-500">
                      {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
                    </span>{' '}
                    <span className="text-emerald-600">(±{Math.round(coords.accuracy)}m)</span>
                  </p>
                ) : (
                  <p className="text-sm font-medium text-amber-700">
                    {locationError || 'Acquiring GPS location from device sensor...'}
                  </p>
                )}
              </div>
            </div>

            {user ? (
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Your blood group"
                  value={myBloodGroup}
                  onChange={(e) => setMyBloodGroup(e.target.value as BloodGroup)}
                  className="px-3 py-2.5 rounded-xl border border-gray-200 text-sm font-bold bg-gray-50"
                >
                  {BLOOD_GROUPS.map((bg) => (
                    <option key={bg} value={bg}>{bg}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    void handleShareMyLocation();
                  }}
                  disabled={sharingLocation}
                  className="px-5 py-2.5 rounded-xl bg-gray-900 text-white text-sm font-bold hover:bg-red-600 transition-all flex items-center gap-2 disabled:opacity-50"
                >
                  {sharingLocation ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserCheck className="w-4 h-4" />}
                  Update My Live GPS
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onOpenLogin}
                className="px-5 py-2.5 rounded-xl bg-red-600 text-white text-sm font-bold hover:bg-red-700 transition-all shadow-md shadow-red-100 whitespace-nowrap"
              >
                Register as Donor
              </button>
            )}
          </div>

          {shareMessage && (
            <div className="px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-800 text-xs font-medium">
              {shareMessage}
            </div>
          )}

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onBloodGroupChange('ALL')}
                className={`px-4 py-2 rounded-xl text-sm font-bold border transition-all ${
                  selectedBloodGroup === 'ALL'
                    ? 'bg-red-600 text-white border-red-600 shadow-md shadow-red-100'
                    : 'bg-gray-50 text-gray-600 border-gray-200 hover:border-red-200'
                }`}
              >
                All
              </button>
              {BLOOD_GROUPS.map((bg) => (
                <button
                  key={bg}
                  type="button"
                  onClick={() => onBloodGroupChange(bg)}
                  className={`px-4 py-2 rounded-xl text-sm font-bold border transition-all ${
                    selectedBloodGroup === bg
                      ? 'bg-red-600 text-white border-red-600 shadow-md shadow-red-100'
                      : 'bg-gray-50 text-gray-600 border-gray-200 hover:border-red-200'
                  }`}
                >
                  {bg}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2 text-xs font-bold text-gray-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeCompatible}
                  onChange={(e) => setIncludeCompatible(e.target.checked)}
                  className="accent-red-600 w-4 h-4 rounded"
                />
                Include compatible groups
              </label>

              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Radius</span>
                <select
                  value={radiusKm}
                  onChange={(e) => setRadiusKm(Number(e.target.value))}
                  className="px-3 py-2 rounded-xl border border-gray-200 text-sm font-bold bg-gray-50"
                >
                  {RADII_KM.map((r) => (
                    <option key={r} value={r}>{r} km</option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Donor Results */}
        {loadingDonors ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3 text-gray-500">
            <Loader2 className="w-10 h-10 text-red-600 animate-spin" />
            <p className="text-sm font-medium">Querying registered donors...</p>
          </div>
        ) : donorError ? (
          <div className="bg-red-50 border border-red-100 rounded-3xl p-8 text-red-700 text-sm font-medium text-center">
            {donorError}
          </div>
        ) : matchedDonors.length === 0 ? (
          <div className="bg-white rounded-[2.5rem] p-12 border border-gray-100 text-center">
            <Users className="w-12 h-12 text-gray-300 mx-auto mb-4" />
            <h4 className="text-xl font-bold text-gray-900 mb-2">
              {donors.length === 0 ? 'No donors registered yet' : `No matching donors within ${radiusKm} km`}
            </h4>
            <p className="text-gray-500 text-sm max-w-md mx-auto mb-6">
              {donors.length === 0
                ? 'Be the first real donor in your area — create an account and your live GPS location will appear here and on the map.'
                : 'Try increasing the search radius, enabling compatible blood groups, or updating your live GPS location above.'}
            </p>
            {!user && (
              <button
                type="button"
                onClick={onOpenLogin}
                className="px-6 py-3 bg-red-600 text-white rounded-xl font-bold text-sm hover:bg-red-700 transition-colors"
              >
                Create Donor Account
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {matchedDonors.map((donor, idx) => (
              <motion.div
                key={donor.uid}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.04 }}
                className="bg-white rounded-[2rem] p-7 border border-gray-100 hover:border-red-100 hover:shadow-xl hover:shadow-red-50 transition-all"
              >
                <div className="flex items-start justify-between mb-5">
                  <div className="w-14 h-14 rounded-2xl bg-red-600 text-white flex flex-col items-center justify-center shadow-lg shadow-red-100">
                    <Droplets className="w-4 h-4 mb-0.5" />
                    <span className="text-sm font-black leading-none">{donor.bloodGroup}</span>
                  </div>
                  <div className="text-right">
                    {donor.distanceKm !== null ? (
                      <>
                        <p className="text-lg font-black text-gray-900">{formatDistance(donor.distanceKm)}</p>
                        {donor.bearing !== null && (
                          <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider flex items-center justify-end gap-1">
                            <Navigation
                              className="w-3 h-3 text-red-500"
                              style={{ transform: `rotate(${donor.bearing}deg)` }}
                            />
                            {getCompassCardinal(donor.bearing)} ({Math.round(donor.bearing)}°)
                          </p>
                        )}
                      </>
                    ) : (
                      <span className="text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-full bg-gray-100 text-gray-500">
                        No GPS yet
                      </span>
                    )}
                  </div>
                </div>

                <h4 className="text-lg font-bold text-gray-900 mb-1 truncate">{donor.name}</h4>
                <p className="text-xs text-gray-500 font-medium mb-6 truncate">
                  {user && donor.uid === user.uid ? 'You (Live Profile)' : donor.email || 'Verified Registered Donor'}
                </p>

                {donor.location && typeof donor.location.lat === 'number' && typeof donor.location.lng === 'number' ? (
                  <a
                    href={getDirectionsUrl(donor.location.lat, donor.location.lng)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-3.5 rounded-xl bg-gray-900 text-white text-sm font-bold flex items-center justify-center gap-2 hover:bg-red-600 transition-colors"
                  >
                    <Navigation className="w-4 h-4" />
                    Get Directions
                  </a>
                ) : (
                  <div className="w-full py-3.5 rounded-xl bg-gray-100 text-gray-400 text-sm font-bold text-center">
                    Location Not Shared
                  </div>
                )}
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
