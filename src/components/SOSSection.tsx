import { motion } from 'motion/react';
import { AlertTriangle, Phone, Bell, Info, Loader2, LocateFixed, Smartphone, CheckCircle2 } from 'lucide-react';
import { useFirebase } from '../lib/FirebaseProvider';
import { useLocation } from '../lib/LocationProvider';
import { BLOOD_GROUPS, BloodGroup, formatDistance, haversineDistanceKm } from '../lib/geo';
import { useCallback, useEffect, useRef, useState } from 'react';

interface SOSSectionProps {
  onOpenLogin: () => void;
}

interface SOSAlert {
  id: string;
  requesterId: string;
  requesterName: string;
  bloodGroup: string;
  location: { lat: number; lng: number; accuracy: number | null };
  status: string;
  createdAt: string;
}

export default function SOSSection({ onOpenLogin }: SOSSectionProps) {
  const { user, dataVersion, bumpDataVersion } = useFirebase();
  const { coords, placeName, refreshLocation } = useLocation();
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>('O+');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [sosError, setSosError] = useState<string | null>(null);
  const [alerts, setAlerts] = useState<SOSAlert[]>([]);
  const [shakeEnabled, setShakeEnabled] = useState(false);
  const lastShakeRef = useRef<number>(0);

  const loadAlerts = useCallback(async () => {
    try {
      const res = await fetch('/api/sos', { credentials: 'same-origin' });
      const data = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(data.requests)) {
        setAlerts(data.requests);
      }
    } catch (err) {
      console.error('SOS fetch error:', err);
    }
  }, []);

  useEffect(() => {
    void loadAlerts();
  }, [loadAlerts, dataVersion]);

  const handleActivateSOS = useCallback(async () => {
    if (!user) {
      onOpenLogin();
      return;
    }
    if (!coords) {
      refreshLocation();
      setSosError('Acquiring your live GPS location first. Please allow location permission and press SOS again.');
      return;
    }

    setLoading(true);
    setSosError(null);
    try {
      const res = await fetch('/api/sos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          bloodGroup,
          location: {
            lat: coords.lat,
            lng: coords.lng,
            accuracy: Math.round(coords.accuracy),
          },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || 'Failed to broadcast SOS alert.');
      }
      setSuccess(true);
      bumpDataVersion();
      setTimeout(() => setSuccess(false), 6000);
    } catch (error) {
      setSosError(error instanceof Error ? error.message : 'Failed to send SOS request.');
    } finally {
      setLoading(false);
    }
  }, [user, coords, bloodGroup, onOpenLogin, refreshLocation, bumpDataVersion]);

  const handleResolveSOS = async (id: string) => {
    try {
      const res = await fetch(`/api/sos/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ status: 'resolved' }),
      });
      if (res.ok) {
        bumpDataVersion();
      }
    } catch (err) {
      console.error('Resolve SOS error:', err);
    }
  };

  const toggleShakeSensor = async () => {
    if (shakeEnabled) {
      setShakeEnabled(false);
      return;
    }
    if (typeof window === 'undefined' || !('DeviceMotionEvent' in window)) {
      setSosError('Motion sensor is not available on this device/browser.');
      return;
    }
    const MotionCtor = DeviceMotionEvent as typeof DeviceMotionEvent & {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    try {
      if (typeof MotionCtor.requestPermission === 'function') {
        const result = await MotionCtor.requestPermission();
        if (result !== 'granted') {
          setSosError('Motion sensor permission denied in browser settings.');
          return;
        }
      }
      setSosError(null);
      setShakeEnabled(true);
    } catch {
      setSosError('Could not enable motion sensor on this device.');
    }
  };

  useEffect(() => {
    if (!shakeEnabled) return;
    const onMotion = (e: DeviceMotionEvent) => {
      const acc = e.accelerationIncludingGravity;
      if (!acc || acc.x === null || acc.y === null || acc.z === null) return;
      const magnitude = Math.sqrt(acc.x * acc.x + acc.y * acc.y + acc.z * acc.z);
      const now = Date.now();
      if (magnitude > 24 && now - lastShakeRef.current > 5000) {
        lastShakeRef.current = now;
        void handleActivateSOS();
      }
    };
    window.addEventListener('devicemotion', onMotion);
    return () => window.removeEventListener('devicemotion', onMotion);
  }, [shakeEnabled, handleActivateSOS]);

  return (
    <section id="sos" className="py-24 px-6 bg-red-600 relative overflow-hidden">
      <div className="absolute inset-0 z-0">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-white opacity-5 rounded-full animate-ping"></div>
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[400px] h-[400px] bg-red-400 opacity-20 rounded-full blur-[100px]"></div>
      </div>

      <div className="max-w-7xl mx-auto relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
          >
            <div className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-md px-4 py-2 rounded-full text-white text-xs font-bold uppercase tracking-[0.2em] mb-6 border border-white/20">
              <span className="w-2 h-2 bg-white rounded-full animate-pulse"></span>
              Emergency SOS Signal · {alerts.length} Active
            </div>

            <h2 className="text-5xl lg:text-7xl font-black text-white leading-none tracking-tighter mb-6">
              URGENT <br />
              <span className="text-red-200 italic">APPEAL</span>
            </h2>

            <p className="text-lg text-red-50 leading-relaxed max-w-xl mb-6 font-medium">
              Saves a real emergency request to the database tagged with your auto-sensed GPS coordinates and required blood group.
            </p>

            <div className="flex flex-wrap items-center gap-3 mb-6">
              <div className="bg-white/15 backdrop-blur-md px-4 py-2.5 rounded-xl border border-white/20 text-white text-xs font-bold flex items-center gap-2">
                <LocateFixed className="w-4 h-4 shrink-0" />
                {coords
                  ? `${placeName || `${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`} (±${Math.round(coords.accuracy)}m)`
                  : 'Waiting for GPS fix'}
              </div>

              <select
                aria-label="Required blood group"
                value={bloodGroup}
                onChange={(e) => setBloodGroup(e.target.value as BloodGroup)}
                className="bg-white text-red-700 px-4 py-2.5 rounded-xl font-black text-xs focus:outline-none"
              >
                {BLOOD_GROUPS.map((bg) => (
                  <option key={bg} value={bg}>Need {bg}</option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => {
                  void toggleShakeSensor();
                }}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold border flex items-center gap-2 transition-colors ${
                  shakeEnabled
                    ? 'bg-emerald-500 border-emerald-300 text-white'
                    : 'bg-white/10 border-white/25 text-white hover:bg-white/20'
                }`}
              >
                <Smartphone className="w-4 h-4" />
                {shakeEnabled ? 'Shake-to-SOS On' : 'Shake Sensor'}
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-4">
              <button
                type="button"
                onClick={() => {
                  void handleActivateSOS();
                }}
                disabled={loading || success}
                className="flex-1 bg-white text-red-600 px-8 py-5 rounded-[2rem] font-black text-xl flex items-center justify-center gap-3 hover:bg-red-50 transition-all active:scale-95 shadow-2xl shadow-black/20 group disabled:opacity-75 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <Loader2 className="w-6 h-6 animate-spin" />
                ) : success ? (
                  'SOS BROADCASTED'
                ) : (
                  <>ACTIVATE SOS <AlertTriangle className="w-6 h-6 group-hover:rotate-12 transition-transform" /></>
                )}
              </button>
              <a
                href="tel:102"
                className="flex-1 bg-red-700 text-white border-2 border-red-400/30 px-8 py-5 rounded-[2rem] font-bold text-lg flex items-center justify-center gap-3 hover:bg-red-800 transition-all"
              >
                Emergency 102 <Phone className="w-5 h-5" />
              </a>
            </div>

            {sosError && (
              <p className="mt-4 text-white font-semibold text-xs bg-black/25 backdrop-blur-md px-5 py-3 rounded-2xl border border-white/15">
                {sosError}
              </p>
            )}

            {success && (
              <p className="mt-4 text-white font-bold text-sm bg-emerald-600/80 backdrop-blur-md px-6 py-3 rounded-2xl border border-white/20 text-center">
                Live SOS for {bloodGroup} saved with your GPS coordinates.
              </p>
            )}
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="grid grid-cols-1 sm:grid-cols-2 gap-6"
          >
            <div className="bg-white/10 backdrop-blur-xl p-8 rounded-[2.5rem] border border-white/10 hover:bg-white/15 transition-colors">
              <Bell className="text-white w-10 h-10 mb-6" />
              <h4 className="text-xl font-bold text-white mb-3">Real GPS Tagging</h4>
              <p className="text-red-100 text-sm leading-relaxed">Every SOS request attaches your live coordinates and sensor accuracy radius.</p>
            </div>

            <div className="bg-white/10 backdrop-blur-xl p-8 rounded-[2.5rem] border border-white/10 lg:translate-y-8 hover:bg-white/15 transition-colors">
              <Smartphone className="text-white w-10 h-10 mb-6" />
              <h4 className="text-xl font-bold text-white mb-3">Motion Sensor</h4>
              <p className="text-red-100 text-sm leading-relaxed">Enable Shake-to-SOS on mobile devices to trigger alerts using your accelerometer.</p>
            </div>

            <div className="bg-white/10 backdrop-blur-xl p-8 rounded-[2.5rem] border border-white/10 hover:bg-white/15 transition-colors">
              <Info className="text-white w-10 h-10 mb-6" />
              <h4 className="text-xl font-bold text-white mb-3">Blood Group Target</h4>
              <p className="text-red-100 text-sm leading-relaxed">Select the exact required blood group before broadcasting.</p>
            </div>

            <div className="bg-white/10 backdrop-blur-xl p-8 rounded-[2.5rem] border border-white/10 lg:translate-y-8 hover:bg-white/15 transition-colors">
              <Phone className="text-white w-10 h-10 mb-6" />
              <h4 className="text-xl font-bold text-white mb-3">Direct 102 Call</h4>
              <p className="text-red-100 text-sm leading-relaxed">Tap Emergency 102 anytime for immediate ambulance dispatch.</p>
            </div>
          </motion.div>
        </div>

        {alerts.length > 0 && (
          <div className="mt-16 bg-white/10 backdrop-blur-xl rounded-[2rem] p-6 border border-white/15">
            <h4 className="text-xs font-black uppercase tracking-[0.2em] text-red-100 mb-4">
              Active Emergency Requests
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {alerts.map((alert) => {
                const dist = coords
                  ? formatDistance(haversineDistanceKm(coords, { lat: alert.location.lat, lng: alert.location.lng }))
                  : null;
                return (
                  <div key={alert.id} className="bg-white rounded-2xl p-4 text-gray-900 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-black text-red-600">Need {alert.bloodGroup}</p>
                      <p className="text-xs font-semibold text-gray-700">{alert.requesterName}</p>
                      <p className="text-[11px] text-gray-400">
                        {dist ? `${dist} away` : `${alert.location.lat.toFixed(3)}, ${alert.location.lng.toFixed(3)}`}
                      </p>
                    </div>
                    {user && alert.requesterId === user.uid && (
                      <button
                        type="button"
                        onClick={() => {
                          void handleResolveSOS(alert.id);
                        }}
                        className="px-3 py-2 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-bold flex items-center gap-1 hover:bg-emerald-100 transition-colors"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Resolve
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
