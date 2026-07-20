import { apiRequest } from './client';
import type { AppStore } from '../types/presentation';

export function getStore(token: string) {
  return apiRequest<Record<string, unknown>>('/store', {
    method: 'GET',
    token,
  });
}

export function setStore(token: string, store: Record<string, unknown>) {
  return apiRequest<Record<string, never>>('/store', {
    method: 'PUT',
    token,
    body: {
      store,
    },
  });
}

export function normalizeStore(rawStore: Record<string, unknown>): AppStore {
  const maybePresentations = rawStore.presentations;
  if (!Array.isArray(maybePresentations)) {
    return { presentations: [] };
  }

  return {
    presentations: maybePresentations as AppStore['presentations'],
  };
}

