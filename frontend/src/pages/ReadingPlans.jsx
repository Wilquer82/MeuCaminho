import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import Icon from '../components/UI/Icon';

// Planos de leitura ligados à leitura real: o progresso vem dos
// capítulos concluídos na Bíblia (BibleReading), sem XP novo e sem
// cronograma inventado. O plano mostra o conteúdo que ele realmente tem.
export default function ReadingPlans() {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [enrolling, setEnrolling] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/plans');
      setPlans(Array.isArray(data) ? data : []);
    } catch {
      setError('Não foi possível carregar os planos agora. Tente de novo.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function enroll(plan) {
    setEnrolling(plan._id);
    setMessage('');
    try {
      await api.post(`/plans/${plan._id}/enroll`);
      setMessage(`Você entrou em “${plan.name}”. Conclua os capítulos na leitura para avançar.`);
      await load();
    } catch {
      setMessage('Não foi possível entrar neste plano agora.');
    } finally {
      setEnrolling('');
    }
  }

  return (
    <main className="fade-in" style={{ padding: '16px 18px 110px' }}>
      <p style={{ color: 'var(--accent)', fontSize: 11, fontWeight: 800, letterSpacing: '.08em', marginBottom: 4 }}>
        PLANOS DE LEITURA
      </p>
      <h1 style={{ fontSize: 24, margin: 0 }}>Caminhar com um plano</h1>
      <p style={{ color: 'var(--muted)', fontSize: 14, lineHeight: 1.6 }}>
        O progresso avança quando você conclui os capítulos na tela de leitura.
        Sem pressa e sem XP extra: o plano só organiza o caminho.
      </p>

      {loading && (
        <div role="status" aria-label="Carregando planos" style={{ display: 'grid', gap: 12 }}>
          {[0, 1, 2].map((item) => <div key={item} className="skeleton" style={{ minHeight: 132 }} />)}
        </div>
      )}
      {error && (
        <div role="alert" style={{ border: '1px solid var(--border)', borderRadius: 14, padding: 16 }}>
          <p style={{ margin: '0 0 10px' }}>{error}</p>
          <button type="button" className="reading-tool-button" onClick={load}>Tentar de novo</button>
        </div>
      )}
      {message && <p role="status" style={{ color: 'var(--success-text)', fontWeight: 700 }}>{message}</p>}
      {!loading && !error && plans.length === 0 && (
        <p style={{ color: 'var(--muted)', lineHeight: 1.6 }}>
          Nenhum plano publicado ainda. Enquanto isso, continue pela leitura diária.
        </p>
      )}

      <div style={{ display: 'grid', gap: 14 }}>
        {plans.map((plan) => {
          const lessons = plan.lessons || [];
          const completed = plan.completedLessons ?? lessons.filter((lesson) => lesson.completed).length;
          const percentage = plan.percentage ?? (lessons.length ? Math.round((completed / lessons.length) * 100) : 0);
          return (
            <article key={plan._id} style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 18, padding: 18 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'start' }}>
                <div>
                  <h2 style={{ fontSize: 18, margin: 0 }}>{plan.name}</h2>
                  {plan.description && <p style={{ color: 'var(--muted)', lineHeight: 1.6, margin: '6px 0 0' }}>{plan.description}</p>}
                </div>
                <span style={{ color: 'var(--accent)', fontWeight: 900 }}>{percentage}%</span>
              </div>
              <div
                role="progressbar" aria-valuenow={percentage} aria-valuemin="0" aria-valuemax="100"
                aria-label={`Progresso em ${plan.name}`}
                style={{ height: 8, borderRadius: 999, background: 'var(--track)', overflow: 'hidden', margin: '14px 0 8px' }}
              >
                <div style={{ height: '100%', width: `${percentage}%`, background: 'var(--accent)', borderRadius: 999 }} />
              </div>
              <p style={{ color: 'var(--muted)', fontSize: 13, margin: 0 }}>
                {completed} de {lessons.length} {lessons.length === 1 ? 'leitura concluída' : 'leituras concluídas'}
                {plan.enrolled ? ' · você está neste plano' : ''}
              </p>

              {lessons.length > 0 && (
                <ol style={{ display: 'grid', gap: 8, paddingLeft: 20, margin: '14px 0' }}>
                  {lessons.map((lesson) => (
                    <li key={lesson._id || lesson.title} style={{ lineHeight: 1.5 }}>
                      <span style={{ fontWeight: 800 }}>{lesson.completed ? '✓ ' : ''}{lesson.title}</span>
                      <span style={{ color: 'var(--muted)' }}> · {lesson.reference}</span>
                      {lesson.readingTarget && (
                        <>
                          {' '}
                          <Link
                            to={`/bible?book=${lesson.readingTarget.bookId}&chapter=${lesson.readingTarget.chapter}`}
                            style={{ color: 'var(--accent)', fontWeight: 800, textDecoration: 'underline' }}
                          >
                            Ler agora
                          </Link>
                        </>
                      )}
                    </li>
                  ))}
                </ol>
              )}

              {!plan.enrolled && (
                <button
                  type="button" className="reading-tool-button"
                  disabled={enrolling === plan._id}
                  onClick={() => enroll(plan)}
                  style={{ background: 'var(--accent)', color: 'var(--on-accent)', borderColor: 'var(--accent)' }}
                >
                  <Icon name="sprout" size={18} />
                  {enrolling === plan._id ? 'Entrando...' : 'Começar este plano'}
                </button>
              )}
              {plan.enrolled && plan.nextReading && (
                <Link
                  to={`/bible?book=${plan.nextReading.bookId}&chapter=${plan.nextReading.chapter}`}
                  className="reading-tool-button"
                  style={{ background: 'var(--accent)', color: 'var(--on-accent)', borderColor: 'var(--accent)' }}
                >
                  <Icon name="book" size={18} /> Continuar leitura
                </Link>
              )}
            </article>
          );
        })}
      </div>
    </main>
  );
}
