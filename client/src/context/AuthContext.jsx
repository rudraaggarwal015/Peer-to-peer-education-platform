import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { apiFetch, getToken, setToken } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [skills, setSkills] = useState([]);
  const [trust, setTrust] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshMe = useCallback(async () => {
    const token = getToken();
    if (!token) {
      setUser(null);
      setSkills([]);
      setTrust(null);
      setLoading(false);
      return null;
    }
    try {
      const data = await apiFetch('/api/auth/me');
      setUser(data.user);
      setSkills(data.skills || []);
      setTrust(data.trust || null);
      return data;
    } catch {
      setToken(null);
      setUser(null);
      setSkills([]);
      setTrust(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  const login = async (email, password) => {
    const data = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setToken(data.token);
    setUser(data.user);
    setSkills(data.skills || []);
    setTrust(data.trust || null);
    return data;
  };

  const signup = async (payload) => {
    const data = await apiFetch('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setToken(data.token);
    setUser(data.user);
    setSkills(data.skills || []);
    setTrust(data.trust || null);
    return data;
  };

  const verifyEmail = async () => {
    const data = await apiFetch('/api/auth/verify-email', { method: 'POST' });
    setUser(data.user);
    setTrust(data.trust || null);
    return data;
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    setSkills([]);
    setTrust(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        skills,
        trust,
        loading,
        login,
        signup,
        verifyEmail,
        logout,
        refreshMe,
        setUser,
        setSkills,
        setTrust,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
