import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { AppProviders } from './src/contexts';
import { ToastContainer } from './src/components/ui';
import { ErrorBoundary } from './src/components/ErrorBoundary';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <ErrorBoundary>
      <AppProviders>
        <App />
        <ToastContainer />
      </AppProviders>
    </ErrorBoundary>
  </React.StrictMode>
);
