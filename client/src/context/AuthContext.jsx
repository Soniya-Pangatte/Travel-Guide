import { createContext, useContext, useEffect, useState } from 'react';
import {
  AUTH_TOKEN_KEY,
  getCurrentUser,
  loginUser,
  logoutUser,
  refreshAuthSession,
  registerUser,
  updateUserProfile,
} from '../services/api';

const AuthContext = createContext(null);
const HAS_SESSION_KEY = 'roveindia_has_session';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const token = window.sessionStorage.getItem(AUTH_TOKEN_KEY);
    const hasSessionHint = window.localStorage.getItem(HAS_SESSION_KEY) === '1';

    if (!token && !hasSessionHint) {
      setLoading(false);
      return () => {
        active = false;
      };
    }

    const restore = token
      ? getCurrentUser().then((data) => data.user)
      : refreshAuthSession().then((data) => data.user);

    restore
      .then((restoredUser) => {
        if (active) setUser(restoredUser || null);
      })
      .catch(() => {
        window.sessionStorage.removeItem(AUTH_TOKEN_KEY);
        window.localStorage.removeItem(HAS_SESSION_KEY);
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function createSession(authRequest) {
    const data = await authRequest();
    const accessToken = data.tokens?.access;
    if (!accessToken || !data.user) {
      throw new Error('The server did not return a valid login session.');
    }

    window.sessionStorage.setItem(AUTH_TOKEN_KEY, accessToken);
    window.localStorage.setItem(HAS_SESSION_KEY, '1');
    setUser(data.user);
    return data.user;
  }

  function login(credentials) {
    return createSession(() => loginUser(credentials));
  }

  function register(details) {
    return createSession(() => registerUser(details));
  }

  function logout() {
    window.sessionStorage.removeItem(AUTH_TOKEN_KEY);
    window.localStorage.removeItem(HAS_SESSION_KEY);
    setUser(null);
    logoutUser().catch(() => {});
  }

  async function updateProfile(updates) {
    const data = await updateUserProfile(updates);
    setUser(data.user);
    return data.user;
  }

  async function refreshSession() {
    const data = await getCurrentUser();
    if (data?.user) setUser(data.user);
    return data?.user || null;
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, updateProfile, refreshSession }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
}
