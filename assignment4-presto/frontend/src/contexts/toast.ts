import { createContext, useContext } from 'react';

export type ToastState = {
  open: boolean;
  message: string;
};

export type ToastContextValue = {
  state: ToastState;
  showError: (_message: string) => void;
  clear: () => void;
};

export const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return ctx;
}

