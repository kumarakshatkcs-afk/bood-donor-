import { Heart } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="bg-gray-900 py-20 px-6 overflow-hidden relative">
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-12 mb-16">
          <div className="col-span-1 md:col-span-2">
            <div className="flex items-center gap-2 mb-6">
              <div className="w-12 h-12 bg-red-600 rounded-2xl flex items-center justify-center">
                <Heart className="text-white w-7 h-7 fill-current" />
              </div>
              <span className="text-2xl font-bold tracking-tight text-white leading-none">
                LifeStream
              </span>
            </div>
            <p className="text-gray-400 max-w-sm leading-relaxed mb-8">
              A location-based blood donor network missioned to bridge gaps in emergency healthcare through real-time geolocation and immediate donor discovery.
            </p>
          </div>
          
          <div>
            <h4 className="text-white font-bold mb-6 uppercase tracking-widest text-xs">Platform</h4>
            <ul className="space-y-4 text-sm text-gray-400 font-medium">
              <li>Donor Network</li>
              <li>Recipient Portal</li>
              <li>Real-time Mapping</li>
              <li>Emergency Alerts</li>
            </ul>
          </div>
          
          <div>
            <h4 className="text-white font-bold mb-6 uppercase tracking-widest text-xs">Resources</h4>
            <ul className="space-y-4 text-sm text-gray-400 font-medium">
              <li>Documentation</li>
              <li>API Reference</li>
              <li>Donor Policy</li>
              <li>Contact Support</li>
            </ul>
          </div>
        </div>
        
        <div className="pt-8 border-t border-gray-800 flex flex-col md:flex-row justify-between items-center gap-6">
          <p className="text-xs text-gray-500 font-medium uppercase tracking-widest">
            © 2025 LifeStream. Scalable Tech-Driven Solution.
          </p>
          <div className="flex flex-wrap justify-center gap-4 text-[10px] text-gray-500 font-bold uppercase tracking-widest bg-white/5 px-4 py-2 rounded-full">
             <span className="text-gray-400">References:</span>
             <span className="text-gray-300">Research Papers</span>
             <span className="text-gray-300">Medical Journals</span>
             <span className="text-gray-300">Technical Documentation</span>
          </div>
          <div className="flex gap-8 text-xs text-gray-500 font-bold uppercase tracking-widest">
             <a href="#" className="hover:text-red-600 transition-colors">Privacy</a>
             <a href="#" className="hover:text-red-600 transition-colors">Terms</a>
          </div>
        </div>
      </div>
      
      {/* Decorative pulse */}
      <div className="absolute -bottom-20 -right-20 w-80 h-80 bg-red-600/10 rounded-full blur-[100px] animate-pulse"></div>
    </footer>
  );
}
