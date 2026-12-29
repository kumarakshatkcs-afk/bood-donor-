import { motion } from 'motion/react';
import { Heart } from 'lucide-react';

export default function Conclusion() {
  return (
    <section className="py-24 px-6 bg-red-600 relative overflow-hidden">
      <div className="max-w-4xl mx-auto text-center relative z-10">
        <motion.div
           initial={{ opacity: 0, scale: 0.8 }}
           whileInView={{ opacity: 1, scale: 1 }}
           viewport={{ once: true }}
           className="w-20 h-20 bg-white rounded-3xl flex items-center justify-center mx-auto mb-8 shadow-2xl"
        >
          <Heart className="text-red-600 w-10 h-10 fill-current" />
        </motion.div>
        
        <h2 className="text-sm font-bold text-red-100 uppercase tracking-widest mb-4">Final Statement</h2>
        <h3 className="text-5xl font-bold text-white tracking-tight mb-8 leading-tight">
          Conclusion
        </h3>
        
        <p className="text-2xl text-red-50 font-medium leading-relaxed mb-12">
          "The Blood Donor Network provides a scalable, tech-driven solution to a critical healthcare challenge."
        </p>
        
        <div className="flex flex-wrap justify-center gap-4">
           <button className="bg-white text-red-600 px-10 py-5 rounded-2xl font-bold hover:bg-red-50 transition-all shadow-xl active:scale-95 leading-none">
             Explore Documentation
           </button>
           <button className="bg-red-700 text-white border border-red-500 px-10 py-5 rounded-2xl font-bold hover:bg-red-800 transition-all leading-none">
             Connect on GitHub
           </button>
        </div>
      </div>
      
      {/* Decorative background elements */}
      <div className="absolute top-0 left-0 w-full h-full opacity-10 pointer-events-none">
        <div className="absolute top-1/2 left-1/4 w-96 h-96 bg-white rounded-full blur-[120px]"></div>
        <div className="absolute bottom-1/2 right-1/4 w-96 h-96 bg-white rounded-full blur-[120px]"></div>
      </div>
    </section>
  );
}
