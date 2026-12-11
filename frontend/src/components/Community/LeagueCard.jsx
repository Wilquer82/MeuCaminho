import { useEffect, useState } from 'react';
import api from '../../services/api';

// Liga semanal — fonte única: GET /community/league.
// Mostra o tier do usuário, sua posição e os vizinhos no ranking da semana.
const TIER_EMOJI = { Ouro: '🥇', Prata: '🥈', Bronze: '🥉' };

export default function LeagueCard() {
  const [league, setLeague] = useState(null);

  useEffect(() => {
    let active = true;
    api.get('/community/league')
      .then(({ data }) => { if (active) setLeague(data); })
      .catch(() => { if (active) setLeague(null); });
    return () => { active = false; };
  }, []);

  if (!league) {
    return (
      <div
        role="status"
        aria-label="Carregando liga semanal"
        style={{
          background: 'var(--card)', border: '1px solid var(--border)',
          borderRadius: 14, padding: 14, marginBottom: 16
        }}
      >
        <div className="skeleton" style={{ height: 18, width: '46%', marginBottom: 10 }} />
        <div className="skeleton" style={{ height: 14, width: '72%' }} />
        <span className="sr-only">Carregando liga semanal</span>
      </div>
    );
  }

  return (
    <div style={{
      background: 'var(--card)', border: '1px solid var(--border)',
      borderRadius: 14, padding: 14, marginBottom: 16
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
        <span style={{ fontSize: 22 }}>{TIER_EMOJI[league.tier] || '🥉'}</span>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 14, fontWeight: 700 }}>
            Liga {league.tier}
          </div>
          <div style={{ fontSize: 11, color: 'var(--muted)' }}>
            {league.xpWeek} XP nesta semana · {league.position}º lugar
            {league.totalRanked > 0 ? ` de ${league.totalRanked} na liga` : ''}
          </div>
        </div>
      </div>

      {league.neighbors?.length > 0 && (
        <div style={{ marginTop: 10 }}>
          {league.neighbors.map(person => (
            <div
              key={person.userId || person.rank}
              style={{
                display: 'flex', alignItems: 'center', gap: 10,
                padding: '8px 4px',
                borderTop: '1px solid var(--border)',
                background: person.isMe ? 'var(--accent-soft)' : 'transparent',
                borderRadius: 6
              }}
            >
              <span style={{ fontSize: 13, fontWeight: 700, width: 20 }}>
                {person.rank}º
              </span>
              <span style={{
                fontSize: 13, fontWeight: person.isMe ? 700 : 600, flex: 1,
                color: person.isMe ? 'var(--accent)' : 'var(--text)'
              }}>
                {person.isMe ? 'Você' : (person.name || 'Usuário')}
              </span>
              <span style={{ fontSize: 12, fontWeight: 700 }}>
                {(person.xpWeek || 0).toLocaleString('pt-BR')} XP
              </span>
            </div>
          ))}
        </div>
      )}

      <p style={{ fontSize: 11, color: 'var(--muted)', margin: '10px 0 0' }}>
        Bronze: 0–99 XP · Prata: 100–299 XP · Ouro: 300+ XP na semana
      </p>
    </div>
  );
}
