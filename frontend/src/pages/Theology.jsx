import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { requestedExtrasItem, theologyLessonIndexFromItemId } from '../utils/extrasNavigation';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import Icon from '../components/UI/Icon';
import LessonStudyModal from '../components/Home/LessonStudyModal';
import {
  appendCompletedLessonId,
  completeLesson,
  getLessonErrorMessage,
  getLessonId
} from '../utils/lessonCompletion';

// Trilha de Teologia: lições reais da categoria `teologia` (catálogo do
// backend, sincronizado na inicialização), com o mesmo fluxo das outras
// trilhas — tocar abre o estudo da passagem, concluir é o botão explícito
// de dentro do estudo (+20 XP uma vez por lição). Antes: unidades mock
// com paywall falso e XP por endpoint inexistente.
export default function Theology() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, updateUser } = useAuth();
  const [lessons, setLessons] = useState(null);
  const [error, setError] = useState('');
  const [studyLesson, setStudyLesson] = useState(null);
  const [completing, setCompleting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    let cancelled = false;
    api.get('/lessons', { params: { category: 'teologia' } })
      .then(({ data }) => {
        if (!cancelled) setLessons(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        if (!cancelled) setError('Não foi possível carregar a trilha de Teologia agora. Verifique a conexão e tente novamente.');
      });
    return () => { cancelled = true; };
  }, []);

  const completedIds = new Set((user?.lessonsCompleted || []).map((id) => String(id)));
  const sorted = [...(lessons || [])].sort((a, b) => (a.unit - b.unit) || (a.order - b.order));
  const completedCount = sorted.filter((lesson) => completedIds.has(String(lesson._id))).length;
  const firstIncompleteIndex = sorted.findIndex((lesson) => !completedIds.has(String(lesson._id)));

  const openLesson = (lesson, done, isNext) => {
    if (completing) return;
    if (!done && !isNext) {
      setFeedback({ type: 'error', message: 'Conclua a lição anterior da trilha para liberar esta.' });
      return;
    }
    setFeedback(null);
    setStudyLesson(done ? { ...lesson, completed: true, completedToday: true } : lesson);
  };

  // Deep-link da vitrine dos Extras (?item=teologia-N): abre o estudo da
  // lição correspondente (respeitando a trava da trilha).
  const requestedItem = requestedExtrasItem(location.search);
  useEffect(() => {
    if (!requestedItem || !lessons || studyLesson) return;
    const index = theologyLessonIndexFromItemId(requestedItem);
    const lesson = index >= 0 ? sorted[index] : null;
    if (!lesson) return;
    const done = completedIds.has(String(lesson._id));
    openLesson(lesson, done, index === firstIncompleteIndex);
    // Abertura única a partir da URL.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestedItem, lessons]);

  const handleComplete = async () => {
    const lesson = studyLesson;
    if (!lesson || completing) return;
    setCompleting(true);
    setFeedback({ type: 'loading', message: `Concluindo “${lesson.title}”...` });
    try {
      const data = await completeLesson(api, lesson);
      updateUser({
        xp: data.newXp,
        level: data.newLevel,
        streak: data.newStreak,
        bestStreak: data.bestStreak,
        dailyLessonsCompleted: data.dailyLessonsCompleted,
        lessonsCompleted: appendCompletedLessonId(user?.lessonsCompleted, data.lessonId || getLessonId(lesson))
      });
      setFeedback({
        type: 'success',
        message: data.xpEarned > 0
          ? `Lição concluída! +${data.xpEarned} XP`
          : 'Esta lição já estava concluída.'
      });
    } catch (err) {
      setFeedback({ type: 'error', message: getLessonErrorMessage(err) });
    } finally {
      setCompleting(false);
    }
  };

  const cardStyle = {
    background: 'var(--card)',
    border: '1px solid var(--border)',
    borderRadius: 20,
    padding: 16,
    boxShadow: '0 12px 26px rgba(15,23,42,0.04)'
  };

  return (
    <div style={{ padding: '0 18px 100px' }} className="fade-in">
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 16, marginBottom: 12 }}>
        <button
          type="button"
          onClick={() => navigate('/extras')}
          style={{
            minHeight: 44, background: 'var(--card)', color: 'var(--text)', borderRadius: 12,
            padding: '9px 12px', fontWeight: 800, cursor: 'pointer',
            border: '1px solid var(--border)', fontFamily: 'inherit'
          }}
        >
          ← Voltar
        </button>
        <p style={{ fontSize: 11, color: 'var(--muted)', letterSpacing: '.08em', textTransform: 'uppercase', margin: 0, fontWeight: 800 }}>
          Conteúdo extra
        </p>
      </div>

      <h2 style={{ fontSize: 28, fontWeight: 900, margin: '6px 0 8px', lineHeight: 1.1 }}>
        Teologia
      </h2>
      <p style={{ fontSize: 14, color: 'var(--muted)', margin: '0 0 16px', lineHeight: 1.6 }}>
        Estudo guiado a partir da passagem: quem é Jesus, Trindade, graça, fé,
        Espírito Santo, igreja e esperança. Toque para estudar; concluir vale
        +20 XP por lição, uma única vez.
      </p>

      {lessons && (
        <div style={{ ...cardStyle, marginBottom: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--muted)', marginBottom: 6 }}>
            <span>Progresso da trilha</span>
            <span>{completedCount} de {sorted.length} lições</span>
          </div>
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={sorted.length}
            aria-valuenow={completedCount}
            style={{ height: 8, borderRadius: 999, background: 'var(--border)', overflow: 'hidden' }}
          >
            <div style={{
              height: '100%', borderRadius: 999, background: 'var(--premium-text)',
              width: sorted.length ? `${Math.round((completedCount / sorted.length) * 100)}%` : '0%'
            }} />
          </div>
        </div>
      )}

      {!lessons && !error && (
        <div role="status" aria-label="Carregando trilha de Teologia" style={{ display: 'grid', gap: 12 }}>
          {[0, 1, 2].map((item) => (
            <div key={item} style={{ ...cardStyle, minHeight: 84, opacity: 0.55 }} />
          ))}
        </div>
      )}
      {error && <p role="alert" style={{ fontSize: 14, fontWeight: 800 }}>{error}</p>}
      {feedback && !studyLesson && (
        <p role="status" style={{ fontSize: 14, fontWeight: 800, color: feedback.type === 'error' ? 'var(--danger)' : 'var(--success-text)' }}>
          {feedback.message}
        </p>
      )}

      <div style={{ display: 'grid', gap: 12 }}>
        {sorted.map((lesson, index) => {
          const done = completedIds.has(String(lesson._id));
          const isNext = index === firstIncompleteIndex;
          const locked = !done && !isNext;
          return (
            <button
              key={lesson._id}
              type="button"
              onClick={() => openLesson(lesson, done, isNext)}
              aria-label={locked
                ? `Lição ${index + 1}, ${lesson.title}, bloqueada até concluir a anterior`
                : `Abrir estudo da lição ${index + 1}: ${lesson.title}`}
              style={{
                ...cardStyle, textAlign: 'left', cursor: 'pointer', fontFamily: 'inherit',
                color: 'var(--text)', minHeight: 44, opacity: locked ? 0.65 : 1
              }}
            >
              <span style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                <span style={{
                  width: 40, height: 40, borderRadius: 999, flexShrink: 0,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  background: done ? 'var(--success)' : isNext ? 'var(--premium-text)' : 'var(--border)',
                  color: done || isNext ? '#fff' : 'var(--muted)', fontWeight: 900
                }}>
                  {done ? <Icon name="check" size={18} /> : index + 1}
                </span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'block', fontSize: 16, fontWeight: 900, lineHeight: 1.3 }}>
                    {lesson.title.replace(/^Teologia: /, '')}
                  </span>
                  <span style={{ display: 'block', fontSize: 13, fontWeight: 700, color: 'var(--premium-text)', marginTop: 3 }}>
                    {lesson.reference}
                  </span>
                  <span style={{ display: 'block', fontSize: 13, color: 'var(--muted)', marginTop: 5, lineHeight: 1.55 }}>
                    {lesson.text}
                  </span>
                </span>
                <span style={{ fontSize: 12, fontWeight: 900, color: done ? 'var(--success-text)' : 'var(--muted)', whiteSpace: 'nowrap' }}>
                  {done ? 'Concluída ✓' : `+${lesson.xpReward ?? 20} XP`}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <p style={{ fontSize: 11, color: 'var(--muted)', margin: '16px 0 0', lineHeight: 1.6 }}>
        Passagens: Almeida Revista e Corrigida (Lisboa, 1911) — domínio público,
        com fallback ONBV rotulado. Estudo guiado: a reflexão é sua.
      </p>

      <LessonStudyModal
        lesson={studyLesson}
        open={Boolean(studyLesson)}
        onClose={() => setStudyLesson(null)}
        onComplete={handleComplete}
        completing={completing}
        feedback={feedback}
        onVideoWatched={(data) => {
          if (data?.newXp != null) updateUser({ xp: data.newXp, level: data.newLevel });
        }}
      />
    </div>
  );
}
