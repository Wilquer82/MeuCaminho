import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';

const plans = [
  {
    id: 'monthly',
    name: 'Mensal',
    price: 'R$ 14,90',
    period: '/mês',
    features: [
      'Lições ilimitadas por dia',
      'Devocionais exclusivos (planejado)',
      'Módulo completo de Teologia',
      'Congeladores de ofensiva ilimitados (planejado)',
      'Leitura offline já disponível no beta',
      'Experiência sem anúncios (planejado)'
    ],
    highlighted: false,
    badge: null
  },
  {
    id: 'annual',
    name: 'Anual',
    price: 'R$ 124',
    period: '/ano',
    monthlyEquivalent: 'R$ 10,33/mês',
    features: [
      'Tudo do plano Mensal',
      'Economia de 30%',
      'Acesso antecipado a novas funcionalidades',
      'Suporte prioritário (planejado)'
    ],
    highlighted: true,
    badge: '-30% POPULAR'
  },
  {
    id: 'lifetime',
    name: 'Vitalício',
    price: 'R$ 299',
    period: 'uma única vez',
    features: [
      'Tudo dos planos anteriores',
      'Pagamento único — sem mensalidades',
      'Todas as futuras atualizações',
      'Acesso enquanto o serviço existir',
      'Suporte prioritário (planejado)'
    ],
    highlighted: false,
    badge: '🏆 MELHOR VALOR'
  }
];

export default function Premium() {
  // Vendas ainda não abertas (beta): preços/recursos abaixo são o plano
  // pretendido, não uma oferta ativa. Sem checkout até a abertura oficial,
  // com valor final confirmado na tela de pagamento (ver Termos, seção 5).
  // O botão de checkout só aparece se Wilquer configurar
  // FOUNDER_CHECKOUT_URL no backend (Ponto 5); sem isso, só lista de espera.
  const [config, setConfig] = useState({ founderSalesOpen: false, checkoutUrl: null });

  useEffect(() => {
    api.get('/monetization/config')
      .then(({ data }) => setConfig(data))
      .catch(() => setConfig({ founderSalesOpen: false, checkoutUrl: null }));
  }, []);

  return (
    <div style={{ padding: '0 16px 100px' }} className="fade-in">

      {/* Cabeçalho */}
      <div style={{ textAlign: 'center', padding: '24px 0 20px' }}>
        <div style={{
          width: 64, height: 64, borderRadius: '50%',
          background: 'linear-gradient(135deg, #7c3aed, #4f46e5)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          margin: '0 auto 14px', fontSize: 32, color: '#fff',
          boxShadow: '0 8px 24px rgba(139,92,246,.4)'
        }}>💎</div>
        <h1 style={{ fontSize: 24, fontWeight: 700, margin: '0 0 6px' }}>
          Meu Caminho de Luz Premium
        </h1>
        <p style={{ fontSize: 14, color: 'var(--muted)', margin: 0, maxWidth: 320 }}>
          Recursos e preços planejados — as vendas ainda não estão abertas
        </p>
      </div>

      <div role="note" style={{
        background: 'var(--premium-soft)', border: '1px solid var(--premium)',
        borderRadius: 14, padding: 14, marginBottom: 16, fontSize: 13, lineHeight: 1.6
      }}>
        <strong>Em preparação:</strong> o Premium ainda não está à venda e nada
        será cobrado agora. Os valores abaixo são os preços planejados e podem
        mudar até a abertura; o valor final será confirmado na tela de
        pagamento. A regra de reembolso está nos <Link to="/termos">Termos de Uso</Link>.
      </div>

      {/* Desafio gratuito + lista Fundador (Ponto 5) */}
      <div style={{
        background: 'var(--card)', border: '1px solid var(--border)',
        borderRadius: 16, padding: 16, marginBottom: 16, textAlign: 'center'
      }}>
        <p style={{ fontSize: 15, fontWeight: 800, margin: '0 0 6px' }}>
          🌱 Desafio gratuito de 7 dias
        </p>
        <p style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.6, margin: '0 0 12px' }}>
          Comece pelo desafio “7 Dias para Voltar à Palavra” e, se quiser,
          entre também na lista Fundador para ser avisado na abertura.
        </p>
        <Link to="/desafio" style={{
          display: 'inline-block', padding: '12px 18px', borderRadius: 12,
          background: 'var(--accent)', color: 'var(--on-accent)',
          fontWeight: 800, fontSize: 14, textDecoration: 'none'
        }}>
          Conhecer o desafio
        </Link>
        {config.founderSalesOpen && config.checkoutUrl && (
          <a href={config.checkoutUrl} target="_blank" rel="noreferrer" style={{
            display: 'inline-block', marginLeft: 8, padding: '12px 18px',
            borderRadius: 12, background: 'linear-gradient(135deg, #7c3aed, #4f46e5)',
            color: '#fff', fontWeight: 800, fontSize: 14, textDecoration: 'none'
          }}>
            Garantir vaga de Fundador
          </a>
        )}
      </div>

      {/* Planos */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {plans.map(plan => (
          <div
            key={plan.id}
            style={{
              background: plan.highlighted
                ? 'linear-gradient(135deg, rgba(139,92,246,.08), rgba(99,102,241,.08))'
                : 'var(--card)',
              border: plan.highlighted
                ? '2px solid var(--premium)'
                : '1px solid var(--border)',
              borderRadius: 18, padding: 20, position: 'relative'
            }}
          >
            {plan.badge && (
              <span style={{
                position: 'absolute', top: -10, right: 16,
                background: plan.highlighted ? 'linear-gradient(135deg, #7c3aed, #4f46e5)' : '#fbbf24',
                // Branco sobre o gradiente novo: 5,70–6,29:1 nos dois temas.
                // Texto escuro fixo sobre o âmbar #fbbf24: 10,69:1 nos dois temas
                // (var(--text) daria 1,50:1 no escuro).
                color: plan.highlighted ? '#fff' : '#0f172a',
                fontSize: 11, fontWeight: 700, padding: '4px 10px',
                borderRadius: 12, letterSpacing: '.03em'
              }}>{plan.badge}</span>
            )}

            <h3 style={{
              fontSize: 18, fontWeight: 700, margin: '0 0 4px',
              color: plan.highlighted ? 'var(--premium-text)' : 'var(--text)'
            }}>{plan.name}</h3>

            <div style={{ marginBottom: 12 }}>
              <span style={{ fontSize: 28, fontWeight: 700 }}>{plan.price}</span>
              <span style={{ fontSize: 13, color: 'var(--muted)' }}>{plan.period}</span>
              {plan.monthlyEquivalent && (
                <p style={{ fontSize: 11, color: 'var(--premium-text)', margin: '2px 0 0', fontWeight: 600 }}>
                  {plan.monthlyEquivalent}
                </p>
              )}
            </div>

            <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 16px' }}>
              {plan.features.map((feature, i) => (
                <li key={i} style={{
                  fontSize: 13, marginBottom: 6, display: 'flex', gap: 8,
                  alignItems: 'flex-start'
                }}>
                  <span style={{ color: 'var(--accent)', flexShrink: 0 }}>✓</span>
                  <span>{feature}</span>
                </li>
              ))}
            </ul>

            <button
              type="button"
              disabled
              aria-disabled="true"
              title="Vendas ainda não abertas"
              style={{
                width: '100%', padding: 14, borderRadius: 12, border: 'none',
                background: plan.highlighted
                  ? 'linear-gradient(135deg, #7c3aed, #4f46e5)'
                  : 'var(--accent)',
                color: plan.highlighted ? '#fff' : 'var(--on-accent)', fontSize: 14, fontWeight: 700, cursor: 'not-allowed', opacity: .88
              }}
            >
              Em breve — vendas não abertas
            </button>
          </div>
        ))}
      </div>

      {/* Garantia */}
      <div style={{
        textAlign: 'center', marginTop: 24, padding: '0 10px'
      }}>
        <p style={{ fontSize: 12, color: 'var(--muted)', margin: 0 }}>
          Quando as vendas abrirem: desistência em até 7 dias com reembolso integral e cancelamento a qualquer momento, conforme os Termos de Uso.
        </p>
        <Link to="/" style={{
          display: 'inline-flex', alignItems: 'center', minHeight: 44,
          marginTop: 12, padding: '0 8px',
          fontSize: 13, color: 'var(--muted)', textDecoration: 'none'
        }}>
          ← Voltar para o início
        </Link>
      </div>

    </div>
  );
}
