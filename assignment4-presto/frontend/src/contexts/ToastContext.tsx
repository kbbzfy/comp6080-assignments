import type { ReactNode } from 'react';
import { useCallback, useMemo, useState } from 'react';
import { ToastContext, type ToastContextValue, type ToastState } from './toast';

export function ToastProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ToastState>({ open: false, message: '' });

  const showError = useCallback((message: string) => {
    setState({ open: true, message });
  }, []);

  const clear = useCallback(() => {
    setState((prev) => ({ ...prev, open: false }));
  }, []);

  const value = useMemo<ToastContextValue>(() => ({ state, showError, clear }), [state, showError, clear]);

  return <ToastContext.Provider value={value}>{children}</ToastContext.Provider>;
}
