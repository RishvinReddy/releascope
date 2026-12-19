import React from 'react';
import ReactDOM from 'react-dom/client';
import AppRoot from './AppRoot';
import './index.css';
import './components/code-studio/code-studio.css';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Failed to find root element');
}

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <AppRoot />
  </React.StrictMode>
);
