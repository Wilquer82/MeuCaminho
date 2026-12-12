import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { additionalContent, studyContent, practiceContent } from '../data/additionalContent';
import { teologiaContent } from '../data/teologiaContent';
import { archaeologyContent } from '../data/archaeologyContent';
import { lexiconContent } from '../data/lexiconContent';
import { curiosityContent } from '../data/curiosityContent';
import { videosContent } from '../data/videosContent';
import ReviewStudy from './ReviewStudy';
import WordStudies from './WordStudies';
import Curiosities from './Curiosities';
import Theology from './Theology';
import BibleProjectVideo from '../components/UI/BibleProjectVideo';
import { bibleProjectVideos } from '../data/bibleProjectVideos';
import { requestedExtrasItem } from '../utils/extrasNavigation';
import api from '../services/api';

const moduleMap = {
  // accent: fundo no claro · accentDark: fundo no escuro (decisão §7.2 — texto branco
  // sobre accentDark: teologia/arqueologia 5,70:1, lexicon/estudos 5,47:1,
  // curiosidades 5,02:1, vídeos 6,47:1, prática 5,18:1).
  // Teologia usa var(--premium-text) como accent: no claro é #7c3aed (texto 5,70:1
  // e fundo de pílula 5,70:1) e no escuro #a78bfa (texto 6,01:1) — decisão §7.3.
  review: { label: 'Review', items: [], accent: '#0ea5e9', accentDark: '#0369a1' },
  teologia: { label: 'Teologia', items: teologiaContent, accent: 'var(--premium-text)', accentDark: '#7c3aed' },
  arqueologia: { label: 'Arqueologia', items: archaeologyContent, accent: '#7c3aed', accentDark: '#7c3aed' },
  lexicon: { label: 'Lexicon', items: lexiconContent, accent: '#0d9488', accentDark: '#0f766e' },
  curiosidades: { label: 'Curiosidades', items: curiosityContent, accent: '#f59e0b', accentDark: '#b45309' },
  videos: { label: 'Vídeos', items: videosContent, accent: '#ef4444', accentDark: '#b91c1c' },
  estudos: { label: 'Estudos de livro', items: studyContent, accent: '#14b8a6', accentDark: '#0f766e' },
  pratica: { label: 'Prática espiritual', items: practiceContent, accent: '#f97316', accentDark: '#c2410c' }
};

export default function AdditionalContentDetail() {
  const navigate = useNavigate();
  const location = useLocation();
  const { module } = useParams();
  const requestedItem = requestedExtrasItem(location.search);
  const [expandedId, setExpandedId] = useState(requestedItem);
  const [watchedVideos, setWatchedVideos] = useState(() => new Set());
  const [isOnline, setIsOnline] = useState(() => navigator.onLine !== false);

  useEffect(() => {
    const handleStatus = () => setIsOnline(navigator.onLine !== false);
    window.addEventListener('online', handleStatus);
    window.addEventListener('offline', handleStatus);
    return () => {
      window.removeEventListener('online', handleStatus);
      window.removeEventListener('offline', handleStatus);
    };
  }, []);

  useEffect(() => {
    if (module !== 'videos') return undefined;
    let cancelled = false;
    api.get('/videos/watched')
      .then(({ data }) => {
        if (!cancelled && Array.isArray(data)) {
          setWatchedVideos(new Set(data.map((item) => item.videoId)));
        }
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [module]);

  useEffect(() => { setExpandedId(requestedItem); }, [requestedItem]);

  const { theme } = useAuth();
  const isDark = theme === 'dark';

  const active = useMemo(() => moduleMap[module] || moduleMap.teologia, [module]);
  // Fundo com conteúdo branco: variante escura nos dois temas.
  // Texto do módulo: variante escura no claro, cor viva legível no escuro.
  const activeBg = active.accentDark || active.accent;
  const textAccent = isDark ? active.accent : (active.accentDark || active.accent);
  const metadata = additionalContent.find(item => item.id === module) || additionalContent[0];

  // O Review é um estudo aprofundado com dados ao vivo (API) — não uma
  // lista estática: renderiza a página própria em vez da coleção.
  if (module === 'review') {
    return <ReviewStudy />;
  }

  // O Lexicon aprofundado também é estudo com dados ao vivo (Strong's +
  // versículo ARC 1911) e quiz com XP — página própria, sem link externo.
  if (module === 'lexicon') {
    return <WordStudies />;
  }

  // Curiosidades aprofundadas (fonte, passagem ARC 1911 e quiz +10 XP)
  // vivem na tela própria ligada à API — não na coleção estática.
  if (module === 'curiosidades') {
    return <Curiosities />;
  }

  // Teologia é a trilha real de lições: tocar abre o estudo da passagem
  // antes de concluir, igual às outras trilhas.
  if (module === 'teologia') {
    return <Theology />;
  }

  return (
    <div style={{ padding: '0 18px 100px' }} className="fade-in">
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 16, marginBottom: 12 }}>
        <button
          type="button"
          onClick={() => navigate('/extras')}
          style={{
            background: 'var(--card)',
            color: 'var(--text)',
            borderRadius: 12,
            padding: '9px 12px',
            fontWeight: 800,
            cursor: 'pointer',
            border: '1px solid var(--border)'
          }}
        >
          ← Voltar
        </button>
        <p style={{ fontSize: 11, fontWeight: 800, color: 'var(--muted)', letterSpacing: '.08em', textTransform: 'uppercase', margin: 0 }}>
          Conteúdo extra
        </p>
      </div>

      <div style={{
        background: 'linear-gradient(135deg, rgba(139,92,246,0.12) 0%, var(--card) 45%, var(--card) 100%)',
        border: '1px solid var(--border)',
        borderRadius: 24,
        padding: 18,
        marginBottom: 18,
        boxShadow: '0 22px 38px rgba(15,23,42,0.06)',
        position: 'relative',
        overflow: 'hidden'
      }}>
        <div style={{
          position: 'absolute',
          inset: '0 auto auto 0',
          width: '100%',
          height: 6,
          background: `linear-gradient(90deg, ${active.accent}, transparent)`
        }} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
          <div style={{
            width: 52,
            height: 52,
            borderRadius: 16,
            background: activeBg,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 23,
            color: '#fff',
            boxShadow: '0 14px 28px rgba(15,23,42,0.12)'
          }}>
            {metadata.icon}
          </div>
          <div style={{ flex: 1 }}>
            <p style={{ fontSize: 11, color: textAccent, fontWeight: 900, margin: 0, letterSpacing: '.08em', textTransform: 'uppercase' }}>
              {active.label}
            </p>
            <h2 style={{ fontSize: 25, margin: '4px 0 0', fontWeight: 900, lineHeight: 1.2 }}>{metadata.title}</h2>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
          <span style={{
            padding: '6px 10px',
            borderRadius: 999,
            background: `color-mix(in srgb, ${textAccent} 12%, transparent)`,
            color: textAccent,
            fontSize: 11,
            fontWeight: 800,
            letterSpacing: '.06em',
            textTransform: 'uppercase'
          }}>
            {isOnline ? 'Disponível online' : 'Offline'}
          </span>
          <span style={{
            padding: '6px 10px',
            borderRadius: 999,
            background: 'var(--accent-soft)',
            color: 'var(--text)',
            fontSize: 11,
            fontWeight: 700,
            letterSpacing: '.04em'
          }}>
            {metadata.source}
          </span>
        </div>

        <p style={{ marginTop: 12, fontSize: 12, fontWeight: 800, color: textAccent }}>
          Tudo dentro do app — sem links externos.
        </p>

        <p style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.7, marginTop: 12, marginBottom: 0 }}>
          {metadata.description}
        </p>
      </div>

      {module === 'videos' ? (
        <div style={{ display: 'grid', gap: 14 }}>
          {bibleProjectVideos.map((video) => (
            <BibleProjectVideo
              key={video.videoId}
              video={video}
              watched={watchedVideos.has(video.videoId)}
              onWatched={(videoId) => setWatchedVideos((prev) => new Set(prev).add(videoId))}
            />
          ))}
          <p style={{ fontSize: 11, color: 'var(--muted)', margin: 0, lineHeight: 1.6 }}>
            Vídeos do BibleProject - Português, reproduzidos pelo player
            incorporado oficial do YouTube aqui dentro do app.
          </p>
        </div>
      ) : (
      <div style={{ display: 'grid', gap: 14 }}>
        {active.items.map((item, index) => {
          const expanded = expandedId === item.id;
          return (
          <article
            key={item.id}
            id={`extras-item-${item.id}`}
            style={{
              background: 'var(--card)',
              border: '1px solid var(--border)',
              borderLeft: `4px solid ${active.accent}`,
              borderRadius: 20,
              padding: 16,
              boxShadow: '0 12px 26px rgba(15,23,42,0.04)',
              position: 'relative'
            }}
          >
            <button
              type="button"
              aria-expanded={expanded}
              aria-label={`${expanded ? 'Fechar' : 'Abrir'} ${item.title}, dentro do app`}
              onClick={() => setExpandedId(expanded ? null : item.id)}
              style={{
                display: 'flex', justifyContent: 'space-between', gap: 8,
                alignItems: 'flex-start', width: '100%', minHeight: 44,
                background: 'none', border: 'none', padding: 0, cursor: 'pointer',
                fontFamily: 'inherit', color: 'var(--text)', textAlign: 'left'
              }}
            >
              <span style={{ flex: 1 }}>
                <span style={{
                  display: 'block', fontSize: 11, fontWeight: 900, color: textAccent,
                  letterSpacing: '.08em', textTransform: 'uppercase', margin: '0 0 6px'
                }}>
                  {index + 1}. {item.category || active.label}
                </span>
                <span style={{ display: 'block', fontSize: 18, fontWeight: 900, lineHeight: 1.3 }}>{item.title}</span>
                {item.summary && (
                  <span style={{ display: 'block', fontSize: 12, color: 'var(--muted)', lineHeight: 1.6, marginTop: 6 }}>
                    {item.summary}
                  </span>
                )}
                <span style={{ display: 'block', marginTop: 10, fontSize: 12, fontWeight: 900, color: textAccent }}>
                  {expanded ? 'Fechar ↑' : 'Toque para abrir dentro do app →'}
                </span>
              </span>
              {item.language && (
                <span style={{
                  background: `color-mix(in srgb, ${textAccent} 12%, transparent)`,
                  color: textAccent, borderRadius: 9, padding: '5px 8px',
                  fontSize: 11, fontWeight: 900
                }}>
                  {item.language}
                </span>
              )}
            </button>

            {expanded && (
              <div style={{ marginTop: 12 }}>
                {item.meaning && (
                  <p style={{ fontSize: 13, lineHeight: 1.65, margin: '0 0 8px' }}>
                    <strong>Significado:</strong> {item.meaning}
                  </p>
                )}
                {item.context && (
                  <p style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.65, margin: '0 0 8px' }}>
                    {item.context}
                  </p>
                )}
                {Array.isArray(item.body) && (
                  <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 6 }}>
                    {item.body.map((line, idx) => (
                      <li key={`${item.id}-${idx}`} style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.65 }}>
                        {line}
                      </li>
                    ))}
                  </ul>
                )}
                {item.source && (
                  <p style={{ fontSize: 11, color: 'var(--muted)', margin: '12px 0 0', lineHeight: 1.6 }}>
                    Fonte: {item.source}
                  </p>
                )}
              </div>
            )}
          </article>
          );
        })}
      </div>
      )}
    </div>
  );
}
