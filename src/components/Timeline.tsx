import { motion } from 'motion/react';
import { Calendar } from 'lucide-react';

const events = [
  { week: "Week 1-2", title: "Requirement Analysis", desc: "Requirement analysis and UI/UX design." },
  { week: "Week 3-6", title: "Modular Development", desc: "Modular development (Backend, Frontend, Map Integration)." },
  { week: "Week 7", title: "Testing Phase", desc: "Integration testing and bug fixes." },
  { week: "Week 8", title: "Presentation Phase", desc: "Final deployment and project presentation." },
];

export default function Timeline() {
  return (
    <section id="timeline" className="py-24 px-6 bg-gray-50 overflow-hidden">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row gap-12 items-start">
          <div className="md:w-1/3">
            <h2 className="text-sm font-bold text-red-600 uppercase tracking-widest mb-4">Project Roadmap</h2>
            <h3 className="text-4xl font-bold text-gray-900 tracking-tight leading-tight mb-6">Execution from Vision to <span className="italic">Reality</span>.</h3>
            <p className="text-gray-500 mb-8">A focused 8-week timeline starting Jan 2025, optimized for rapid development and high impact.</p>
            <div className="inline-flex items-center gap-2 bg-white px-4 py-2 rounded-xl shadow-sm border border-gray-100 italic text-sm text-gray-600">
               <Calendar className="w-4 h-4" /> Start Date: 20 Jan 2025
            </div>
          </div>
          
          <div className="md:w-2/3 space-y-8">
            {events.map((event, idx) => (
              <motion.div 
                key={idx}
                initial={{ opacity: 0, x: 50 }}
                whileInView={{ opacity: 1, x: 0 }}
                transition={{ delay: idx * 0.1 }}
                viewport={{ once: true }}
                className="flex items-start gap-6 group"
              >
                <div className="flex flex-col items-center">
                  <div className="w-12 h-12 bg-red-600 rounded-2xl flex items-center justify-center text-white font-bold shadow-lg shadow-red-200 shrink-0">
                    {idx + 1}
                  </div>
                  {idx < events.length - 1 && <div className="w-0.5 h-full bg-gray-200 my-2"></div>}
                </div>
                <div className="pb-8">
                  <span className="text-xs font-bold text-red-600 uppercase tracking-widest mb-1 block">{event.week}</span>
                  <h4 className="text-xl font-bold text-gray-900 mb-2 group-hover:text-red-600 transition-colors">{event.title}</h4>
                  <p className="text-gray-500 leading-relaxed max-w-lg">{event.desc}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
