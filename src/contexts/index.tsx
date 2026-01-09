import React, { ReactNode } from 'react';
import { AuthProvider, useAuth } from './AuthContext';
import { DataProvider, useData } from './DataContext';
import { AppStateProvider, useAppState } from './AppStateContext';
import { ToastProvider, useToast } from './ToastContext';

// Re-export hooks for easy importing
export { useAuth } from './AuthContext';
export { useData } from './DataContext';
export { useAppState } from './AppStateContext';
export { useToast } from './ToastContext';

// Re-export types
export type { ViewMode, AppMode } from './AppStateContext';
export type { Toast, ToastType } from './ToastContext';

/**
 * Combined provider that wraps all context providers
 * Order matters: outer providers can be accessed by inner providers
 */
export const AppProviders: React.FC<{ children: ReactNode }> = ({ children }) => {
  return (
    <ToastProvider>
      <AuthProvider>
        <DataProvider>
          <AppStateProvider>
            {children}
          </AppStateProvider>
        </DataProvider>
      </AuthProvider>
    </ToastProvider>
  );
};

/**
 * Hook to check if all contexts are available
 * Useful for debugging
 */
export const useAllContexts = () => {
  const auth = useAuth();
  const data = useData();
  const appState = useAppState();
  const toast = useToast();

  return {
    auth,
    data,
    appState,
    toast,
    isReady: true
  };
};
