import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { haversineDistanceKm, reverseGeocode } from './geo';

export interface SensorCoords {
  lat: number;
  lng: number;
  accuracy: number;
  altitude: number | null;
  heading: number | null;
  speed: number | null;
  timestamp: number;
}

export type PermissionStatus = 'prompt' | 'granted' | 'denied' | 'unavailable';

interface LocationContextType {
  coords: SensorCoords | null;
  placeName: string | null;
  status: 'idle' | 'locating' | 'active' | 'error';
  error: string | null;
  permission: PermissionStatus;
  isTracking: boolean;
  compassHeading: number | null;
  compassActive: boolean;
  refreshLocation: () => void;
  toggleTracking: () => void;
  enableCompass: () => Promise<boolean>;
}

const LocationContext = createContext<LocationContextType>({
  coords: null,
  placeName: null,
  status: 'idle',
  error: null,
  permission: 'prompt',
  isTracking: false,
  compassHeading: null,
  compassActive: false,
  refreshLocation: () => {},
  toggleTracking: () => {},
  enableCompass: async () => false,
});

export const useLocation = () => useContext(LocationContext);

export const LocationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [coords, setCoords] = useState<SensorCoords | null>(null);
  const [placeName, setPlaceName] = useState<string | null>(null);
  const [status, setStatus] = useState<'idle' | 'locating' | 'active' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [permission, setPermission] = useState<PermissionStatus>(
    typeof navigator !== 'undefined' && 'geolocation' in navigator ? 'prompt' : 'unavailable'
  );
  const [isTracking, setIsTracking] = useState(true);
  const [compassHeading, setCompassHeading] = useState<number | null>(null);
  const [compassActive, setCompassActive] = useState(false);

  const watchIdRef = useRef<number | null>(null);
  const lastGeocodedRef = useRef<{ lat: number; lng: number } | null>(null);
  const compassHandlerRef = useRef<((e: DeviceOrientationEvent) => void) | null>(null);

  const handlePosition = useCallback(async (pos: GeolocationPosition) => {
    const next: SensorCoords = {
      lat: pos.coords.latitude,
      lng: pos.coords.longitude,
      accuracy: pos.coords.accuracy,
      altitude: pos.coords.altitude,
      heading: pos.coords.heading,
      speed: pos.coords.speed,
      timestamp: pos.timestamp,
    };
    setCoords(next);
    setStatus('active');
    setError(null);
    setPermission('granted');

    const prev = lastGeocodedRef.current;
    if (!prev || haversineDistanceKm(prev, next) >= 0.4) {
      lastGeocodedRef.current = { lat: next.lat, lng: next.lng };
      const resolved = await reverseGeocode(next.lat, next.lng);
      if (resolved) {
        setPlaceName(resolved);
      }
    }
  }, []);

  const handlePositionError = useCallback((err: GeolocationPositionError) => {
    setStatus('error');
    if (err.code === err.PERMISSION_DENIED) {
      setPermission('denied');
      setError('Location permission denied. Enable Location Services in Safari/browser settings to auto-sense nearby donors and hospitals.');
    } else if (err.code === err.POSITION_UNAVAILABLE) {
      setError('GPS/location signal is unavailable right now. Ensure Wi-Fi or Location Services are enabled.');
    } else if (err.code === err.TIMEOUT) {
      setError('Location sensor timed out. Click Re-sense Location to try again.');
    } else {
      setError(err.message || 'Unable to read location sensor.');
    }
  }, []);

  const stopWatch = useCallback(() => {
    if (watchIdRef.current !== null && 'geolocation' in navigator) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  }, []);

  const startWatch = useCallback(() => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setPermission('unavailable');
      setStatus('error');
      setError('This browser does not support the Geolocation API.');
      return;
    }
    stopWatch();
    setStatus((prev) => (prev === 'active' ? 'active' : 'locating'));
    setError(null);
    watchIdRef.current = navigator.geolocation.watchPosition(
      handlePosition,
      handlePositionError,
      {
        enableHighAccuracy: true,
        maximumAge: 10000,
        timeout: 15000,
      }
    );
  }, [handlePosition, handlePositionError, stopWatch]);

  const refreshLocation = useCallback(() => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setPermission('unavailable');
      setStatus('error');
      setError('This browser does not support the Geolocation API.');
      return;
    }
    setStatus('locating');
    setError(null);
    navigator.geolocation.getCurrentPosition(
      handlePosition,
      handlePositionError,
      {
        enableHighAccuracy: true,
        maximumAge: 0,
        timeout: 15000,
      }
    );
  }, [handlePosition, handlePositionError]);

  const toggleTracking = useCallback(() => {
    setIsTracking((prev) => {
      const next = !prev;
      if (next) {
        startWatch();
      } else {
        stopWatch();
      }
      return next;
    });
  }, [startWatch, stopWatch]);

  const enableCompass = useCallback(async (): Promise<boolean> => {
    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
      return false;
    }
    const OrientationCtor = DeviceOrientationEvent as typeof DeviceOrientationEvent & {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    try {
      if (typeof OrientationCtor.requestPermission === 'function') {
        const result = await OrientationCtor.requestPermission();
        if (result !== 'granted') return false;
      }
    } catch {
      return false;
    }

    if (compassHandlerRef.current) {
      window.removeEventListener('deviceorientation', compassHandlerRef.current);
    }

    const handler = (event: DeviceOrientationEvent) => {
      const webkitHeading = (event as DeviceOrientationEvent & { webkitCompassHeading?: number }).webkitCompassHeading;
      if (typeof webkitHeading === 'number' && !Number.isNaN(webkitHeading)) {
        setCompassHeading(webkitHeading);
      } else if (typeof event.alpha === 'number') {
        setCompassHeading((360 - event.alpha) % 360);
      }
    };
    compassHandlerRef.current = handler;
    window.addEventListener('deviceorientation', handler, true);
    setCompassActive(true);
    return true;
  }, []);

  // Monitor permission state once when supported
  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.permissions?.query) return;
    let mounted = true;
    navigator.permissions
      .query({ name: 'geolocation' as PermissionName })
      .then((res) => {
        if (!mounted) return;
        setPermission(res.state as PermissionStatus);
        res.onchange = () => {
          if (!mounted) return;
          setPermission(res.state as PermissionStatus);
          if (res.state === 'granted') {
            startWatch();
          }
        };
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [startWatch]);

  // Auto-start GPS sensing on mount
  useEffect(() => {
    if (isTracking) {
      startWatch();
    }
    return () => {
      stopWatch();
      if (compassHandlerRef.current) {
        window.removeEventListener('deviceorientation', compassHandlerRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <LocationContext.Provider
      value={{
        coords,
        placeName,
        status,
        error,
        permission,
        isTracking,
        compassHeading,
        compassActive,
        refreshLocation,
        toggleTracking,
        enableCompass,
      }}
    >
      {children}
    </LocationContext.Provider>
  );
};
