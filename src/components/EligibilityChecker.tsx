import { motion } from 'motion/react';
import { CheckCircle2, XCircle, Info, Calendar, User, Scale } from 'lucide-react';
import { useState } from 'react';
import { useFirebase } from '../lib/FirebaseProvider';

interface EligibilityCheckerProps {
  onOpenLogin: () => void;
}

export default function EligibilityChecker({ onOpenLogin }: EligibilityCheckerProps) {
  const [age, setAge] = useState<string>('');
  const [weight, setWeight] = useState<string>('');
  const [lastDonationDate, setLastDonationDate] = useState<string>('');
  const [result, setResult] = useState<{ eligible: boolean; message: string } | null>(null);
  const { user } = useFirebase();

  const checkEligibility = () => {
    const ageNum = parseInt(age, 10);
    const weightNum = parseFloat(weight);

    if (isNaN(ageNum) || ageNum < 18 || ageNum > 65) {
      setResult({
        eligible: false,
        message: 'You must be between 18 and 65 years old to donate blood.',
      });
      return;
    }

    if (isNaN(weightNum) || weightNum < 45) {
      setResult({
        eligible: false,
        message: 'Minimum weight of 45 kg is required for safe blood donation.',
      });
      return;
    }

    if (lastDonationDate) {
      const lastDate = new Date(`${lastDonationDate}T00:00:00`);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const diffMs = today.getTime() - lastDate.getTime();
      if (diffMs < 0) {
        setResult({
          eligible: false,
          message: 'Last donation date cannot be in the future.',
        });
        return;
      }
      const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
      if (diffDays < 90) {
        setResult({
          eligible: false,
          message: `It has only been ${diffDays} days since your last donation. A minimum gap of 90 days is required.`,
        });
        return;
      }
    }

    setResult({
      eligible: true,
      message: 'You meet the basic eligibility criteria to donate blood! Proceed to the Donation Journey to complete screening.',
    });
  };

  return (
    <section id="eligibility" className="py-24 px-6 bg-white">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-16">
          <h2 className="text-sm font-bold text-red-600 uppercase tracking-widest mb-4">Donor Verification</h2>
          <h3 className="text-4xl font-bold text-gray-900 tracking-tight">Am I <span className="text-red-600">Eligible</span> to Donate?</h3>
          <p className="text-gray-500 mt-4 max-w-xl mx-auto">Check your basic eligibility criteria before registering as a donor.</p>
        </div>

        <div className="max-w-4xl mx-auto bg-gray-50 rounded-[3rem] p-8 md:p-12 border border-gray-100 shadow-sm">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
            <div className="space-y-6">
              <div className="space-y-2">
                <label className="flex items-center gap-2 text-sm font-bold text-gray-400 uppercase tracking-widest">
                  <User className="w-4 h-4 text-red-500" /> Current Age
                </label>
                <input
                  type="number"
                  min={1}
                  max={120}
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  placeholder="e.g. 25"
                  className="w-full px-6 py-4 rounded-2xl border border-gray-200 focus:outline-none focus:ring-4 focus:ring-red-100 focus:border-red-400 transition-all font-bold text-gray-900 bg-white"
                />
              </div>

              <div className="space-y-2">
                <label className="flex items-center gap-2 text-sm font-bold text-gray-400 uppercase tracking-widest">
                  <Scale className="w-4 h-4 text-red-500" /> Weight (kg)
                </label>
                <input
                  type="number"
                  min={1}
                  step="0.1"
                  value={weight}
                  onChange={(e) => setWeight(e.target.value)}
                  placeholder="e.g. 60"
                  className="w-full px-6 py-4 rounded-2xl border border-gray-200 focus:outline-none focus:ring-4 focus:ring-red-100 focus:border-red-400 transition-all font-bold text-gray-900 bg-white"
                />
              </div>

              <div className="space-y-2">
                <label className="flex items-center gap-2 text-sm font-bold text-gray-400 uppercase tracking-widest">
                  <Calendar className="w-4 h-4 text-red-500" /> Last Donation Date (Optional)
                </label>
                <input
                  type="date"
                  max={new Date().toISOString().slice(0, 10)}
                  value={lastDonationDate}
                  onChange={(e) => setLastDonationDate(e.target.value)}
                  className="w-full px-6 py-4 rounded-2xl border border-gray-200 focus:outline-none focus:ring-4 focus:ring-red-100 focus:border-red-400 transition-all font-bold text-gray-900 bg-white"
                />
                <p className="text-[10px] text-gray-400 font-medium">Leave blank if you&apos;ve never donated before.</p>
              </div>

              <button
                type="button"
                onClick={checkEligibility}
                className="w-full bg-gray-900 text-white py-5 rounded-2xl font-bold hover:bg-red-600 transition-all active:scale-95 shadow-xl shadow-gray-200"
              >
                Check My Eligibility
              </button>
            </div>

            <div className="flex flex-col justify-center">
              {result ? (
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className={`p-8 rounded-[2.5rem] border flex flex-col items-center text-center gap-6 ${
                    result.eligible
                      ? 'bg-emerald-50 border-emerald-100 text-emerald-900'
                      : 'bg-red-50 border-red-100 text-red-900'
                  }`}
                >
                  {result.eligible ? (
                    <CheckCircle2 className="w-16 h-16 text-emerald-600" />
                  ) : (
                    <XCircle className="w-16 h-16 text-red-600" />
                  )}
                  <div>
                    <h4 className="text-2xl font-bold mb-2">
                      {result.eligible ? 'Eligible!' : 'Not Eligible Yet'}
                    </h4>
                    <p className="text-sm font-medium leading-relaxed opacity-80">
                      {result.message}
                    </p>
                  </div>
                  {result.eligible && !user && (
                    <button
                      type="button"
                      onClick={onOpenLogin}
                      className="px-8 py-3 bg-emerald-600 text-white rounded-xl font-bold text-sm hover:bg-emerald-700 transition-colors shadow-lg shadow-emerald-200"
                    >
                      Register Now
                    </button>
                  )}
                  {result.eligible && user && (
                    <a
                      href="#journey"
                      className="px-8 py-3 bg-emerald-600 text-white rounded-xl font-bold text-sm hover:bg-emerald-700 transition-colors shadow-lg shadow-emerald-200"
                    >
                      Start Donation Journey
                    </a>
                  )}
                </motion.div>
              ) : (
                <div className="p-8 rounded-[2.5rem] bg-white border border-gray-100 flex flex-col items-center text-center gap-6 text-gray-400 italic">
                  <Info className="w-16 h-16 opacity-20" />
                  <p className="text-sm font-medium">Enter your details and click the button to see your eligibility status.</p>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl mx-auto">
          <div className="flex items-start gap-4 p-6 bg-gray-50 rounded-2xl border border-gray-100">
            <div className="w-8 h-8 bg-white rounded-lg flex items-center justify-center shrink-0 shadow-sm font-bold text-red-600">1</div>
            <p className="text-xs text-gray-500 font-medium">Weight must be at least 45kg to ensure safe donation for the donor.</p>
          </div>
          <div className="flex items-start gap-4 p-6 bg-gray-50 rounded-2xl border border-gray-100">
            <div className="w-8 h-8 bg-white rounded-lg flex items-center justify-center shrink-0 shadow-sm font-bold text-red-600">2</div>
            <p className="text-xs text-gray-500 font-medium">Temperature, pulse, and hemoglobin levels should be within normal limits.</p>
          </div>
          <div className="flex items-start gap-4 p-6 bg-gray-50 rounded-2xl border border-gray-100">
            <div className="w-8 h-8 bg-white rounded-lg flex items-center justify-center shrink-0 shadow-sm font-bold text-red-600">3</div>
            <p className="text-xs text-gray-500 font-medium">No history of infectious diseases or significant medical conditions.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
