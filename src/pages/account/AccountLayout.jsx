import { useEffect } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../auth.jsx";

const LINKS = [
  { to: "/account", label: "Обзор", end: true },
  { to: "/account/bookings", label: "Мои брони" },
  { to: "/account/bonus", label: "Бонусы и уровень" },
  { to: "/account/profile", label: "Профиль" },
];

export default function AccountLayout() {
  const { user, status, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (status === "ready" && !user) {
      navigate("/login", { replace: true, state: { from: location.pathname } });
    }
  }, [status, user, navigate, location.pathname]);

  if (status === "loading" || !user) {
    return <div className="admin-loading">Проверяем аккаунт…</div>;
  }

  async function handleLogout() {
    await logout();
    navigate("/", { replace: true });
  }

  return (
    <section className="account">
      <div className="container">
        <div className="account-layout">
          <aside className="account-side">
            <div className="account-card">
              <span className="account-avatar" aria-hidden="true">
                {user.nickname.slice(0, 1).toUpperCase()}
              </span>
              <div>
                <p className="account-card__name">{user.nickname}</p>
                <p className="account-card__email">{user.email}</p>
              </div>
              <span className={`level-badge level-badge--${user.level}`}>{user.label}</span>
              <div className="account-card__bonus">
                <span>Бонусы</span>
                <strong>{user.bonusPoints}</strong>
              </div>
            </div>

            <nav className="account-nav" aria-label="Разделы личного кабинета">
              {LINKS.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.end}
                  className="account-nav__link"
                >
                  {link.label}
                </NavLink>
              ))}
            </nav>

            <Link className="btn btn--primary btn--block" to="/booking">
              Забронировать место
            </Link>
            <button
              className="btn btn--ghost btn--block"
              type="button"
              onClick={handleLogout}
            >
              Выйти
            </button>
          </aside>

          <div className="account-main">
            <Outlet context={{ user }} />
          </div>
        </div>
      </div>
    </section>
  );
}
