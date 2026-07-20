import type { ReactNode } from 'react';
import { useState } from 'react';
import * as authApi from '../api/auth';
import { AuthContext, type AuthContextValue } from './auth';

const AUTH_TOKEN_KEY = 'presto-auth-token';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(AUTH_TOKEN_KEY));

  const login: AuthContextValue['login'] = async (payload) => {
    const response = await authApi.login(payload);
    localStorage.setItem(AUTH_TOKEN_KEY, response.token);
    setToken(response.token);
  };

  const register: AuthContextValue['register'] = async (payload) => {
    const response = await authApi.register(payload);
    localStorage.setItem(AUTH_TOKEN_KEY, response.token);
    setToken(response.token);
  };

  const logout: AuthContextValue['logout'] = async () => {
    const currentToken = token;
    localStorage.removeItem(AUTH_TOKEN_KEY);
    setToken(null);
    if (!currentToken) return;
    try {
      await authApi.logout(currentToken);
    } catch {
      // Frontend should still clear session even if backend logout fails.
    }
  };

  const value: AuthContextValue = {
    token,
    isAuthenticated: Boolean(token),
    login,
    register,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

