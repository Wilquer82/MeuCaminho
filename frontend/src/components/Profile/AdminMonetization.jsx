import { useCallback, useEffect, useState } from 'react';
import api from '../../services/api';

// Funil + ativação manual (Ponto 5), só para admin. O backend também
// protege as rotas por ADMIN_EMAIL; aqui é só a tela de acompanhamento.
export default function AdminMonetization() {
  const [funnel, setFunnel] = useState(null);
  const [error, setError] = useState(null);
  const [email, setEmail] = useState('');
  const [plan, setPlan] = useState('lifetime');
  const [source, setSource] = useState('pix');
  const [feedback, setFeedback] = useState(null);
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/monetization/admin/funnel');
      setFunnel(data);
      setError(null);
    } catch (err) {
      setError(err?.response?.data?.message || 'Não foi possível carregar o funil.');
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const activate = async (event) => {
    event.preventDefault();
    setSending(true);
    setFeedback(null);
    try {
      const { data } = await api.post('/monetization/admin/activate', {
        email: email.trim(),
        plan,
        founder: plan === 'lifetime',
        source
      });
      setFeedback(`Pronto: ${data.user.email} agora está em ${data.user.plan}${data.user.founder ? ' (Fundador)' : ''}.`);
      setEmail('');
      await load();
    } catch (err) {
      setFeedback(err?.response?.data?.message || 'Não foi possível ativar agora.');
    } finally {
      setSending(false);
    }
  };

  const inputStyle = {
    width: '100%', boxSizing: 'border-box', padding: '11px 12px',
    borderRadius: 12, border: '1px solid var(--border)',
    background: 'var(--bg)', color: 'var(--text)', fontSize: 14
  };

  return (
    <div style={{
      background: 'var(--card)', border: '1px solid var(--border)',
      borderRadius: 16, padding: 16, marginBottom: 20
    }}>
      <h3 style={{ fontSize: 16, fontWeight: 800, margin: '0 0 4px' }}>
        📈 Funil — Desafio e Fundador
      </h3>
      <p style={{ fontSize: 12, color: 'var(--muted)', margin: '0 0 12px' }}>
        Visível só para você (admin). Ative o Fundador/Premium pelo e-mail
        da conta depois de confirmar o Pix/Kiwify.
      </p>

      {error && <p role="alert" style={{ fontSize: 13, color: 'var(--danger)' }}>{error}</p>}

      {funnel && (
        <div style={{
          display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10, marginBottom: 14
        }}>
          {[
            ['Interessados no desafio', funnel.challengeInterests],
            ['Interessados Fundador', funnel.founderInterests],
            ['Fundadores ativados', funnel.foundersActivated],
            ['Premium / Vitalício', `${funnel.premiumUsers} / ${funnel.lifetimeUsers}`]
          ].map(([label, value]) => (
            <div key={label} style={{
              border: '1px solid var(--border)', borderRadius: 12, padding: 12
            }}>
              <p style={{ fontSize: 20, fontWeight: 800, margin: 0 }}>{value}</p>
              <p style={{ fontSize: 11, color: 'var(--muted)', margin: '2px 0 0' }}>{label}</p>
            </div>
          ))}
        </div>
      )}

      <form onSubmit={activate} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <input
          style={inputStyle}
          type="email"
          required
          placeholder="E-mail da conta a ativar"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <div style={{ display: 'flex', gap: 8 }}>
          <select style={{ ...inputStyle, flex: 1 }} value={plan} onChange={(e) => setPlan(e.target.value)}>
            <option value="lifetime">Fundador vitalício</option>
            <option value="premium">Premium (30 dias)</option>
            <option value="free">Desativar (voltar ao grátis)</option>
          </select>
          <select style={{ ...inputStyle, flex: 1 }} value={source} onChange={(e) => setSource(e.target.value)}>
            <option value="pix">Pix</option>
            <option value="kiwify">Kiwify</option>
            <option value="manual">Manual</option>
            <option value="other">Outro</option>
          </select>
        </div>
        <button
          type="submit"
          disabled={sending}
          style={{
            padding: 13, borderRadius: 12, border: 'none',
            background: 'var(--accent)', color: 'var(--on-accent)',
            fontWeight: 800, fontSize: 14,
            cursor: sending ? 'not-allowed' : 'pointer',
            opacity: sending ? 0.6 : 1
          }}
        >
          {sending ? 'Aplicando...' : 'Aplicar ativação'}
        </button>
        {feedback && (
          <p role="status" style={{ fontSize: 13, margin: 0, lineHeight: 1.5 }}>{feedback}</p>
        )}
      </form>

      {funnel?.recentActivations?.length > 0 && (
        <div style={{ marginTop: 14 }}>
          <p style={{ fontSize: 12, fontWeight: 700, color: 'var(--muted)', margin: '0 0 6px' }}>
            Últimas ativações
          </p>
          {funnel.recentActivations.map((item, index) => (
            <p key={index} style={{ fontSize: 12, color: 'var(--muted)', margin: '0 0 4px' }}>
              {new Date(item.createdAt).toLocaleDateString('pt-BR')} · {item.email} ·{' '}
              {item.action === 'activate' ? 'ativado' : 'desativado'} ({item.plan}, {item.source})
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
