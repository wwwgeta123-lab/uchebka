import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth.jsx";
import { api } from "../api.js";
import { REGISTRATION_STATUS_LABELS } from "../utils/format.js";

export default function TournamentRegisterForm({ tournament, onRegistered }) {
  const { user, isAuthenticated } = useAuth();
  const [values, setValues] = useState({
    teamName: "",
    nickname: user?.nickname ?? "",
    contact: user?.email ?? "",
  });
  const [status, setStatus] = useState({ state: "idle", errors: [], message: "" });

  useEffect(() => {
    setValues((current) => ({
      ...current,
      nickname: current.nickname || user?.nickname || "",
      contact: current.contact || user?.email || "",
    }));
  }, [user]);

  const update = (field) => (event) =>
    setValues((current) => ({ ...current, [field]: event.target.value }));

  async function handleSubmit(event) {
    event.preventDefault();
    setStatus({ state: "loading", errors: [], message: "" });
    try {
      const data = await api.registerTournament(tournament.id, values);
      setStatus({ state: "success", errors: [], message: data.message });
      setValues({ teamName: "", nickname: user?.nickname ?? "", contact: user?.email ?? "" });
      onRegistered?.(data.registration);
    } catch (error) {
      setStatus({
        state: "error",
        errors: error.details.length ? error.details : [error.message],
        message: "",
      });
    }
  }

  if (tournament.myRegistration) {
    return (
      <div className="tournament-registered">
        <p className="tournament-registered__label">Вы зарегистрированы</p>
        <p className="tournament-registered__team">{tournament.myRegistration.teamName}</p>
        <p className="tournament-registered__meta">
          Игрок: {tournament.myRegistration.nickname} ·{" "}
          {REGISTRATION_STATUS_LABELS[tournament.myRegistration.status] ?? tournament.myRegistration.status}
        </p>
        <p className="tournament-registered__note">
          Администратор свяжется по указанному контакту и подтвердит участие.
        </p>
        <Link className="btn btn--ghost btn--sm" to="/account">
          Личный кабинет
        </Link>
      </div>
    );
  }

  if (status.state === "success") {
    return (
      <div className="tournament-registered">
        <p className="tournament-registered__label">Заявка отправлена</p>
        <p>{status.message}</p>
        <div className="form-success__actions">
          {isAuthenticated ? (
            <Link className="btn btn--primary btn--sm" to="/account">
              В личный кабинет
            </Link>
          ) : (
            <Link className="btn btn--primary btn--sm" to="/register">
              Создать аккаунт
            </Link>
          )}
        </div>
      </div>
    );
  }

  return (
    <form className="form tournament-form" onSubmit={handleSubmit} noValidate>
      <div className="field">
        <label htmlFor="tournament-team">Команда или ник</label>
        <input
          className="input"
          id="tournament-team"
          value={values.teamName}
          onChange={update("teamName")}
          placeholder="Например, Nexus Academy"
          required
        />
      </div>
      <div className="form__row">
        <div className="field">
          <label htmlFor="tournament-nick">Игровой ник</label>
          <input
            className="input"
            id="tournament-nick"
            value={values.nickname}
            onChange={update("nickname")}
            placeholder="Ваш ник в игре"
            required
          />
        </div>
        <div className="field">
          <label htmlFor="tournament-contact">Телефон или почта</label>
          <input
            className="input"
            id="tournament-contact"
            value={values.contact}
            onChange={update("contact")}
            placeholder="Для подтверждения участия"
            required
          />
        </div>
      </div>

      {status.state === "error" && (
        <ul className="form__errors">
          {status.errors.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      )}

      <button
        className="btn btn--primary btn--block"
        type="submit"
        disabled={status.state === "loading" || tournament.seatsLeft <= 0}
      >
        {tournament.seatsLeft <= 0
          ? "Мест нет"
          : status.state === "loading"
            ? "Отправляем…"
            : "Зарегистрироваться"}
      </button>
      <p className="form__hint">
        {tournament.entryFee > 0
          ? `Взнос ${tournament.entryFee} ₽ оплачивается на стойке перед стартом.`
          : "Участие бесплатное, но регистрация обязательна."}
      </p>
    </form>
  );
}
