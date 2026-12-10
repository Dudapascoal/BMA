import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './style.css';
import './fonts.css';
import './google-sans.css';
import './dashboard.css';
import './sidebar-reference.css';
import './motion.css';
import './loading.css';
import './light-theme.css';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
