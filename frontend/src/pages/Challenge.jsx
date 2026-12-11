import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

// Desafio gratuito de 7 dias + lista Fundador (Ponto 5 — monetização).
// Página pública: explica o desafio, captura interesse com consentimento
// e deixa claro que as vendas do Fundador ainda não estão abertas —
// nenhum preço é publicado como oferta ativa aqui.

const DAYS = [
  { day: 1, theme: 'Começar pequeno', detail: 'Devocional do dia + leitura curta, sem perfeccionismo.' },
  { day: 2, theme: 'Leitura curta vence leitura perfeita', detail: 'Um capítulo e uma reflexão breve.' },
  { day: 3, theme: 'Constância', detail: 'Missão simples e registro do dia para manter a ofensiva.' },
  { day: 4, theme: 'Entender a passagem', detail: 'Um versículo explicado com contexto e palavras originais.' },
  { day: 5, theme: 'Estudo aprofundado', detail: 'Review de uma passagem, dentro do app.' },
  { day: 6, theme: 'Revisar e agradecer', detail: 'Favoritos da semana e oração a partir do texto.' },
  { day: 7, theme: 'Continuar', detail: 'Fechamento da semana e convite para os próximos passos.' }
];

export default function Challenge() {
  const { user } = useAuth();
  const [config, setConfig] = useState({ founderSalesOpen: false, checkoutUrl: null });
  const [list, setList] = useState('challenge7');
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [consent, setConsent] = useState(false);
  const [status, setStatus] = useState(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    api.get('/monetization/config')
      .then(({ data }) => setConfig(data))
      .catch(() => setConfig({ founderSalesOpen: false, checkoutUrl: null }));
  }, []);

  useEffect(() => {
    if (user) {
      setName((prev) => prev || user.name || '');
      setEmail((prev) => prev || user.email || '');
    }
  }, [user]);

  const submit = async (event) => {
    event.preventDefault();
    setSending(true);
    setStatus(null);
    try {
      const { data } = await api.post('/monetization/interest', {
        list,
        name: name.trim() || undefined,
        email: email.trim(),
        consent,
        source: 'desafio'
      });
      setStatus({
        ok: true,
        message: data.alreadyRegistered
          ? 'Você já está na lista. Assim que houver novidade, avisamos neste e-mail.'
          : 'Pronto! Você entrou na lista. Avisaremos neste e-mail quando começar.'
      });
    } catch (err) {
      setStatus({
        ok: false,
        message: err?.response?.data?.message || 'Não foi possível registrar agora. Tente de novo em instantes.'
      });
    } finally {
      setSending(false);
    }
  };

  const inputStyle = {
    width: '100%', boxSizing: 'border-box', padding: '12px 14px',
    borderRadius: 12, border: '1px solid var(--border)',
    background: 'var(--card)', color: 'var(--text)', fontSize: 16, minHeight: 48
  };

  return (
    <div style={{ padding: '20px 16px 100px', maxWidth: 560, margin: '0 auto' }} className="fade-in">
      <p style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)', textTransform: 'uppercase', letterSpacing: '.08em', margin: '0 0 6px' }}>
        Desafio gratuito
      </p>
      <h1 style={{ fontSize: 26, fontWeight: 800, margin: '0 0 8px' }}>
        7 Dias para Voltar à Palavra
      </h1>
      <p style={{ fontSize: 15, lineHeight: 1.6, color: 'var(--muted)', margin: '0 0 16px' }}>
        Sete dias de devocional, leitura curta e missão simples no Meu Caminho
        de Luz, para criar uma rotina diária com a Bíblia. Sem promessa de
        milagre: só constância, acompanhamento e profundidade, um dia de
        cada vez.
      </p>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 20 }}>
        {DAYS.map(({ day, theme, detail }) => (
          <div key={day} style={{
            background: 'var(--card)', border: '1px solid var(--border)',
            borderRadius: 14, padding: '12px 14px', display: 'flex', gap: 12
          }}>
            <div style={{
              width: 36, height: 36, borderRadius: '50%', flexShrink: 0,
              background: 'var(--accent-soft)', color: 'var(--accent)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontWeight: 800, fontSize: 14
            }}>{day}</div>
            <div>
              <p style={{ fontSize: 14, fontWeight: 700, margin: 0 }}>{theme}</p>
              <p style={{ fontSize: 13, color: 'var(--muted)', margin: '2px 0 0', lineHeight: 1.5 }}>{detail}</p>
            </div>
          </div>
        ))}
      </div>

      <h2 style={{ fontSize: 18, fontWeight: 800, margin: '0 0 6px' }}>Como participar</h2>
      <p style={{ fontSize: 14, lineHeight: 1.6, color: 'var(--muted)', margin: '0 0 16px' }}>
        Entre na lista abaixo e, se ainda não tem conta, crie a sua no app —
        o desafio acontece aqui dentro: devocional do dia, lição, missões e
        ofensiva. Quem concluir os 7 dias será convidado para os próximos
        passos, incluindo a lista Fundador.
      </p>

      {!user && (
        <p style={{ fontSize: 14, margin: '0 0 16px' }}>
          <Link to="/register" style={{ display: 'inline-flex', alignItems: 'center', minHeight: 44, padding: '0 6px' }}>Criar conta grátis</Link>
          {' · '}
          <Link to="/login" style={{ display: 'inline-flex', alignItems: 'center', minHeight: 44, padding: '0 6px' }}>Já tenho conta</Link>
        </p>
      )}

      <form onSubmit={submit} style={{
        background: 'var(--card)', border: '1px solid var(--border)',
        borderRadius: 16, padding: 16, display: 'flex', flexDirection: 'column', gap: 12
      }}>
        <div role="radiogroup" aria-label="Lista" style={{ display: 'flex', gap: 8 }}>
          {[
            { value: 'challenge7', label: 'Desafio de 7 dias' },
            { value: 'founder', label: 'Lista Fundador' }
          ].map((option) => (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={list === option.value}
              onClick={() => setList(option.value)}
              style={{
                flex: 1, padding: '12px 8px', minHeight: 48, borderRadius: 12, cursor: 'pointer',
                border: list === option.value ? '2px solid var(--accent)' : '1px solid var(--border)',
                background: list === option.value ? 'var(--accent-soft)' : 'transparent',
                color: 'var(--text)', fontWeight: 700, fontSize: 13
              }}
            >
              {option.label}
            </button>
          ))}
        </div>

        <input
          style={inputStyle}
          aria-label="Seu nome (opcional)"
          placeholder="Seu nome (opcional)"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="name"
        />
        <input
          style={inputStyle}
          aria-label="Seu e-mail"
          placeholder="Seu e-mail"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
        />
        <label style={{ display: 'flex', gap: 10, fontSize: 13, lineHeight: 1.5, color: 'var(--muted)' }}>
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            style={{ marginTop: 3 }}
          />
          <span>
            Autorizo o uso do meu e-mail para avisos sobre o desafio e a
            lista Fundador, conforme a <Link to="/privacidade">Política de Privacidade</Link>.
            Posso pedir a remoção quando quiser.
          </span>
        </label>

        <button
          type="submit"
          disabled={sending || !consent}
          style={{
            padding: 14, borderRadius: 12, border: 'none',
            background: 'var(--accent)', color: 'var(--on-accent)',
            fontWeight: 800, fontSize: 15,
            cursor: sending || !consent ? 'not-allowed' : 'pointer',
            opacity: sending || !consent ? 0.6 : 1
          }}
        >
          {sending ? 'Registrando...' : 'Entrar na lista'}
        </button>

        {status && (
          <p role="status" style={{
            fontSize: 13, margin: 0, lineHeight: 1.5,
            color: status.ok ? 'var(--success-text)' : 'var(--danger)'
          }}>
            {status.message}
          </p>
        )}
      </form>

      <div style={{
        marginTop: 20, background: 'var(--premium-soft)',
        border: '1px solid var(--premium)', borderRadius: 16, padding: 16
      }}>
        <h2 style={{ fontSize: 16, fontWeight: 800, margin: '0 0 6px' }}>Fundador</h2>
        <p style={{ fontSize: 14, lineHeight: 1.6, color: 'var(--muted)', margin: 0 }}>
          {config.founderSalesOpen
            ? 'As vagas de Fundador estão abertas para quem está na lista. Condições completas e reembolso são confirmados na tela de pagamento, conforme os Termos de Uso.'
            : 'As vendas de Fundador ainda não estão abertas e nada será cobrado agora. Entre na lista Fundador para ser avisado na abertura; condições e reembolso serão confirmados antes de qualquer pagamento, conforme os Termos de Uso.'}
        </p>
        {config.founderSalesOpen && config.checkoutUrl && (
          <a
            href={config.checkoutUrl}
            target="_blank"
            rel="noreferrer"
            style={{
              display: 'inline-flex', alignItems: 'center', minHeight: 48, marginTop: 12, padding: '12px 18px',
              borderRadius: 12, background: 'linear-gradient(135deg, #7c3aed, #4f46e5)',
              color: '#fff', fontWeight: 800, fontSize: 14, textDecoration: 'none'
            }}
          >
            Garantir vaga de Fundador
          </a>
        )}
      </div>
    </div>
  );
}
