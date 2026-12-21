import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../services/api';

// Tela de redefinição de senha (AUDITORIA 27 — item 15, pendência do front).
// Recebe o token por ?token=... (link enviado por e-mail) e chama
// POST /auth/reset-password. O back exige senha com mínimo de 8 caracteres,
// token com hash SHA-256, válido por 30 minutos e de uso único.
export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (password.length < 8) {
      setError('A nova senha precisa ter no mínimo 8 caracteres.');
      return;
    }
    if (password !== confirmPassword) {
      setError('As senhas não coincidem.');
      return;
    }

    setError('');
    setMessage('');
    setLoading(true);

    try {
      const { data } = await api.post('/auth/reset-password', { token, password });
      setMessage(data?.message || 'Senha redefinida com sucesso.');
    } catch (err) {
      const status = err.response?.status;
      const backendMessage = err.response?.data?.message || '';
      if (status === 429) {
        setError('Muitas tentativas. Aguarde alguns minutos e tente novamente.');
      } else if (status === 400) {
        setError(backendMessage || 'Link inválido ou expirado. Peça um novo link de redefinição.');
      } else if (!err.response) {
        setError('Backend indisponível. Tente novamente em alguns instantes.');
      } else {
        setError(backendMessage || 'Erro ao redefinir a senha.');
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
          Criar nova senha
        </h2>
        <p style={{ fontSize: 13, color: 'var(--muted)', textAlign: 'center', margin: '0 0 20px', lineHeight: 1.5 }}>
          Escolha uma senha nova, com no mínimo 8 caracteres.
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
            <Link to="/login" style={{ color: 'var(--accent)', fontWeight: 600 }}>
              Voltar para o login
            </Link>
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

        {!token && !message && (
          <div style={{
            background: 'rgba(220,38,38,.1)',
            border: '1px solid rgba(220,38,38,.3)',
            color: 'var(--danger)',
            padding: 10, borderRadius: 10,
            fontSize: 13, marginBottom: 14, textAlign: 'center'
          }}>
            Link inválido ou expirado. Peça um novo link em{' '}
            <Link to="/forgot-password" style={{ color: 'var(--accent)', fontWeight: 600 }}>
              Esqueci minha senha
            </Link>
            .
          </div>
        )}

        {token && !message && (
          <>
            <div style={{ marginBottom: 14 }}>
              <label htmlFor="campo-1" style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 6 }}>
                Nova senha
              </label>
              <input id="campo-1"
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="Mínimo de 8 caracteres"
                required
                minLength={8}
                style={{
                  width: '100%', padding: 12, borderRadius: 10,
                  border: '1px solid var(--border)', background: 'var(--bg)',
                  fontSize: 16, minHeight: 48, boxSizing: 'border-box'
                }}
              />
            </div>

            <div style={{ marginBottom: 20 }}>
              <label htmlFor="campo-2" style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 6 }}>
                Confirmar nova senha
              </label>
              <input id="campo-2"
                type="password"
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
                placeholder="Repita a nova senha"
                required
                minLength={8}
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
              {loading ? 'Redefinindo...' : 'Redefinir senha'}
            </button>
          </>
        )}

        {!message && (
          <p style={{
            textAlign: 'center', fontSize: 13, color: 'var(--muted)',
            marginTop: 16, marginBottom: 0
          }}>
            <Link to="/login" style={{ color: 'var(--accent)', fontWeight: 600 }}>
              Voltar para o login
            </Link>
          </p>
        )}
      </form>
    </div>
  );
}
