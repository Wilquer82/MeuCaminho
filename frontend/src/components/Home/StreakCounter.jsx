import { Link } from 'react-router-dom';
import { formatDayCount } from '../../utils/format';
import Icon from '../UI/Icon';

export default function StreakCounter({ streak, bestStreak }) {
  return (
    <Link to="/streak" aria-label={`Ofensiva de ${formatDayCount(streak)}. Ver calendário da ofensiva`} style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 6,
      background: 'var(--accent2-soft)',
      padding: '10px 14px', minHeight: 44,
      borderRadius: 20,
      border: '1px solid var(--accent2)',
      color: 'var(--accent2-text)', textDecoration: 'none'
    }}>
      <span className="flicker"><Icon name="flame" size={18} /></span>
      <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--accent2-text)' }}>
        {formatDayCount(streak)}
      </span>
      {bestStreak && bestStreak > streak && (
        <span style={{ fontSize: 11, color: 'var(--muted)' }}>
          (recorde: {bestStreak})
        </span>
      )}
    </Link>
  );
}
