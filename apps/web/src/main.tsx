import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import './shared/i18n';
import './shared/lib/preferences';
import { I18nBoundary } from './shared/i18n/I18nBoundary';
import '@fontsource-variable/geist';
import '@fontsource-variable/geist-mono';
import './app/styles.css';

const container = document.getElementById('root');
if (!container) throw new Error('Missing #root element');

createRoot(container).render(
  <StrictMode>
    <I18nBoundary>
      <App />
    </I18nBoundary>
  </StrictMode>,
);
