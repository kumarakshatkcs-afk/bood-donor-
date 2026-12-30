import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

export interface AppUser {
  uid: string;
  displayName: string;
  name: string;
  email: string | null;
  photoURL: string | null;
  bloodGroup: string;
  isDonor: boolean;
  location: { lat: number; lng: number; geohash: string } | null;
  lastDonationDate: string | null;
  createdAt?: string;
}

export interface SignupParams {
  name: string;
  email: string;
  password: string;
  bloodGroup: string;
  location?: { lat: number; lng: number; geohash: string } | null;
}

interface AuthContextType {
  user: AppUser | null;
  loading: boolean;
  dataVersion: number;
  bumpDataVersion: () => void;
  login: (email: string, password: string) => Promise<AppUser>;
  signup: (params: SignupParams) => Promise<AppUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  dataVersion: 0,
  bumpDataVersion: () => {},
  login: async () => {
    throw new Error('Auth provider not mounted');
  },
  signup: async () => {
    throw new Error('Auth provider not mounted');
  },
  logout: async () => {},
  refreshUser: async () => {},
});

export const useFirebase = () => useContext(AuthContext);

async function parseJsonResponse(res: Response) {
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error(
      res.ok
        ? 'Auth server returned an unexpected response. Make sure the app is running with "npm run dev" or "npm start".'
        : `Auth server unavailable (${res.status}). Start the server with "npm run dev" or "npm start".`
    );
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data;
}

export const FirebaseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [dataVersion, setDataVersion] = useState(0);

  const bumpDataVersion = useCallback(() => {
    setDataVersion((v) => v + 1);
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me', { credentials: 'same-origin' });
      const data = await parseJsonResponse(res);
      setUser(data.user || null);
    } catch (err) {
      console.error('Failed to check session:', err);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const login = useCallback(async (email: string, password: string): Promise<AppUser> => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ email, password }),
    });
    const data = await parseJsonResponse(res);
    if (!data?.user?.uid) {
      throw new Error('Sign in failed: server did not return a user session.');
    }
    setUser(data.user);
    setDataVersion((v) => v + 1);
    return data.user;
  }, []);

  const signup = useCallback(async (params: SignupParams): Promise<AppUser> => {
    const res = await fetch('/api/auth/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify(params),
    });
    const data = await parseJsonResponse(res);
    if (!data?.user?.uid) {
      throw new Error('Sign up failed: server did not return a user session.');
    }
    setUser(data.user);
    setDataVersion((v) => v + 1);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'same-origin',
    });
    setUser(null);
    setDataVersion((v) => v + 1);
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, loading, dataVersion, bumpDataVersion, login, signup, logout, refreshUser }}
    >
      {children}
    </AuthContext.Provider>
  );
};
