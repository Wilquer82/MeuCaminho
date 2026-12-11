import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { additionalContent, studyContent, practiceContent } from '../data/additionalContent';
import { teologiaContent } from '../data/teologiaContent';
import { archaeologyContent } from '../data/archaeologyContent';
import { lexiconContent } from '../data/lexiconContent';
import { curiosityContent } from '../data/curiosityContent';
import { videosContent } from '../data/videosContent';
import ReviewStudy from './ReviewStudy';
import WordStudies from './WordStudies';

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
  const { module } = useParams();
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

  const { theme } = useAuth();
  const isDark = theme === 'dark';

  const active = useMemo(() => moduleMap[module] || moduleMap.teologia, [module]);
  // Fundo com conteúdo branco: variante escura nos dois temas.
  // Texto do módulo: variante escura no claro, cor viva legível no escuro.
  const activeBg = active.accentDark || active.accent;
  const textAccent = isDark ? active.accent : (active.accentDark || active.accent);
  const metadata = additionalContent.find(item => item.id === module) || additionalContent[0];
  const moreLink = metadata?.onlineUrl || null;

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

        {isOnline && moreLink ? (
          <a
            href={moreLink}
            target="_blank"
            rel="noreferrer"
            style={{
              display: 'inline-block',
              marginTop: 12,
              borderRadius: 12,
              background: 'var(--card)',
              color: textAccent,
              border: `1px solid color-mix(in srgb, ${textAccent} 35%, transparent)`,
              fontWeight: 900,
              padding: '10px 12px',
              textDecoration: 'none'
            }}
          >
            {metadata.onlineLabel || `Mais em ${active.label}`} ↗
          </a>
        ) : (
          <p style={{ marginTop: 12, fontSize: 12, color: 'var(--muted)' }}>
            Mais conteúdo disponível ao entrar online.
          </p>
        )}

        <p style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.7, marginTop: 12, marginBottom: 0 }}>
          {metadata.description}
        </p>
      </div>

      <div style={{ display: 'grid', gap: 14 }}>
        {active.items.map((item, index) => (
          <article
            key={item.id}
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
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
              <div style={{ flex: 1 }}>
                <p style={{
                  fontSize: 11,
                  fontWeight: 900,
                  color: textAccent,
                  letterSpacing: '.08em',
                  textTransform: 'uppercase',
                  margin: '0 0 6px'
                }}>
                  {index + 1}. {item.category || active.label}
                </p>
                <h3 style={{ fontSize: 18, margin: '0 0 8px', fontWeight: 900, lineHeight: 1.3 }}>{item.title}</h3>
              </div>
              {item.language && (
                <span style={{
                  background: `color-mix(in srgb, ${textAccent} 12%, transparent)`,
                  color: textAccent,
                  borderRadius: 9,
                  padding: '5px 8px',
                  fontSize: 11,
                  fontWeight: 900
                }}>
                  {item.language}
                </span>
              )}
            </div>

            {item.summary && (
              <p style={{ fontSize: 12, color: 'var(--muted)', lineHeight: 1.6, margin: '0 0 8px' }}>
                {item.summary}
              </p>
            )}

            {item.meaning && (
              <p style={{ fontSize: 12, lineHeight: 1.6, margin: '0 0 8px' }}>
                <strong>Significado:</strong> {item.meaning}
              </p>
            )}

            {item.context && (
              <p style={{ fontSize: 12, color: 'var(--muted)', lineHeight: 1.6, margin: '0 0 8px' }}>
                {item.context}
              </p>
            )}

            {Array.isArray(item.body) && (
              <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 6 }}>
                {item.body.map((line, idx) => (
                  <li key={`${item.id}-${idx}`} style={{ fontSize: 12, color: 'var(--muted)', lineHeight: 1.6 }}>
                    {line}
                  </li>
                ))}
              </ul>
            )}

            {item.url && (
              <a
                href={item.url}
                target="_blank"
                rel="noreferrer"
                style={{
                  display: 'inline-block',
                  marginTop: 12,
                  color: textAccent,
                  fontWeight: 900,
                  fontSize: 11,
                  textDecoration: 'none'
                }}
              >
                Abrir link externo ↗
              </a>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
