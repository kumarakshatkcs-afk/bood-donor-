import { motion } from 'motion/react';
import { AlertCircle, Clock } from 'lucide-react';

export default function ProblemStatement() {
  return (
    <section className="py-24 px-6 bg-red-50/50">
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="text-sm font-bold text-red-600 uppercase tracking-widest mb-4">The Challenge</h2>
            <h3 className="text-4xl font-bold text-gray-900 mb-8 tracking-tight">Addressing Critical <span className="text-red-600">Gaps</span>.</h3>
            
            <div className="space-y-6">
              <div className="bg-white p-8 rounded-3xl border border-red-100 shadow-sm">
                <div className="flex gap-4 mb-4">
                  <div className="w-10 h-10 bg-red-100 rounded-xl flex items-center justify-center shrink-0">
                    <AlertCircle className="text-red-600 w-6 h-6" />
                  </div>
                  <h4 className="text-xl font-bold text-gray-900">Context</h4>
                </div>
                <p className="text-gray-600 leading-relaxed">
                  While social media and manual registries exist, they often lack real-time location tracking and verified donor availability.
                </p>
              </div>

              <div className="bg-white p-8 rounded-3xl border border-red-100 shadow-sm relative overflow-hidden group">
                <div className="flex gap-4 mb-4">
                  <div className="w-10 h-10 bg-red-100 rounded-xl flex items-center justify-center shrink-0">
                    <Clock className="text-red-600 w-6 h-6" />
                  </div>
                  <h4 className="text-xl font-bold text-gray-900">Problem Statement</h4>
                </div>
                <p className="text-gray-600 leading-relaxed">
                  In critical situations, finding a "live" donor in the immediate vicinity is difficult, leading to life-threatening delays.
                </p>
                <div className="absolute top-0 right-0 w-2 h-full bg-red-600 transition-all group-hover:w-3"></div>
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            className="rounded-[3rem] overflow-hidden shadow-2xl"
          >
            <img 
              src="https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?q=80&w=2653&auto=format&fit=crop" 
              alt="Emergency healthcare" 
              className="w-full h-full object-cover aspect-[4/3] grayscale hover:grayscale-0 transition-all duration-700" 
              referrerPolicy="no-referrer"
            />
          </motion.div>
        </div>
      </div>
    </section>
  );
}
