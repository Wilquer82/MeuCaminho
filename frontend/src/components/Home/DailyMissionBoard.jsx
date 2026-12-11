import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';

// Quadro de missões do dia — fonte única: GET /missions/me/today.
// Mostra o estado real (XP de hoje, devocional concluído, lições do dia),
// sem cards fixos.
export default function DailyMissionBoard() {
  const { user } = useAuth();
  const [today, setToday] = useState(null);

  useEffect(() => {
    let active = true;
    api.get('/missions/me/today')
      .then(({ data }) => { if (active) setToday(data); })
      .catch(() => { if (active) setToday(null); });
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
    free: '📖',
    monthly: '🎯',
    semiannual: '📚',
    annual: '👑'
  };

  const currentPlan = today?.missionPlan || user.selectedMissionPlan || 'free';
  const xpToday = today?.xpToday ?? 0;
  const devotionalCompleted = today?.devotionalCompleted ?? false;
  const lessonsToday = today?.lessonsCompletedToday ?? 0;
  const lessonCompletedToday = today?.lessonCompletedToday ?? lessonsToday > 0;
  const streakToday = today?.streakToday ?? user.streak ?? 0;

  return (
    <div style={{
      background: 'var(--mission-bg)',
      borderRadius: 14,
      padding: 16,
      marginBottom: 16,
      border: '2px solid var(--accent)'
    }}>
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 12 }}>
        <div style={{ fontSize: 28 }}>{missionIcons[currentPlan]}</div>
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
          <div style={{ fontSize: 24, marginBottom: 4 }}>📖</div>
          <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 4 }}>
            Devocional
          </div>
          <div style={{ fontSize: 11, color: devotionalCompleted ? '#10b981' : 'var(--muted)' }}>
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
          <div style={{ fontSize: 24, marginBottom: 4 }}>📚</div>
          <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 4 }}>
            Lição do dia
          </div>
          <div style={{ fontSize: 11, color: lessonCompletedToday ? '#10b981' : 'var(--muted)' }}>
            {lessonCompletedToday
              ? `✓ ${Math.max(lessonsToday, 1)} concluída(s) hoje`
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
        {streakToday > 0
          ? `🔥 Ofensiva de ${streakToday} dia(s) — complete o devocional e a lição para mantê-la`
          : 'Complete todas as tarefas para desbloquear conquistas especiais'}
      </div>
    </div>
  );
}
