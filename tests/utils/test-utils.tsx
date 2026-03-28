import React, { ReactElement } from 'react';
import { render, RenderOptions } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ToastProvider } from '../../src/contexts/ToastContext';
import { LanguageProvider } from '../../src/i18n/LanguageContext';
import { I18nextProvider } from 'react-i18next';
import i18n from '../../src/i18n/index';

/**
 * Custom render function that wraps components with necessary providers
 */
const customRender = (
  ui: ReactElement,
  options?: Omit<RenderOptions, 'wrapper'>
) => {
  const AllProviders = ({ children }: { children: React.ReactNode }) => {
    return (
      <I18nextProvider i18n={i18n}>
        <LanguageProvider>
          <ToastProvider>
            {children}
          </ToastProvider>
        </LanguageProvider>
      </I18nextProvider>
    );
  };

  return {
    user: userEvent.setup(),
    ...render(ui, { wrapper: AllProviders, ...options }),
  };
};

// Re-export everything from testing-library
export * from '@testing-library/react';
export { customRender as render };
export { userEvent };

/**
 * Helper to wait for async operations
 */
export const waitForAsync = (ms: number = 0) =>
  new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Helper to create mock fetch responses
 */
export const mockFetchResponse = (data: unknown, status = 200) => {
  return Promise.resolve({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(data),
    text: () => Promise.resolve(JSON.stringify(data)),
  } as Response);
};

/**
 * Helper to create mock fetch error
 */
export const mockFetchError = (message: string) => {
  return Promise.reject(new Error(message));
};
