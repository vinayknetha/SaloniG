import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import './styles/index.css';
import App from './App';
import { ClientProfilePage } from './components/clients';
import { AppProviders } from './src/contexts';
import { ToastContainer } from './src/components/ui';
import { ErrorBoundary } from './src/components/ErrorBoundary';

// Initialize i18n
import './src/i18n/i18n';
import { LanguageProvider } from './src/i18n';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <LanguageProvider>
          <AppProviders>
            <Routes>
              <Route path="/client/:phone" element={<ClientProfilePage />} />
              <Route path="/*" element={<App />} />
            </Routes>
            <ToastContainer />
          </AppProviders>
        </LanguageProvider>
      </BrowserRouter>
    </ErrorBoundary>
  </React.StrictMode>
);
