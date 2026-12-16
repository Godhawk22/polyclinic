import { NavLink, Outlet } from 'react-router-dom';

const links = [
  { to: '/', label: '📊 Главная' },
  { to: '/patients', label: '🧑 Пациенты' },
  { to: '/doctors', label: '🩺 Врачи' },
  { to: '/visits', label: '📅 Приёмы' },
  { to: '/services', label: '💳 Услуги' },
  { to: '/discounts', label: '🏷 Скидки' },
  { to: '/reports', label: '📈 Отчёты' },
];

export default function Layout() {
  return (
    <div className="app">
      <header className="topbar">
        <div className="logo">🏥 Поликлиника+</div>
        <nav className="nav">
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.to === '/'}
              className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}>
              {l.label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="content">
        <Outlet />
      </main>
      <footer className="footer">
        Web-приложение частной поликлиники · ReactJS + ExpressJS + MySQL · REST API
      </footer>
    </div>
  );
}
