import { Heart, User, LogOut, MapPin } from 'lucide-react';
import { motion } from 'motion/react';
import { useFirebase } from '../lib/FirebaseProvider';
import { useLocation } from '../lib/LocationProvider';

interface NavbarProps {
  onOpenLogin: () => void;
  onFindDonor: () => void;
}

export default function Navbar({ onOpenLogin, onFindDonor }: NavbarProps) {
  const { user, logout } = useFirebase();
  const { status, placeName } = useLocation();

  const handleLogout = async () => {
    try {
      await logout();
    } catch (error) {
      console.error('Sign out failed:', error);
    }
  };

  return (
    <motion.nav
      initial={{ y: -20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      className="fixed top-0 left-0 right-0 z-[1000] bg-white/85 backdrop-blur-md border-b border-gray-100 h-16 flex items-center px-6"
    >
      <div className="max-w-7xl mx-auto w-full flex justify-between items-center gap-4">
        <div className="flex items-center gap-2 cursor-pointer" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
          <div className="w-10 h-10 bg-red-600 rounded-xl flex items-center justify-center shadow-lg shadow-red-100">
            <Heart className="text-white w-6 h-6 fill-current" />
          </div>
          <div className="flex flex-col">
            <span className="text-xl font-bold tracking-tight text-gray-900 leading-none">
              LifeStream
            </span>
            <span className="text-[10px] font-semibold text-gray-500 flex items-center gap-1 mt-0.5 max-w-[160px] truncate">
              <MapPin className={`w-2.5 h-2.5 shrink-0 ${status === 'active' ? 'text-emerald-600' : 'text-gray-400'}`} />
              {status === 'active' ? (placeName || 'GPS Active') : status === 'locating' ? 'Sensing GPS...' : 'GPS Off'}
            </span>
          </div>
        </div>

        <div className="hidden md:flex items-center gap-7 text-sm font-medium text-gray-600">
          <a href="#about" className="hover:text-red-600 transition-all hover:translate-y-[-1px]">About</a>
          <a href="#live-map" className="hover:text-red-600 transition-all hover:translate-y-[-1px]">Live Map</a>
          <a href="#find-donor" className="hover:text-red-600 transition-all hover:translate-y-[-1px]">Find Donor</a>
          <a href="#hospitals" className="hover:text-red-600 transition-all hover:translate-y-[-1px]">Hospitals</a>
          <a href="#eligibility" className="hover:text-red-600 transition-all hover:translate-y-[-1px]">Eligible</a>
          <a href="#sos" className="hover:text-red-600 transition-all hover:translate-y-[-1px] font-bold text-red-600">SOS</a>
        </div>

        <div className="flex items-center gap-3">
          {user ? (
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                {user.photoURL ? (
                  <img src={user.photoURL} alt={user.displayName || ''} className="w-8 h-8 rounded-full border border-gray-100 shadow-sm" />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-red-50 flex items-center justify-center text-red-600 font-black text-xs border border-red-100">
                    {user.bloodGroup || <User className="w-4 h-4 text-gray-400" />}
                  </div>
                )}
                <span className="text-sm font-bold text-gray-900 hidden sm:inline">
                  {user.displayName?.split(' ')[0] || user.email?.split('@')[0] || 'Account'}
                </span>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors text-gray-500 hover:text-red-600"
                title="Sign Out"
                aria-label="Sign Out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenLogin}
              className="text-sm font-bold text-gray-600 hover:text-red-600 transition-colors flex items-center gap-2"
            >
              <User className="w-4 h-4" /> Sign In
            </button>
          )}
          <button
            type="button"
            onClick={onFindDonor}
            className="bg-red-600 text-white px-5 py-2.5 rounded-xl text-sm font-bold hover:bg-red-700 transition-all shadow-lg shadow-red-200 active:scale-95 leading-none whitespace-nowrap"
          >
            Find Donor
          </button>
        </div>
      </div>
    </motion.nav>
  );
}
