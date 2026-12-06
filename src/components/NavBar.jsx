import { NavLink } from 'react-router-dom';

const LINKS = [
  ['/', 'Dashboard'],
  ['/transactions', 'Transactions'],
  ['/budgets', 'Budgets'],
  ['/recurring', 'Recurring'],
  ['/funds', 'Funds'],
  ['/members', 'Members'],
  ['/settings', 'Settings'],
];

export default function NavBar() {
  return (
    <aside className="sidebar">
      <NavLink to="/" className="brand">
        <span className="brand-mark" aria-hidden="true">
          <svg viewBox="0 0 32 32" width="32" height="32">
            <rect width="32" height="32" rx="8" fill="#0f6e56" />
            <path d="M6 14.5 16 6l10 8.5V26a1 1 0 0 1-1 1h-6v-7h-6v7H7a1 1 0 0 1-1-1V14.5z" fill="#fffdf8" />
          </svg>
        </span>
        <span className="brand-text">
          <strong>Household</strong>
          <span>Budget</span>
        </span>
      </NavLink>
      <nav className="nav" aria-label="Primary">
        {LINKS.map(([to, label]) => (
          <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
            {label}
          </NavLink>
        ))}
      </nav>
      <p className="sidebar-note">Saved in this browser</p>
    </aside>
  );
}
