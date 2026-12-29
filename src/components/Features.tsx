import { motion } from 'motion/react';
import { UserCheck, MapPin, BellRing, Smartphone } from 'lucide-react';

const features = [
  {
    icon: <UserCheck className="w-6 h-6" />,
    title: "Profile Management",
    desc: "User registration for both Donors and Recipients with secure profile verification."
  },
  {
    icon: <MapPin className="w-6 h-6" />,
    title: "GPS Discovery",
    desc: "Location-based donor discovery using real-time GPS tracking for precision mapping."
  },
  {
    icon: <BellRing className="w-6 h-6" />,
    title: "Automated Alerts",
    desc: "Instant notification alerts for urgent blood requests based on vicinity and blood group."
  },
  {
    icon: <Smartphone className="w-6 h-6" />,
    title: "Cross-Platform Scope",
    desc: "A responsive web and mobile application designed for accessibility in emergencies."
  }
];

export default function Features() {
  return (
    <section className="py-24 px-6 bg-white overflow-hidden">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-16">
          <h2 className="text-sm font-bold text-red-600 uppercase tracking-widest mb-4">Capabilities</h2>
          <h3 className="text-4xl font-bold text-gray-900 tracking-tight">Core <span className="italic">Functionalities</span>.</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {features.map((feature, idx) => (
            <motion.div
              key={idx}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.1 }}
              viewport={{ once: true }}
              className="p-8 rounded-[2.5rem] bg-gray-50 border border-gray-100 flex flex-col gap-4 group hover:bg-gray-900 transition-colors"
            >
              <div className="w-12 h-12 bg-white rounded-2x flex items-center justify-center shadow-sm group-hover:bg-red-600 transition-colors">
                <div className="text-gray-900 group-hover:text-white transition-colors">
                  {feature.icon}
                </div>
              </div>
              <h4 className="text-xl font-bold text-gray-900 group-hover:text-white transition-colors">{feature.title}</h4>
              <p className="text-gray-500 text-sm leading-relaxed group-hover:text-gray-400 transition-colors">{feature.desc}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
