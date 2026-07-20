import { createContext, useContext } from 'react';

type LoginInput = {
  email: string;
  password: string;
};

type RegisterInput = {
  name: string;
  email: string;
  password: string;
};

export type AuthContextValue = {
  token: string | null;
  isAuthenticated: boolean;
  login: (_payload: LoginInput) => Promise<void>;
  register: (_payload: RegisterInput) => Promise<void>;
  logout: () => Promise<void>;
};

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}

