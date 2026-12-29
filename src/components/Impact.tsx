import { motion } from 'motion/react';
import { HeartHandshake, Rocket, Sparkles, Globe } from 'lucide-react';

export default function Impact() {
  return (
    <section id="impact" className="py-24 px-6 bg-white overflow-hidden">
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
          <div className="relative">
            <div className="grid grid-cols-2 gap-4">
              <motion.div 
                whileHover={{ scale: 1.05 }}
                className="aspect-square rounded-[3rem] bg-red-600 overflow-hidden relative group shadow-2xl shadow-red-200"
              >
                <img src="https://picsum.photos/seed/community/400/400" className="w-full h-full object-cover opacity-60 mix-blend-overlay grayscale group-hover:grayscale-0 transition-all duration-700" alt="Community help" referrerPolicy="no-referrer" />
                <div className="absolute inset-0 p-8 flex flex-col justify-end">
                  <HeartHandshake className="text-white w-10 h-10 mb-4" />
                  <h4 className="text-white font-bold text-xl leading-snug">Empowering Local Communities</h4>
                </div>
              </motion.div>
              <div className="pt-12">
                <motion.div 
                  whileHover={{ scale: 1.05 }}
                  className="aspect-square rounded-[3rem] bg-gray-900 overflow-hidden relative group shadow-2xl shadow-gray-200"
                >
                  <img src="https://picsum.photos/seed/future/400/400" className="w-full h-full object-cover opacity-40 mix-blend-overlay grayscale group-hover:grayscale-0 transition-all duration-700" alt="Future tech" referrerPolicy="no-referrer" />
                  <div className="absolute inset-0 p-8 flex flex-col justify-end">
                    <Globe className="text-white w-10 h-10 mb-4" />
                    <h4 className="text-white font-bold text-xl leading-snug">Scalable Tier-2/3 Deployment</h4>
                  </div>
                </motion.div>
              </div>
            </div>
            
            {/* Background decoration */}
            <div className="absolute -z-10 top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[120%] h-[120%] bg-red-50 rounded-full blur-[120px] opacity-50"></div>
          </div>
          
          <div>
            <h2 className="text-sm font-bold text-red-600 uppercase tracking-widest mb-4">Impact & Future Scope</h2>
            <h3 className="text-4xl font-bold text-gray-900 tracking-tight leading-tight mb-8">Saving Lives at Scale, Driven by <span className="text-red-600 font-serif italic uppercase tracking-tighter">Compassion</span>.</h3>
            
            <div className="space-y-10">
              <div className="flex gap-5 group">
                <div className="w-14 h-14 rounded-2xl bg-red-50 flex items-center justify-center shrink-0 group-hover:bg-red-600 transition-colors">
                  <HeartHandshake className="text-red-600 w-6 h-6 group-hover:text-white transition-colors" />
                </div>
                <div>
                  <h4 className="text-xl font-bold text-gray-900 mb-2">Empowered Impact</h4>
                  <p className="text-gray-600 leading-relaxed">Empowers communities with a self-sustaining life-saving tool that bridges the critical communication gap.</p>
                </div>
              </div>
              
              <div className="flex gap-5 group">
                <div className="w-14 h-14 rounded-2xl bg-blue-50 flex items-center justify-center shrink-0 group-hover:bg-blue-600 transition-colors">
                  <Sparkles className="text-blue-600 w-6 h-6 group-hover:text-white transition-colors" />
                </div>
                <div>
                  <h4 className="text-xl font-bold text-gray-900 mb-2">AI Forecasting</h4>
                  <p className="text-gray-600 leading-relaxed">Future scope includes integrating AI-based predictive analytics to forecast blood demand in specific regions.</p>
                </div>
              </div>
              
              <div className="flex gap-5 group">
                <div className="w-14 h-14 rounded-2xl bg-indigo-50 flex items-center justify-center shrink-0 group-hover:bg-indigo-600 transition-colors">
                  <Rocket className="text-indigo-600 w-6 h-6 group-hover:text-white transition-colors" />
                </div>
                <div>
                  <h4 className="text-xl font-bold text-gray-900 mb-2">Open-Source Scaling</h4>
                  <p className="text-gray-600 leading-relaxed">Potential for open-source contribution or a full product launch targeting Tier-2 and Tier-3 cities.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
