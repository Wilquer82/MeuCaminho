import { getLessonStatus } from '../../utils/lessonCompletion';

export default function DailyLessonCard({
  lesson,
  onStart,
  loading,
  completing = false,
  feedback = null,
  loadError = null,
  onRetryLoad,
  dailyGoalDone = false
}) {
  if (!lesson) {
    return (
      <div style={{
        background: 'var(--card)',
        border: '2px dashed var(--border)',
        borderRadius: 16,
        padding: 20,
        textAlign: 'center',
        color: 'var(--muted)'
      }}>
        {loading ? (
          <div role="status" aria-label="Carregando lição de hoje">
            <div className="skeleton" style={{ height: 18, width: '58%', margin: '0 auto 10px' }} />
            <div className="skeleton" style={{ height: 14, width: '42%', margin: '0 auto' }} />
            <span className="sr-only">Carregando lição de hoje</span>
          </div>
        ) : (
          <p style={{ margin: 0 }} aria-live="polite">
            {loadError || 'Não consegui carregar a lição de hoje.'}
          </p>
        )}
        {!loading && onRetryLoad && (
          <button
            type="button"
            onClick={onRetryLoad}
            style={{
              marginTop: 12,
              border: 'none',
              borderRadius: 10,
              background: 'var(--accent)',
              color: 'var(--on-accent)',
              fontWeight: 700,
              padding: '9px 14px',
              cursor: 'pointer'
            }}
          >
            Tentar carregar de novo
          </button>
        )}
      </div>
    );
  }

  const feedbackColor = feedback?.type === 'error'
    ? 'var(--danger, #dc2626)'
    : feedback?.type === 'success'
      ? 'var(--accent)'
      : 'var(--muted)';
  const lessonStatus = getLessonStatus(lesson, { dailyGoalDone });
  const doneToday = lessonStatus.completedToday && !lessonStatus.repairAvailable;
  const statusText = completing
    ? 'Concluindo lição...'
    : feedback?.message || lessonStatus.statusText;

  const handleActivate = () => {
    if (!completing && lessonStatus.canComplete) onStart?.();
  };

  return (
    <div
      role="button"
      tabIndex={completing || doneToday ? -1 : 0}
      aria-disabled={completing || doneToday}
      aria-label={doneToday
        ? `Lição do dia concluída: ${lesson.title}`
        : lessonStatus.isNextLesson
          ? `Missão de hoje cumprida. Continuar a trilha com a próxima lição: ${lesson.title}`
          : `Concluir lição do dia: ${lesson.title}`}
      onClick={handleActivate}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          handleActivate();
        }
      }}
      className="card-tap"
      style={{
        background: 'var(--card)',
        border: feedback?.type === 'error' ? '2px solid var(--danger, #dc2626)' : '2px solid var(--border)',
        borderRadius: 16,
        padding: 14,
        cursor: completing ? 'wait' : doneToday ? 'default' : 'pointer',
        opacity: completing ? 0.75 : 1
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{
          width: 48, height: 48, borderRadius: 12,
          background: 'var(--accent-soft)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          flexShrink: 0
        }}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2">
            <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/>
            <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>
          </svg>
        </div>

        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ fontSize: 14, fontWeight: 600, color: 'var(--text)', margin: 0 }}>
            {lesson.title}
          </p>
          <p style={{ fontSize: 11, color: 'var(--muted)', margin: '3px 0 0' }}>
            {lesson.reference} · +{lesson.xpReward} XP
          </p>
          <p
            aria-live="polite"
            style={{ fontSize: 11, fontWeight: 700, color: feedbackColor, margin: '5px 0 0' }}
          >
            {statusText}
          </p>
        </div>

        <div style={{
          width: 34, height: 34, borderRadius: '50%',
          background: feedback?.type === 'error' ? 'var(--danger, #dc2626)' : 'var(--accent)',
          color: 'var(--on-accent)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          flexShrink: 0,
          fontSize: 15,
          fontWeight: 800
        }}>
          {completing ? '…' : feedback?.type === 'success' || doneToday ? '✓' : feedback?.type === 'error' ? '!' : (
            <svg width="16" height="16" viewBox="0 0 24 24" style={{ fill: 'var(--on-accent)' }}>
              <polygon points="5,3 19,12 5,21" />
            </svg>
          )}
        </div>
      </div>

      {feedback?.type === 'error' && !completing && (
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            handleActivate();
          }}
          style={{
            marginTop: 12,
            width: '100%',
            border: 'none',
            borderRadius: 10,
            background: 'var(--accent)',
            color: 'var(--on-accent)',
            fontWeight: 700,
            padding: '9px 14px',
            cursor: 'pointer'
          }}
        >
          Tentar de novo
        </button>
      )}

      {/* Dica de Hebraico/Grego */}
      {(lesson.hebrewTip || lesson.greekTip) && (
        <div style={{
          marginTop: 10,
          paddingTop: 10,
          borderTop: '1px dashed var(--border)',
          display: 'flex',
          alignItems: 'flex-start',
          gap: 8
        }}>
          <div style={{
            width: 24, height: 24, borderRadius: 6,
            background: lesson.hebrewTip ? 'rgba(124,58,237,.12)' : 'rgba(13,148,136,.12)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            flexShrink: 0,
            fontSize: 11,
            fontWeight: 700,
            color: lesson.hebrewTip ? 'var(--premium-text)' : 'var(--success-text)'
          }}>
            {lesson.hebrewTip ? 'א' : 'Λ'}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{
              fontSize: 11,
              fontWeight: 600,
              margin: '0 0 2px',
              color: lesson.hebrewTip ? 'var(--premium-text)' : 'var(--success-text)'
            }}>
              DICA DE {lesson.hebrewTip ? 'HEBRAICO' : 'GREGO'}
            </p>
            {lesson.hebrewTip && (
              <>
                <p className="hebrew-text" style={{ fontSize: 14, margin: '0 0 2px' }}>
                  {lesson.hebrewTip.word}
                </p>
                <p style={{ fontSize: 11, color: 'var(--muted)', margin: 0, lineHeight: 1.4 }}>
                  <strong>{lesson.hebrewTip.transliteration}</strong> — {lesson.hebrewTip.meaning}
                </p>
              </>
            )}
            {lesson.greekTip && (
              <>
                <p style={{ fontSize: 14, fontStyle: 'italic', margin: '0 0 2px', fontFamily: 'Georgia, serif' }}>
                  {lesson.greekTip.word}
                </p>
                <p style={{ fontSize: 11, color: 'var(--muted)', margin: 0, lineHeight: 1.4 }}>
                  <strong>{lesson.greekTip.transliteration}</strong> — {lesson.greekTip.meaning}
                </p>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
