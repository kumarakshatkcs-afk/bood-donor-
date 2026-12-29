/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import About from './components/About';
import Journey from './components/Journey';
import MapsView from './components/MapsView';
import FindDonor from './components/FindDonor';
import ProblemStatement from './components/ProblemStatement';
import Features from './components/Features';
import SOSSection from './components/SOSSection';
import Impact from './components/Impact';
import EligibilityChecker from './components/EligibilityChecker';
import HospitalSearch from './components/HospitalSearch';
import JoinSection from './components/JoinSection';
import Conclusion from './components/Conclusion';
import Footer from './components/Footer';
import LoginModal, { AuthMode } from './components/LoginModal';

export default function App() {
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [authMode, setAuthMode] = useState<AuthMode>('login');
  const [selectedBloodGroup, setSelectedBloodGroup] = useState<string>('ALL');

  const openAuthModal = (mode: AuthMode = 'login') => {
    setAuthMode(mode);
    setIsLoginOpen(true);
  };

  const scrollToFindDonor = (bloodGroup?: string) => {
    if (bloodGroup) {
      setSelectedBloodGroup(bloodGroup);
    }
    const el = document.getElementById('find-donor');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="min-h-screen bg-white selection:bg-red-100 selection:text-red-900 font-sans antialiased text-gray-900">
      <Navbar
        onOpenLogin={() => openAuthModal('login')}
        onFindDonor={() => scrollToFindDonor()}
      />
      <main>
        <Hero onSearchBloodGroup={(group) => scrollToFindDonor(group)} />
        <About />
        <ProblemStatement />
        <Features />
        <Journey onOpenLogin={() => openAuthModal('signup')} />
        <MapsView />
        <FindDonor
          selectedBloodGroup={selectedBloodGroup}
          onBloodGroupChange={setSelectedBloodGroup}
          onOpenLogin={() => openAuthModal('signup')}
        />
        <HospitalSearch />
        <SOSSection onOpenLogin={() => openAuthModal('login')} />
        <Impact />
        <EligibilityChecker onOpenLogin={() => openAuthModal('signup')} />
        <JoinSection
          onOpenLogin={() => openAuthModal('login')}
          onOpenSignup={() => openAuthModal('signup')}
        />
        <Conclusion />
      </main>
      <Footer />

      <LoginModal
        isOpen={isLoginOpen}
        initialMode={authMode}
        onClose={() => setIsLoginOpen(false)}
      />
    </div>
  );
}
