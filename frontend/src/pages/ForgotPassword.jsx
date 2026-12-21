import { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';

// Tela "Esqueci a senha" (AUDITORIA 27 — item 15, pendência do front).
// O back já tinha POST /auth/forgot-password; aqui só a tela que faltava.
// A resposta do back é sempre genérica (não revela se o e-mail existe) e
// esta tela repete exatamente essa mensagem, sem distinguir os casos.
export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const normalizedEmail = String(email).trim().toLowerCase();
    if (!normalizedEmail) {
      setError('Informe o e-mail da sua conta.');
      return;
    }

    setError('');
    setMessage('');
    setLoading(true);

    try {
      const { data } = await api.post('/auth/forgot-password', { email: normalizedEmail });
      setMessage(data?.message || 'Se existir uma conta com esse e-mail, enviamos o link de redefinição.');
    } catch (err) {
      const status = err.response?.status;
      const backendMessage = err.response?.data?.message || '';
      if (status === 429) {
        setError('Muitas tentativas. Aguarde alguns minutos e tente novamente.');
      } else if (status === 503) {
        setError('A redefinição por e-mail ainda não está configurada. Fale com o suporte do app.');
      } else if (!err.response) {
        setError('Backend indisponível. Tente novamente em alguns instantes.');
      } else {
        setError(backendMessage || 'Erro ao solicitar a redefinição.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'center',
      padding: 24,
      maxWidth: 400,
      margin: '0 auto'
    }} className="fade-in">

      <div style={{ textAlign: 'center', marginBottom: 32 }}>
        <div style={{
          width: 80, height: 80, borderRadius: 24,
          background: 'var(--gradient-accent)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          margin: '0 auto 16px', fontSize: 40, color: '#fff'
        }}>📖</div>
        <h1 style={{ fontSize: 28, fontWeight: 700, margin: '0 0 4px' }}>Meu Caminho de Luz</h1>
        <p style={{ fontSize: 14, color: 'var(--muted)', margin: 0 }}>
          A Palavra Viva
        </p>
      </div>

      <form onSubmit={handleSubmit} style={{
        background: 'var(--card)',
        border: '1px solid var(--border)',
        borderRadius: 20,
        padding: 24
      }}>
        <h2 style={{ fontSize: 20, fontWeight: 700, margin: '0 0 8px', textAlign: 'center' }}>
          Esqueci minha senha
        </h2>
        <p style={{ fontSize: 13, color: 'var(--muted)', textAlign: 'center', margin: '0 0 20px', lineHeight: 1.5 }}>
          Informe o e-mail da sua conta e enviaremos um link para criar uma nova senha.
        </p>

        {message && (
          <div style={{
            background: 'rgba(16, 185, 129, 0.1)',
            border: '1px solid rgba(16, 185, 129, 0.3)',
            color: 'var(--success-text)',
            padding: 10, borderRadius: 10,
            fontSize: 13, marginBottom: 14, textAlign: 'center', lineHeight: 1.5
          }}>
            {message}
            <br />
            O link vale por 30 minutos e só pode ser usado uma vez. Verifique também a caixa de spam.
          </div>
        )}

        {error && (
          <div style={{
            background: 'rgba(220,38,38,.1)',
            border: '1px solid rgba(220,38,38,.3)',
            color: 'var(--danger)',
            padding: 10, borderRadius: 10,
            fontSize: 13, marginBottom: 14, textAlign: 'center'
          }}>
            {error}
          </div>
        )}

        {!message && (
          <>
            <div style={{ marginBottom: 20 }}>
              <label htmlFor="campo-1" style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 6 }}>
                E-mail
              </label>
              <input id="campo-1"
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="voce@email.com"
                required
                style={{
                  width: '100%', padding: 12, borderRadius: 10,
                  border: '1px solid var(--border)', background: 'var(--bg)',
                  fontSize: 16, minHeight: 48, boxSizing: 'border-box'
                }}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              style={{
                width: '100%', padding: 14, borderRadius: 12, border: 'none',
                background: 'var(--accent)', color: 'var(--on-accent)',
                fontSize: 15, fontWeight: 700, cursor: loading ? 'wait' : 'pointer',
                opacity: loading ? .6 : 1
              }}
            >
              {loading ? 'Enviando...' : 'Enviar link de redefinição'}
            </button>
          </>
        )}

        <p style={{
          textAlign: 'center', fontSize: 13, color: 'var(--muted)',
          marginTop: 16, marginBottom: 0
        }}>
          <Link to="/login" style={{ color: 'var(--accent)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', minHeight: 44, padding: '0 6px' }}>
            Voltar para o login
          </Link>
        </p>
      </form>
    </div>
  );
}
