import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { AuthProvider, sanitizeStoredAuth } from './context/AuthContext.jsx';
import { SubscriptionProvider } from './context/SubscriptionContext.jsx';
import BackendWakeGate from './components/UI/BackendWakeGate.jsx';
import './index.css';
import { initInstallCapture } from './utils/pwaInstall';

sanitizeStoredAuth();
// Captura beforeinstallprompt/appinstalled desde a primeira tela
// (inclusive login): o evento não espera o usuário logar.
initInstallCapture();


ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <SubscriptionProvider>
          <BackendWakeGate>
            <App />
          </BackendWakeGate>
        </SubscriptionProvider>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);
