import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import './styles/theme.css';
import './styles/flashcard.css';
import './styles/v080-ui.css';
import './styles/v090-ui.css';
import './styles/v100-ui.css';
import './styles/print.css';
import { isRunningInCapacitor } from './utils/nativeBridge';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AppErrorBoundary scopeLabel="主界面">
      <App />
    </AppErrorBoundary>
  </React.StrictMode>
);

if (
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator &&
  !isRunningInCapacitor() &&
  window.location.protocol === 'https:'
) {
  let refreshing = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (refreshing) return;
    refreshing = true;
    window.location.reload();
  });

  window.addEventListener('load', () => {
    void navigator.serviceWorker
      .register('./sw.js')
      .then((reg) => {
        const notifyUpdate = (worker: ServiceWorker | null) => {
          if (!worker) return;
          window.dispatchEvent(
            new CustomEvent('xiaoan:sw-update-ready', { detail: { worker } })
          );
        };
        if (reg.waiting && navigator.serviceWorker.controller) {
          notifyUpdate(reg.waiting);
        }
        reg.addEventListener('updatefound', () => {
          const installing = reg.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              notifyUpdate(reg.waiting ?? installing);
            }
          });
        });
      })
      .catch(() => {
        // ignore SW errors on unsupported browsers
      });
  });
}
