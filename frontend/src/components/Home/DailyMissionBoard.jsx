import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { dailyMissionState, streakNotice } from '../../utils/format';
import Icon from '../UI/Icon';

// Quadro de missões do dia — fonte única: GET /missions/me/today.
// Mostra o estado real (XP de hoje, devocional concluído, lições do dia),
// sem cards fixos.
export default function DailyMissionBoard() {
  const { user } = useAuth();
  const [today, setToday] = useState(null);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let active = true;
    api.get('/missions/me/today')
      .then(({ data }) => { if (active) { setToday(data); setLoadError(false); } })
      .catch(() => { if (active) setLoadError(true); });
    return () => { active = false; };
  }, []);

  if (!user) return null;

  const missionLabels = {
    free: 'Acesso Livre',
    monthly: 'Missão Mensal: 1 livro',
    semiannual: 'Missão Semestral: Novo Testamento',
    annual: 'Missão Anual: Bíblia Completa'
  };

  const missionIcons = {
    free: 'book',
    monthly: 'target',
    semiannual: 'layers',
    annual: 'crown'
  };

  const currentPlan = today?.missionPlan || user.selectedMissionPlan || 'free';
  const state = dailyMissionState(today);

  if (state.status === 'loading') {
    return (
      <div
        role="status"
        aria-label={loadError ? 'Não foi possível carregar as missões de hoje' : 'Carregando missões de hoje'}
        style={{
          background: 'var(--mission-bg)', borderRadius: 14, padding: 16,
          marginBottom: 16, border: '2px solid var(--accent)'
        }}
      >
        <p style={{ fontSize: 14, fontWeight: 700, margin: '0 0 12px' }}>
          {missionLabels[currentPlan]}
        </p>
        {loadError ? (
          <p style={{ fontSize: 13, color: 'var(--muted)', margin: 0, lineHeight: 1.5 }}>
            Não foi possível carregar o estado de hoje. Recarregue a página para tentar de novo.
          </p>
        ) : (
          <>
            <div className="skeleton" style={{ height: 18, width: '62%', marginBottom: 10 }} />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div className="skeleton" style={{ height: 82 }} />
              <div className="skeleton" style={{ height: 82 }} />
            </div>
            <span className="sr-only">Carregando missões de hoje</span>
          </>
        )}
      </div>
    );
  }

  const { xpToday, devotionalCompleted, lessonsToday, lessonCompletedToday, streakToday } = state;

  return (
    <div style={{
      background: 'var(--mission-bg)',
      borderRadius: 14,
      padding: 16,
      marginBottom: 16,
      border: '2px solid var(--accent)'
    }}>
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 12 }}>
        <div style={{ color: 'var(--accent)' }}><Icon name={missionIcons[currentPlan]} size={28} /></div>
        <div>
          <div style={{ fontWeight: 700, fontSize: 14 }}>
            {missionLabels[currentPlan]}
          </div>
          <div style={{ fontSize: 11, color: 'var(--muted)' }}>
            {xpToday > 0
              ? `Você já ganhou ${xpToday} XP hoje`
              : 'Ganhe XP completando tarefas'}
          </div>
        </div>
        <div style={{ marginLeft: 'auto', textAlign: 'right' }}>
          <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--accent)' }}>
            {xpToday} XP
          </div>
          <div style={{ fontSize: 11, color: 'var(--muted)' }}>hoje</div>
        </div>
      </div>

      <div style={{
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gap: 10
      }}>
        <div style={{
          background: 'var(--card)',
          borderRadius: 10,
          padding: 12,
          textAlign: 'center',
          border: '1px solid var(--border)'
        }}>
          <div style={{ marginBottom: 4, color: 'var(--accent)', display: 'flex', justifyContent: 'center' }}><Icon name="book" size={24} /></div>
          <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 4 }}>
            Devocional
          </div>
          <div style={{ fontSize: 11, color: devotionalCompleted ? 'var(--success-text)' : 'var(--muted)' }}>
            {devotionalCompleted ? '✓ Concluído (+10 XP)' : 'Pendente (+10 XP)'}
          </div>
        </div>

        <div style={{
          background: 'var(--card)',
          borderRadius: 10,
          padding: 12,
          textAlign: 'center',
          border: '1px solid var(--border)'
        }}>
          <div style={{ marginBottom: 4, color: 'var(--accent)', display: 'flex', justifyContent: 'center' }}><Icon name="layers" size={24} /></div>
          <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 4 }}>
            Lição do dia
          </div>
          <div style={{ fontSize: 11, color: lessonCompletedToday ? 'var(--success-text)' : 'var(--muted)' }}>
            {lessonCompletedToday
              ? `✓ ${Math.max(lessonsToday, 1)} ${Math.max(lessonsToday, 1) === 1 ? 'concluída' : 'concluídas'} hoje`
              : 'Ainda não concluída'}
          </div>
        </div>
      </div>

      <div style={{
        marginTop: 12,
        fontSize: 11,
        color: 'var(--muted)',
        padding: '8px 10px',
        background: 'var(--track)',
        borderRadius: 8,
        textAlign: 'center'
      }}>
        {streakNotice({ streak: streakToday, devotionalCompleted, lessonCompleted: lessonCompletedToday })}
      </div>
    </div>
  );
}
