import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useSubscription } from '../context/SubscriptionContext';
import api from '../services/api';
import StatsPanel from '../components/Profile/StatsPanel';
import AdminMonetization from '../components/Profile/AdminMonetization';
import {
  getNotificationState,
  enableNotifications,
  disableNotificationsHere,
  updateReminderTime,
  sendTestNotification
} from '../utils/pushNotifications';
import { REMINDER_TIME_OPTIONS, formatReminderTime } from '../utils/notificationState';
import { formatDayCount } from '../utils/format';
import Icon from '../components/UI/Icon';

export default function Profile() {
  const { user, logout, theme, setTheme } = useAuth();
  const { subscriptionStatus, cancelSubscription } = useSubscription();
  // null = ainda carregando: o cabeçalho/conquistas mostram skeleton em
  // vez de "0 capítulos" falso antes da resposta da API (padrão PR #18).
  const [readingStats, setReadingStats] = useState(null);
  const [readingStatsError, setReadingStatsError] = useState(false);
  const [bibleVersion, setBibleVersion] = useState(() => localStorage.getItem('bibleTranslation') || 'nvi');
  const [bibleVersions, setBibleVersions] = useState([]);
  const [savedReadings, setSavedReadings] = useState([]);
  // null = carregando estado real (permissão + assinatura + conta).
  const [notificationState, setNotificationState] = useState(null);
  const [notificationBusy, setNotificationBusy] = useState(false);
  const [notificationFeedback, setNotificationFeedback] = useState('');
  const [confirmingLogout, setConfirmingLogout] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);
  const navigate = useNavigate();

  async function loadPublicTranslations() {
    const fallbackList = [
      { id: 'nvi', name: 'Nova Versão Internacional', language: 'pt-BR' },
      { id: 'ra', name: 'Almeida Revista e Atualizada', language: 'pt-BR' },
      { id: 'acf', name: 'Almeida Corrigida Fiel', language: 'pt-BR' },
      { id: 'ara', name: 'Almeida Revista e Atualizada (ARA)', language: 'pt-BR' },
      { id: 'tb', name: 'Tradução Brasileira', language: 'pt-BR' },
      { id: 'tbsi', name: 'Tradução Brasileira (TBSI)', language: 'pt-BR' },
      { id: 'bb', name: 'Bíblia do Brasil', language: 'pt-BR' },
      { id: 'blh', name: 'Bíblia Livre de Herança', language: 'pt-BR' },
      { id: 'nvt', name: 'Nova Versão Transformadora', language: 'pt-BR' },
      { id: 'rvr', name: 'Reina-Valera Revisada', language: 'pt-BR' },
      { id: 'rv1960', name: 'Reina-Valera 1960', language: 'pt-BR' },
      { id: 'vdl', name: 'Versão de Dom Lucas', language: 'pt-BR' },
      { id: 'tr', name: 'Tradução de João Ferreira de Almeida', language: 'pt-BR' },
      { id: 'pt', name: 'Português Tradicional', language: 'pt-BR' },
      { id: 'jfa', name: 'João Ferreira de Almeida', language: 'pt-BR' },
      { id: 'bpt', name: 'Bíblia Popular Traduzida', language: 'pt-BR' },
      { id: 'bv', name: 'Bíblia Viva', language: 'pt-BR' },
      { id: 'sbt', name: 'Sociedade Bíblica do Brasil', language: 'pt-BR' },
      { id: 'capa', name: 'Capa da Bíblia', language: 'pt-BR' },
      { id: 'gospel', name: 'Gospel Edition', language: 'pt-BR' },
      { id: 'kjv', name: 'King James Version', language: 'en' }
    ];

    const candidateUrls = [
      'https://api.midvash.com/v1/versions?language=pt-BR',
      'https://api.midvash.com/v1/versions?language=pt-br',
      'https://api.midvash.com/v1/versions?language=pt',
      'https://api.midvash.com/v1/versions'
    ];

    for (const url of candidateUrls) {
      try {
        const response = await fetch(url);
        if (!response.ok) continue;

        const payload = await response.json();
        const rawVersions = Array.isArray(payload) ? payload : payload.data || [];
        const normalized = rawVersions
          .map(version => ({
            id: version.slug || version.id || version.name,
            name: version.name || version.title || 'Versão',
            language: version.language || version.lang || 'pt-BR'
          }))
          .filter(version => version.id && version.name)
          .filter(version => /pt|portuguese/i.test(version.language) || /pt|portuguese/i.test(version.name));

        if (normalized.length) {
          const unique = Object.values(normalized.reduce((acc, item) => {
            acc[item.id] = item;
            return acc;
          }, {}));
          return unique.length ? unique : fallbackList;
        }
      } catch {
        // Continua para a próxima fonte.
      }
    }

    return fallbackList;
  }

  useEffect(() => {
    api.get('/progress/summary')
      .then(({ data }) => setReadingStats(data))
      .catch(() => setReadingStatsError(true));

    loadPublicTranslations().then(setBibleVersions);

    const syncSavedReadings = () => {
      try {
        const stored = JSON.parse(localStorage.getItem('meucaminho_bible_favorites') || '[]');
        const sorted = [...stored].sort((a, b) => {
          if (a.bookName === b.bookName) {
            if (a.chapter === b.chapter) return a.verse - b.verse;
            return a.chapter - b.chapter;
          }
          return a.bookName.localeCompare(b.bookName, 'pt-BR');
        });
        setSavedReadings(sorted);
      } catch {
        setSavedReadings([]);
      }
    };

    syncSavedReadings();
    window.addEventListener('storage', syncSavedReadings);
    return () => window.removeEventListener('storage', syncSavedReadings);
  }, []);

  useEffect(() => {
    localStorage.setItem('bibleTranslation', bibleVersion);
  }, [bibleVersion]);

  const refreshNotificationState = async () => {
    try {
      setNotificationState(await getNotificationState());
    } catch {
      setNotificationState({ support: 'unsupported', permission: 'default', enabled: false, subscribedHere: false, hour: 20, minute: 0 });
    }
  };

  useEffect(() => {
    refreshNotificationState();
  }, []);

  const handleNotificationsToggle = async () => {
    if (!notificationState || notificationBusy) return;
    setNotificationBusy(true);
    setNotificationFeedback('');
    try {
      if (notificationState.enabled) {
        await disableNotificationsHere();
        setNotificationFeedback('Lembrete desligado neste aparelho.');
      } else {
        const result = await enableNotifications({
          hour: notificationState.hour,
          minute: notificationState.minute
        });
        if (!result.ok) {
          setNotificationFeedback(result.reason === 'denied'
            ? 'O aparelho bloqueou as notificações. Libere nas configurações do navegador para ativar.'
            : 'Este aparelho não aceita lembretes por notificação.');
        } else {
          setNotificationFeedback('Lembrete ativado neste aparelho.');
        }
      }
    } catch {
      setNotificationFeedback('Não consegui mudar o lembrete agora. Tente de novo.');
    } finally {
      setNotificationBusy(false);
      refreshNotificationState();
    }
  };

  const handleReminderTime = async (option) => {
    setNotificationBusy(true);
    try {
      await updateReminderTime({ hour: option.hour, minute: option.minute });
      setNotificationFeedback(`Horário do lembrete: ${formatReminderTime(option.hour, option.minute)}.`);
    } catch {
      setNotificationFeedback('Não consegui salvar o horário agora.');
    } finally {
      setNotificationBusy(false);
      refreshNotificationState();
    }
  };

  const handleTestNotification = async () => {
    setNotificationBusy(true);
    try {
      const result = await sendTestNotification();
      setNotificationFeedback(result.sent > 0
        ? 'Notificação de teste enviada. Veja se chegou.'
        : 'O envio não foi aceito pelo aparelho. Tente ativar de novo.');
    } catch {
      setNotificationFeedback('Não consegui enviar o teste agora.');
    } finally {
      setNotificationBusy(false);
    }
  };

  const removeSavedReading = (readingKey) => {
    try {
      const stored = JSON.parse(localStorage.getItem('meucaminho_bible_favorites') || '[]');
      const next = stored.filter(item => item.key !== readingKey);
      localStorage.setItem('meucaminho_bible_favorites', JSON.stringify(next));
      setSavedReadings(previous => previous.filter(item => item.key !== readingKey));
    } catch {
      setSavedReadings(previous => previous.filter(item => item.key !== readingKey));
    }
  };

  if (!user) return null;

  // Confirmação dentro do app: o confirm() nativo pode ser suprimido
  // em PWA/webview e o clique em "Sair" parecia não fazer nada.
  const handleLogout = () => {
    setLogoutError('');
    setConfirmingLogout(true);
  };

  const confirmLogout = () => {
    try {
      logout();
      navigate('/login', { replace: true });
    } catch {
      setConfirmingLogout(false);
      setLogoutError('Não foi possível sair agora. Tente de novo.');
    }
  };

  // Exclusão de conta (LGPD): confirmação dentro do app com senha +
  // digitar EXCLUIR, igual à exigência do backend (DELETE /auth/me).
  const confirmDeleteAccount = async () => {
    setDeleteError('');
    setDeleting(true);
    try {
      await api.delete('/auth/me', {
        data: { password: deletePassword, confirmText: deleteConfirmText }
      });
      logout();
      navigate('/login', { replace: true });
    } catch (err) {
      setDeleteError(err.response?.data?.message || 'Não foi possível excluir a conta agora. Tente de novo.');
    } finally {
      setDeleting(false);
    }
  };

  const categoryBadges = Object.entries(readingStats?.categories || {})
    .filter(([, stats]) => stats?.completed > 0)
    .slice(0, 4)
    .map(([category, stats]) => ({
      icon: '📚',
      name: category.charAt(0).toUpperCase() + category.slice(1),
      unlocked: true,
      detail: `${stats.completed}/${stats.total}`
    }));

  const achievements = [
    { icon: '🏆', name: '1ª Semana', unlocked: (user.streak || 0) >= 7, detail: formatDayCount(user.streak || 0) },
    { icon: '📖', name: 'Leitor Constante', unlocked: (readingStats?.totalChaptersRead || 0) >= 10, detail: readingStats ? `${readingStats.totalChaptersRead || 0} capítulos` : 'Carregando…' },
    { icon: '🎓', name: 'Teólogo Iniciante', unlocked: (user.level || 1) >= 5, detail: `Nível ${(user.level || 1)}` },
    { icon: '🔥', name: 'Streak 30', unlocked: (user.streak || 0) >= 30, detail: formatDayCount(user.streak || 0) },
    { icon: '📘', name: 'Gênesis', unlocked: (readingStats?.totalChaptersRead || 0) >= 15, detail: 'Livro inicial' },
    { icon: '📙', name: 'Salmos', unlocked: (readingStats?.totalChaptersRead || 0) >= 25, detail: 'Poemas e louvor' },
    { icon: '📗', name: 'João', unlocked: (readingStats?.totalChaptersRead || 0) >= 35, detail: 'Evangelho central' },
    { icon: '👑', name: 'Bíblia Completa', unlocked: false, detail: 'Em progresso' },
    ...categoryBadges,
    { icon: '🧭', name: 'Total de livros', unlocked: (readingStats?.uniqueBooksRead || 0) >= 5, detail: readingStats ? `${readingStats.uniqueBooksRead || 0} livros` : 'Carregando…' },
    { icon: '📅', name: 'Dias totais', unlocked: (user.streak || 0) >= 3, detail: formatDayCount(user.streak || 0) }
  ];

  return (
    <div style={{ padding: '0 16px 100px' }} className="fade-in">

      {/* Cabeçalho do perfil */}
      <div style={{ textAlign: 'center', padding: '24px 0 16px' }}>
        <div style={{
          width: 72, height: 72, borderRadius: '50%',
          background: 'linear-gradient(135deg, var(--accent), #4caf50)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          margin: '0 auto 12px', color: 'var(--on-accent)', fontSize: 28, fontWeight: 700
        }}>
          {user.name.charAt(0).toUpperCase()}
        </div>
        <h1 style={{ fontSize: 20, fontWeight: 700, margin: '0 0 4px' }}>{user.name}</h1>
        <p style={{ fontSize: 13, color: 'var(--muted)', margin: 0 }}>
          Nível {user.level || 1} · {user.plan === 'free' ? 'Plano Gratuito' : 'Plano Premium 💎'}
        </p>

        <div style={{
          display: 'flex', justifyContent: 'center', gap: 32,
          marginTop: 16
        }}>
          <Stat label="XP" value={(user.xp || 0).toLocaleString('pt-BR')} />
          {readingStats ? (
            <Stat label="Capítulos" value={readingStats.totalChaptersRead} />
          ) : readingStatsError ? (
            <Stat label="Capítulos" value="—" />
          ) : (
            <div role="status" aria-label="Carregando capítulos lidos" style={{ textAlign: 'center' }}>
              <div className="skeleton" style={{ width: 44, height: 22, margin: '0 auto' }} />
              <p style={{ fontSize: 11, color: 'var(--muted)', margin: 0 }}>Capítulos</p>
              <span className="sr-only">Carregando capítulos lidos</span>
            </div>
          )}
          <Stat label="Streak" value={formatDayCount(user.streak || 0)} color="var(--accent2-text)" />
          <Stat label="Congeladores" value={user.streakFreezes || 2} />
        </div>
      </div>

      {readingStatsError && (
        <p role="alert" style={{ fontSize: 12, color: 'var(--danger)', textAlign: 'center', margin: '0 0 16px' }}>
          Não consegui carregar seus capítulos lidos agora.
        </p>
      )}

      {/* Funil/ativação manual — só admin (Ponto 5) */}
      {user.role === 'admin' && <AdminMonetization />}

      {/* Status Premium */}
      {user.plan === 'free' ? (
        <div className="card-tap" style={{
          borderRadius: 16, padding: 16, marginBottom: 20, color: '#fff',
          cursor: 'default', textAlign: 'center',
          background: 'linear-gradient(135deg, #14532d, #166534)'
        }}>
          <p style={{ fontSize: 15, fontWeight: 700, margin: 0 }}>
            Versão de Teste
          </p>
          <p style={{ fontSize: 12, margin: '4px 0 0' }}>
            Experimente a jornada atual com recursos em evolução.
          </p>
        </div>
      ) : (
        <div style={{
          background: 'var(--premium-soft)', border: '1px solid var(--premium)',
          borderRadius: 16, padding: 16, marginBottom: 20, textAlign: 'center'
        }}>
          <p style={{ fontSize: 15, fontWeight: 700, color: 'var(--premium-text)', margin: '0 0 4px' }}>
            💎 Premium Ativo
          </p>
          {subscriptionStatus.subscriptionExpires && (
            <p style={{ fontSize: 12, color: 'var(--muted)', margin: '0 0 8px' }}>
              Válido até {new Date(subscriptionStatus.subscriptionExpires).toLocaleDateString('pt-BR')}
            </p>
          )}
          {user.plan !== 'lifetime' && (
            <button
              onClick={cancelSubscription}
              style={{
                padding: '8px 16px', borderRadius: 10, border: '1px solid var(--danger)',
                background: 'transparent', color: 'var(--danger)',
                fontSize: 12, fontWeight: 600, cursor: 'pointer'
              }}
            >
              Cancelar assinatura
            </button>
          )}
        </div>
      )}

      {/* Painel de métricas (sprint 1) */}
      <StatsPanel />

      <div style={{
        background: 'var(--card)',
        border: '1px solid var(--border)',
        borderRadius: 16,
        padding: 16,
        marginBottom: 20
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <h3 style={{ fontSize: 15, fontWeight: 700, margin: 0 }}>Minhas leituras salvas</h3>
          <span style={{ fontSize: 11, color: 'var(--muted)' }}>{savedReadings.length}</span>
        </div>

        {savedReadings.length === 0 ? (
          <p style={{ fontSize: 12, color: 'var(--muted)', margin: 0 }}>
            Nenhum versículo salvo ainda. Marque um texto na Bíblia para guardar sua leitura.
          </p>
        ) : (
          <div style={{ display: 'grid', gap: 8 }}>
            {savedReadings.map(item => (
              <div
                key={item.key}
                style={{
                  display: 'flex',
                  gap: 8,
                  alignItems: 'stretch',
                  background: 'var(--bg)',
                  border: '1px solid var(--border)',
                  borderRadius: 10,
                  overflow: 'hidden'
                }}
              >
                <Link
                  to={`/bible?book=${item.bookId}&chapter=${item.chapter}`}
                  style={{
                    display: 'block',
                    flex: 1,
                    padding: '10px 12px',
                    textDecoration: 'none',
                    color: 'var(--text)'
                  }}
                >
                  <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent)', marginBottom: 4 }}>
                    {item.bookName} {item.chapter}:{item.verse}
                  </div>
                  <div style={{ fontSize: 12, lineHeight: 1.5, color: 'var(--muted)' }}>
                    {item.text.length > 110 ? `${item.text.slice(0, 110)}...` : item.text}
                  </div>
                </Link>
                <button
                  type="button"
                  onClick={() => removeSavedReading(item.key)}
                  style={{
                    border: 0,
                    background: 'rgba(239, 68, 68, 0.12)',
                    color: 'var(--danger)',
                    padding: '0 12px',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                  aria-label={`Remover leitura de ${item.bookName} ${item.chapter}:${item.verse}`}
                >
                  Remover
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Conquistas */}
      <h3 style={{ fontSize: 15, fontWeight: 700, margin: '0 0 12px' }}>Conquistas</h3>
      <div style={{
        display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
        gap: 10, marginBottom: 20
      }}>
        {achievements.map((a, i) => (
          <div
            key={`${a.name}-${i}`}
            style={{
              textAlign: 'center',
              opacity: a.unlocked ? 1 : .4,
              background: 'var(--card)',
              border: '1px solid var(--border)',
              borderRadius: 12,
              padding: '10px 8px'
            }}
          >
            <div style={{
              width: 42, height: 42, borderRadius: 12,
              background: a.unlocked
                ? 'linear-gradient(135deg, #fbbf24, #d97706)'
                : 'var(--bg)',
              border: a.unlocked ? 'none' : '2px dashed var(--border)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              margin: '0 auto 6px', fontSize: 18
            }}>
              {a.unlocked ? a.icon : '🔒'}
            </div>
            <p style={{
              fontSize: 11, fontWeight: 700, margin: '0 0 4px',
              lineHeight: 1.2, color: a.unlocked ? 'var(--text)' : 'var(--muted)'
            }}>
              {a.name}
            </p>
            {a.detail && (
              <p style={{
                fontSize: 11, margin: 0,
                color: 'var(--muted)', lineHeight: 1.2
              }}>
                {a.detail}
              </p>
            )}
          </div>
        ))}
      </div>

      {/* Menu de configurações */}
      <div style={{
        background: 'var(--card)', border: '1px solid var(--border)',
        borderRadius: 14, overflow: 'hidden'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: 14, borderBottom: '1px solid var(--border)' }}>
          <span style={{ fontSize: 18 }}>📖</span>
          <span style={{ fontSize: 14, fontWeight: 500, flex: 1 }}>Versão da Bíblia</span>
          <select
            value={bibleVersion}
            onChange={event => setBibleVersion(event.target.value)}
            style={{ border: '1px solid var(--border)', borderRadius: 8, background: 'var(--bg)', color: 'var(--text)', padding: '6px 8px' }}
          >
            {bibleVersions.length > 0 ? (
              bibleVersions.map(version => (
                <option key={version.id} value={version.id}>
                  {version.name}
                </option>
              ))
            ) : (
              <>
                <option value="nvi">NVI</option>
                <option value="ara">ARA</option>
                <option value="acf">ACF</option>
                <option value="kjv">KJV</option>
              </>
            )}
          </select>
        </div>

        <div style={{ borderBottom: '1px solid var(--border)' }}>
          <button
            type="button"
            onClick={handleNotificationsToggle}
            aria-pressed={Boolean(notificationState?.enabled)}
            disabled={!notificationState || notificationBusy
              || notificationState.support !== 'supported'}
            style={{ display: 'flex', alignItems: 'center', gap: 10, padding: 14, width: '100%', minHeight: 44, border: 'none', background: 'transparent', color: 'inherit', font: 'inherit', textAlign: 'left', cursor: 'pointer' }}
          >
            <Icon name="bell" size={20} />
            <span style={{ fontSize: 14, fontWeight: 500, flex: 1 }}>
              Lembrete da lição do dia
              <span style={{ display: 'block', fontSize: 12, color: 'var(--muted)', fontWeight: 400 }}>
                {!notificationState
                  ? 'Verificando…'
                  : notificationState.support === 'ios-needs-install'
                    ? 'No iPhone, adicione o app à Tela de Início para ativar (iOS 16.4+).'
                    : notificationState.support !== 'supported'
                      ? 'Este aparelho/navegador não aceita notificações do app.'
                      : notificationState.permission === 'denied'
                        ? 'Bloqueado no aparelho. Libere nas configurações do navegador.'
                        : notificationState.enabled
                          ? `Ativo neste aparelho · ${formatReminderTime(notificationState.hour, notificationState.minute)} · só se faltar a lição ou o devocional`
                          : 'Desativado neste aparelho'}
              </span>
            </span>
            <span style={{ color: 'var(--muted)', fontSize: 12 }}>
              {notificationState?.enabled ? 'Ativo' : 'Desativado'}
            </span>
          </button>
          {notificationState?.support === 'supported' && (
            <div style={{ padding: '0 14px 14px 44px' }}>
              <div role="group" aria-label="Horário do lembrete" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {REMINDER_TIME_OPTIONS.map((option) => {
                  const selected = option.hour === notificationState.hour
                    && option.minute === notificationState.minute;
                  return (
                    <button
                      key={option.label}
                      type="button"
                      aria-pressed={selected}
                      disabled={notificationBusy}
                      onClick={() => handleReminderTime(option)}
                      style={{
                        minHeight: 44, padding: '8px 14px', borderRadius: 999,
                        border: '1px solid var(--border)',
                        background: selected ? 'var(--accent)' : 'transparent',
                        color: selected ? 'var(--on-accent)' : 'var(--text)',
                        font: 'inherit', fontSize: 13, fontWeight: 600, cursor: 'pointer'
                      }}
                    >
                      {option.label}
                    </button>
                  );
                })}
                {notificationState.enabled && (
                  <button
                    type="button"
                    disabled={notificationBusy}
                    onClick={handleTestNotification}
                    style={{
                      minHeight: 44, padding: '8px 14px', borderRadius: 999,
                      border: '1px solid var(--border)', background: 'transparent',
                      color: 'var(--text)', font: 'inherit', fontSize: 13, cursor: 'pointer'
                    }}
                  >
                    Enviar teste
                  </button>
                )}
              </div>
              {notificationFeedback && (
                <p role="status" style={{ margin: '10px 0 0', fontSize: 13 }}>{notificationFeedback}</p>
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          aria-pressed={theme === 'dark'}
          style={{ display: 'flex', alignItems: 'center', gap: 10, padding: 14, width: '100%', minHeight: 44, border: 'none', borderBottom: '1px solid var(--border)', background: 'transparent', color: 'inherit', font: 'inherit', textAlign: 'left', cursor: 'pointer' }}
        >
          <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={20} />
          <span style={{ fontSize: 14, fontWeight: 500, flex: 1 }}>Tema escuro</span>
          <span style={{ color: 'var(--muted)', fontSize: 12 }}>{theme === 'dark' ? 'Ativo' : 'Desativado'}</span>
        </button>
        <Link to="/about" style={{ textDecoration: 'none', color: 'inherit' }}>
          <MenuItem icon="info" label="Sobre e contato" />
        </Link>
        <Link to="/termos" style={{ textDecoration: 'none', color: 'inherit' }}>
          <MenuItem icon="file" label="Termos de Uso" />
        </Link>
        <Link to="/privacidade" style={{ textDecoration: 'none', color: 'inherit' }}>
          <MenuItem icon="lock" label="Política de Privacidade" />
        </Link>
        {!confirmingLogout ? (
          <button
            type="button"
            onClick={handleLogout}
            style={{
              display: 'flex', alignItems: 'center', gap: 10, width: '100%',
              padding: '14px', cursor: 'pointer', color: 'var(--danger)',
              border: 'none', borderTop: '1px solid var(--border)',
              background: 'transparent', textAlign: 'left', font: 'inherit'
            }}
          >
            <Icon name="logout" size={20} />
            <span style={{ fontSize: 14, fontWeight: 500 }}>Sair</span>
          </button>
        ) : (
          <div style={{ padding: '14px', borderTop: '1px solid var(--border)' }} aria-live="polite">
            <p style={{ fontSize: 14, fontWeight: 600, margin: '0 0 10px' }}>
              Tem certeza que deseja sair?
            </p>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                onClick={confirmLogout}
                style={{
                  flex: 1, border: 'none', borderRadius: 10, padding: '10px 12px',
                  background: 'var(--danger)', color: 'var(--on-danger)', fontWeight: 700, cursor: 'pointer'
                }}
              >
                Sair da conta
              </button>
              <button
                type="button"
                onClick={() => setConfirmingLogout(false)}
                style={{
                  flex: 1, border: '1px solid var(--border)', borderRadius: 10,
                  padding: '10px 12px', background: 'var(--card)', color: 'var(--text)',
                  fontWeight: 600, cursor: 'pointer'
                }}
              >
                Cancelar
              </button>
            </div>
          </div>
        )}
        {logoutError && (
          <p role="alert" style={{ fontSize: 12, color: 'var(--danger)', margin: 0, padding: '0 14px 14px' }}>
            {logoutError}
          </p>
        )}
      </div>

      {/* Exclusão de conta (LGPD) */}
      <div style={{
        background: 'var(--card)', border: '1px solid var(--danger)',
        borderRadius: 14, padding: 16, marginTop: 20
      }}>
        <h3 style={{ fontSize: 15, fontWeight: 700, margin: '0 0 6px', color: 'var(--danger)' }}>
          Excluir minha conta
        </h3>
        <p style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.6, margin: '0 0 12px' }}>
          Apaga sua conta e os dados associados — progresso, favoritos,
          histórico e reflexões. Não pode ser desfeito. A Bíblia baixada
          offline fica no aparelho e pode ser removida na tela da Bíblia.
        </p>
        {!confirmingDelete ? (
          <button
            type="button"
            onClick={() => setConfirmingDelete(true)}
            style={{
              width: '100%', border: '1px solid var(--danger)', borderRadius: 10,
              padding: '10px 12px', background: 'transparent', color: 'var(--danger)',
              fontWeight: 700, cursor: 'pointer'
            }}
          >
            Excluir minha conta
          </button>
        ) : (
          <div aria-live="polite">
            <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>
              Sua senha
              <input
                type="password"
                value={deletePassword}
                onChange={e => setDeletePassword(e.target.value)}
                autoComplete="current-password"
                style={{
                  width: '100%', padding: 12, borderRadius: 10, marginTop: 6,
                  border: '1px solid var(--border)', background: 'var(--bg)',
                  color: 'var(--text)', fontSize: 14, boxSizing: 'border-box'
                }}
              />
            </label>
            <label style={{ fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 12 }}>
              Digite EXCLUIR para confirmar
              <input
                type="text"
                value={deleteConfirmText}
                onChange={e => setDeleteConfirmText(e.target.value)}
                autoComplete="off"
                style={{
                  width: '100%', padding: 12, borderRadius: 10, marginTop: 6,
                  border: '1px solid var(--border)', background: 'var(--bg)',
                  color: 'var(--text)', fontSize: 14, boxSizing: 'border-box'
                }}
              />
            </label>
            {deleteError && (
              <p role="alert" style={{ fontSize: 12, color: 'var(--danger)', margin: '0 0 12px' }}>
                {deleteError}
              </p>
            )}
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                onClick={confirmDeleteAccount}
                disabled={deleting || !deletePassword || deleteConfirmText !== 'EXCLUIR'}
                style={{
                  flex: 1, border: 'none', borderRadius: 10, padding: '10px 12px',
                  background: 'var(--danger)', color: 'var(--on-danger)', fontWeight: 700,
                  cursor: deleting ? 'wait' : 'pointer',
                  opacity: (!deletePassword || deleteConfirmText !== 'EXCLUIR') ? .6 : 1
                }}
              >
                {deleting ? 'Excluindo...' : 'Excluir definitivamente'}
              </button>
              <button
                type="button"
                onClick={() => { setConfirmingDelete(false); setDeleteError(''); }}
                style={{
                  flex: 1, border: '1px solid var(--border)', borderRadius: 10,
                  padding: '10px 12px', background: 'var(--card)', color: 'var(--text)',
                  fontWeight: 600, cursor: 'pointer'
                }}
              >
                Cancelar
              </button>
            </div>
          </div>
        )}
      </div>

    </div>
  );
}

function Stat({ label, value, color = 'var(--text)' }) {
  return (
    <div style={{ textAlign: 'center' }}>
      <p style={{ fontSize: 18, fontWeight: 700, margin: 0, color }}>{value}</p>
      <p style={{ fontSize: 11, color: 'var(--muted)', margin: 0 }}>{label}</p>
    </div>
  );
}

function MenuItem({ icon, label }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 10,
      padding: '14px', borderBottom: '1px solid var(--border)',
      cursor: 'pointer', minHeight: 44
    }} className="card-tap">
      <Icon name={icon} size={20} />
      <span style={{ fontSize: 14, fontWeight: 500, flex: 1 }}>{label}</span>
      <span style={{ color: 'var(--muted)' }}><Icon name="chevronRight" size={18} /></span>
    </div>
  );
}
