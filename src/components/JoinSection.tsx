import { motion } from 'motion/react';
import { LogIn, UserPlus } from 'lucide-react';
import { useFirebase } from '../lib/FirebaseProvider';

interface JoinSectionProps {
  onOpenLogin: () => void;
  onOpenSignup: () => void;
}

export default function JoinSection({ onOpenLogin, onOpenSignup }: JoinSectionProps) {
  const { user } = useFirebase();

  return (
    <section className="py-24 px-6 bg-gray-50">
      <div className="max-w-7xl mx-auto">
        <div className="bg-white rounded-[3rem] p-12 lg:p-20 shadow-2xl shadow-red-100 border border-red-50 flex flex-col lg:flex-row items-center gap-16 relative overflow-hidden">
          <div className="flex-1 relative z-10">
            <h2 className="text-sm font-bold text-red-600 uppercase tracking-widest mb-4">Join LifeStream</h2>
            <h3 className="text-4xl lg:text-5xl font-bold text-gray-900 mb-6 tracking-tight leading-tight">
              Ready to Save <span className="text-red-600 italic">Lives</span>?
            </h3>
            <p className="text-gray-600 text-lg mb-10 leading-relaxed max-w-xl">
              Register today to become a part of our real-time donor network. Check your eligibility and register as a donor to start saving lives.
            </p>
            
            <div className="flex flex-col sm:flex-row gap-4">
              {!user ? (
                <>
                  <button 
                    onClick={onOpenSignup}
                    className="bg-red-600 text-white px-8 py-4 rounded-2xl font-bold flex items-center justify-center gap-2 hover:bg-red-700 transition-all shadow-xl shadow-red-200 active:scale-95 group"
                  >
                    Create Account <UserPlus className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                  </button>
                  <button 
                    onClick={onOpenLogin}
                    className="bg-gray-100 text-gray-900 px-8 py-4 rounded-2xl font-bold flex items-center justify-center gap-2 hover:bg-gray-200 transition-all active:scale-95"
                  >
                    Sign In <LogIn className="w-5 h-5" />
                  </button>
                </>
              ) : (
                <div className="bg-emerald-50 text-emerald-700 px-8 py-4 rounded-2xl font-bold border border-emerald-100">
                  Welcome back, {user.displayName || user.email?.split('@')[0] || 'Donor'}! You are part of the network.
                </div>
              )}
            </div>
          </div>
          
          <div className="flex-1 w-full lg:w-auto relative">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-4 pt-12">
                <motion.div 
                  whileHover={{ y: -5 }}
                  className="bg-red-50 p-6 rounded-3xl border border-red-100"
                >
                  <p className="text-2xl font-bold text-red-600 mb-1">10k+</p>
                  <p className="text-xs font-bold text-gray-500 uppercase tracking-widest">Active Donors</p>
                </motion.div>
                <motion.div 
                  whileHover={{ y: -5 }}
                  className="bg-blue-50 p-6 rounded-3xl border border-blue-100"
                >
                  <p className="text-2xl font-bold text-blue-600 mb-1">250+</p>
                  <p className="text-xs font-bold text-gray-500 uppercase tracking-widest">Hospitals</p>
                </motion.div>
              </div>
              <div className="space-y-4">
                <motion.div 
                  whileHover={{ y: -5 }}
                  className="bg-green-50 p-6 rounded-3xl border border-green-100"
                >
                  <p className="text-2xl font-bold text-green-600 mb-1">100%</p>
                  <p className="text-xs font-bold text-gray-500 uppercase tracking-widest">Verified</p>
                </motion.div>
                <motion.div 
                  whileHover={{ y: -5 }}
                  className="bg-orange-50 p-6 rounded-3xl border border-orange-100"
                >
                  <p className="text-2xl font-bold text-orange-600 mb-1">Free</p>
                  <p className="text-xs font-bold text-gray-500 uppercase tracking-widest">Always</p>
                </motion.div>
              </div>
            </div>
          </div>
          
          {/* Decorative shapes */}
          <div className="absolute top-0 right-0 w-64 h-64 bg-red-50 rounded-full blur-[100px] -translate-y-1/2 translate-x-1/2"></div>
        </div>
      </div>
    </section>
  );
}
