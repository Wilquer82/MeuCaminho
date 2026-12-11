import { NavLink } from 'react-router-dom';

const navItems = [
  { to: '/', label: 'Início', icon: '🏠' },
  { to: '/streak', label: 'Ofensiva', icon: '🔥' },
  { to: '/categories', label: 'Categorias', icon: '📚' },
  { to: '/bible', label: 'Bíblia', icon: '📖' },
  { to: '/extras', label: 'Extras', icon: '✨' },
  { to: '/profile', label: 'Perfil', icon: '👤' }
];

export default function BottomNav() {
  return (
    <nav aria-label="Navegação principal" style={{
      position: 'fixed',
      bottom: 0,
      left: 0,
      width: '100%',
      background: 'var(--card)',
      backdropFilter: 'blur(10px)',
      borderTop: '1px solid var(--border)',
      display: 'flex',
      justifyContent: 'space-around',
      padding: '8px 0 calc(12px + env(safe-area-inset-bottom, 0px))',
      zIndex: 100,
      boxShadow: '0 -4px 20px rgba(0,0,0,.04)'
    }}>
      {navItems.map(item => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.to === '/'}
          style={({ isActive }) => ({
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 2,
            padding: '6px 0', minHeight: 56,
            color: isActive ? 'var(--accent)' : 'var(--muted)',
            fontSize: 11,
            fontWeight: isActive ? 700 : 600,
            textDecoration: 'none',
            transition: 'all .2s ease'
          })}
        >
          <span style={{ fontSize: 20 }}>{item.icon}</span>
          {item.label}
        </NavLink>
      ))}
    </nav>
  );
}
