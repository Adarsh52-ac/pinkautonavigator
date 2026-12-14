import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../services/api.js';
import { connectSocket, disconnectSocket } from '../services/socket.js';

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('pinkride_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [profile, setProfile] = useState(null);
  const [publicConfig, setPublicConfig] = useState({
    demoMode: false,
    enableGpsSimulation: false,
    serviceAreas: [],
    fareRates: null,
    emergencyHelplineNumber: '112',
  });
  const [loading, setLoading] = useState(true);

  const loadPublicConfig = useCallback(async () => {
    try {
      const { data } = await api.get('/public/config');
      setPublicConfig(data.data);
    } catch {
      // Backend might be offline initially
    }
  }, []);

  const refreshMe = useCallback(async () => {
    const token = localStorage.getItem('pinkride_access_token');
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const { data } = await api.get('/auth/me');
      setUser(data.data.user);
      setProfile(data.data.profile);
      localStorage.setItem('pinkride_user', JSON.stringify(data.data.user));
      connectSocket(token);
    } catch {
      localStorage.removeItem('pinkride_access_token');
      localStorage.removeItem('pinkride_refresh_token');
      localStorage.removeItem('pinkride_user');
      setUser(null);
      setProfile(null);
      disconnectSocket();
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPublicConfig();
    refreshMe();

    const handleExpired = () => {
      setUser(null);
      setProfile(null);
      disconnectSocket();
    };
    window.addEventListener('pinkride:session-expired', handleExpired);
    return () => window.removeEventListener('pinkride:session-expired', handleExpired);
  }, [loadPublicConfig, refreshMe]);

  const persistSession = (payload) => {
    const { user: nextUser, accessToken, refreshToken, driverProfile, customerProfile } = payload;
    localStorage.setItem('pinkride_access_token', accessToken);
    localStorage.setItem('pinkride_refresh_token', refreshToken);
    localStorage.setItem('pinkride_user', JSON.stringify(nextUser));
    setUser(nextUser);
    setProfile(driverProfile || customerProfile || null);
    connectSocket(accessToken);
    return nextUser;
  };

  const login = async (identifier, password) => {
    const { data } = await api.post('/auth/login', { identifier, password });
    return persistSession(data.data);
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // ignore network error on logout
    } finally {
      localStorage.removeItem('pinkride_access_token');
      localStorage.removeItem('pinkride_refresh_token');
      localStorage.removeItem('pinkride_user');
      setUser(null);
      setProfile(null);
      disconnectSocket();
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        setProfile,
        publicConfig,
        loadPublicConfig,
        loading,
        login,
        logout,
        persistSession,
        refreshMe,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
