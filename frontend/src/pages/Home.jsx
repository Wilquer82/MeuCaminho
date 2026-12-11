import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useSubscription } from '../context/SubscriptionContext';
import api from '../services/api';
import { getSaoPauloDateKey, isSaoPauloToday } from '../utils/dateKey';
import {
  appendCompletedLessonId,
  completeLesson,
  getLessonErrorMessage,
  getLessonId,
  getLessonStatus
} from '../utils/lessonCompletion';
import XPProgress from '../components/Home/XPProgress';
import StreakCounter from '../components/Home/StreakCounter';
import DailyLessonCard from '../components/Home/DailyLessonCard';
import DailyMissionBoard from '../components/Home/DailyMissionBoard';
import MissionSelectionModal from '../components/UI/MissionSelectionModal';
import DailyReminder from '../components/Home/DailyReminder';
import { verseDayShareText, streakShareText, dayDoneShareText, shareOrCopy } from '../utils/share';

export default function Home() {
  const { user, updateUser } = useAuth();
  const { triggerPaywall } = useSubscription();
  const [todayLesson, setTodayLesson] = useState(null);
  const [loadingLesson, setLoadingLesson] = useState(true);
  const [completingLesson, setCompletingLesson] = useState(false);
  const [lessonFeedback, setLessonFeedback] = useState(null);
  const [lessonLoadError, setLessonLoadError] = useState(null);
  const [verseOfDay, setVerseOfDay] = useState(null);
  const [showMissionModal, setShowMissionModal] = useState(false);
  const [shareFeedback, setShareFeedback] = useState(null);

  const handleShare = async (text) => {
    const result = await shareOrCopy({
      text,
      url: `${window.location.origin}/desafio`
    });
    setShareFeedback(
      result === 'copied' ? 'Texto copiado. É só colar onde quiser compartilhar.'
        : result === 'failed' ? 'Não foi possível compartilhar agora.'
          : null
    );
  };

  useEffect(() => {
    loadTodayLesson();
    loadVerseOfDay();

    const refreshLesson = () => {
      if (!document.hidden) {
        loadTodayLesson({ silent: true });
      }
    };

    window.addEventListener('focus', refreshLesson);
    document.addEventListener('visibilitychange', refreshLesson);

    return () => {
      window.removeEventListener('focus', refreshLesson);
      document.removeEventListener('visibilitychange', refreshLesson);
    };
  }, [user?._id]);

  useEffect(() => {
    if (user?.firstAccess) {
      setShowMissionModal(true);
      return;
    }

    setShowMissionModal(false);
  }, [user?._id, user?.firstAccess]);

  const loadTodayLesson = async ({ silent = false } = {}) => {
    try {
      // Refresh em segundo plano não pode deixar o card morto: só a
      // carga inicial mostra "Carregando...". Com a lição já na tela,
      // o clique continua disponível durante a atualização.
      if (!silent) setLoadingLesson(true);
      const { data } = await api.get('/lessons/today');
      // O backend agora devolve date/dateKey em America/Sao_Paulo.
      // Aceita a lição quando ela é de hoje (ou quando não há data, por
      // compatibilidade com respostas antigas) — antes o filtro exigia
      // data.date, que o backend nunca devolvia, e a lição ficava
      // para sempre em "Carregando lição de hoje...".
      const lessonKey = data.dateKey || (data.date ? getSaoPauloDateKey(data.date) : null);
      if (!lessonKey || lessonKey === getSaoPauloDateKey()) {
        setTodayLesson(data);
        setLessonLoadError(null);
      } else {
        setTodayLesson(null);
        setLessonLoadError('A lição de hoje ainda não está disponível. Tente de novo em instantes.');
      }
    } catch (err) {
      if (err.response?.status === 402) {
        triggerPaywall(err.response.data.data);
        setLessonLoadError('A lição de hoje faz parte do Premium.');
      } else {
        setLessonLoadError(getLessonErrorMessage(err));
      }
    } finally {
      setLoadingLesson(false);
    }
  };

  const loadVerseOfDay = async () => {
    try {
      const { data } = await api.get('/devotional/today');
      setVerseOfDay(data);
    } catch {
      setVerseOfDay(null);
    }
  };

  const handleStartLesson = async () => {
    if (completingLesson) return;
    if (!getLessonStatus(todayLesson).canComplete) return;

    if (!getLessonId(todayLesson)) {
      setLessonFeedback({
        type: 'error',
        message: 'Não consegui identificar esta lição. Atualize a tela e tente de novo.'
      });
      return;
    }

    setCompletingLesson(true);
    setLessonFeedback({ type: 'loading', message: 'Concluindo lição...' });

    try {
      const data = await completeLesson(api, todayLesson);
      updateUser({
        xp: data.newXp,
        level: data.newLevel,
        streak: data.newStreak,
        bestStreak: data.bestStreak,
        dailyLessonsCompleted: data.dailyLessonsCompleted,
        lessonsCompleted: appendCompletedLessonId(user?.lessonsCompleted, data.lessonId || getLessonId(todayLesson))
      });
      setLessonFeedback({
        type: 'success',
        message: data.xpEarned > 0
          ? data.repaired
            ? `Lição reparada! +${data.xpEarned} XP creditados`
            : `Lição concluída! +${data.xpEarned} XP`
          : 'Esta lição já estava concluída.'
      });
      await loadTodayLesson({ silent: true });
    } catch (err) {
      if (err.response?.status === 402) {
        triggerPaywall(err.response.data.data);
      }
      // Nunca silencioso: o card mostra o erro e o botão de retry.
      setLessonFeedback({ type: 'error', message: getLessonErrorMessage(err) });
    } finally {
      setCompletingLesson(false);
    }
  };

  const handleMissionSelection = async (plan) => {
    try {
      await api.patch('/auth/me', {
        selectedMissionPlan: plan,
        firstAccess: false
      });
      updateUser({ selectedMissionPlan: plan, firstAccess: false });
      setShowMissionModal(false);
    } catch (err) {
      console.error('Erro ao salvar missão:', err);
    }
  };

  const handleCloseMissionModal = async () => {
    if (!user?.firstAccess) {
      setShowMissionModal(false);
      return;
    }

    try {
      await api.patch('/auth/me', { firstAccess: false });
      updateUser({ firstAccess: false });
    } catch (err) {
      console.error('Erro ao fechar modal de missão:', err);
    } finally {
      setShowMissionModal(false);
    }
  };

  if (!user) return null;

  const firstName = (user.name || 'você').split(' ')[0];

  const hasCompletedDaily = user.dailyLessonsCompleted?.count > 0
    && isSaoPauloToday(user.dailyLessonsCompleted.date);

  return (
    <div style={{ padding: '0 18px 100px' }} className="fade-in">

      {/* Modal de seleção de missão (primeira visita) */}
      <MissionSelectionModal
        isOpen={showMissionModal}
        onSelect={handleMissionSelection}
        onClose={handleCloseMissionModal}
      />

      {/* Saudação + Streak */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        marginBottom: 16, marginTop: 16
      }}>
        <div>
          <p style={{ fontSize: 13, color: 'var(--muted)', margin: 0 }}>Shalom, 👋</p>
          <h2 style={{ fontSize: 19, fontWeight: 700, margin: '2px 0 0' }}>{firstName}</h2>
        </div>
        <StreakCounter streak={user.streak || 0} />
      </div>

      {/* XP + Nível */}
      <XPProgress xp={user.xp || 0} level={user.level || 1} />

      {/* Versículo do dia (YouVersion) */}
      {verseOfDay && (
        <Link to="/devotional" style={{ textDecoration: 'none' }}>
          <div className="card-tap" style={{
            background: 'var(--card)', border: '1px solid var(--border)',
            borderRadius: 16, padding: 14, marginBottom: 14, cursor: 'pointer'
          }}>
            <p style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent)', margin: '0 0 6px', textTransform: 'uppercase', letterSpacing: '.08em' }}>
              📖 Versículo do dia
            </p>
            <p style={{ fontSize: 14, lineHeight: 1.5, margin: '0 0 6px', color: 'var(--text)', fontFamily: 'Georgia, serif' }}>
              “{verseOfDay.bibleText}”
            </p>
            <p style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)', margin: 0 }}>
              {verseOfDay.bibleReference}
              {verseOfDay.completedByUser ? ' · ✓ Lido hoje' : ' · Toque para ler o devocional'}
            </p>
          </div>
        </Link>
      )}

      {/* Quadro de Missão Diária */}
      <DailyMissionBoard />

      {/* Desafio de 7 dias + compartilhar (Ponto 5) */}
      <div style={{
        background: 'var(--card)', border: '1px solid var(--border)',
        borderRadius: 16, padding: 14, marginBottom: 14
      }}>
        <Link to="/desafio" style={{ textDecoration: 'none', color: 'inherit' }}>
          <p style={{ fontSize: 14, fontWeight: 800, margin: '0 0 4px' }}>
            🌱 Desafio gratuito: 7 Dias para Voltar à Palavra
          </p>
          <p style={{ fontSize: 13, color: 'var(--muted)', margin: '0 0 12px', lineHeight: 1.5 }}>
            Devocional, leitura curta e missão simples por 7 dias. Toque para conhecer e entrar na lista.
          </p>
        </Link>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {verseOfDay && (
            <button type="button" onClick={() => handleShare(verseDayShareText({
              text: verseOfDay.bibleText, reference: verseOfDay.bibleReference
            }))} style={shareButtonStyle}>
              ↗ Versículo do dia
            </button>
          )}
          <button type="button" onClick={() => handleShare(streakShareText({ streak: user.streak || 0 }))}
            style={shareButtonStyle}>
            ↗ Minha ofensiva
          </button>
          {hasCompletedDaily && (
            <button type="button" onClick={() => handleShare(dayDoneShareText({}))}
              style={shareButtonStyle}>
              ↗ Concluí hoje
            </button>
          )}
        </div>
        {shareFeedback && (
          <p role="status" style={{ fontSize: 12, color: 'var(--muted)', margin: '10px 0 0' }}>
            {shareFeedback}
          </p>
        )}
      </div>

      {/* Alerta de Fim de Dia */}
      <DailyReminder hasCompletedDaily={hasCompletedDaily} />

      {/* Lição de hoje */}
      <div style={{ marginBottom: 14 }}>
        <div style={{
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          marginBottom: 8
        }}>
          <h3 style={{ fontSize: 15, fontWeight: 700, margin: 0 }}>Lição de hoje</h3>
          <span style={{ fontSize: 11, color: 'var(--muted)' }}>
            {todayLesson?.reference || ''}
          </span>
        </div>
        <DailyLessonCard
          lesson={todayLesson}
          onStart={handleStartLesson}
          loading={loadingLesson}
          completing={completingLesson}
          feedback={lessonFeedback}
          loadError={lessonLoadError}
          onRetryLoad={() => loadTodayLesson()}
        />
      </div>

      {/* Ações rápidas */}
      <div style={{
        display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)',
        gap: 8, marginBottom: 14
      }}>
        <QuickAction to="/streak" icon="📅" label="Ofensiva" color="var(--accent2-soft)" />
        <QuickAction to="/categories" icon="📚" label="Categorias" color="var(--accent-soft)" />
        <QuickAction to="/bible" icon="📖" label="Bíblia" color="var(--accent2-soft)" />
        <QuickAction to="/review" icon="🔄" label="Revisar" color="var(--premium-soft)" />
        <QuickAction to="/extras" icon="✨" label="Extras" color="var(--accent2-soft)" />
      </div>

      {/* Missão mensal */}
      <Link to="/bible?book=psalms&chapter=1" style={{ textDecoration: 'none' }}>
        <div className="card-tap" style={{
          background: 'linear-gradient(135deg,#7c3aed,#4f46e5)',
          borderRadius: 16, padding: 14, marginBottom: 14, color: '#fff',
          cursor: 'pointer'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <span style={{ fontSize: 16 }}>🏆</span>
            <span style={{
              fontSize: 11, fontWeight: 700,
              background: 'rgba(255,255,255,.2)', padding: '3px 10px', borderRadius: 10
            }}>MISSÃO MENSAL</span>
          </div>
          <p style={{ fontSize: 14, fontWeight: 600, margin: '0 0 8px' }}>
            Ler 8 capítulos dos Salmos
          </p>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{
              flex: 1, height: 6, background: 'rgba(255,255,255,.2)', borderRadius: 3, overflow: 'hidden'
            }}>
              <div style={{ height: '100%', width: '62%', background: '#fbbf24', borderRadius: 3 }} />
            </div>
            <span style={{ fontSize: 11, fontWeight: 600 }}>5/8</span>
          </div>
          <p style={{ fontSize: 10, opacity: .8, margin: '6px 0 0' }}>
            Recompensa: Medalha + 100 XP
          </p>
        </div>
      </Link>

      {/* Missão em dupla */}
      <Link to="/community" style={{ textDecoration: 'none' }}>
        <div className="card-tap" style={{
          background: 'var(--card)', border: '1px solid var(--accent2)',
          borderRadius: 16, padding: 14, cursor: 'pointer'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{
              width: 42, height: 42, borderRadius: '50%',
              background: 'var(--accent2-soft)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              flexShrink: 0, fontSize: 20
            }}>👥</div>
            <div style={{ flex: 1 }}>
              <p style={{ fontSize: 13, fontWeight: 600, margin: 0 }}>Missão em dupla</p>
              <p style={{ fontSize: 11, color: 'var(--muted)', margin: '2px 0 0' }}>
                Convide um amigo e ganhem XP extra!
              </p>
            </div>
            <span style={{
              fontSize: 11, fontWeight: 700, color: 'var(--accent2-text)',
              background: 'var(--accent2-soft)', padding: '4px 10px', borderRadius: 12
            }}>+50 XP</span>
          </div>
        </div>
      </Link>

      {/* Versão de teste */}
      <div className="card-tap" style={{
        borderRadius: 16, padding: 16, marginTop: 14, color: '#fff',
        cursor: 'default', textAlign: 'center',
        background: 'linear-gradient(135deg, rgba(20, 83, 45, 0.9), rgba(34, 197, 94, 0.8))'
      }}>
        <p style={{ fontSize: 11, opacity: .9, margin: '0 0 4px', textTransform: 'uppercase', letterSpacing: '.1em' }}>
          Versão de Teste
        </p>
        <p style={{ fontSize: 14, fontWeight: 700, margin: 0 }}>
          Explore a jornada com leitura, revisão e conteúdo em evolução.
        </p>
      </div>

    </div>
  );
}

const shareButtonStyle = {
  padding: '9px 12px', borderRadius: 999, cursor: 'pointer',
  border: '1px solid var(--border)', background: 'transparent',
  color: 'var(--text)', fontSize: 12, fontWeight: 700
};

function QuickAction({ to, icon, label, color }) {
  return (
    <Link to={to} style={{ textDecoration: 'none' }}>
      <div className="card-tap" style={{
        background: 'var(--card)', border: '1px solid var(--border)',
        borderRadius: 14, padding: '10px 6px', textAlign: 'center',
        cursor: 'pointer'
      }}>
        <div style={{
          width: 32, height: 32, borderRadius: 10, background: color,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          margin: '0 auto 6px', fontSize: 16
        }}>{icon}</div>
        <span style={{ fontSize: 10, fontWeight: 600, color: 'var(--text)' }}>{label}</span>
      </div>
    </Link>
  );
}
