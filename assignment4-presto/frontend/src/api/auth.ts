import { apiRequest } from './client';

type AuthResponse = {
  token: string;
};

type LoginPayload = {
  email: string;
  password: string;
};

type RegisterPayload = {
  email: string;
  password: string;
  name: string;
};

export function login(payload: LoginPayload) {
  return apiRequest<AuthResponse>('/admin/auth/login', {
    method: 'POST',
    body: payload,
  });
}

export function register(payload: RegisterPayload) {
  return apiRequest<AuthResponse>('/admin/auth/register', {
    method: 'POST',
    body: payload,
  });
}

export function logout(token: string) {
  return apiRequest<Record<string, never>>('/admin/auth/logout', {
    method: 'POST',
    token,
  });
}

