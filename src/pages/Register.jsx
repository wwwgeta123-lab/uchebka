import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../auth.jsx";

const EMPTY = { nickname: "", email: "", phone: "", password: "", confirm: "" };

export default function Register() {
  const { register, isAuthenticated, status } = useAuth();
  const navigate = useNavigate();
  const [values, setValues] = useState(EMPTY);
  const [state, setState] = useState({ loading: false, errors: [] });

  useEffect(() => {
    if (status === "ready" && isAuthenticated) navigate("/account", { replace: true });
  }, [status, isAuthenticated, navigate]);

  const update = (field) => (event) =>
    setValues((current) => ({ ...current, [field]: event.target.value }));

  async function handleSubmit(event) {
    event.preventDefault();
    if (values.password !== values.confirm) {
      setState({ loading: false, errors: ["Пароли не совпадают"] });
      return;
    }
    setState({ loading: true, errors: [] });
    try {
      await register({
        nickname: values.nickname.trim(),
        email: values.email.trim(),
        phone: values.phone.trim(),
        password: values.password,
      });
      navigate("/account", { replace: true });
    } catch (error) {
      setState({
        loading: false,
        errors: error.details.length ? error.details : [error.message],
      });
    }
  }

  return (
    <section className="auth-page">
      <div className="container auth-page__inner">
        <div className="auth-visual">
          <img src="/images/halls/vip.jpg" alt="VIP-зал NEXUS" />
          <div className="auth-visual__body">
            <p className="eyebrow">Аккаунт гостя</p>
            <h1 className="auth-visual__title">Станьте частью клуба</h1>
            <p className="auth-visual__text">
              Регистрация занимает полминуты. Аккаунт нужен для броней, бонусов, истории
              визитов и заявок на турниры.
            </p>
            <ul className="auth-visual__list">
              <li>Бонусы за каждую подтверждённую бронь</li>
              <li>Скидки уровня Silver и Gold</li>
              <li>Приоритетная регистрация на турниры</li>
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
              <span className="logo__sub">новый аккаунт</span>
            </span>
          </Link>

          <h2 className="auth-card__title">Регистрация</h2>
          <p className="auth-card__text">
            Укажите реальные контакты: по ним администратор подтвердит бронь или участие в
            турнире.
          </p>

          <form className="form" onSubmit={handleSubmit} noValidate>
            <div className="field">
              <label htmlFor="register-nickname">Никнейм</label>
              <input
                className="input"
                id="register-nickname"
                value={values.nickname}
                onChange={update("nickname")}
                placeholder="Как вас называть"
                required
              />
            </div>

            <div className="form__row">
              <div className="field">
                <label htmlFor="register-email">Почта</label>
                <input
                  className="input"
                  id="register-email"
                  type="email"
                  autoComplete="email"
                  value={values.email}
                  onChange={update("email")}
                  placeholder="you@example.com"
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="register-phone">Телефон</label>
                <input
                  className="input"
                  id="register-phone"
                  type="tel"
                  autoComplete="tel"
                  value={values.phone}
                  onChange={update("phone")}
                  placeholder="+7 (___) ___-__-__"
                  required
                />
              </div>
            </div>

            <div className="form__row">
              <div className="field">
                <label htmlFor="register-password">Пароль</label>
                <input
                  className="input"
                  id="register-password"
                  type="password"
                  autoComplete="new-password"
                  value={values.password}
                  onChange={update("password")}
                  placeholder="Не меньше 6 символов"
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="register-confirm">Повторите пароль</label>
                <input
                  className="input"
                  id="register-confirm"
                  type="password"
                  autoComplete="new-password"
                  value={values.confirm}
                  onChange={update("confirm")}
                  placeholder="Ещё раз"
                  required
                />
              </div>
            </div>

            {state.errors.length > 0 && (
              <ul className="form__errors">
                {state.errors.map((error) => (
                  <li key={error}>{error}</li>
                ))}
              </ul>
            )}

            <button className="btn btn--primary btn--block" type="submit" disabled={state.loading}>
              {state.loading ? "Создаём аккаунт…" : "Зарегистрироваться"}
            </button>
          </form>

          <p className="auth-card__switch">
            Уже есть аккаунт? <Link to="/login">Войти</Link>
          </p>

          <p className="auth-card__legal">
            Регистрируясь, вы соглашаетесь на обработку контактных данных для бронирования и
            связи по заявкам.
          </p>

          <div className="auth-card__links">
            <Link to="/">← На сайт</Link>
          </div>
        </div>
      </div>
    </section>
  );
}
