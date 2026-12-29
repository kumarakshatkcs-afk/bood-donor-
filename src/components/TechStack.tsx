import { motion } from 'motion/react';
import { Layout, Server, Database, Globe } from 'lucide-react';

const techs = [
  {
    category: "Programming Language",
    items: ["JavaScript (React/React Native)", "Flutter"],
    icon: <Layout className="w-8 h-8 text-blue-600" />,
    color: "from-blue-500/10 to-blue-600/5",
    border: "border-blue-100"
  },
  {
    category: "Backend",
    items: ["Node.js with Express"],
    icon: <Server className="w-8 h-8 text-green-600" />,
    color: "from-green-500/10 to-green-600/5",
    border: "border-green-100"
  },
  {
    category: "Database",
    items: ["MongoDB or Firebase (for real-time updates)"],
    icon: <Database className="w-8 h-8 text-orange-600" />,
    color: "from-orange-500/10 to-orange-600/5",
    border: "border-orange-100"
  },
  {
    category: "APIs",
    items: ["Google Maps API", "Mapbox for location services"],
    icon: <Globe className="w-8 h-8 text-red-600" />,
    color: "from-red-500/10 to-red-600/5",
    border: "border-red-100"
  }
];

export default function TechStack() {
  return (
    <section id="tech" className="py-24 px-6 bg-white relative overflow-hidden">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-16">
          <h2 className="text-sm font-bold text-red-600 uppercase tracking-widest mb-4">Technology Stack</h2>
          <h3 className="text-4xl font-bold text-gray-900 tracking-tight">The Engine Behind the <span className="text-red-600 italic">Project</span>.</h3>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {techs.map((tech, idx) => (
            <motion.div
              key={idx}
              whileHover={{ y: -10 }}
              className={`p-8 rounded-[2.5rem] bg-gradient-to-br ${tech.color} border ${tech.border} transition-all group`}
            >
              <div className="mb-6 bg-white w-16 h-16 rounded-2xl flex items-center justify-center shadow-sm group-hover:scale-110 transition-transform">
                {tech.icon}
              </div>
              <h4 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-4">{tech.category}</h4>
              <ul className="space-y-3">
                {tech.items.map((item, i) => (
                  <li key={i} className="text-lg font-bold text-gray-900">{item}</li>
                ))}
              </ul>
            </motion.div>
          ))}
        </div>
      </div>
      
      {/* Abstract background blobs */}
      <div className="absolute top-1/4 -left-20 w-80 h-80 bg-red-100 rounded-full blur-3xl opacity-30"></div>
      <div className="absolute bottom-1/4 -right-20 w-80 h-80 bg-blue-100 rounded-full blur-3xl opacity-30"></div>
    </section>
  );
}
