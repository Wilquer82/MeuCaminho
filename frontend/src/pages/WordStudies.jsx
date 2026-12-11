import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

const ACCENT = '#0f766e';

// Lexicon aprofundado: estudo de palavra original (hebraico/grego) dentro do
// app — significado em português, definição clássica de Strong's via Open
// Scriptures, versículo de exemplo (ARC 1911) e quiz que dá +15 XP uma vez
// por palavra. Sem link externo: a fonte é citada em texto, não como saída.
export default function WordStudies() {
  const navigate = useNavigate();
  const { updateUser } = useAuth();
  const [words, setWords] = useState(null);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingWord, setLoadingWord] = useState(false);
  const [error, setError] = useState('');
  const [answer, setAnswer] = useState(null);
  const [completing, setCompleting] = useState(false);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data } = await api.get('/word-studies');
        if (!cancelled) setWords(data);
      } catch (err) {
        if (!cancelled) setError('Não foi possível carregar as palavras agora. Verifique a conexão e tente novamente.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const filtered = useMemo(() => {
    if (!words) return [];
    const q = query.trim().toLowerCase();
    if (!q) return words;
    return words.filter((word) =>
      [word.term, word.transliteration, word.strong, word.meaning, word.language]
        .join(' ').toLowerCase().includes(q));
  }, [words, query]);

  const openWord = async (word) => {
    setLoadingWord(true);
    setError('');
    setAnswer(null);
    setFeedback('');
    try {
      const { data } = await api.get(`/word-studies/${word.id}`);
      setActive(data);
    } catch (err) {
      setError('Não foi possível abrir esta palavra agora.');
    } finally {
      setLoadingWord(false);
    }
  };

  const completeWord = async () => {
    if (answer === null || completing || !active) return;
    setCompleting(true);
    setFeedback('');
    try {
      const { data } = await api.post(`/word-studies/${active.id}/complete`, { answerIndex: answer });
      if (data.alreadyCompleted) {
        setFeedback('Você já concluiu esta palavra — XP já creditado antes.');
      } else {
        setFeedback(`Resposta certa! +${data.xpEarned} XP creditados.`);
        if (updateUser) updateUser({ xp: data.newXp, level: data.newLevel, streak: data.newStreak });
      }
      setActive((prev) => ({ ...prev, completed: true }));
      setWords((prev) => (prev || []).map((word) => (word.id === active.id ? { ...word, completed: true } : word)));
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

  if (active) {
    return (
      <div style={{ padding: '0 18px 100px' }} className="fade-in">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 16, marginBottom: 14 }}>
          <button
            type="button"
            onClick={() => setActive(null)}
            style={{ minHeight: 44, background: 'var(--card)', color: 'var(--text)', borderRadius: 12, padding: '9px 12px', fontWeight: 800, cursor: 'pointer', border: '1px solid var(--border)', fontFamily: 'inherit' }}
          >
            ← Palavras
          </button>
          <p style={{ fontSize: 11, color: 'var(--muted)', letterSpacing: '.08em', textTransform: 'uppercase', margin: 0, fontWeight: 800 }}>
            {active.language} · Strong {active.strong}
          </p>
        </div>

        <div style={cardStyle}>
          <p style={{ fontSize: 40, fontWeight: 900, margin: 0, lineHeight: 1.2 }}>{active.term}</p>
          <p style={{ fontSize: 16, fontWeight: 800, color: ACCENT, margin: '6px 0 0' }}>{active.transliteration}</p>
          <p style={{ fontSize: 15, margin: '10px 0 0', lineHeight: 1.6 }}>
            <strong>Significado:</strong> {active.meaning}
          </p>
          <p style={{ fontSize: 14, color: 'var(--muted)', margin: '10px 0 0', lineHeight: 1.7 }}>{active.note}</p>
        </div>

        <div style={{ ...cardStyle, marginTop: 14 }}>
          <h3 style={{ margin: '0 0 8px', fontSize: 16, fontWeight: 900 }}>Definição clássica (Strong&apos;s)</h3>
          {active.strongs?.status === 'ok' && active.strongs.entry ? (
            <>
              {active.strongs.entry.definition && (
                <p style={{ fontSize: 14, lineHeight: 1.7, margin: 0 }}>{active.strongs.entry.definition}</p>
              )}
              {active.strongs.entry.kjvRenderings && (
                <p style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.6, margin: '8px 0 0' }}>
                  Traduções na KJV: {active.strongs.entry.kjvRenderings}
                </p>
              )}
              {active.strongs.entry.derivation && (
                <p style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.6, margin: '8px 0 0' }}>
                  Origem: {active.strongs.entry.derivation}
                </p>
              )}
            </>
          ) : (
            <p style={{ fontSize: 14, color: 'var(--muted)', lineHeight: 1.6, margin: 0 }}>
              A fonte clássica está indisponível agora — o estudo em português acima continua valendo. Tente de novo mais tarde para ver a definição completa.
            </p>
          )}
          <p style={{ fontSize: 11, color: 'var(--muted)', margin: '10px 0 0' }}>Fonte: {active.strongs?.attribution}</p>
        </div>

        <div style={{ ...cardStyle, marginTop: 14 }}>
          <h3 style={{ margin: '0 0 8px', fontSize: 16, fontWeight: 900 }}>Na Bíblia: {active.example.reference}</h3>
          {active.example.status === 'ok' ? (
            <>
              {active.example.verses.map((verse) => (
                <p key={verse.verse} style={{ fontSize: 15, lineHeight: 1.75, margin: '0 0 8px' }}>
                  <sup style={{ color: ACCENT, fontWeight: 900 }}>{verse.verse}</sup> {verse.text}
                </p>
              ))}
              <p style={{ fontSize: 11, color: 'var(--muted)', margin: 0 }}>{active.example.translationName}</p>
            </>
          ) : (
            <p style={{ fontSize: 14, color: 'var(--muted)', lineHeight: 1.6, margin: 0 }}>
              O texto do versículo está indisponível agora. Leia {active.example.reference} na Bíblia do app e volte aqui.
            </p>
          )}
          {Array.isArray(active.related) && active.related.length > 0 && (
            <p style={{ fontSize: 13, color: 'var(--muted)', margin: '12px 0 0', lineHeight: 1.6 }}>
              <strong>Para continuar estudando:</strong> {active.related.join(' · ')}
            </p>
          )}
        </div>

        <div style={{ ...cardStyle, marginTop: 14 }}>
          <h3 style={{ margin: '0 0 6px', fontSize: 16, fontWeight: 900 }}>
            {active.completed ? 'Palavra concluída ✓' : `Quiz · +${active.xpReward} XP`}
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
                  minHeight: 44,
                  textAlign: 'left',
                  borderRadius: 14,
                  border: answer === index ? `2px solid ${ACCENT}` : '1px solid var(--border)',
                  background: 'var(--card)',
                  color: 'var(--text)',
                  fontWeight: 800,
                  padding: '12px 14px',
                  cursor: active.completed ? 'default' : 'pointer',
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
              onClick={completeWord}
              disabled={answer === null || completing}
              style={{
                width: '100%',
                minHeight: 44,
                marginTop: 14,
                border: 'none',
                borderRadius: 14,
                background: answer === null ? 'var(--border)' : ACCENT,
                color: answer === null ? 'var(--muted)' : '#fff',
                fontWeight: 900,
                padding: '13px 14px',
                cursor: answer === null || completing ? 'default' : 'pointer',
                fontFamily: 'inherit'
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
        <button
          type="button"
          onClick={() => navigate('/extras')}
          style={{ minHeight: 44, background: 'var(--card)', color: 'var(--text)', borderRadius: 12, padding: '9px 12px', fontWeight: 800, cursor: 'pointer', border: '1px solid var(--border)', fontFamily: 'inherit' }}
        >
          ← Voltar
        </button>
        <p style={{ fontSize: 11, color: 'var(--muted)', letterSpacing: '.08em', textTransform: 'uppercase', margin: 0, fontWeight: 800 }}>
          Conteúdo extra
        </p>
      </div>

      <h2 style={{ fontSize: 28, fontWeight: 900, margin: '6px 0 8px', lineHeight: 1.1 }}>Palavras originais</h2>
      <p style={{ fontSize: 14, color: 'var(--muted)', margin: '0 0 16px', lineHeight: 1.6 }}>
        Hebraico e grego aprofundados dentro do app: significado, definição clássica de Strong&apos;s,
        versículo de exemplo e quiz valendo +15 XP por palavra. Sem sair daqui.
      </p>

      <label style={{ display: 'block', marginBottom: 16 }}>
        <span style={{ display: 'block', fontSize: 12, fontWeight: 800, color: 'var(--muted)', marginBottom: 6 }}>
          Buscar palavra, transliteração ou Strong (ex.: H2617)
        </span>
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Ex.: chesed, agape, H2617…"
          style={{
            width: '100%',
            minHeight: 48,
            fontSize: 16,
            borderRadius: 14,
            border: '1px solid var(--border)',
            background: 'var(--card)',
            color: 'var(--text)',
            padding: '12px 14px',
            boxSizing: 'border-box',
            fontFamily: 'inherit'
          }}
        />
      </label>

      {loading && (
        <div role="status" aria-label="Carregando palavras" style={{ display: 'grid', gap: 12 }}>
          {[0, 1, 2].map((item) => (
            <div key={item} style={{ ...cardStyle, minHeight: 84, opacity: 0.55 }} />
          ))}
        </div>
      )}
      {error && <p role="alert" style={{ fontSize: 14, fontWeight: 800 }}>{error}</p>}
      {!loading && !error && filtered.length === 0 && (
        <p style={{ fontSize: 14, color: 'var(--muted)', lineHeight: 1.6 }}>
          Nenhuma palavra encontrada para essa busca no catálogo atual.
        </p>
      )}

      <div style={{ display: 'grid', gap: 12 }}>
        {filtered.map((word) => (
          <button
            key={word.id}
            type="button"
            onClick={() => openWord(word)}
            disabled={loadingWord}
            style={{ ...cardStyle, textAlign: 'left', cursor: 'pointer', fontFamily: 'inherit', color: 'var(--text)', minHeight: 44 }}
          >
            <span style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'flex-start' }}>
              <span>
                <span style={{ display: 'block', fontSize: 24, fontWeight: 900, lineHeight: 1.2 }}>{word.term}</span>
                <span style={{ display: 'block', fontSize: 14, fontWeight: 800, color: ACCENT, marginTop: 4 }}>
                  {word.transliteration} · {word.language} · {word.strong}
                </span>
                <span style={{ display: 'block', fontSize: 13, color: 'var(--muted)', marginTop: 6, lineHeight: 1.55 }}>
                  {word.meaning}
                </span>
              </span>
              <span style={{ fontSize: 12, fontWeight: 900, color: word.completed ? ACCENT : 'var(--muted)', whiteSpace: 'nowrap' }}>
                {word.completed ? 'Concluída ✓' : `+${word.xpReward} XP`}
              </span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
