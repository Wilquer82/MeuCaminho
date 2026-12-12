import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { requestedExtrasItem } from '../utils/extrasNavigation';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import BibleProjectVideo from '../components/UI/BibleProjectVideo';
import { findVideoById, reviewVideoByStudy } from '../data/bibleProjectVideos';

const ACCENT = '#0ea5e9';

// Review — estudo aprofundado dentro do Conteúdo Adicional.
// Tudo renderizado no app: texto bíblico ao vivo (API, sem sair daqui),
// contexto histórico, léxico hebraico/grego e perguntas de reflexão.
// Concluir o estudo (com uma reflexão escrita) dá XP.
export default function ReviewStudy() {
  const location = useLocation();
  const { user, updateUser } = useAuth();
  const [studies, setStudies] = useState(null);
  const [active, setActive] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingStudy, setLoadingStudy] = useState(false);
  const [error, setError] = useState('');
  const [reflection, setReflection] = useState('');
  const [completing, setCompleting] = useState(false);
  const [completed, setCompleted] = useState(null);
  const [watchedVideos, setWatchedVideos] = useState(() => new Set());

  useEffect(() => {
    let cancelled = false;
    api.get('/videos/watched')
      .then(({ data }) => {
        if (!cancelled && Array.isArray(data)) setWatchedVideos(new Set(data.map((item) => item.videoId)));
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data } = await api.get('/review/studies');
        if (!cancelled) setStudies(data);
      } catch (err) {
        if (!cancelled) setError('Não foi possível carregar os estudos agora. Verifique a conexão e tente novamente.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const openStudy = async (study) => {
    setLoadingStudy(true);
    setError('');
    setReflection('');
    setCompleted(null);
    try {
      const { data } = await api.get(`/review/studies/${study.id}`);
      setActive(data);
      if (data.completed) setCompleted({ alreadyCompleted: true, xpEarned: 0 });
    } catch (err) {
      setError('Não foi possível abrir este estudo agora.');
    } finally {
      setLoadingStudy(false);
    }
  };

  // Deep-link (?item=...): abre direto no estudo.
  const requestedItem = requestedExtrasItem(location.search);
  useEffect(() => {
    if (!requestedItem || !studies || active) return;
    const study = studies.find((entry) => entry.id === requestedItem);
    if (study) openStudy(study);
    // Abertura única a partir da URL.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestedItem, studies]);

  const closeStudy = () => {
    setActive(null);
    setCompleted(null);
  };

  const completeStudy = async () => {
    if (reflection.trim().length < 10 || completing) return;
    setCompleting(true);
    setError('');
    try {
      const { data } = await api.post(`/review/studies/${active.id}/complete`, { reflection: reflection.trim() });
      setCompleted(data);
      if (data.xpEarned > 0) updateUser({ xp: (user?.xp || 0) + data.xpEarned });
      setStudies(prev => prev ? prev.map(s => s.id === active.id ? { ...s, completed: true, completedAt: new Date().toISOString() } : s) : prev);
    } catch (err) {
      setError(err.response?.data?.message || 'Não foi possível concluir o estudo agora.');
    } finally {
      setCompleting(false);
    }
  };

  const sectionTitle = (text) => (
    <h3 style={{ fontSize: 13, fontWeight: 800, margin: '20px 0 8px', textTransform: 'uppercase', letterSpacing: '.06em', color: ACCENT }}>
      {text}
    </h3>
  );

  if (active) {
    return (
      <div style={{ padding: '0 18px 100px' }} className="fade-in">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 16, marginBottom: 12 }}>
          <button
            type="button"
            onClick={closeStudy}
            style={{ background: 'var(--card)', color: 'var(--text)', borderRadius: 12, padding: '9px 12px', fontWeight: 800, cursor: 'pointer', border: '1px solid var(--border)' }}
          >
            ← Estudos
          </button>
          <p style={{ fontSize: 11, fontWeight: 800, color: 'var(--muted)', letterSpacing: '.08em', textTransform: 'uppercase', margin: 0 }}>
            Review · Estudo aprofundado
          </p>
        </div>

        <h2 style={{ fontSize: 24, fontWeight: 900, margin: '0 0 4px', lineHeight: 1.2 }}>{active.title}</h2>
        <p style={{ fontSize: 13, color: 'var(--muted)', margin: '0 0 4px' }}>
          {active.reference} · {active.theme} · ~{active.minutes} min · +{active.xpReward} XP
        </p>
        <p style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.6, margin: '8px 0 0' }}>{active.summary}</p>

        {sectionTitle('📖 Texto bíblico')}
        {active.passage?.status === 'ok' ? (
          <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 16, padding: 16 }}>
            {active.passage.verses.map(v => (
              <p key={v.verse} style={{ fontSize: 14, lineHeight: 1.7, margin: '0 0 8px' }}>
                <sup style={{ fontWeight: 800, color: ACCENT, marginRight: 4 }}>{v.verse}</sup>
                {v.text}
              </p>
            ))}
            <p style={{ fontSize: 11, color: 'var(--muted)', margin: '8px 0 0' }}>
              {active.passage.reference} · {active.passage.translationName} · via {active.passage.source}
            </p>
          </div>
        ) : (
          <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 16, padding: 16 }}>
            <p style={{ fontSize: 13, lineHeight: 1.6, margin: 0 }}>
              Texto bíblico indisponível no momento ({active.reference}). O contexto, o léxico e as perguntas abaixo continuam disponíveis — tente abrir o estudo novamente quando estiver online.
            </p>
          </div>
        )}

        {findVideoById(reviewVideoByStudy[active.id]) && (
          <>
            {sectionTitle('▶ Vídeo BibleProject')}
            <BibleProjectVideo
              video={findVideoById(reviewVideoByStudy[active.id])}
              watched={watchedVideos.has(reviewVideoByStudy[active.id])}
              onWatched={(videoId) => setWatchedVideos((prev) => new Set(prev).add(videoId))}
            />
          </>
        )}

        {sectionTitle('🏛️ Contexto histórico')}
        <div style={{ display: 'grid', gap: 10 }}>
          {active.context.map((paragraph, i) => (
            <div key={i} style={{ background: 'var(--card)', border: '1px solid var(--border)', borderLeft: `4px solid ${ACCENT}`, borderRadius: 14, padding: 12 }}>
              <p style={{ fontSize: 13, lineHeight: 1.6, margin: 0 }}>{paragraph}</p>
            </div>
          ))}
        </div>

        {sectionTitle('🔤 Léxico — hebraico e grego')}
        <div style={{ display: 'grid', gap: 10 }}>
          {active.lexicon.map((entry, i) => (
            <div key={i} style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 14, padding: 12 }}>
              <p style={{ fontSize: 16, fontWeight: 800, margin: '0 0 2px' }}>
                {entry.term} <span style={{ fontSize: 12, color: ACCENT }}>· {entry.transliteration}</span>
              </p>
              <p style={{ fontSize: 11, color: 'var(--muted)', margin: '0 0 6px', textTransform: 'uppercase', letterSpacing: '.06em', fontWeight: 800 }}>
                {entry.language} — {entry.meaning}
              </p>
              <p style={{ fontSize: 12, color: 'var(--muted)', lineHeight: 1.6, margin: 0 }}>{entry.note}</p>
            </div>
          ))}
        </div>

        {sectionTitle('💭 Perguntas de reflexão')}
        <div style={{ display: 'grid', gap: 10 }}>
          {active.reflections.map((question, i) => (
            <div key={i} style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 14, padding: 12 }}>
              <p style={{ fontSize: 13, lineHeight: 1.6, margin: 0 }}>
                <strong>{i + 1}.</strong> {question}
              </p>
            </div>
          ))}
        </div>

        {sectionTitle('✍️ Sua reflexão')}
        {completed ? (
          <div style={{ background: 'var(--card)', border: `1px solid ${ACCENT}55`, borderRadius: 16, padding: 16, textAlign: 'center' }}>
            <p style={{ fontSize: 28, margin: '0 0 4px' }}>✅</p>
            <p style={{ fontSize: 15, fontWeight: 800, margin: '0 0 4px' }}>
              {completed.alreadyCompleted ? 'Estudo já concluído antes' : 'Estudo concluído!'}
            </p>
            <p style={{ fontSize: 13, color: 'var(--muted)', margin: 0 }}>
              {completed.xpEarned > 0 ? `Você ganhou +${completed.xpEarned} XP.` : 'Você já havia recebido o XP deste estudo.'}
            </p>
          </div>
        ) : (
          <>
            <textarea
              value={reflection}
              onChange={e => setReflection(e.target.value)}
              rows={4}
              maxLength={2000}
              placeholder="Escreva aqui o que este estudo falou com você (mín. 10 caracteres)..."
              style={{
                width: '100%', boxSizing: 'border-box', padding: 12, borderRadius: 12,
                border: '1px solid var(--border)', background: 'var(--card)', color: 'var(--text)',
                fontSize: 13, fontFamily: 'inherit', lineHeight: 1.6, resize: 'vertical'
              }}
            />
            <p style={{ fontSize: 11, color: 'var(--muted)', margin: '6px 0 12px' }}>
              {reflection.trim().length}/10 caracteres mínimos · sua reflexão fica salva só para você
            </p>
            <button
              type="button"
              onClick={completeStudy}
              disabled={reflection.trim().length < 10 || completing}
              style={{
                width: '100%', padding: 14, borderRadius: 12, border: 'none',
                background: reflection.trim().length < 10 ? '#cbd5e1' : ACCENT,
                color: '#fff', fontSize: 15, fontWeight: 700,
                cursor: reflection.trim().length < 10 ? 'not-allowed' : 'pointer'
              }}
            >
              {completing ? 'Salvando...' : `Concluir estudo · +${active.xpReward} XP`}
            </button>
          </>
        )}

        {error && <p style={{ fontSize: 12, color: 'var(--danger)', marginTop: 12 }}>{error}</p>}
      </div>
    );
  }

  return (
    <div style={{ padding: '0 18px 100px' }} className="fade-in">
      <div style={{ marginTop: 16, marginBottom: 16 }}>
        <p style={{ margin: 0, fontSize: 11, fontWeight: 800, color: 'var(--muted)', letterSpacing: '.12em', textTransform: 'uppercase' }}>
          Conteúdo adicional · Review
        </p>
        <h2 style={{ fontSize: 28, fontWeight: 900, margin: '6px 0 8px', lineHeight: 1.1 }}>
          Estudo aprofundado
        </h2>
        <p style={{ fontSize: 13, color: 'var(--muted)', margin: 0, lineHeight: 1.6 }}>
          Escolha uma passagem e estude dentro do app: texto bíblico, contexto histórico, léxico original e perguntas de reflexão — sem sair daqui.
        </p>
      </div>

      {loading && <p style={{ fontSize: 13, color: 'var(--muted)' }}>Carregando estudos...</p>}
      {error && !loading && <p style={{ fontSize: 13, color: 'var(--danger)' }}>{error}</p>}

      <div style={{ display: 'grid', gap: 12 }}>
        {(studies || []).map(study => (
          <div
            key={study.id}
            onClick={() => !loadingStudy && openStudy(study)}
            className="card-tap"
            style={{
              background: 'var(--card)', border: '1px solid var(--border)',
              borderLeft: `4px solid ${ACCENT}`, borderRadius: 16, padding: 16, cursor: 'pointer'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
              <div style={{ flex: 1 }}>
                <p style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '.08em', color: ACCENT, margin: '0 0 4px', fontWeight: 900 }}>
                  {study.theme} · {study.reference}
                </p>
                <h3 style={{ fontSize: 17, fontWeight: 900, margin: '0 0 6px', lineHeight: 1.3 }}>{study.title}</h3>
                <p style={{ fontSize: 12, color: 'var(--muted)', margin: '0 0 8px', lineHeight: 1.6 }}>{study.summary}</p>
                <p style={{ fontSize: 11, color: 'var(--muted)', margin: 0 }}>
                  ~{study.minutes} min · +{study.xpReward} XP
                </p>
              </div>
              <span style={{
                fontSize: 11, fontWeight: 800, whiteSpace: 'nowrap',
                color: study.completed ? 'var(--success-text)' : ACCENT,
                background: study.completed ? 'rgba(34,197,94,0.12)' : `${ACCENT}1a`,
                padding: '5px 10px', borderRadius: 10
              }}>
                {study.completed ? '✓ Concluído' : 'Estudar →'}
              </span>
            </div>
          </div>
        ))}
      </div>

      {loadingStudy && <p style={{ fontSize: 13, color: 'var(--muted)', marginTop: 12 }}>Abrindo estudo...</p>}
    </div>
  );
}
