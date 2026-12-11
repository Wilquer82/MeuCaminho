import { useEffect, useState } from 'react';
import api from '../../services/api';
import { biblePercentValue, bibleProgressWidth, formatBiblePercent, formatDayCount } from '../../utils/format';

// Painel de métricas estilo Duolingo/YouVersion (sprint 1).
// Fonte única: GET /progress/stats. Sem dados fixos/mock.
export default function StatsPanel() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  const loadStats = () => {
    setLoading(true);
    setLoadError(null);
    api.get('/progress/stats')
      .then(({ data }) => setStats(data))
      .catch(() => {
        setStats(null);
        setLoadError('Não consegui carregar suas métricas agora.');
      })
      .finally(() => setLoading(false));
  };

  useEffect(loadStats, []);

  // Mesmo padrão da Home (PR #18): skeleton com role="status" em vez
  // de zeros/parciais falsos enquanto a API não responde.
  if (loading) {
    return (
      <div style={{ marginBottom: 20 }} role="status" aria-label="Carregando suas métricas">
        <div className="skeleton" style={{ height: 18, width: '42%', marginBottom: 12 }} />
        <div className="skeleton" style={{ height: 76, marginBottom: 10 }} />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10 }}>
          {[0, 1, 2, 3, 4, 5].map(i => (
            <div key={i} className="skeleton" style={{ height: 72 }} />
          ))}
        </div>
        <span className="sr-only">Carregando suas métricas</span>
      </div>
    );
  }

  // Erro de carga não pode sumir: mensagem visível + tentar de novo.
  if (!stats) {
    return (
      <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 16, padding: 16, marginBottom: 20, textAlign: 'center' }}>
        <p role="alert" style={{ fontSize: 13, color: 'var(--muted)', margin: '0 0 12px' }}>
          {loadError || 'Não consegui carregar suas métricas agora.'}
        </p>
        <button
          type="button"
          onClick={loadStats}
          style={{
            border: 'none', borderRadius: 10, background: 'var(--accent)',
            color: 'var(--on-accent)', fontWeight: 700, padding: '9px 14px', cursor: 'pointer'
          }}
        >
          Tentar carregar de novo
        </button>
      </div>
    );
  }

  const cards = [
    { icon: '⚡', label: 'XP total', value: (stats.xp || 0).toLocaleString('pt-BR') },
    { icon: '📅', label: 'XP na semana', value: (stats.xpWeek || 0).toLocaleString('pt-BR') },
    { icon: '🎯', label: 'XP hoje', value: (stats.xpToday || 0).toLocaleString('pt-BR') },
    { icon: '🔥', label: 'Ofensiva atual', value: formatDayCount(stats.streak || 0) },
    { icon: '🏆', label: 'Recorde de ofensiva', value: formatDayCount(stats.bestStreak || 0) },
    { icon: '🧊', label: 'Congeladores', value: stats.streakFreezes ?? 0 },
    { icon: '📚', label: 'Lições concluídas', value: stats.lessonsCompleted ?? 0 },
    { icon: '📖', label: 'Capítulos lidos', value: `${stats.chaptersRead || 0} / ${stats.totalChapters || 1189}` },
    { icon: '🎯', label: 'Acerto no quiz', value: stats.quizAccuracy === null ? '—' : `${stats.quizAccuracy}%` },
    { icon: '✅', label: 'Missões cumpridas', value: stats.missionsCompleted ?? 0 },
    { icon: '⏱️', label: 'Minutos de leitura', value: stats.readingMinutes ?? 0 },
    { icon: '🥇', label: 'Posição na liga', value: stats.leagueTotal ? `#${stats.leaguePosition} de ${stats.leagueTotal}` : `#${stats.leaguePosition}` },
    { icon: stats.leagueTier === 'Ouro' ? '🥇' : stats.leagueTier === 'Prata' ? '🥈' : '🥉', label: 'Liga semanal', value: stats.leagueTier || 'Bronze' }
  ];

  return (
    <div style={{ marginBottom: 20 }}>
      <h3 style={{ fontSize: 15, fontWeight: 700, margin: '0 0 12px' }}>Suas métricas</h3>

      {/* % da Bíblia lida */}
      <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 16, padding: 14, marginBottom: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <span style={{ fontSize: 13, fontWeight: 700 }}>📖 Bíblia lida</span>
          <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--accent)' }}>{formatBiblePercent(stats.chaptersRead || 0, stats.totalChapters || 1189)}</span>
        </div>
        <div
          role="progressbar"
          aria-label="Bíblia lida"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(biblePercentValue(stats.chaptersRead || 0, stats.totalChapters || 1189) * 10) / 10}
          style={{ height: 8, background: 'var(--track)', borderRadius: 4, overflow: 'hidden' }}
        >
          {/* Largura proporcional ao percentual real; mínimo de 4px só
              para o preenchimento ser visível sem parecer cheio. */}
          <div style={{
            height: '100%',
            width: bibleProgressWidth(stats.chaptersRead || 0, stats.totalChapters || 1189),
            minWidth: (stats.chaptersRead || 0) > 0 ? 4 : 0,
            background: 'linear-gradient(90deg, var(--accent), #4caf50)',
            borderRadius: 4
          }} />
        </div>
        <p style={{ fontSize: 11, color: 'var(--muted)', margin: '6px 0 0' }}>
          {stats.chaptersRead || 0} de {stats.totalChapters || 1189} capítulos
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10 }}>
        {cards.map(card => (
          <div key={card.label} style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 12, padding: '10px 8px', textAlign: 'center' }}>
            <div style={{ fontSize: 18 }}>{card.icon}</div>
            <p style={{ fontSize: 14, fontWeight: 700, margin: '4px 0 2px' }}>{card.value}</p>
            <p style={{ fontSize: 11, color: 'var(--muted)', margin: 0, lineHeight: 1.2 }}>{card.label}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
