import { motion } from 'motion/react';
import { Target, Users, Zap, BookOpen } from 'lucide-react';

export default function About() {
  const sections = [
    {
      icon: <BookOpen className="w-6 h-6 text-red-600" />,
      title: "Overview",
      description: "A digital ecosystem designed to bridge the gap between blood donors and recipients using real-time geolocation."
    },
    {
      icon: <Zap className="w-6 h-6 text-red-600" />,
      title: "Purpose",
      description: "To eliminate delays in finding compatible blood donors during emergencies."
    },
    {
      icon: <Target className="w-6 h-6 text-red-600" />,
      title: "Objectives",
      description: "Implementing a location-based search algorithm for immediate assistance and enhancing real-world problem-solving and software development."
    }
  ];

  return (
    <section id="about" className="py-24 px-6 bg-white">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-16">
          <h2 className="text-sm font-bold text-red-600 uppercase tracking-widest mb-4">Introduction</h2>
          <h3 className="text-4xl font-bold text-gray-900 tracking-tight">The Vision of the <span className="italic">Proposal</span>.</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {sections.map((section, idx) => (
            <motion.div 
              key={idx}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.1 }}
              viewport={{ once: true }}
              className="p-8 rounded-[2.5rem] bg-gray-50 border border-gray-100 hover:border-red-100 hover:bg-white hover:shadow-xl hover:shadow-red-100/50 transition-all group"
            >
              <div className="w-14 h-14 bg-white rounded-2xl flex items-center justify-center shadow-sm mb-6 group-hover:scale-110 transition-transform">
                {section.icon}
              </div>
              <h4 className="text-xl font-bold text-gray-900 mb-4">{section.title}</h4>
              <p className="text-gray-600 leading-relaxed">{section.description}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
