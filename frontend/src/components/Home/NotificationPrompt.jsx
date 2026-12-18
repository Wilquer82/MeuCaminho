import { useEffect, useState } from 'react';
import Icon from '../UI/Icon';
import { REMINDER_TIME_OPTIONS, shouldShowPrompt } from '../../utils/notificationState';
import {
  detectSupport,
  enableNotifications,
  getNotificationState,
  isInstalled
} from '../../utils/pushNotifications';

const DISMISSED_KEY = 'notificationPromptDismissedAt';

// Cartão de pedido no momento certo: depois de instalar ou de concluir
// algo hoje. A permissão do sistema só é pedida no toque em "Permitir".
export default function NotificationPrompt({ completedSomethingToday }) {
  const [visible, setVisible] = useState(false);
  const [time, setTime] = useState(REMINDER_TIME_OPTIONS[2]);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const state = await getNotificationState();
        if (cancelled) return;
        const dismissedAt = Number(localStorage.getItem(DISMISSED_KEY) || 0) || null;
        setVisible(shouldShowPrompt({
          support: state.support,
          permission: state.permission,
          subscribed: state.subscribedHere,
          installed: isInstalled(),
          completedSomethingToday,
          dismissedAt
        }));
      } catch {
        // Sem estado confiável, não pede nada.
      }
    })();
    return () => { cancelled = true; };
  }, [completedSomethingToday]);

  if (!visible) return null;

  const dismiss = () => {
    localStorage.setItem(DISMISSED_KEY, String(Date.now()));
    setVisible(false);
  };

  const allow = async () => {
    setBusy(true);
    setFeedback('');
    try {
      const result = await enableNotifications({ hour: time.hour, minute: time.minute });
      if (result.ok) {
        setFeedback(`Pronto. Eu te lembro da lição do dia às ${time.label.split('· ')[1]} se ainda faltar.`);
        setTimeout(() => setVisible(false), 2500);
      } else if (result.reason === 'denied') {
        setFeedback('O aparelho bloqueou as notificações. Dá para liberar nas configurações do navegador, quando quiser.');
        localStorage.setItem(DISMISSED_KEY, String(Date.now()));
      } else {
        setFeedback('Este aparelho não aceita lembretes por notificação.');
        localStorage.setItem(DISMISSED_KEY, String(Date.now()));
      }
    } catch {
      setFeedback('Não consegui ativar agora. Tente de novo pelo Perfil.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      aria-label="Lembrete da lição do dia"
      style={{
        border: '1px solid var(--border)',
        borderRadius: 16,
        padding: 16,
        marginBottom: 16,
        background: 'var(--accent-soft)',
        color: 'var(--text)'
      }}
    >
      <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
        <Icon name="bell" size={20} />
        <div style={{ flex: 1 }}>
          <p style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>
            Quer que eu te lembre da lição do dia?
          </p>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--muted)' }}>
            Um aviso por dia, só se a lição ou o devocional ainda estiverem pendentes.
            Se já tiver feito, silêncio.
          </p>
        </div>
      </div>

      <div role="group" aria-label="Horário do lembrete" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
        {REMINDER_TIME_OPTIONS.map((option) => {
          const selected = option.hour === time.hour && option.minute === time.minute;
          return (
            <button
              key={option.label}
              type="button"
              aria-pressed={selected}
              onClick={() => setTime(option)}
              style={{
                minHeight: 44,
                padding: '8px 14px',
                borderRadius: 999,
                border: '1px solid var(--border)',
                background: selected ? 'var(--accent)' : 'transparent',
                color: selected ? 'var(--on-accent, #fff)' : 'var(--text)',
                font: 'inherit',
                fontSize: 13,
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              {option.label}
            </button>
          );
        })}
      </div>

      {feedback && (
        <p role="status" style={{ margin: '12px 0 0', fontSize: 13 }}>{feedback}</p>
      )}

      <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
        <button
          type="button"
          onClick={allow}
          disabled={busy}
          style={{
            flex: 1, minHeight: 44, borderRadius: 12, border: 'none',
            background: 'var(--accent)', color: 'var(--on-accent, #fff)',
            font: 'inherit', fontWeight: 700, cursor: 'pointer'
          }}
        >
          {busy ? 'Ativando…' : 'Permitir lembrete'}
        </button>
        <button
          type="button"
          onClick={dismiss}
          disabled={busy}
          style={{
            minHeight: 44, padding: '0 16px', borderRadius: 12,
            border: '1px solid var(--border)', background: 'transparent',
            color: 'var(--text)', font: 'inherit', cursor: 'pointer'
          }}
        >
          Agora não
        </button>
      </div>
    </section>
  );
}
