import { NavLink } from 'react-router-dom';
import Icon from '../UI/Icon';

// 5 itens principais (lei 3 — Hick): a Ofensiva saiu da barra e continua
// acessível pelo contador de ofensiva e pela ação rápida da Home (/streak).
const navItems = [
  { to: '/', label: 'Início', icon: 'home' },
  { to: '/categories', label: 'Categorias', icon: 'layers' },
  { to: '/bible', label: 'Bíblia', icon: 'book' },
  { to: '/extras', label: 'Extras', icon: 'sparkles' },
  { to: '/profile', label: 'Perfil', icon: 'user' }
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
      padding: '8px 4px calc(12px + env(safe-area-inset-bottom, 0px))',
      zIndex: 100,
      boxShadow: '0 -4px 20px rgba(0,0,0,.04)'
    }}>
      {navItems.map(item => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.to === '/'}
          aria-label={item.label}
          style={({ isActive }) => ({
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 3,
            padding: '6px 0', minHeight: 56,
            color: isActive ? 'var(--accent)' : 'var(--muted)',
            fontSize: 11,
            fontWeight: isActive ? 700 : 600,
            textDecoration: 'none',
            transition: 'color .2s ease'
          })}
        >
          {({ isActive }) => (
            <>
              <span style={{
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                width: 46, height: 28, borderRadius: 999,
                background: isActive ? 'var(--accent-soft)' : 'transparent',
                transition: 'background .2s ease'
              }}>
                <Icon name={item.icon} size={21} strokeWidth={isActive ? 2.2 : 1.9} />
              </span>
              {item.label}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
