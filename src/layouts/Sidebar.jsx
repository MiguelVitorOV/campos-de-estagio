import { NavLink, Link, useNavigate } from 'react-router';
import logo from '../assets/images/logo-faminas-white.png';
import Button from '../components/ui/Button.jsx';
import { navigation, routes } from '../constants/routes.js';
import { useAuth } from '../hooks/useAuth.js';

export default function Sidebar({ onNavigate }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    onNavigate?.();
    navigate(routes.login);
  }

  return (
    <aside className="sidebar" id="main-menu">
      <Link to={routes.painel} className="sidebar__brand" onClick={onNavigate}>
        <img src={logo} alt="FAMINAS" />
        <span>Campos de Estágio</span>
      </Link>
      <nav aria-label="Navegação principal">
        {navigation.map((group) => (
          <div className="sidebar__group" key={group.title}>
            <p>{group.title}</p>
            {group.items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `sidebar__link${isActive ? ' is-active' : ''}`
                }
                onClick={onNavigate}
              >
                {item.label}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>
      <div className="sidebar__footer">
        <div>
          <strong>{user?.nome ?? 'Usuário'}</strong>
          <span>{user?.papel ?? 'Sem perfil'}</span>
        </div>
        <Button variant="secondary" onClick={handleLogout}>
          Sair
        </Button>
      </div>
    </aside>
  );
}
