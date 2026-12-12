import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { requestedExtrasItem } from '../utils/extrasNavigation';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import Icon from '../components/UI/Icon';

const categories = [
  { id: '', name: 'Todas' },
  { id: 'hebraico', name: 'Hebraico' },
  { id: 'grego', name: 'Grego' },
  { id: 'texto bíblico', name: 'Texto bíblico' }
];

const ACCENT = '#b45309';

// Curiosidades com fonte e aprofundamento dentro do app: passagem ARC 1911,
// fonte citada, ligação para a palavra original no Lexicon e quiz +10 XP
// uma única vez por curiosidade. Sem mock e sem link de saída.
export default function Curiosities() {
  const navigate = useNavigate();
  const location = useLocation();
  const { updateUser } = useAuth();
  const [items, setItems] = useState(null);
  const [activeCat, setActiveCat] = useState('');
  const [active, setActive] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingItem, setLoadingItem] = useState(false);
  const [error, setError] = useState('');
  const [answer, setAnswer] = useState(null);
  const [completing, setCompleting] = useState(false);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        const params = activeCat ? { category: activeCat } : {};
        const { data } = await api.get('/curiosities', { params });
        if (!cancelled) setItems(Array.isArray(data) ? data : []);
      } catch {
        if (!cancelled) setError('Não foi possível carregar as curiosidades agora. Verifique a conexão e tente novamente.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [activeCat]);

  const openItem = async (item) => {
    setLoadingItem(true);
    setError('');
    setAnswer(null);
    setFeedback('');
    try {
      const { data } = await api.get(`/curiosities/${item.id}`);
      setActive(data);
    } catch {
      setError('Não foi possível abrir esta curiosidade agora.');
    } finally {
      setLoadingItem(false);
    }
  };

  // Deep-link da vitrine dos Extras (?item=...): abre direto no detalhe.
  const requestedItem = requestedExtrasItem(location.search);
  useEffect(() => {
    if (!requestedItem || !items || active) return;
    const item = items.find((entry) => entry.id === requestedItem);
    if (item) openItem(item);
    // openItem é estável o bastante para este efeito de abertura única.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestedItem, items]);

  const completeItem = async () => {
    if (answer === null || completing || !active) return;
    setCompleting(true);
    setFeedback('');
    try {
      const { data } = await api.post(`/curiosities/${active.id}/complete`, { answerIndex: answer });
      if (data.alreadyCompleted) {
        setFeedback('Você já concluiu esta curiosidade — XP já creditado antes.');
      } else {
        setFeedback(`Resposta certa! +${data.xpEarned} XP creditados.`);
        if (updateUser) updateUser({ xp: data.newXp, level: data.newLevel, streak: data.newStreak });
      }
      setActive((prev) => ({ ...prev, completed: true }));
      setItems((prev) => (prev || []).map((item) => (item.id === active.id ? { ...item, completed: true } : item)));
    } catch (err) {
      setFeedback(err.response?.data?.message || 'Não foi possível concluir agora. Tente de novo.');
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
  const backButtonStyle = {
    minHeight: 44, background: 'var(--card)', color: 'var(--text)', borderRadius: 12,
    padding: '9px 12px', fontWeight: 800, cursor: 'pointer',
    border: '1px solid var(--border)', fontFamily: 'inherit'
  };

  if (active) {
    return (
      <div style={{ padding: '0 18px 100px' }} className="fade-in">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 16, marginBottom: 14 }}>
          <button type="button" onClick={() => setActive(null)} style={backButtonStyle}>
            ← Curiosidades
          </button>
          <p style={{ fontSize: 11, color: 'var(--muted)', letterSpacing: '.08em', textTransform: 'uppercase', margin: 0, fontWeight: 800 }}>
            {active.category}
          </p>
        </div>

        <div style={cardStyle}>
          <h2 style={{ fontSize: 22, fontWeight: 900, margin: 0, lineHeight: 1.25 }}>{active.title}</h2>
          <p style={{ fontSize: 14, color: 'var(--muted)', margin: '8px 0 0', lineHeight: 1.6 }}>{active.summary}</p>
          {active.body.map((paragraph, i) => (
            <p key={i} style={{ fontSize: 15, lineHeight: 1.7, margin: '12px 0 0' }}>{paragraph}</p>
          ))}
          <p style={{ fontSize: 11, color: 'var(--muted)', margin: '14px 0 0', lineHeight: 1.6 }}>
            Fonte: {active.source}
          </p>
          {active.wordStudyId && (
            <button
              type="button"
              onClick={() => navigate(`/extras/lexicon?item=${encodeURIComponent(active.wordStudyId)}`)}
              style={{ ...backButtonStyle, marginTop: 12, color: ACCENT, borderColor: ACCENT }}
            >
              <Icon name="languages" size={16} style={{ display: 'inline-block', verticalAlign: -3, marginRight: 6 }} />
              Aprofundar a palavra no Lexicon
            </button>
          )}
        </div>

        <div style={{ ...cardStyle, marginTop: 14 }}>
          <h3 style={{ margin: '0 0 8px', fontSize: 16, fontWeight: 900 }}>
            Na Bíblia: {active.passage.reference}
          </h3>
          {active.passage.status === 'ok' ? (
            <>
              {active.passage.verses.map((verse) => (
                <p key={verse.verse} style={{ fontSize: 15, lineHeight: 1.75, margin: '0 0 8px' }}>
                  <sup style={{ color: ACCENT, fontWeight: 900 }}>{verse.verse}</sup> {verse.text}
                </p>
              ))}
              <p style={{ fontSize: 11, color: 'var(--muted)', margin: 0 }}>{active.passage.translationName}</p>
            </>
          ) : (
            <p style={{ fontSize: 14, color: 'var(--muted)', lineHeight: 1.6, margin: 0 }}>
              O texto da passagem está indisponível agora. Leia {active.passage.reference} na Bíblia do app e volte aqui.
            </p>
          )}
        </div>

        <div style={{ ...cardStyle, marginTop: 14 }}>
          <h3 style={{ margin: '0 0 6px', fontSize: 16, fontWeight: 900 }}>
            {active.completed ? 'Curiosidade concluída ✓' : `Quiz · +${active.xpReward} XP`}
          </h3>
          <p style={{ fontSize: 14, lineHeight: 1.6, margin: '0 0 12px' }}>{active.quiz.question}</p>
          <div style={{ display: 'grid', gap: 10 }}>
            {active.quiz.options.map((option, index) => (
              <button
                key={option}
                type="button"
                aria-pressed={answer === index}
                disabled={active.completed}
                onClick={() => setAnswer(index)}
                style={{
                  minHeight: 44, textAlign: 'left', borderRadius: 14,
                  border: answer === index ? `2px solid ${ACCENT}` : '1px solid var(--border)',
                  background: 'var(--card)', color: 'var(--text)', fontWeight: 800,
                  padding: '12px 14px', cursor: active.completed ? 'default' : 'pointer',
                  fontFamily: 'inherit'
                }}
              >
                {option}
              </button>
            ))}
          </div>
          {feedback && <p role="status" style={{ fontSize: 14, fontWeight: 800, margin: '12px 0 0' }}>{feedback}</p>}
          {!active.completed && (
            <button
              type="button"
              onClick={completeItem}
              disabled={answer === null || completing}
              style={{
                width: '100%', minHeight: 44, marginTop: 14, border: 'none', borderRadius: 14,
                background: answer === null ? 'var(--border)' : ACCENT,
                color: answer === null ? 'var(--muted)' : '#fff',
                fontWeight: 900, padding: '13px 14px',
                cursor: answer === null || completing ? 'default' : 'pointer', fontFamily: 'inherit'
              }}
            >
              {completing ? 'Concluindo…' : `Responder e concluir · +${active.xpReward} XP`}
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div style={{ padding: '0 18px 100px' }} className="fade-in">
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 16, marginBottom: 12 }}>
        <button type="button" onClick={() => navigate('/extras')} style={backButtonStyle}>
          ← Voltar
        </button>
        <p style={{ fontSize: 11, color: 'var(--muted)', letterSpacing: '.08em', textTransform: 'uppercase', margin: 0, fontWeight: 800 }}>
          Conteúdo extra
        </p>
      </div>

      <h2 style={{ fontSize: 28, fontWeight: 900, margin: '6px 0 8px', lineHeight: 1.1 }}>
        Curiosidades Bíblicas
      </h2>
      <p style={{ fontSize: 14, color: 'var(--muted)', margin: '0 0 16px', lineHeight: 1.6 }}>
        Cada curiosidade com fonte citada, passagem para ler aqui dentro e quiz
        valendo +10 XP. Sem sair do app.
      </p>

      <div style={{ display: 'flex', gap: 8, marginBottom: 14, overflowX: 'auto', paddingBottom: 4 }} className="no-scrollbar chip-row">
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setActiveCat(cat.id)}
            aria-pressed={activeCat === cat.id}
            style={{
              padding: '10px 14px', minHeight: 44, borderRadius: 20, fontSize: 12, fontWeight: 700,
              border: activeCat === cat.id ? '1px solid transparent' : '1px solid var(--border)',
              background: activeCat === cat.id ? `color-mix(in srgb, ${ACCENT} 14%, transparent)` : 'var(--card)',
              color: activeCat === cat.id ? ACCENT : 'var(--muted)',
              cursor: 'pointer', whiteSpace: 'nowrap', fontFamily: 'inherit'
            }}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {loading && (
        <div role="status" aria-label="Carregando curiosidades" style={{ display: 'grid', gap: 12 }}>
          {[0, 1, 2].map((item) => (
            <div key={item} style={{ ...cardStyle, minHeight: 84, opacity: 0.55 }} />
          ))}
        </div>
      )}
      {error && <p role="alert" style={{ fontSize: 14, fontWeight: 800 }}>{error}</p>}
      {!loading && !error && items && items.length === 0 && (
        <p style={{ fontSize: 14, color: 'var(--muted)', lineHeight: 1.6 }}>
          Nenhuma curiosidade nesta categoria ainda.
        </p>
      )}

      <div style={{ display: 'grid', gap: 12 }}>
        {(items || []).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => openItem(item)}
            disabled={loadingItem}
            aria-label={`Abrir curiosidade: ${item.title}`}
            style={{ ...cardStyle, textAlign: 'left', cursor: 'pointer', fontFamily: 'inherit', color: 'var(--text)', minHeight: 44 }}
          >
            <span style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'flex-start' }}>
              <span>
                <span style={{ display: 'block', fontSize: 11, fontWeight: 800, color: ACCENT, textTransform: 'uppercase', letterSpacing: '.06em' }}>
                  {item.category}
                </span>
                <span style={{ display: 'block', fontSize: 16, fontWeight: 900, marginTop: 4, lineHeight: 1.3 }}>
                  {item.title}
                </span>
                <span style={{ display: 'block', fontSize: 13, color: 'var(--muted)', marginTop: 6, lineHeight: 1.55 }}>
                  {item.summary}
                </span>
              </span>
              <span style={{ fontSize: 12, fontWeight: 900, color: item.completed ? 'var(--success-text)' : 'var(--muted)', whiteSpace: 'nowrap' }}>
                {item.completed ? 'Concluída ✓' : `+${item.xpReward} XP`}
              </span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
