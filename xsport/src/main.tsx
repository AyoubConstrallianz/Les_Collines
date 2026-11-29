import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './i18n';
import './lib/installation';
import { appliquerTheme } from './lib/theme';
import App from './App';
import './styles.css';

appliquerTheme();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
