import { motion } from 'motion/react';
import { PencilRuler, CodeXml, ShieldCheck, GitBranch } from 'lucide-react';

const phases = [
  {
    title: "Design Phase",
    icon: <PencilRuler className="w-6 h-6 text-indigo-600" />,
    desc: "Creating UI/UX prototypes and designing the system architecture for high-speed data retrieval.",
    color: "bg-indigo-50 border-indigo-100"
  },
  {
    title: "Development Phase",
    icon: <CodeXml className="w-6 h-6 text-amber-600" />,
    desc: "Building modular components for donor matching and map integration.",
    color: "bg-amber-50 border-amber-100"
  },
  {
    title: "Testing Phase",
    icon: <ShieldCheck className="w-6 h-6 text-emerald-600" />,
    desc: "Conducting unit testing and User Acceptance Testing (UAT) to ensure data privacy and accuracy.",
    color: "bg-emerald-50 border-emerald-100"
  },
  {
    title: "Strategy",
    icon: <GitBranch className="w-6 h-6 text-rose-600" />,
    desc: "Utilizing Agile methodology with weekly sprints and GitHub for version control.",
    color: "bg-rose-50 border-rose-100"
  }
];

export default function Methodology() {
  return (
    <section id="methodology" className="py-24 px-6 bg-white overflow-hidden">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col lg:flex-row gap-16 items-center">
          <div className="lg:w-1/3">
             <h2 className="text-sm font-bold text-red-600 uppercase tracking-widest mb-4">Implementation</h2>
             <h3 className="text-4xl font-bold text-gray-900 tracking-tight leading-tight mb-6">Methodology & Strategy.</h3>
             <p className="text-gray-500 leading-relaxed mb-8">
               A systematic approach to building a reliable, high-performance life-saving network from the ground up.
             </p>
             <div className="p-6 rounded-3xl bg-gray-900 text-white shadow-xl">
                <span className="text-[10px] font-bold uppercase tracking-widest text-gray-400 block mb-2">Process Model</span>
                <p className="text-lg font-bold">Agile Iterative Development</p>
             </div>
          </div>
          
          <div className="lg:w-2/3 grid grid-cols-1 sm:grid-cols-2 gap-6">
            {phases.map((phase, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, x: 20 }}
                whileInView={{ opacity: 1, x: 0 }}
                transition={{ delay: idx * 0.1 }}
                viewport={{ once: true }}
                className={`p-8 rounded-[2.5rem] border ${phase.color} flex flex-col gap-4 hover:scale-[1.02] transition-all`}
              >
                <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center shadow-sm">
                  {phase.icon}
                </div>
                <h4 className="text-xl font-bold text-gray-900">{phase.title}</h4>
                <p className="text-gray-600 text-sm leading-relaxed">{phase.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
