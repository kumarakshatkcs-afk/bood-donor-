import { FormEvent, useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  UserPlus,
  Activity,
  Droplets,
  FlaskConical,
  Snowflake,
  Truck,
  CheckCircle2,
  Loader2,
  MapPin,
  Navigation,
  ShieldCheck,
  AlertCircle,
  Plus,
  Trash2,
} from 'lucide-react';
import { useFirebase } from '../lib/FirebaseProvider';
import { useLocation } from '../lib/LocationProvider';
import {
  fetchNearbyHospitals,
  formatDistance,
  getDirectionsUrl,
  haversineDistanceKm,
  NearbyPlace,
} from '../lib/geo';

interface DonationRecord {
  id: string;
  donorId: string;
  donorName: string;
  bloodGroup: string;
  unitCode: string;
  currentStep: number;
  status: 'in_progress' | 'delivered' | 'quarantined';
  location: { lat: number; lng: number } | null;
  screening: Record<string, any> | null;
  donation: Record<string, any> | null;
  testing: Record<string, any> | null;
  storage: Record<string, any> | null;
  distribution: Record<string, any> | null;
  createdAt: string;
  updatedAt: string;
}

interface JourneyProps {
  onOpenLogin: () => void;
}

const STEPS = [
  { id: 1, icon: UserPlus, label: 'Donor Registration', color: 'bg-blue-50 text-blue-600', activeRing: 'ring-blue-400' },
  { id: 2, icon: Activity, label: 'Health Screening', color: 'bg-green-50 text-green-600', activeRing: 'ring-green-400' },
  { id: 3, icon: Droplets, label: 'Blood Donation', color: 'bg-red-50 text-red-600', activeRing: 'ring-red-400' },
  { id: 4, icon: FlaskConical, label: 'Testing & Processing', color: 'bg-purple-50 text-purple-600', activeRing: 'ring-purple-400' },
  { id: 5, icon: Snowflake, label: 'Storage', color: 'bg-cyan-50 text-cyan-600', activeRing: 'ring-cyan-400' },
  { id: 6, icon: Truck, label: 'Distribution to Hospitals', color: 'bg-orange-50 text-orange-600', activeRing: 'ring-orange-400' },
];

const COMPONENTS = ['Whole Blood', 'Red Cells (PRBC)', 'Platelets', 'Plasma'] as const;

function getRequiredStorageTemp(component: string) {
  if (component === 'Platelets') return { min: 20, max: 24, defaultTemp: '22', days: 5 };
  if (component === 'Plasma') return { min: -30, max: -18, defaultTemp: '-22', days: 365 };
  return { min: 2, max: 6, defaultTemp: '4', days: 35 };
}

export default function Journey({ onOpenLogin }: JourneyProps) {
  const { user, dataVersion, bumpDataVersion } = useFirebase();
  const { coords, placeName } = useLocation();

  const [donations, setDonations] = useState<DonationRecord[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [selectedStep, setSelectedStep] = useState<number>(1);
  const [panelOpen, setPanelOpen] = useState<boolean>(false);
  const [loadingList, setLoadingList] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [nearbyHospitals, setNearbyHospitals] = useState<NearbyPlace[]>([]);

  // Step 2: Health Screening state
  const [age, setAge] = useState('25');
  const [weightKg, setWeightKg] = useState('65');
  const [hemoglobin, setHemoglobin] = useState('13.8');
  const [pulseBpm, setPulseBpm] = useState('72');
  const [temperatureC, setTemperatureC] = useState('36.8');
  const [systolicBp, setSystolicBp] = useState('120');
  const [noInfectionConfirmed, setNoInfectionConfirmed] = useState(true);

  // Step 3: Blood Donation state
  const [volumeMl, setVolumeMl] = useState<'350' | '450'>('450');
  const [donationCenter, setDonationCenter] = useState('');
  const [donationNotes, setDonationNotes] = useState('');

  // Step 4: Testing & Processing state
  const [hivTest, setHivTest] = useState<'Negative' | 'Reactive'>('Negative');
  const [hbvTest, setHbvTest] = useState<'Negative' | 'Reactive'>('Negative');
  const [hcvTest, setHcvTest] = useState<'Negative' | 'Reactive'>('Negative');
  const [syphilisTest, setSyphilisTest] = useState<'Negative' | 'Reactive'>('Negative');
  const [malariaTest, setMalariaTest] = useState<'Negative' | 'Reactive'>('Negative');
  const [component, setComponent] = useState<string>('Red Cells (PRBC)');

  // Step 5: Storage state
  const [storageUnit, setStorageUnit] = useState('CRYO-BANK-01');
  const [storageTemp, setStorageTemp] = useState('4');

  // Step 6: Distribution state
  const [hospitalName, setHospitalName] = useState('');
  const [selectedHospitalCoords, setSelectedHospitalCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [transportMethod, setTransportMethod] = useState('Cold-Chain Courier');
  const [recipientRef, setRecipientRef] = useState('Emergency Blood Bank');

  const activeDonation = donations.find((d) => d.id === activeId) || donations[0] || null;
  const completedStep = activeDonation ? activeDonation.currentStep : (user ? 1 : 0);

  const loadDonations = useCallback(async () => {
    if (!user) {
      setDonations([]);
      setActiveId(null);
      return;
    }
    setLoadingList(true);
    try {
      const res = await fetch('/api/donations/me', { credentials: 'same-origin' });
      const data = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(data.donations)) {
        setDonations(data.donations);
        setActiveId((prev) => {
          if (prev && data.donations.some((d: DonationRecord) => d.id === prev)) return prev;
          return data.donations[0]?.id ?? null;
        });
      }
    } catch (err) {
      console.error('Load donations failed:', err);
    } finally {
      setLoadingList(false);
    }
  }, [user]);

  useEffect(() => {
    void loadDonations();
  }, [loadDonations, dataVersion]);

  // Sync storage default temp when component changes
  useEffect(() => {
    const activeComponent = activeDonation?.testing?.component || component;
    const rule = getRequiredStorageTemp(activeComponent);
    setStorageTemp(rule.defaultTemp);
  }, [activeDonation?.testing?.component, component]);

  // Load real nearby hospitals from OpenStreetMap for Steps 3 & 6
  const latBucket = coords ? Math.round(coords.lat * 100) : null;
  const lngBucket = coords ? Math.round(coords.lng * 100) : null;
  useEffect(() => {
    if (!coords || latBucket === null || lngBucket === null) return;
    let cancelled = false;
    fetchNearbyHospitals({ lat: coords.lat, lng: coords.lng }, 10000)
      .then((list) => {
        if (cancelled) return;
        setNearbyHospitals(list.slice(0, 12));
        if (list.length > 0) {
          setDonationCenter((prev) => prev || list[0].name);
          setHospitalName((prev) => prev || list[0].name);
          setSelectedHospitalCoords((prev) => prev || { lat: list[0].lat, lng: list[0].lng });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latBucket, lngBucket]);

  const handleStartJourney = async () => {
    if (!user) {
      onOpenLogin();
      return;
    }
    setSaving(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await fetch('/api/donations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          bloodGroup: user.bloodGroup,
          location: coords ? { lat: coords.lat, lng: coords.lng } : null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || 'Could not start journey.');
      setDonations((prev) => [data.donation, ...prev]);
      setActiveId(data.donation.id);
      setSelectedStep(2);
      setPanelOpen(true);
      setSuccessMsg(`Unit ${data.donation.unitCode} registered! Proceed with Step 2: Health Screening.`);
      bumpDataVersion();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start journey.');
    } finally {
      setSaving(false);
    }
  };

  const handleStepClick = (stepId: number) => {
    setError(null);
    setSuccessMsg(null);
    setPanelOpen(true);
    setSelectedStep(stepId);
  };

  const handlePrimaryCTA = () => {
    if (!user) {
      onOpenLogin();
      return;
    }
    if (!activeDonation || activeDonation.status === 'delivered') {
      void handleStartJourney();
      return;
    }
    const next = Math.min(activeDonation.currentStep + 1, 6);
    setSelectedStep(activeDonation.status === 'quarantined' ? 4 : next);
    setPanelOpen(true);
    setError(null);
    setSuccessMsg(null);
  };

  const submitStep = async (e: FormEvent, step: number, payload: Record<string, unknown>) => {
    e.preventDefault();
    if (!activeDonation) return;
    setSaving(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await fetch(`/api/donations/${encodeURIComponent(activeDonation.id)}/step`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ step, data: payload }),
      });
      const data = await res.json().catch(() => ({}));
      if (data.donation) {
        setDonations((prev) => prev.map((d) => (d.id === data.donation.id ? data.donation : d)));
      }
      if (!res.ok) {
        throw new Error(data?.error || 'Could not complete this step.');
      }
      if (step < 6) {
        setSelectedStep(step + 1);
        setSuccessMsg(`Step ${step} (${STEPS[step - 1].label}) saved to database! Continue with Step ${step + 1}.`);
      } else {
        setSuccessMsg(`Unit ${data.donation.unitCode} delivered to ${data.donation.distribution?.hospitalName}! Full journey complete.`);
      }
      bumpDataVersion();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save step.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteJourney = async (id: string) => {
    try {
      const res = await fetch(`/api/donations/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        credentials: 'same-origin',
      });
      if (res.ok) {
        setDonations((prev) => {
          const remaining = prev.filter((d) => d.id !== id);
          setActiveId(remaining[0]?.id ?? null);
          return remaining;
        });
        setSelectedStep(1);
        setSuccessMsg('Journey removed.');
        bumpDataVersion();
      }
    } catch (err) {
      console.error('Delete donation error:', err);
    }
  };

  const activeComponent = activeDonation?.testing?.component || component;
  const storageRule = getRequiredStorageTemp(activeComponent);

  return (
    <section id="journey" className="py-24 px-6 bg-gray-50 overflow-hidden">
      <div className="max-w-7xl mx-auto">
        <div className="text-center">
          <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4 tracking-tight">The Blood Donation Journey</h2>
          <p className="text-gray-500 mb-14 max-w-2xl mx-auto">
            From registration to hospital distribution — click any step to track and verify every drop in real time.
          </p>

          {/* 6-Step Interactive Timeline (aligned dashed connector) */}
          <div className="relative">
            <div className="absolute top-10 left-[8.33%] right-[8.33%] border-t-2 border-dashed border-gray-300 hidden lg:block z-0" />

            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-8 relative z-10">
              {STEPS.map((step, idx) => {
                const Icon = step.icon;
                const isDone = activeDonation ? step.id <= activeDonation.currentStep : (Boolean(user) && step.id === 1);
                const isSelected = panelOpen && selectedStep === step.id;
                const isNext = activeDonation && activeDonation.status === 'in_progress' && step.id === activeDonation.currentStep + 1;
                const isQuarantined = activeDonation?.status === 'quarantined' && step.id === 4;

                return (
                  <motion.button
                    key={step.id}
                    type="button"
                    onClick={() => handleStepClick(step.id)}
                    initial={{ opacity: 0, y: 24 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.06 }}
                    viewport={{ once: true }}
                    className="flex flex-col items-center group cursor-pointer focus:outline-none"
                  >
                    <div
                      className={`w-20 h-20 rounded-3xl ${step.color} flex items-center justify-center mb-5 shadow-sm border-2 transition-all relative ${
                        isSelected
                          ? `ring-4 ${step.activeRing} scale-110 border-white shadow-lg`
                          : isQuarantined
                            ? 'ring-4 ring-red-400 border-red-200'
                            : isNext
                              ? 'border-red-400 shadow-md animate-pulse'
                              : isDone
                                ? 'border-emerald-300'
                                : 'border-white group-hover:scale-105'
                      }`}
                    >
                      <Icon className="w-8 h-8" />
                      {isDone && !isQuarantined && (
                        <span className="absolute -top-2 -right-2 w-6 h-6 bg-emerald-500 text-white rounded-full flex items-center justify-center shadow">
                          <CheckCircle2 className="w-4 h-4" />
                        </span>
                      )}
                      {isQuarantined && (
                        <span className="absolute -top-2 -right-2 w-6 h-6 bg-red-600 text-white rounded-full flex items-center justify-center shadow">
                          <AlertCircle className="w-4 h-4" />
                        </span>
                      )}
                    </div>
                    <div className={`text-xs font-bold uppercase tracking-widest mb-1 ${isSelected ? 'text-red-600' : isDone ? 'text-emerald-600' : 'text-gray-400'}`}>
                      {step.id}. Step {isDone ? '· Done' : ''}
                    </div>
                    <h4 className="font-bold text-gray-900 leading-tight text-sm md:text-base">{step.label}</h4>
                  </motion.button>
                );
              })}
            </div>
          </div>

          <div className="mt-12 flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              onClick={handlePrimaryCTA}
              disabled={saving}
              className="inline-flex items-center gap-3 bg-red-600 text-white px-8 py-3.5 rounded-2xl font-bold hover:bg-red-700 transition-all cursor-pointer shadow-xl shadow-red-200 active:scale-95 disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <Droplets className="fill-current w-5 h-5" />
              )}
              {!user
                ? 'Donate Blood, Save Lives'
                : !activeDonation || activeDonation.status === 'delivered'
                  ? 'Start New Donation Journey'
                  : `Continue Step ${Math.min(activeDonation.currentStep + 1, 6)}`}
            </button>

            {user && (
              <button
                type="button"
                onClick={() => setPanelOpen((p) => !p)}
                className="px-6 py-3.5 rounded-2xl bg-white border border-gray-200 text-gray-700 font-bold text-sm hover:border-red-200 transition-colors"
              >
                {panelOpen ? 'Hide Step Tracker' : 'Open Step Tracker'}
              </button>
            )}
          </div>
        </div>

        {/* Interactive Step Panel */}
        <AnimatePresence>
          {panelOpen && (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 16 }}
              className="mt-12 max-w-4xl mx-auto bg-white rounded-[2.5rem] p-8 md:p-10 shadow-xl shadow-gray-200/60 border border-gray-100"
            >
              {/* Unit Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 mb-6 border-b border-gray-100">
                <div>
                  <span className="text-[11px] font-black uppercase tracking-widest text-red-600">
                    Step {selectedStep} of 6 · {STEPS[selectedStep - 1].label}
                  </span>
                  <h3 className="text-2xl font-bold text-gray-900 mt-1">
                    {activeDonation ? (
                      <>
                        Unit <span className="font-mono text-red-600">{activeDonation.unitCode}</span>{' '}
                        <span className={`text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-full align-middle ml-2 ${
                          activeDonation.status === 'delivered'
                            ? 'bg-emerald-50 text-emerald-700'
                            : activeDonation.status === 'quarantined'
                              ? 'bg-red-50 text-red-700'
                              : 'bg-amber-50 text-amber-700'
                        }`}>
                          {activeDonation.status.replace('_', ' ')}
                        </span>
                      </>
                    ) : (
                      'Start Your Tracked Donation'
                    )}
                  </h3>
                </div>

                {activeDonation && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        void handleStartJourney();
                      }}
                      className="px-3.5 py-2 rounded-xl bg-gray-100 text-gray-800 text-xs font-bold hover:bg-gray-200 flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> New Unit
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void handleDeleteJourney(activeDonation.id);
                      }}
                      className="p-2 rounded-xl text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                      title="Delete unit record"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              {error && (
                <div role="alert" className="mb-6 p-4 rounded-2xl bg-red-50 border border-red-100 text-red-700 text-sm font-medium flex items-start gap-2">
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {successMsg && (
                <div className="mb-6 p-4 rounded-2xl bg-emerald-50 border border-emerald-100 text-emerald-800 text-sm font-medium flex items-start gap-2">
                  <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                  <span>{successMsg}</span>
                </div>
              )}

              {/* Step Content */}
              {!user ? (
                <div className="text-center py-8">
                  <ShieldCheck className="w-14 h-14 text-red-500 mx-auto mb-4" />
                  <h4 className="text-xl font-bold text-gray-900 mb-2">Sign in to complete Step 1: Donor Registration</h4>
                  <p className="text-sm text-gray-500 max-w-md mx-auto mb-6">
                    Every donation unit is linked to your verified account, blood group, and live GPS location in the SQLite database.
                  </p>
                  <button
                    type="button"
                    onClick={onOpenLogin}
                    className="px-8 py-3.5 bg-red-600 text-white rounded-2xl font-bold hover:bg-red-700 shadow-lg shadow-red-200"
                  >
                    Sign In / Create Account
                  </button>
                </div>
              ) : selectedStep === 1 ? (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="p-4 rounded-2xl bg-blue-50 border border-blue-100">
                      <p className="text-[10px] font-bold uppercase tracking-widest text-blue-500">Donor Name</p>
                      <p className="text-sm font-bold text-gray-900 mt-1">{user.displayName}</p>
                    </div>
                    <div className="p-4 rounded-2xl bg-red-50 border border-red-100">
                      <p className="text-[10px] font-bold uppercase tracking-widest text-red-500">Blood Group</p>
                      <p className="text-sm font-black text-red-600 mt-1">{user.bloodGroup}</p>
                    </div>
                    <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-100">
                      <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-600">GPS Location</p>
                      <p className="text-xs font-bold text-gray-900 mt-1 truncate">
                        {placeName || (coords ? `${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}` : 'Location pending')}
                      </p>
                    </div>
                  </div>
                  {activeDonation ? (
                    <button
                      type="button"
                      onClick={() => setSelectedStep(2)}
                      className="w-full py-4 rounded-2xl bg-gray-900 text-white font-bold hover:bg-red-600 transition-colors"
                    >
                      Proceed to Step 2: Health Screening →
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => {
                        void handleStartJourney();
                      }}
                      className="w-full py-4 rounded-2xl bg-red-600 text-white font-bold hover:bg-red-700 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                      {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                      Register Blood Unit &amp; Start Journey
                    </button>
                  )}
                </div>
              ) : !activeDonation ? (
                <div className="text-center py-6 space-y-4">
                  <p className="text-sm text-gray-600">Register your donation unit at Step 1 first to unlock Steps 2–6.</p>
                  <button
                    type="button"
                    onClick={() => {
                      void handleStartJourney();
                    }}
                    className="px-6 py-3 rounded-xl bg-red-600 text-white font-bold text-sm hover:bg-red-700"
                  >
                    Start Step 1: Register Unit
                  </button>
                </div>
              ) : selectedStep > activeDonation.currentStep + 1 ? (
                <div className="text-center py-6 space-y-4">
                  <p className="text-sm text-gray-600">
                    Please complete <strong>Step {activeDonation.currentStep + 1}: {STEPS[activeDonation.currentStep].label}</strong> before advancing to Step {selectedStep}.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSelectedStep(activeDonation.currentStep + 1)}
                    className="px-6 py-3 rounded-xl bg-gray-900 text-white font-bold text-sm hover:bg-red-600"
                  >
                    Go to Step {activeDonation.currentStep + 1} →
                  </button>
                </div>
              ) : selectedStep === 2 ? (
                <form
                  onSubmit={(e) =>
                    submitStep(e, 2, {
                      age: Number(age),
                      weightKg: Number(weightKg),
                      hemoglobin: Number(hemoglobin),
                      pulseBpm: Number(pulseBpm),
                      temperatureC: Number(temperatureC),
                      systolicBp: Number(systolicBp),
                      noInfectionConfirmed,
                    })
                  }
                  className="space-y-5"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <label className="block space-y-1.5">
                      <span className="text-xs font-bold text-gray-500 uppercase">Age (18–65)</span>
                      <input type="number" required value={age} onChange={(e) => setAge(e.target.value)} className="w-full px-4 py-3 rounded-xl border border-gray-200 font-bold" />
                    </label>
                    <label className="block space-y-1.5">
                      <span className="text-xs font-bold text-gray-500 uppercase">Weight kg (≥45)</span>
                      <input type="number" step="0.1" required value={weightKg} onChange={(e) => setWeightKg(e.target.value)} className="w-full px-4 py-3 rounded-xl border border-gray-200 font-bold" />
                    </label>
                    <label className="block space-y-1.5">
                      <span className="text-xs font-bold text-gray-500 uppercase">Hemoglobin g/dL (≥12.5)</span>
                      <input type="number" step="0.1" required value={hemoglobin} onChange={(e) => setHemoglobin(e.target.value)} className="w-full px-4 py-3 rounded-xl border border-gray-200 font-bold" />
                    </label>
                    <label className="block space-y-1.5">
                      <span className="text-xs font-bold text-gray-500 uppercase">Pulse bpm (50–100)</span>
                      <input type="number" required value={pulseBpm} onChange={(e) => setPulseBpm(e.target.value)} className="w-full px-4 py-3 rounded-xl border border-gray-200 font-bold" />
                    </label>
                    <label className="block space-y-1.5">
                      <span className="text-xs font-bold text-gray-500 uppercase">Temp °C (36.0–37.5)</span>
                      <input type="number" step="0.1" required value={temperatureC} onChange={(e) => setTemperatureC(e.target.value)} className="w-full px-4 py-3 rounded-xl border border-gray-200 font-bold" />
                    </label>
                    <label className="block space-y-1.5">
                      <span className="text-xs font-bold text-gray-500 uppercase">Systolic BP (90–160)</span>
                      <input type="number" required value={systolicBp} onChange={(e) => setSystolicBp(e.target.value)} className="w-full px-4 py-3 rounded-xl border border-gray-200 font-bold" />
                    </label>
                  </div>
                  <label className="flex items-center gap-3 p-4 rounded-xl bg-green-50 border border-green-100 text-sm font-medium text-gray-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={noInfectionConfirmed}
                      onChange={(e) => setNoInfectionConfirmed(e.target.checked)}
                      className="w-4 h-4 accent-emerald-600"
                    />
                    I confirm no recent fever, cold, surgery, or infectious illness.
                  </label>
                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full py-4 rounded-2xl bg-emerald-600 text-white font-bold hover:bg-emerald-700 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                    Verify &amp; Save Health Screening
                  </button>
                </form>
              ) : selectedStep === 3 ? (
                <form
                  onSubmit={(e) =>
                    submitStep(e, 3, {
                      volumeMl: Number(volumeMl),
                      donationCenter,
                      notes: donationNotes,
                    })
                  }
                  className="space-y-5"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="block space-y-1.5">
                      <span className="text-xs font-bold text-gray-500 uppercase">Collection Volume</span>
                      <select
                        value={volumeMl}
                        onChange={(e) => setVolumeMl(e.target.value as '350' | '450')}
                        className="w-full px-4 py-3 rounded-xl border border-gray-200 font-bold bg-white"
                      >
                        <option value="350">350 mL (Standard)</option>
                        <option value="450">450 mL (Whole Blood)</option>
                      </select>
                    </label>
                    <label className="block space-y-1.5">
                      <span className="text-xs font-bold text-gray-500 uppercase">Donation Center / Hospital</span>
                      <input
                        type="text"
                        required
                        list="nearby-centers-list"
                        value={donationCenter}
                        onChange={(e) => setDonationCenter(e.target.value)}
                        placeholder="Enter or pick a nearby hospital"
                        className="w-full px-4 py-3 rounded-xl border border-gray-200 font-medium"
                      />
                      <datalist id="nearby-centers-list">
                        {nearbyHospitals.map((h) => (
                          <option key={h.id} value={h.name} />
                        ))}
                      </datalist>
                    </label>
                  </div>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-bold text-gray-500 uppercase">Collection Notes (Optional)</span>
                    <input
                      type="text"
                      value={donationNotes}
                      onChange={(e) => setDonationNotes(e.target.value)}
                      placeholder="e.g. Smooth donation, hydrated post-draw"
                      className="w-full px-4 py-3 rounded-xl border border-gray-200"
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full py-4 rounded-2xl bg-red-600 text-white font-bold hover:bg-red-700 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                    Record Blood Donation
                  </button>
                </form>
              ) : selectedStep === 4 ? (
                <form
                  onSubmit={(e) =>
                    submitStep(e, 4, {
                      hivTest,
                      hbvTest,
                      hcvTest,
                      syphilisTest,
                      malariaTest,
                      component,
                    })
                  }
                  className="space-y-5"
                >
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                    {([
                      ['HIV 1/2', hivTest, setHivTest],
                      ['Hepatitis B (HBV)', hbvTest, setHbvTest],
                      ['Hepatitis C (HCV)', hcvTest, setHcvTest],
                      ['Syphilis (VDRL)', syphilisTest, setSyphilisTest],
                      ['Malaria', malariaTest, setMalariaTest],
                    ] as const).map(([label, val, setter]) => (
                      <label key={label} className="block space-y-1.5">
                        <span className="text-xs font-bold text-gray-500 uppercase">{label}</span>
                        <select
                          value={val}
                          onChange={(e) => setter(e.target.value as 'Negative' | 'Reactive')}
                          className="w-full px-3 py-3 rounded-xl border border-gray-200 font-bold bg-white"
                        >
                          <option value="Negative">Negative (Safe)</option>
                          <option value="Reactive">Reactive (Quarantine)</option>
                        </select>
                      </label>
                    ))}
                    <label className="block space-y-1.5">
                      <span className="text-xs font-bold text-gray-500 uppercase">Component</span>
                      <select
                        value={component}
                        onChange={(e) => setComponent(e.target.value)}
                        className="w-full px-3 py-3 rounded-xl border border-gray-200 font-bold bg-white"
                      >
                        {COMPONENTS.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full py-4 rounded-2xl bg-purple-600 text-white font-bold hover:bg-purple-700 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                    Save Lab Results &amp; Process Unit
                  </button>
                </form>
              ) : selectedStep === 5 ? (
                <form
                  onSubmit={(e) =>
                    submitStep(e, 5, {
                      storageUnit,
                      temperatureC: Number(storageTemp),
                    })
                  }
                  className="space-y-5"
                >
                  <div className="p-4 rounded-2xl bg-cyan-50 border border-cyan-100 text-cyan-900 text-xs font-medium">
                    Component: <strong>{activeComponent}</strong> · Required cold-chain temperature:{' '}
                    <strong>{storageRule.min}°C to {storageRule.max}°C</strong> · Shelf life: <strong>{storageRule.days} days</strong>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="block space-y-1.5">
                      <span className="text-xs font-bold text-gray-500 uppercase">Cold Storage Unit ID</span>
                      <input
                        type="text"
                        required
                        value={storageUnit}
                        onChange={(e) => setStorageUnit(e.target.value)}
                        placeholder="e.g. CRYO-BANK-01"
                        className="w-full px-4 py-3 rounded-xl border border-gray-200 font-mono font-bold"
                      />
                    </label>
                    <label className="block space-y-1.5">
                      <span className="text-xs font-bold text-gray-500 uppercase">Temperature (°C)</span>
                      <input
                        type="number"
                        step="0.1"
                        required
                        value={storageTemp}
                        onChange={(e) => setStorageTemp(e.target.value)}
                        className="w-full px-4 py-3 rounded-xl border border-gray-200 font-bold"
                      />
                    </label>
                  </div>
                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full py-4 rounded-2xl bg-cyan-600 text-white font-bold hover:bg-cyan-700 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                    Verify Cold-Chain &amp; Store Unit
                  </button>
                </form>
              ) : (
                <form
                  onSubmit={(e) => {
                    const dist =
                      coords && selectedHospitalCoords
                        ? haversineDistanceKm(coords, selectedHospitalCoords)
                        : null;
                    return submitStep(e, 6, {
                      hospitalName,
                      hospitalLat: selectedHospitalCoords?.lat ?? null,
                      hospitalLng: selectedHospitalCoords?.lng ?? null,
                      distanceKm: dist !== null ? Number(dist.toFixed(2)) : null,
                      transportMethod,
                      recipientRef,
                    });
                  }}
                  className="space-y-5"
                >
                  {nearbyHospitals.length > 0 && (
                    <div className="space-y-2">
                      <span className="text-xs font-bold text-gray-500 uppercase">Nearby Hospitals (OpenStreetMap)</span>
                      <div className="flex flex-wrap gap-2">
                        {nearbyHospitals.slice(0, 6).map((h) => (
                          <button
                            key={h.id}
                            type="button"
                            onClick={() => {
                              setHospitalName(h.name);
                              setSelectedHospitalCoords({ lat: h.lat, lng: h.lng });
                            }}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                              hospitalName === h.name
                                ? 'bg-orange-600 text-white border-orange-600'
                                : 'bg-orange-50 text-orange-800 border-orange-100 hover:border-orange-300'
                            }`}
                          >
                            {h.name} · {formatDistance(h.distanceKm)}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="block space-y-1.5">
                      <span className="text-xs font-bold text-gray-500 uppercase">Destination Hospital</span>
                      <input
                        type="text"
                        required
                        value={hospitalName}
                        onChange={(e) => {
                          setHospitalName(e.target.value);
                          setSelectedHospitalCoords(null);
                        }}
                        placeholder="Hospital name"
                        className="w-full px-4 py-3 rounded-xl border border-gray-200 font-medium"
                      />
                    </label>
                    <label className="block space-y-1.5">
                      <span className="text-xs font-bold text-gray-500 uppercase">Transport Method</span>
                      <select
                        value={transportMethod}
                        onChange={(e) => setTransportMethod(e.target.value)}
                        className="w-full px-4 py-3 rounded-xl border border-gray-200 font-bold bg-white"
                      >
                        <option value="Cold-Chain Courier">Cold-Chain Courier</option>
                        <option value="Emergency Ambulance">Emergency Ambulance</option>
                        <option value="Hospital Pickup">Hospital Pickup</option>
                      </select>
                    </label>
                  </div>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-bold text-gray-500 uppercase">Department / Reference</span>
                    <input
                      type="text"
                      value={recipientRef}
                      onChange={(e) => setRecipientRef(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl border border-gray-200"
                    />
                  </label>

                  <div className="flex flex-col sm:flex-row gap-3">
                    <button
                      type="submit"
                      disabled={saving}
                      className="flex-1 py-4 rounded-2xl bg-orange-600 text-white font-bold hover:bg-orange-700 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                      {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                      Dispatch &amp; Complete Journey
                    </button>
                    {selectedHospitalCoords && (
                      <a
                        href={getDirectionsUrl(selectedHospitalCoords.lat, selectedHospitalCoords.lng)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-6 py-4 rounded-2xl bg-gray-900 text-white font-bold flex items-center justify-center gap-2 hover:bg-gray-800"
                      >
                        <Navigation className="w-4 h-4" /> Route
                      </a>
                    )}
                  </div>
                </form>
              )}

              {/* Saved History */}
              {donations.length > 0 && (
                <div className="mt-8 pt-6 border-t border-gray-100">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-xs font-black uppercase tracking-widest text-gray-400">
                      Your Tracked Units ({donations.length})
                    </h4>
                    {loadingList && <Loader2 className="w-3.5 h-3.5 animate-spin text-gray-400" />}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {donations.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => {
                          setActiveId(d.id);
                          setSelectedStep(d.status === 'delivered' ? 6 : Math.min(d.currentStep + 1, 6));
                          setError(null);
                          setSuccessMsg(null);
                        }}
                        className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors flex items-center gap-2 ${
                          activeDonation?.id === d.id
                            ? 'bg-gray-900 text-white border-gray-900'
                            : 'bg-gray-50 text-gray-700 border-gray-200 hover:border-red-200'
                        }`}
                      >
                        <MapPin className="w-3 h-3" />
                        <span className="font-mono">{d.unitCode}</span>
                        <span>· {d.bloodGroup}</span>
                        <span className="opacity-75">({d.currentStep}/6)</span>
                      </button>
                    ))}
                  </div>
                  {activeDonation?.status === 'delivered' && activeDonation.distribution && (
                    <div className="mt-4 p-4 rounded-2xl bg-emerald-50 border border-emerald-100 text-xs text-emerald-900 space-y-1">
                      <p className="font-black text-emerald-700 uppercase tracking-wider">Unit Delivered Successfully</p>
                      <p>
                        Unit <strong>{activeDonation.unitCode}</strong> ({activeDonation.bloodGroup},{' '}
                        {activeDonation.testing?.component}) was stored at{' '}
                        <strong>{activeDonation.storage?.temperatureC}°C</strong> (expires{' '}
                        {activeDonation.storage?.expiryDate}) and dispatched to{' '}
                        <strong>{activeDonation.distribution.hospitalName}</strong>
                        {activeDonation.distribution.distanceKm !== null
                          ? ` (${activeDonation.distribution.distanceKm} km away)`
                          : ''}.
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Suppress unused var warning on completedStep */}
              <div className="hidden">{completedStep}</div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
