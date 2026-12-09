import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { apiRequest } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [pendingInvites, setPendingInvites] = useState(0);
  const [loading, setLoading] = useState(true);

  const refreshMe = useCallback(async () => {
    const token = localStorage.getItem('teamup_access_token');
    if (!token) {
      setUser(null);
      setLoading(false);
      return null;
    }
    try {
      const data = await apiRequest('/auth/me');
      setUser(data.user);
      setUnreadNotifications(data.unreadNotifications || 0);
      setPendingInvites(data.pendingInvites || 0);
      return data.user;
    } catch {
      localStorage.removeItem('teamup_access_token');
      localStorage.removeItem('teamup_refresh_token');
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  const login = async (email, password) => {
    const data = await apiRequest('/auth/login', {
      method: 'POST',
      body: { email, password },
    });
    localStorage.setItem('teamup_access_token', data.accessToken);
    localStorage.setItem('teamup_refresh_token', data.refreshToken);
    setUser(data.user);
    await refreshMe();
    return data.user;
  };

  const register = async (payload) => {
    const data = await apiRequest('/auth/register', {
      method: 'POST',
      body: payload,
    });
    localStorage.setItem('teamup_access_token', data.accessToken);
    localStorage.setItem('teamup_refresh_token', data.refreshToken);
    setUser(data.user);
    return data.user;
  };

  const logout = async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    localStorage.removeItem('teamup_access_token');
    localStorage.removeItem('teamup_refresh_token');
    setUser(null);
    setUnreadNotifications(0);
    setPendingInvites(0);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        loading,
        unreadNotifications,
        setUnreadNotifications,
        pendingInvites,
        setPendingInvites,
        refreshMe,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
