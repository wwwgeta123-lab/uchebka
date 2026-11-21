import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth.jsx";

export default function Login() {
  const { login, isAuthenticated, status } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from ?? "/account";
  const [values, setValues] = useState({ login: "", password: "" });
  const [state, setState] = useState({ loading: false, error: "" });

  useEffect(() => {
    if (status === "ready" && isAuthenticated) navigate(from, { replace: true });
  }, [status, isAuthenticated, from, navigate]);

  async function handleSubmit(event) {
    event.preventDefault();
    setState({ loading: true, error: "" });
    try {
      await login(values.login.trim(), values.password);
      navigate(from, { replace: true });
    } catch (error) {
      setState({ loading: false, error: error.message });
    }
  }

  return (
    <section className="auth-page">
      <div className="container auth-page__inner">
        <div className="auth-visual">
          <img src="/images/hero.jpg" alt="Игровой зал NEXUS" />
          <div className="auth-visual__body">
            <p className="eyebrow">Личный кабинет</p>
            <h1 className="auth-visual__title">Брони, бонусы и турниры в одном месте</h1>
            <p className="auth-visual__text">
              Войдите, чтобы видеть свои брони, копить бонусы за игру и регистрироваться на
              турниры в один клик.
            </p>
            <ul className="auth-visual__list">
              <li>5% бонусами с каждой подтверждённой брони</li>
              <li>История визитов и ближайшие брони</li>
              <li>Уровни Bronze, Silver и Gold</li>
            </ul>
          </div>
        </div>

        <div className="auth-card">
          <Link className="logo" to="/" aria-label="NEXUS — на главную">
            <span className="logo__mark" aria-hidden="true">
              N
            </span>
            <span className="logo__text">
              NEXUS
              <span className="logo__sub">аккаунт гостя</span>
            </span>
          </Link>

          <h2 className="auth-card__title">Вход</h2>
          <p className="auth-card__text">
            Используйте почту или телефон, указанные при регистрации.
          </p>

          <form className="form" onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="login-email">Почта или телефон</label>
              <input
                className="input"
                id="login-email"
                autoComplete="username"
                value={values.login}
                onChange={(event) =>
                  setValues((current) => ({ ...current, login: event.target.value }))
                }
                placeholder="player@nexus.ru"
                required
              />
            </div>
            <div className="field">
              <label htmlFor="login-password">Пароль</label>
              <input
                className="input"
                id="login-password"
                type="password"
                autoComplete="current-password"
                value={values.password}
                onChange={(event) =>
                  setValues((current) => ({ ...current, password: event.target.value }))
                }
                placeholder="••••••"
                required
              />
            </div>

            {state.error && (
              <ul className="form__errors">
                <li>{state.error}</li>
              </ul>
            )}

            <button className="btn btn--primary btn--block" type="submit" disabled={state.loading}>
              {state.loading ? "Проверяем…" : "Войти"}
            </button>
          </form>

          <p className="auth-card__switch">
            Нет аккаунта? <Link to="/register">Зарегистрироваться</Link>
          </p>

          <div className="auth-card__demo">
            <p>Демо-доступ для проверки:</p>
            <code>player@nexus.ru</code> / <code>player123</code>
          </div>

          <div className="auth-card__links">
            <Link to="/">← На сайт</Link>
            <Link to="/admin/login">Вход для администратора</Link>
          </div>
        </div>
      </div>
    </section>
  );
}
