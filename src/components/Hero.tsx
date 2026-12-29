import { FormEvent, useState } from 'react';
import { motion } from 'motion/react';
import { MapPin, Search, ArrowRight, ShieldCheck, LocateFixed } from 'lucide-react';
import { useLocation } from '../lib/LocationProvider';
import { BLOOD_GROUPS } from '../lib/geo';

interface HeroProps {
  onSearchBloodGroup: (group: string) => void;
}

export default function Hero({ onSearchBloodGroup }: HeroProps) {
  const { coords, placeName, status, refreshLocation } = useLocation();
  const [query, setQuery] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const normalized = query.trim().toUpperCase();
    const matched = BLOOD_GROUPS.find((bg) => bg === normalized);
    onSearchBloodGroup(matched || 'ALL');
  };

  return (
    <section className="pt-32 pb-20 px-6 bg-radial-[at_50%_-20%] from-red-50 to-white overflow-hidden">
      <div className="max-w-7xl mx-auto flex flex-col lg:flex-row items-center gap-12">
        <div className="flex-1 text-center lg:text-left">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="inline-flex items-center gap-2 bg-red-100 text-red-700 px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-widest mb-6"
          >
            <ShieldCheck className="w-4 h-4" />
            Empowering Lives Through Real-Time Sensors
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-5xl lg:text-7xl font-bold text-gray-900 leading-[1.1] mb-6 tracking-tight"
          >
            LifeStream: <br />
            <span className="text-red-600 underline decoration-red-200 underline-offset-8 italic">(Location-Based)</span>
          </motion.h1>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="flex flex-col gap-1 mb-10 text-gray-500 font-medium"
          >
            <p className="text-lg">REAL-TIME BLOOD DONOR NETWORK</p>
          </motion.div>

          <motion.form
            onSubmit={handleSubmit}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-4 mb-12"
          >
            <div className="relative w-full sm:w-80 group">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-red-600 transition-colors" />
              <input
                type="text"
                list="hero-blood-groups"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search blood group (e.g. O+)"
                className="w-full pl-12 pr-4 py-4 rounded-2xl border border-gray-200 focus:outline-none focus:ring-4 focus:ring-red-100 focus:border-red-400 transition-all text-gray-900"
              />
              <datalist id="hero-blood-groups">
                {BLOOD_GROUPS.map((bg) => (
                  <option key={bg} value={bg} />
                ))}
              </datalist>
            </div>
            <button
              type="submit"
              className="w-full sm:w-auto bg-gray-900 text-white px-8 py-4 rounded-2xl font-bold flex items-center justify-center gap-2 hover:bg-gray-800 transition-all active:scale-95 shadow-xl shadow-gray-200"
            >
              Find Nearby Donors <ArrowRight className="w-5 h-5" />
            </button>
          </motion.form>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 }}
            className="flex flex-wrap items-center justify-center lg:justify-start gap-8 border-t border-gray-100 pt-8"
          >
            <div className="flex flex-col">
              <span className="text-[10px] uppercase font-bold tracking-widest text-gray-400 mb-1">GPS Sensor</span>
              <span className="font-bold text-gray-900 flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full ${status === 'active' ? 'bg-emerald-500 animate-pulse' : status === 'locating' ? 'bg-amber-400 animate-pulse' : 'bg-gray-300'}`} />
                {status === 'active'
                  ? `±${Math.round(coords?.accuracy ?? 0)}m accuracy`
                  : status === 'locating'
                    ? 'Acquiring fix...'
                    : 'Waiting for permission'}
              </span>
            </div>
            <div className="flex flex-col border-l border-gray-100 pl-8">
              <span className="text-[10px] uppercase font-bold tracking-widest text-gray-400 mb-1">Detected Area</span>
              <button
                type="button"
                onClick={refreshLocation}
                className="font-bold text-gray-900 hover:text-red-600 transition-colors flex items-center gap-1.5 text-left"
              >
                <LocateFixed className="w-3.5 h-3.5 text-red-600" />
                {placeName || (coords ? `${coords.lat.toFixed(3)}, ${coords.lng.toFixed(3)}` : 'Detect Location')}
              </button>
            </div>
          </motion.div>
        </div>

        <div className="flex-1 relative">
          <motion.div
            initial={{ opacity: 0, x: 50 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8, ease: 'easeOut' }}
            className="relative z-10 rounded-[2.5rem] overflow-hidden shadow-2xl shadow-red-200/50 border-8 border-white bg-white aspect-[4/3] flex items-center justify-center group"
          >
            <img
              src="https://picsum.photos/seed/donation/800/600"
              alt="Blood donor network"
              className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
              referrerPolicy="no-referrer"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent flex flex-col justify-end p-8">
              <div className="bg-black/40 backdrop-blur-md border border-white/25 rounded-2xl p-4 inline-flex items-center gap-3 w-fit">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${status === 'active' ? 'bg-emerald-600 animate-pulse' : 'bg-red-600'}`}>
                  <MapPin className="text-white w-5 h-5" />
                </div>
                <div>
                  <p className="text-white font-bold text-sm leading-none">
                    {placeName ? `${placeName} Live` : status === 'locating' ? 'Sensing Your Location...' : 'Auto-Sense Location'}
                  </p>
                  <p className="text-white/80 text-[10px] font-bold uppercase tracking-wider mt-1">
                    {coords
                      ? `${coords.lat.toFixed(4)}°, ${coords.lng.toFixed(4)}° • Real-time GPS`
                      : 'Grant location access for live donor matching'}
                  </p>
                </div>
              </div>
            </div>
          </motion.div>

          <div className="absolute -top-10 -left-10 w-40 h-40 bg-red-600/5 rounded-full blur-3xl"></div>
          <div className="absolute -bottom-10 -right-10 w-60 h-60 bg-blue-600/5 rounded-full blur-3xl"></div>
        </div>
      </div>
    </section>
  );
}
