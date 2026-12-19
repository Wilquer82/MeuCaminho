import { useCallback, useEffect, useRef, useState } from 'react';
import { resolveHealthUrl } from '../../services/api';
import {
  decideGateMode,
  wakeMessage,
  WAKE_POLL_INTERVAL_MS,
  WAKE_ATTEMPT_TIMEOUT_MS,
  WAKE_GRACE_MS,
  WAKE_MAX_WAIT_MS,
  WAKE_CONTINUE_AFTER_MS
} from '../../utils/backendWake';

// Tela de loading que aguarda o backend (Render gratuito) acordar.
//
// O splash inicial já vem no HTML (index.html), sem tela branca; este
// componente assume com o mesmo visual e faz polling no GET /health
// existente a cada 2,5s. Quanto ele pode bloquear depende do modo
// (ver utils/backendWake.js): quem tem sessão/cache ou está offline
// entra no app em poucos segundos (ou na hora) e o backend acorda em
// segundo plano com um aviso discreto; só o primeiro acesso online
// aguarda em tela cheia, com teto de 90s e saída manual.

function hasStoredSession() {
  try {
    for (const storage of [window.localStorage, window.sessionStorage]) {
      if (storage.getItem('token') && storage.getItem('user')) return true;
      const raw = storage.getItem('authSession') || storage.getItem('session');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.token && parsed?.user) return true;
      }
    }
  } catch {
    // Storage indisponível: trata como primeiro acesso.
  }
  return false;
}

function initialMode() {
  if (typeof window === 'undefined') return 'background';
  return decideGateMode({
    online: navigator.onLine,
    hasStoredSession: hasStoredSession(),
    hasServiceWorkerController: !!navigator.serviceWorker?.controller,
    pathname: window.location.pathname
  });
}

function BootSplash({ message, children }) {
  return (
    <div className="boot-splash">
      <img className="boot-splash-logo" src="/favicon.svg" alt="" width="72" height="72" />
      <p className="boot-splash-title">Meu Caminho de Luz</p>
      <div className="boot-splash-spinner" aria-hidden="true" />
      <p className="boot-splash-message" role="status" aria-live="polite">
        {message}
      </p>
      {children}
    </div>
  );
}

export default function BackendWakeGate({ children }) {
  const [mode] = useState(initialMode);
  // 'waiting' = splash em tela cheia; 'released' = app liberado (pode
  // ainda estar acordando em segundo plano); 'timeout' = teto de 90s.
  const [phase, setPhase] = useState(mode === 'background' ? 'released' : 'waiting');
  const [awake, setAwake] = useState(false);
  const [gaveUp, setGaveUp] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [showReady, setShowReady] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [attempt, setAttempt] = useState(0);

  const startedAtRef = useRef(Date.now());
  // Polling em segundo plano também tem fim: no máximo o dobro do teto
  // da tela cheia. Depois disso, as chamadas normais da API acordam o
  // backend quando a pessoa usar o app.
  const pollDeadlineRef = useRef(Date.now() + WAKE_MAX_WAIT_MS * 2);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const awakeRef = useRef(false);

  const release = useCallback(() => {
    setPhase((current) => (current === 'waiting' || current === 'timeout' ? 'released' : current));
  }, []);

  // Polling do /health. Cada tentativa tem timeout próprio e uma nova
  // sai a cada 2,5s mesmo com a anterior pendurada (o Render segura a
  // requisição durante o cold start); a primeira resposta OK vence.
  useEffect(() => {
    if (awakeRef.current) return undefined;

    let cancelled = false;
    const controllers = new Set();
    const healthUrl = resolveHealthUrl();

    const ping = async () => {
      if (cancelled || awakeRef.current || !navigator.onLine) return;
      if (Date.now() > pollDeadlineRef.current) return;
      const controller = new AbortController();
      controllers.add(controller);
      const abortTimer = setTimeout(() => controller.abort(), WAKE_ATTEMPT_TIMEOUT_MS);
      try {
        const response = await fetch(healthUrl, {
          method: 'GET',
          cache: 'no-store',
          credentials: 'omit',
          signal: controller.signal
        });
        if (!cancelled && response.ok && !awakeRef.current) {
          awakeRef.current = true;
          setAwake(true);
          // Só anuncia "pronto" se a pessoa viu o aviso de acordando.
          if (phaseRef.current === 'released' && mode !== 'background') {
            setShowReady(true);
          }
          release();
        }
      } catch {
        // Backend ainda dormindo ou rede falhou: a próxima tentativa segue.
      } finally {
        clearTimeout(abortTimer);
        controllers.delete(controller);
      }
    };

    ping();
    const pollTimer = setInterval(ping, WAKE_POLL_INTERVAL_MS);
    // Voltou a rede: acorda em segundo plano sem travar quem já entrou.
    const handleOnline = () => {
      // Quem abriu offline pode ficar muito tempo sem rede: o prazo do
      // ping silencioso conta a partir da volta da conexão.
      if (mode === 'background') pollDeadlineRef.current = Date.now() + WAKE_MAX_WAIT_MS * 2;
      ping();
    };
    window.addEventListener('online', handleOnline);

    return () => {
      cancelled = true;
      clearInterval(pollTimer);
      window.removeEventListener('online', handleOnline);
      controllers.forEach((controller) => controller.abort());
    };
  }, [attempt, mode, release]);

  // Relógio das mensagens progressivas e dos tetos de espera.
  useEffect(() => {
    if (awake) return undefined;
    let timer;
    const tick = () => {
      const elapsed = Date.now() - startedAtRef.current;
      setElapsedMs(elapsed);
      if (mode === 'grace' && elapsed >= WAKE_GRACE_MS) release();
      if (elapsed >= WAKE_MAX_WAIT_MS) {
        if (phaseRef.current === 'waiting') setPhase('timeout');
        if (phaseRef.current === 'released' && mode !== 'background') setGaveUp(true);
        // Depois do teto o relógio não tem mais o que mudar.
        clearInterval(timer);
      }
    };
    tick();
    timer = setInterval(tick, 500);
    return () => clearInterval(timer);
  }, [awake, mode, release, attempt]);

  // Caiu a rede durante a espera: libera o app (offline tem cache) em
  // vez de deixar a pessoa presa no splash.
  useEffect(() => {
    const handleOffline = () => release();
    window.addEventListener('offline', handleOffline);
    return () => window.removeEventListener('offline', handleOffline);
  }, [release]);

  // Aviso "Servidor pronto." some sozinho.
  useEffect(() => {
    if (!showReady) return undefined;
    const timer = setTimeout(() => setShowReady(false), 2500);
    return () => clearTimeout(timer);
  }, [showReady]);

  const retry = () => {
    startedAtRef.current = Date.now();
    pollDeadlineRef.current = Date.now() + WAKE_MAX_WAIT_MS * 2;
    setElapsedMs(0);
    setGaveUp(false);
    setBannerDismissed(false);
    setPhase('waiting');
    setAttempt((current) => current + 1);
  };

  if (phase === 'waiting') {
    return (
      <BootSplash message={wakeMessage(elapsedMs)}>
        {elapsedMs >= WAKE_CONTINUE_AFTER_MS && (
          <button type="button" className="boot-splash-button boot-splash-button-ghost" onClick={release}>
            Continuar mesmo assim
          </button>
        )}
      </BootSplash>
    );
  }

  if (phase === 'timeout') {
    return (
      <BootSplash message="O servidor está demorando mais que o normal para acordar.">
        <div className="boot-splash-actions">
          <button type="button" className="boot-splash-button" onClick={retry}>
            Tentar de novo
          </button>
          <button type="button" className="boot-splash-button boot-splash-button-ghost" onClick={release}>
            Continuar mesmo assim
          </button>
        </div>
      </BootSplash>
    );
  }

  const showBanner =
    mode !== 'background' &&
    !bannerDismissed &&
    (showReady || (!awake && elapsedMs >= WAKE_GRACE_MS));

  return (
    <>
      {children}
      {showBanner && (
        <div className="backend-wake-banner" role="status" aria-live="polite">
          {!awake && !gaveUp && <span className="backend-wake-spinner" aria-hidden="true" />}
          <span>
            {showReady
              ? 'Servidor pronto.'
              : gaveUp
                ? 'O servidor ainda não respondeu. Você pode usar o conteúdo salvo.'
                : 'Acordando o servidor… você já pode usar o app.'}
          </span>
          <button
            type="button"
            className="backend-wake-close"
            aria-label="Fechar aviso"
            onClick={() => {
              setBannerDismissed(true);
              setShowReady(false);
            }}
          >
            ×
          </button>
        </div>
      )}
    </>
  );
}
