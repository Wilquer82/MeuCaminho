import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import api from '../../services/api';
import { getLessonId, getLessonStatus } from '../../utils/lessonCompletion';
import { getLessonTip } from '../../utils/lessonTip';
import { findVideoForReading } from '../../data/bibleProjectVideos';
import BibleProjectVideo from '../UI/BibleProjectVideo';

// Estudo da lição ANTES de concluir: tocar no cartão/nó abre esta tela
// (passagem da fonte licenciada, dica hebraico/grego completa e vídeo
// BibleProject contextual, quando houver). Concluir só acontece no
// botão explícito daqui — nunca no toque que abre o estudo.
export default function LessonStudyModal({
  lesson,
  open,
  onClose,
  onComplete,
  completing = false,
  feedback = null,
  dailyGoalDone = false,
  onVideoWatched
}) {
  const [study, setStudy] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [watchedVideos, setWatchedVideos] = useState(() => new Set());
  const closeRef = useRef(null);
  const lessonId = getLessonId(lesson);

  useEffect(() => {
    if (!open || !lessonId) return undefined;
    let cancelled = false;
    setStudy(null);
    setLoadError(null);
    setLoading(true);
    api.get(`/lessons/${lessonId}/study`)
      .then(({ data }) => { if (!cancelled) setStudy(data); })
      .catch(() => {
        if (!cancelled) {
          setLoadError('Não consegui carregar o texto da passagem agora. Você ainda pode concluir a lição pelo botão abaixo, ou fechar e tentar de novo.');
        }
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    api.get('/videos/watched')
      .then(({ data }) => {
        if (!cancelled && Array.isArray(data)) {
          setWatchedVideos(new Set(data.map((item) => item.videoId)));
        }
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [open, lessonId]);

  const dialogRef = useRef(null);
  const previouslyFocused = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    previouslyFocused.current = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    const onKey = (event) => {
      if (event.key === 'Escape' && !completing) onClose?.();
      if (event.key === 'Tab' && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll(
          'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
      previouslyFocused.current?.focus?.();
    };
  }, [open, completing, onClose]);

  if (!open || !lesson) return null;

  const display = study || lesson;
  const status = getLessonStatus(
    { ...lesson, ...(study || {}) },
    { dailyGoalDone }
  );
  const concluded = feedback?.type === 'success' || !status.canComplete;
  const tip = getLessonTip(display);
  const passage = study?.passage || null;
  const video = passage ? findVideoForReading(passage.book, passage.chapter) : null;
  const chapters = passage?.verses
    ? [...new Set(passage.verses.map((verse) => verse.chapter))]
    : [];
  const xp = display.xpReward ?? 20;

  // Portal para o body: ancestral com transform (animação fade-in das
  // páginas) vira bloco contenedor de position:fixed e cortava o topo do
  // modal no desktop, com X/backdrop fora do lugar.
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="lesson-study-title"
      style={{
        position: 'fixed', inset: 0, zIndex: 1000,
        background: 'rgba(2, 6, 23, 0.72)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: 12, boxSizing: 'border-box'
      }}
      onClick={() => { if (!completing) onClose?.(); }}
    >
      <div
        ref={dialogRef}
        style={{
          width: '100%', maxWidth: 640,
          maxHeight: 'calc(100dvh - 24px)', overflowY: 'auto',
          background: 'var(--card)', color: 'var(--text)',
          borderRadius: 20, padding: '0 18px 18px',
          boxShadow: '0 24px 48px rgba(2,6,23,0.35)',
          boxSizing: 'border-box'
        }}
        onClick={(event) => event.stopPropagation()}
      >
        <div style={{
          display: 'flex', alignItems: 'flex-start', gap: 12,
          position: 'sticky', top: 0, zIndex: 1,
          background: 'var(--card)', padding: '18px 0 10px'
        }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{
              fontSize: 11, fontWeight: 800, letterSpacing: '.08em',
              textTransform: 'uppercase', color: 'var(--accent)', margin: '0 0 4px'
            }}>
              {status.isNextLesson ? 'Próxima lição · estudo' : 'Estudo da lição'}
            </p>
            <h2 id="lesson-study-title" style={{ fontSize: 19, fontWeight: 800, margin: 0, lineHeight: 1.3 }}>
              {display.title}
            </h2>
            <p style={{ fontSize: 13, color: 'var(--muted)', margin: '4px 0 0' }}>
              {display.reference} · +{xp} XP ao concluir
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            disabled={completing}
            aria-label="Fechar estudo e voltar"
            style={{
              minWidth: 44, minHeight: 44, borderRadius: 12,
              border: '1px solid var(--border)', background: 'var(--card)',
              color: 'var(--text)', fontWeight: 900, cursor: 'pointer',
              fontFamily: 'inherit', flexShrink: 0
            }}
          >
            ✕
          </button>
        </div>

        <div style={{ marginTop: 16 }}>
          {loading && (
            <div role="status" aria-label="Carregando passagem da lição">
              <div className="skeleton" style={{ height: 16, width: '92%', marginBottom: 10 }} />
              <div className="skeleton" style={{ height: 16, width: '84%', marginBottom: 10 }} />
              <div className="skeleton" style={{ height: 16, width: '64%' }} />
              <span className="sr-only">Carregando passagem da lição</span>
            </div>
          )}

          {!loading && passage?.status === 'ok' && passage.verses.length > 0 && (
            <>
              {chapters.map((chapter) => (
                <div key={chapter}>
                  {chapters.length > 1 && (
                    <p style={{ fontSize: 12, fontWeight: 800, color: 'var(--muted)', margin: '12px 0 6px' }}>
                      Capítulo {chapter}
                    </p>
                  )}
                  {passage.verses
                    .filter((verse) => verse.chapter === chapter)
                    .map((verse) => (
                      <p
                        key={`${chapter}-${verse.verse}`}
                        style={{
                          fontSize: 15, lineHeight: 1.65, margin: '0 0 8px',
                          fontFamily: 'Georgia, serif', color: 'var(--text)'
                        }}
                      >
                        <sup style={{ fontSize: 11, fontWeight: 800, color: 'var(--accent)', marginRight: 5 }}>
                          {verse.verse}
                        </sup>
                        {verse.text}
                      </p>
                    ))}
                </div>
              ))}
              <p style={{ fontSize: 11, color: 'var(--muted)', margin: '10px 0 0', lineHeight: 1.5 }}>
                Texto: {passage.translationName} · via {passage.source}, dentro do app.
              </p>
            </>
          )}

          {!loading && (!passage || passage.status !== 'ok' || !passage.verses?.length) && (
            <p
              role="status"
              style={{
                fontSize: 13, lineHeight: 1.6, margin: 0,
                background: 'var(--bg)', border: '1px solid var(--border)',
                borderRadius: 12, padding: '12px 14px', color: 'var(--text)'
              }}
            >
              {loadError
                || 'O texto da passagem não carregou agora (a fonte pode estar fora do ar). Leia a referência na Bíblia do app ou conclua pelo botão abaixo quando terminar — nada é concluído sem o seu toque explícito.'}
            </p>
          )}
        </div>

        {tip && (
          <div style={{
            marginTop: 16, padding: '12px 14px', borderRadius: 12,
            border: '1px dashed var(--border)', background: 'var(--bg)'
          }}>
            <p style={{
              fontSize: 11, fontWeight: 800, letterSpacing: '.06em',
              color: tip.language === 'hebrew' ? 'var(--premium-text)' : 'var(--success-text)',
              margin: '0 0 4px'
            }}>
              DICA DE {tip.language === 'hebrew' ? 'HEBRAICO' : 'GREGO'}
            </p>
            <p style={{ fontSize: 16, margin: '0 0 2px', fontFamily: 'Georgia, serif' }}>{tip.word}</p>
            <p style={{ fontSize: 13, color: 'var(--muted)', margin: 0, lineHeight: 1.5 }}>
              <strong>{tip.transliteration}</strong> — {tip.meaning}
            </p>
          </div>
        )}

        {video && (
          <div style={{ marginTop: 16 }}>
            <BibleProjectVideo
              video={video}
              watched={watchedVideos.has(video.videoId)}
              onWatched={(videoId, data) => {
                setWatchedVideos((prev) => new Set(prev).add(videoId));
                onVideoWatched?.(data);
              }}
            />
          </div>
        )}

        {feedback && (
          <p
            aria-live="polite"
            style={{
              fontSize: 13, fontWeight: 800, margin: '16px 0 0',
              color: feedback.type === 'error' ? 'var(--danger, #dc2626)' : 'var(--accent)'
            }}
          >
            {feedback.message}
          </p>
        )}

        <div style={{
          display: 'flex', gap: 10, marginTop: 18, flexWrap: 'wrap',
          position: 'sticky', bottom: -18, background: 'var(--card)',
          padding: '12px 0 18px'
        }}>
          <button
            type="button"
            onClick={onComplete}
            disabled={completing || concluded}
            aria-label={concluded
              ? `Lição concluída: ${display.title}`
              : `Concluir lição e receber ${xp} XP: ${display.title}`}
            style={{
              flex: '1 1 220px', minHeight: 48, border: 'none', borderRadius: 14,
              background: concluded ? 'var(--border)' : 'var(--accent)',
              color: concluded ? 'var(--muted)' : 'var(--on-accent)',
              fontWeight: 900, fontSize: 15, fontFamily: 'inherit',
              cursor: completing || concluded ? 'default' : 'pointer',
              padding: '12px 16px'
            }}
          >
            {completing
              ? 'Concluindo lição...'
              : concluded
                ? '✓ Lição concluída'
                : feedback?.type === 'error'
                  ? `Tentar concluir de novo · +${xp} XP`
                  : `Concluir lição · +${xp} XP`}
          </button>
          <button
            type="button"
            onClick={onClose}
            disabled={completing}
            style={{
              flex: '1 1 140px', minHeight: 48, borderRadius: 14,
              border: '1px solid var(--border)', background: 'var(--card)',
              color: 'var(--text)', fontWeight: 900, fontFamily: 'inherit',
              cursor: completing ? 'default' : 'pointer', padding: '12px 16px'
            }}
          >
            {concluded ? 'Voltar' : 'Estudar depois'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
