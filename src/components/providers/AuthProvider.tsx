'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { AuthUser, TutorPermissionKey } from '@/types';
import { apiClient } from '@/lib/apiClient';
import { useRouter } from 'next/navigation';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  refreshUser: () => Promise<void>;
  setUser: (u: AuthUser | null) => void;
  logout: () => Promise<void>;
  hasTutorPermission: (key: TutorPermissionKey) => boolean;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  refreshUser: async () => {},
  setUser: () => {},
  logout: async () => {},
  hasTutorPermission: () => true,
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUserState] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  const setUser = useCallback((nextUser: AuthUser | null) => {
    setUserState((prevUser) => {
      if (prevUser?.id !== nextUser?.id) {
        apiClient.clearCache();
      }
      return nextUser;
    });
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await apiClient.get<{ success: boolean; user: AuthUser }>('/api/auth/me', {
        force: true,
      });
      setUser(res.user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [setUser]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const logout = useCallback(async () => {
    apiClient.clearCache();
    try {
      await apiClient.post('/api/auth/logout');
    } catch {
      // Ignore logout network issues
    }
    setUser(null);
    router.replace('/');
  }, [router, setUser]);

  const hasTutorPermission = useCallback(
    (key: TutorPermissionKey) => {
      if (!user || user.role !== 'tutor') return true;
      if (!Array.isArray(user.tutorPermissions)) return true;
      return user.tutorPermissions.includes(key);
    },
    [user]
  );

  const value = useMemo(
    () => ({ user, loading, refreshUser, setUser, logout, hasTutorPermission }),
    [user, loading, refreshUser, setUser, logout, hasTutorPermission]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
