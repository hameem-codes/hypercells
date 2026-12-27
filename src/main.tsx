import React from 'react';
import ReactDOM from 'react-dom/client';
import './styles/tokens.css';
import './styles/landing.css';
import './styles/auth.css';
import './styles/workspace.css';
import './styles/dashboard-charts.css';
import './styles/interactive.css';
import './styles/responsive.css';
import './styles/mobile-landing.css';
import { App } from './App';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
