import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/tokens.css';
import './styles/design-system.css';
import './styles/notebook.css';
import './styles/storybook.css';
import './styles/codebooks-v2.css';
import { App } from './App';
import { initSavedColorScheme } from './components/ThemeToggle';

initSavedColorScheme();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
