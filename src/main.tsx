import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import 'leaflet/dist/leaflet.css';
import App from './App.tsx';
import './index.css';
import { FirebaseProvider } from './lib/FirebaseProvider';
import { LocationProvider } from './lib/LocationProvider';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <FirebaseProvider>
      <LocationProvider>
        <App />
      </LocationProvider>
    </FirebaseProvider>
  </StrictMode>,
);
