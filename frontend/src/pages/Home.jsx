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
import LessonStudyModal from '../components/Home/LessonStudyModal';
import DailyMissionBoard from '../components/Home/DailyMissionBoard';
import MissionSelectionModal from '../components/UI/MissionSelectionModal';
import DailyReminder from '../components/Home/DailyReminder';
import NotificationPrompt from '../components/Home/NotificationPrompt';
import Icon from '../components/UI/Icon';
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
  const [loadingVerse, setLoadingVerse] = useState(true);
  const [showMissionModal, setShowMissionModal] = useState(false);
  const [studyLesson, setStudyLesson] = useState(null);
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
    } finally {
      setLoadingVerse(false);
    }
  };

  // Tocar no cartão abre o estudo; concluir é o botão explícito de
  // dentro do estudo. O snapshot congela a lição estudada mesmo que a
  // Home recarregue e passe a exibir a próxima da trilha.
  const handleOpenLessonStudy = () => {
    if (!todayLesson || completingLesson) return;
    setLessonFeedback(null);
    setStudyLesson(todayLesson);
  };

  const handleCompleteLesson = async () => {
    if (completingLesson || !studyLesson) return;
    if (!getLessonStatus(studyLesson).canComplete) return;

    if (!getLessonId(studyLesson)) {
      setLessonFeedback({
        type: 'error',
        message: 'Não consegui identificar esta lição. Atualize a tela e tente de novo.'
      });
      return;
    }

    setCompletingLesson(true);
    setLessonFeedback({ type: 'loading', message: 'Concluindo lição...' });

    try {
      const data = await completeLesson(api, studyLesson);
      updateUser({
        xp: data.newXp,
        level: data.newLevel,
        streak: data.newStreak,
        bestStreak: data.bestStreak,
        dailyLessonsCompleted: data.dailyLessonsCompleted,
        lessonsCompleted: appendCompletedLessonId(user?.lessonsCompleted, data.lessonId || getLessonId(studyLesson))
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

  const lessonDoneToday = Boolean(getLessonStatus(todayLesson).completedToday)
    || (user.dailyLessonsCompleted?.count > 0
      && isSaoPauloToday(user.dailyLessonsCompleted.date));
  const devotionalDoneToday = Boolean(verseOfDay?.completedByUser);
  const dailyStateKnown = !loadingLesson && !loadingVerse && Boolean(todayLesson) && Boolean(verseOfDay);
  const hasCompletedDaily = lessonDoneToday && devotionalDoneToday;
  const pendingDailyLabel = !devotionalDoneToday && !lessonDoneToday
    ? 'o devocional e a lição de hoje'
    : !devotionalDoneToday
      ? 'o devocional de hoje'
      : 'a lição de hoje';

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

      <SectionTitle>Hoje</SectionTitle>

      {/* Versículo do dia (YouVersion) */}
      {loadingVerse && !verseOfDay && (
        <div
          role="status"
          aria-label="Carregando versículo do dia"
          style={{
            background: 'var(--card)', border: '1px solid var(--border)',
            borderRadius: 16, padding: 14, marginBottom: 14
          }}
        >
          <div className="skeleton" style={{ height: 14, width: '38%', marginBottom: 10 }} />
          <div className="skeleton" style={{ height: 16, width: '88%', marginBottom: 8 }} />
          <div className="skeleton" style={{ height: 14, width: '46%' }} />
          <span className="sr-only">Carregando versículo do dia</span>
        </div>
      )}
      {verseOfDay && (
        <Link to="/devotional" style={{ textDecoration: 'none' }}>
          <div className="card-tap" style={{
            background: 'var(--card)', border: '1px solid var(--border)',
            borderRadius: 16, padding: 14, marginBottom: 14, cursor: 'pointer'
          }}>
            <p style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent)', margin: '0 0 6px', textTransform: 'uppercase', letterSpacing: '.08em' }}>
              <Icon name="book" size={13} style={{ display: 'inline-block', verticalAlign: -2, marginRight: 5 }} />Versículo do dia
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

      {/* Alerta de Fim de Dia */}
      {dailyStateKnown && <DailyReminder hasCompletedDaily={hasCompletedDaily} pendingLabel={pendingDailyLabel} />}

      {/* Pedido de lembrete no momento certo (instalado ou 1ª conquista) */}
      {dailyStateKnown && (
        <NotificationPrompt completedSomethingToday={lessonDoneToday || devotionalDoneToday} />
      )}

      {/* Lição de hoje */}
      <div style={{ marginBottom: 14 }}>
        <div style={{
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          marginBottom: 8
        }}>
          <h3 style={{ fontSize: 15, fontWeight: 700, margin: 0 }}>
            {getLessonStatus(todayLesson, { dailyGoalDone: lessonDoneToday }).isNextLesson
              ? 'Próxima lição'
              : 'Lição de hoje'}
          </h3>
          <span style={{ fontSize: 11, color: 'var(--muted)' }}>
            {todayLesson?.reference || ''}
          </span>
        </div>
        <DailyLessonCard
          lesson={todayLesson}
          onStart={handleOpenLessonStudy}
          loading={loadingLesson}
          completing={completingLesson}
          feedback={lessonFeedback}
          loadError={lessonLoadError}
          onRetryLoad={() => loadTodayLesson()}
          dailyGoalDone={lessonDoneToday}
        />
        <LessonStudyModal
          lesson={studyLesson}
          open={Boolean(studyLesson)}
          onClose={() => setStudyLesson(null)}
          onComplete={handleCompleteLesson}
          completing={completingLesson}
          feedback={lessonFeedback}
          dailyGoalDone={lessonDoneToday}
          onVideoWatched={(data) => {
            if (data?.newXp != null) updateUser({ xp: data.newXp, level: data.newLevel });
          }}
        />
      </div>

      <SectionTitle>Continuar</SectionTitle>

      {/* Ações rápidas */}
      <div style={{
        display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)',
        gap: 8, marginBottom: 14
      }}>
        <QuickAction to="/streak" icon="calendar" label="Ofensiva" color="var(--accent2-soft)" />
        <QuickAction to="/categories" icon="layers" label="Categorias" color="var(--accent-soft)" />
        <QuickAction to="/bible" icon="book" label="Bíblia" color="var(--accent2-soft)" />
        <QuickAction to="/review" icon="refresh" label="Revisar" color="var(--premium-soft)" />
        <QuickAction to="/extras" icon="sparkles" label="Extras" color="var(--accent2-soft)" />
      </div>

      <SectionTitle>Caminhar junto</SectionTitle>

      {/* Desafio de 7 dias + compartilhar (Ponto 5) */}
      <div style={{
        background: 'var(--card)', border: '1px solid var(--border)',
        borderRadius: 16, padding: 14, marginBottom: 14
      }}>
        <Link to="/desafio" style={{ textDecoration: 'none', color: 'inherit' }}>
          <p style={{ fontSize: 14, fontWeight: 800, margin: '0 0 4px' }}>
            <Icon name="sprout" size={17} style={{ display: 'inline-block', verticalAlign: -3, marginRight: 6, color: 'var(--accent)' }} />Desafio gratuito: 7 Dias para Voltar à Palavra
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
              <Icon name="share" size={14} style={{ display: 'inline-block', verticalAlign: -2, marginRight: 5 }} />Versículo do dia
            </button>
          )}
          <button type="button" onClick={() => handleShare(streakShareText({ streak: user.streak || 0 }))}
            style={shareButtonStyle}>
            <Icon name="share" size={14} style={{ display: 'inline-block', verticalAlign: -2, marginRight: 5 }} />Minha ofensiva
          </button>
          {hasCompletedDaily && (
            <button type="button" onClick={() => handleShare(dayDoneShareText({}))}
              style={shareButtonStyle}>
              <Icon name="share" size={14} style={{ display: 'inline-block', verticalAlign: -2, marginRight: 5 }} />Concluí hoje
            </button>
          )}
        </div>
        {shareFeedback && (
          <p role="status" style={{ fontSize: 12, color: 'var(--muted)', margin: '10px 0 0' }}>
            {shareFeedback}
          </p>
        )}
      </div>

      {/* Missão mensal: mesma descrição do quadro de missões, sem progresso inventado */}
      <Link to="/bible?book=psalms&chapter=1" style={{ textDecoration: 'none' }}>
        <div className="card-tap" style={{
          background: 'linear-gradient(135deg,#7c3aed,#4f46e5)',
          borderRadius: 16, padding: 14, marginBottom: 14, color: '#fff',
          cursor: 'pointer', minHeight: 44
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <Icon name="trophy" size={18} />
            <span style={{
              fontSize: 11, fontWeight: 700,
              background: 'rgba(255,255,255,.2)', padding: '3px 10px', borderRadius: 10
            }}>MISSÃO MENSAL</span>
          </div>
          <p style={{ fontSize: 14, fontWeight: 600, margin: '0 0 4px' }}>
            Missão Mensal: 1 livro
          </p>
          <p style={{ fontSize: 12, margin: 0, lineHeight: 1.5 }}>
            Escolha um livro e avance um pouco a cada dia. Toque para começar pelos Salmos.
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
              flexShrink: 0, color: 'var(--accent2-text)'
            }}><Icon name="users" size={21} /></div>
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
        borderRadius: 16, padding: 14, marginTop: 18,
        cursor: 'default', textAlign: 'center',
        background: 'var(--card)', border: '1px solid var(--border)', color: 'var(--muted)'
      }}>
        <p style={{ fontSize: 11, margin: '0 0 4px', textTransform: 'uppercase', letterSpacing: '.1em' }}>
          Versão de Teste
        </p>
        <p style={{ fontSize: 14, fontWeight: 700, margin: 0 }}>
          Explore a jornada com leitura, revisão e conteúdo em evolução.
        </p>
      </div>

    </div>
  );
}

function SectionTitle({ children }) {
  return (
    <h3 style={{
      fontSize: 12, fontWeight: 800, letterSpacing: '.08em',
      textTransform: 'uppercase', color: 'var(--muted)',
      margin: '22px 0 10px'
    }}>{children}</h3>
  );
}

const shareButtonStyle = {
  padding: '11px 14px', minHeight: 44, borderRadius: 999, cursor: 'pointer',
  border: '1px solid var(--border)', background: 'transparent',
  color: 'var(--text)', fontSize: 12, fontWeight: 700
};

function QuickAction({ to, icon, label, color }) {
  return (
    <Link to={to} style={{ textDecoration: 'none' }}>
      <div className="card-tap" style={{
        background: 'var(--card)', border: '1px solid var(--border)',
        borderRadius: 14, padding: '10px 6px', textAlign: 'center', minHeight: 68,
        cursor: 'pointer'
      }}>
        <div style={{
          width: 32, height: 32, borderRadius: 10, background: color,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          margin: '0 auto 6px', color: 'var(--accent)'
        }}><Icon name={icon} size={18} /></div>
        <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text)' }}>{label}</span>
      </div>
    </Link>
  );
}
