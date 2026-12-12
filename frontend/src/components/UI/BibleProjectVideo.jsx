import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import api from '../../services/api';
import { embedUrl } from '../../data/bibleProjectVideos';

// Extra em vídeo do BibleProject, sem sair do app: botão contextual abre uma
// janelinha (modal) com o player incorporado oficial do YouTube
// (youtube-nocookie). O iframe só é criado ao abrir — nada carrega nem
// rastreia antes do toque. Fechar volta para a leitura/estudo.
// "Marcar como assistido" registra a ação no app e dá +10 XP uma vez por
// vídeo (idempotente no backend); não mede atenção nem tempo assistido.
export default function BibleProjectVideo({ video, watched, onWatched }) {
  const [open, setOpen] = useState(false);
  const [marking, setMarking] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  if (!video) return null;

  const markWatched = async () => {
    if (marking || watched) return;
    setMarking(true);
    setMessage('');
    try {
      const { data } = await api.post(`/videos/${video.videoId}/watched`);
      if (data.alreadyCompleted) {
        setMessage('Você já tinha marcado este vídeo como assistido.');
      } else {
        setMessage(`Vídeo marcado como assistido: +${data.xpEarned} XP.`);
      }
      if (onWatched) onWatched(video.videoId, data);
    } catch (err) {
      setMessage('Não foi possível registrar agora. Tente de novo em instantes.');
    } finally {
      setMarking(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          width: '100%',
          minHeight: 44,
          textAlign: 'left',
          background: 'var(--card)',
          color: 'var(--text)',
          border: '1px solid var(--border)',
          borderRadius: 16,
          padding: '12px 14px',
          cursor: 'pointer',
          fontFamily: 'inherit'
        }}
      >
        <span aria-hidden="true" style={{ fontSize: 20 }}>▶</span>
        <span style={{ flex: 1 }}>
          <span style={{ display: 'block', fontSize: 13, fontWeight: 900 }}>
            Vídeo BibleProject{watched ? ' · assistido ✓' : ''}
          </span>
          <span style={{ display: 'block', fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>
            {video.title.replace(/ \|\|.*$/, '')} — assistir aqui no app, sem sair da leitura.
          </span>
        </span>
      </button>

      {open && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Vídeo BibleProject: ${video.title}`}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1000,
            background: 'rgba(2, 6, 23, 0.72)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16
          }}
          onClick={() => setOpen(false)}
        >
          <div
            style={{
              width: '100%',
              maxWidth: 640,
              maxHeight: 'calc(100dvh - 32px)',
              overflowY: 'auto',
              background: 'var(--card)',
              color: 'var(--text)',
              borderRadius: 20,
              padding: 16,
              boxShadow: '0 24px 48px rgba(2,6,23,0.35)'
            }}
            onClick={(event) => event.stopPropagation()}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, marginBottom: 12 }}>
              <div style={{ flex: 1 }}>
                <p style={{ margin: 0, fontSize: 15, fontWeight: 900, lineHeight: 1.35 }}>{video.title}</p>
                <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--muted)', lineHeight: 1.5 }}>
                  Vídeo do BibleProject - Português, reproduzido pelo player incorporado do YouTube aqui dentro do app.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Fechar vídeo e voltar"
                style={{
                  minWidth: 44,
                  minHeight: 44,
                  borderRadius: 12,
                  border: '1px solid var(--border)',
                  background: 'var(--card)',
                  color: 'var(--text)',
                  fontWeight: 900,
                  cursor: 'pointer',
                  fontFamily: 'inherit'
                }}
              >
                ✕
              </button>
            </div>

            <div style={{ position: 'relative', width: '100%', aspectRatio: '16 / 9', background: '#000', borderRadius: 14, overflow: 'hidden' }}>
              <iframe
                src={embedUrl(video.videoId)}
                title={video.title}
                loading="lazy"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
                style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 }}
              />
            </div>

            <p style={{ fontSize: 12, color: 'var(--muted)', lineHeight: 1.6, margin: '12px 0 0' }}>
              Se o vídeo não carregar, verifique a conexão e tente de novo — você continua dentro do app.
            </p>
            {message && (
              <p role="status" style={{ fontSize: 13, fontWeight: 800, margin: '10px 0 0' }}>{message}</p>
            )}

            <div style={{ display: 'flex', gap: 10, marginTop: 14, flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={markWatched}
                disabled={marking || watched}
                style={{
                  flex: '1 1 200px',
                  minHeight: 44,
                  border: 'none',
                  borderRadius: 14,
                  background: watched ? 'var(--border)' : 'var(--accent)',
                  color: watched ? 'var(--muted)' : '#fff',
                  fontWeight: 900,
                  cursor: marking || watched ? 'default' : 'pointer',
                  fontFamily: 'inherit',
                  padding: '12px 14px'
                }}
              >
                {watched ? 'Assistido ✓' : marking ? 'Registrando…' : 'Marcar como assistido · +10 XP'}
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                style={{
                  flex: '1 1 140px',
                  minHeight: 44,
                  borderRadius: 14,
                  border: '1px solid var(--border)',
                  background: 'var(--card)',
                  color: 'var(--text)',
                  fontWeight: 900,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                  padding: '12px 14px'
                }}
              >
                Voltar à leitura
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
