import { useEffect, useState } from 'react';
import {
  DISMISSED_KEY,
  clearDeferredInstallPrompt,
  detectInstalledRelatedApp,
  getDeferredInstallPrompt,
  installedRecorded,
  isIosSafari,
  isStandaloneDisplay,
  markInstalled,
  shouldShowInstallBanner,
  subscribeInstallPrompt
} from '../../utils/pwaInstall';

export default function InstallPwaPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState(() => getDeferredInstallPrompt());
  const [standalone, setStandalone] = useState(() => isStandaloneDisplay(
    window.matchMedia?.bind(window), window.navigator
  ));
  const [installed, setInstalled] = useState(() => installedRecorded());
  const [dismissedAt, setDismissedAt] = useState(() => {
    const raw = Number(localStorage.getItem(DISMISSED_KEY));
    return Number.isFinite(raw) && raw > 0 ? raw : null;
  });
  const offlineEnabled = localStorage.getItem('offlineMode') === 'true';
  const iosSafari = isIosSafari(navigator.userAgent || '');

  useEffect(() => {
    // O prompt pode ter sido capturado antes do login (main.jsx) ou
    // chegar depois; appinstalled limpa o prompt e grava o registro.
    const unsubscribe = subscribeInstallPrompt(prompt => {
      setDeferredPrompt(prompt);
      if (!prompt && installedRecorded()) setInstalled(true);
    });
    setDeferredPrompt(getDeferredInstallPrompt());

    const checkStandalone = () => setStandalone(isStandaloneDisplay(
      window.matchMedia?.bind(window), window.navigator
    ));
    checkStandalone();
    const media = window.matchMedia?.('(display-mode: standalone)');
    media?.addEventListener?.('change', checkStandalone);

    // Numa aba comum do Chrome, standalone é false mesmo com o app
    // instalado; o app relacionado é a prova que faltava.
    let active = true;
    detectInstalledRelatedApp().then(found => {
      if (active && found) {
        markInstalled();
        setInstalled(true);
      }
    });

    return () => {
      active = false;
      unsubscribe();
      media?.removeEventListener?.('change', checkStandalone);
    };
  }, []);

  const visible = shouldShowInstallBanner({
    standalone,
    installedRecorded: installed,
    hasPrompt: Boolean(deferredPrompt),
    iosSafari,
    dismissedAt
  });

  // O banner é fixo: reserva espaço extra de rolagem enquanto visível para
  // nunca cobrir o fim do conteúdo atrás da bottom nav (leis 22 e 25).
  useEffect(() => {
    if (!visible) return undefined;
    const previous = document.body.style.paddingBottom;
    document.body.style.paddingBottom = '112px';
    return () => { document.body.style.paddingBottom = previous; };
  }, [visible]);

  if (!visible) return null;

  const dismiss = () => {
    const now = Date.now();
    localStorage.setItem(DISMISSED_KEY, String(now));
    setDismissedAt(now);
  };

  const install = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice.catch(() => null);
      clearDeferredInstallPrompt();
      setDeferredPrompt(null);
      if (choice?.outcome === 'accepted') {
        // appinstalled também grava; registrar já evita o banner
        // voltar numa aba comum antes do evento chegar.
        markInstalled();
        setInstalled(true);
      } else {
        dismiss();
      }
      return;
    }
    // Só iOS Safari chega aqui sem prompt nativo (banner não aparece
    // sem prompt nos outros navegadores).
    alert('No Safari, use o botão de Compartilhar e escolha “Adicionar à Tela de Início”. Isso ativa o acesso offline do app.');
  };
  return (
    <div style={{
      position: 'fixed',
      left: 12,
      right: 12,
      bottom: 'calc(76px + env(safe-area-inset-bottom, 0px))',
      zIndex: 30,
      background: 'linear-gradient(135deg, #14532d, #166534)',
      color: '#fff',
      borderRadius: 14,
      padding: '12px 14px',
      display: 'flex',
      gap: 12,
      alignItems: 'center',
      boxShadow: '0 10px 30px rgba(0,0,0,0.25)'
    }}>
      <div style={{ flex: 1 }}>
        <div style={{ fontWeight: 700, fontSize: 13 }}>
          {offlineEnabled ? 'Acesso offline pronto' : 'Instalar o Meu Caminho'}
        </div>
        <div style={{ fontSize: 12, lineHeight: 1.45 }}>
          {offlineEnabled
            ? 'Instale o atalho da tela inicial para ativar o app em modo offline.'
            : 'Instale para entrar mais rápido no celular e usar o app offline.'}
        </div>
      </div>
      <button
        type="button"
        onClick={install}
        style={{
          background: '#fff',
          color: '#14532d',
          border: 'none',
          borderRadius: 8,
          padding: '10px 14px',
          minHeight: 44,
          fontWeight: 700,
          fontSize: 12,
          cursor: 'pointer'
        }}
      >
        Instalar
      </button>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Fechar aviso de instalação"
        style={{
          background: 'rgba(255,255,255,0.2)',
          color: '#fff',
          border: 'none',
          borderRadius: 6,
          padding: '6px 10px',
          fontWeight: 600,
          fontSize: 16,
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          minWidth: 44,
          minHeight: 44
        }}
      >
        ✕
      </button>
    </div>
  );
}
