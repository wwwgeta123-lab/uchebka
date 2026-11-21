import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../api.js";
import {
  REGISTRATION_STATUS_LABELS,
  TOURNAMENT_STATUS_LABELS,
  formatDateTime,
  formatTournamentDate,
} from "./helpers.js";

const EMPTY_FORM = {
  slug: "",
  title: "",
  game: "",
  format: "",
  startsAt: "",
  prize: "",
  entryFee: "0",
  seats: "16",
  description: "",
  image: "/images/tournaments/cs2-cup.jpg",
  status: "announced",
  isActive: true,
  sort: "0",
};

function toForm(tournament) {
  return {
    slug: tournament.slug,
    title: tournament.title,
    game: tournament.game,
    format: tournament.format ?? "",
    startsAt: tournament.startsAt ?? "",
    prize: tournament.prize ?? "",
    entryFee: String(tournament.entryFee ?? 0),
    seats: String(tournament.seats),
    description: tournament.description ?? "",
    image: tournament.image ?? "",
    status: tournament.status,
    isActive: Boolean(tournament.isActive),
    sort: String(tournament.sort ?? 0),
  };
}

function fromForm(form) {
  return {
    slug: form.slug.trim().toLowerCase(),
    title: form.title.trim(),
    game: form.game.trim(),
    format: form.format.trim(),
    startsAt: form.startsAt,
    prize: form.prize.trim(),
    entryFee: Number(form.entryFee) || 0,
    seats: Number(form.seats),
    description: form.description.trim(),
    image: form.image.trim(),
    status: form.status,
    isActive: form.isActive,
    sort: Number(form.sort) || 0,
  };
}

export default function Tournaments() {
  const [state, setState] = useState({ loading: true, error: "", tournaments: [] });
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [feedback, setFeedback] = useState({ saving: false, errors: [], message: "" });
  const [registrations, setRegistrations] = useState({
    loading: false,
    error: "",
    items: [],
  });
  const [busyRegistration, setBusyRegistration] = useState(null);

  const load = useCallback(async () => {
    setState((current) => ({ ...current, loading: true, error: "" }));
    try {
      const tournaments = await api.admin.tournaments();
      setState({ loading: false, error: "", tournaments });
    } catch (error) {
      setState({ loading: false, error: error.message, tournaments: [] });
    }
  }, []);

  const loadRegistrations = useCallback(async (tournamentId) => {
    if (!tournamentId) {
      setRegistrations({ loading: false, error: "", items: [] });
      return;
    }
    setRegistrations((current) => ({ ...current, loading: true, error: "" }));
    try {
      const items = await api.admin.registrations(tournamentId);
      setRegistrations({ loading: false, error: "", items });
    } catch (error) {
      setRegistrations({ loading: false, error: error.message, items: [] });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    loadRegistrations(editingId);
  }, [editingId, loadRegistrations]);

  function startNew() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFeedback({ saving: false, errors: [], message: "" });
  }

  function startEdit(tournament) {
    setEditingId(tournament.id);
    setForm(toForm(tournament));
    setFeedback({ saving: false, errors: [], message: "" });
  }

  const update = (field) => (event) => {
    const value = event.target.type === "checkbox" ? event.target.checked : event.target.value;
    setForm((current) => ({ ...current, [field]: value }));
  };

  async function handleSubmit(event) {
    event.preventDefault();
    setFeedback({ saving: true, errors: [], message: "" });

    const payload = fromForm(form);
    try {
      const saved = editingId
        ? await api.admin.updateTournament(editingId, payload)
        : await api.admin.createTournament(payload);

      await load();
      setEditingId(saved.id);
      setForm(toForm(saved));
      setFeedback({ saving: false, errors: [], message: "Турнир сохранён" });
    } catch (error) {
      setFeedback({
        saving: false,
        errors: error.details.length ? error.details : [error.message],
        message: "",
      });
    }
  }

  async function handleDelete() {
    if (!editingId) return;
    if (!window.confirm("Удалить турнир вместе со всеми заявками?")) return;
    try {
      await api.admin.deleteTournament(editingId);
      await load();
      startNew();
    } catch (error) {
      setFeedback({ saving: false, errors: [error.message], message: "" });
    }
  }

  async function changeRegistrationStatus(id, status) {
    setBusyRegistration(id);
    try {
      const updated = await api.admin.setRegistrationStatus(id, status);
      setRegistrations((current) => ({
        ...current,
        items: current.items.map((item) => (item.id === id ? updated : item)),
      }));
    } catch (error) {
      setRegistrations((current) => ({ ...current, error: error.message }));
    } finally {
      setBusyRegistration(null);
    }
  }

  async function removeRegistration(id) {
    if (!window.confirm("Удалить заявку участника?")) return;
    setBusyRegistration(id);
    try {
      await api.admin.deleteRegistration(id);
      setRegistrations((current) => ({
        ...current,
        items: current.items.filter((item) => item.id !== id),
      }));
      await load();
    } catch (error) {
      setRegistrations((current) => ({ ...current, error: error.message }));
    } finally {
      setBusyRegistration(null);
    }
  }

  return (
    <>
      <div className="admin-head">
        <h1 className="admin-title">Турниры</h1>
        <p className="admin-subtitle">
          Анонсы, сетки и регистрация. Создайте турнир, откройте регистрацию и подтверждайте
          заявки участников после проверки состава.
        </p>
      </div>

      {state.error && <div className="admin-alert">{state.error}</div>}

      <div className="admin-split">
        <div className="admin-card">
          <div className="admin-card__head">
            <h2 className="admin-card__title">Список</h2>
            <button className="btn btn--ghost btn--sm" type="button" onClick={startNew}>
              + Новый
            </button>
          </div>
          <div className="admin-list">
            {state.loading && <p className="state-note">Загружаем…</p>}
            {!state.loading && state.tournaments.length === 0 && (
              <p className="state-note">Турниров пока нет.</p>
            )}
            {!state.loading &&
              state.tournaments.map((tournament) => (
                <button
                  key={tournament.id}
                  type="button"
                  className={[
                    "admin-list__item",
                    editingId === tournament.id ? "is-active" : "",
                    tournament.isActive ? "" : "is-inactive",
                  ]
                    .join(" ")
                    .trim()}
                  onClick={() => startEdit(tournament)}
                >
                  <span className="admin-list__name">
                    {tournament.title}
                    {!tournament.isActive && " · скрыт"}
                  </span>
                  <span className="admin-list__meta">
                    {tournament.game} · {formatTournamentDate(tournament.startsAt)} ·{" "}
                    {TOURNAMENT_STATUS_LABELS[tournament.status]}
                  </span>
                  <span className="admin-list__meta">
                    {tournament.seatsTaken} из {tournament.seats} заявок
                  </span>
                </button>
              ))}
          </div>
        </div>

        <div className="admin-card">
          <div className="admin-card__head">
            <h2 className="admin-card__title">
              {editingId ? `Редактирование: ${form.title || "турнир"}` : "Новый турнир"}
            </h2>
            {editingId && <span className="admin-muted">ID {editingId}</span>}
          </div>

          <form className="admin-form" onSubmit={handleSubmit} noValidate>
            <div className="form__row">
              <div className="field">
                <label htmlFor="tournament-title">Название</label>
                <input
                  className="input"
                  id="tournament-title"
                  value={form.title}
                  onChange={update("title")}
                  placeholder="NEXUS CS2 Cup"
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="tournament-slug">Слаг в адресе</label>
                <input
                  className="input"
                  id="tournament-slug"
                  value={form.slug}
                  onChange={update("slug")}
                  placeholder="nexus-cs2-cup"
                  required
                />
              </div>
            </div>

            <div className="form__row">
              <div className="field">
                <label htmlFor="tournament-game">Игра</label>
                <input
                  className="input"
                  id="tournament-game"
                  value={form.game}
                  onChange={update("game")}
                  placeholder="Counter-Strike 2"
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="tournament-format">Формат</label>
                <input
                  className="input"
                  id="tournament-format"
                  value={form.format}
                  onChange={update("format")}
                  placeholder="5×5, single elimination"
                />
              </div>
            </div>

            <div className="form__row">
              <div className="field">
                <label htmlFor="tournament-starts">Дата и время старта</label>
                <input
                  className="input"
                  id="tournament-starts"
                  type="datetime-local"
                  value={form.startsAt}
                  onChange={update("startsAt")}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="tournament-status">Статус</label>
                <select
                  className="select"
                  id="tournament-status"
                  value={form.status}
                  onChange={update("status")}
                >
                  {Object.entries(TOURNAMENT_STATUS_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form__row">
              <div className="field">
                <label htmlFor="tournament-prize">Призовой фонд</label>
                <input
                  className="input"
                  id="tournament-prize"
                  value={form.prize}
                  onChange={update("prize")}
                  placeholder="60 000 ₽"
                />
              </div>
              <div className="field">
                <label htmlFor="tournament-fee">Взнос, ₽</label>
                <input
                  className="input"
                  id="tournament-fee"
                  type="number"
                  min="0"
                  value={form.entryFee}
                  onChange={update("entryFee")}
                />
              </div>
            </div>

            <div className="form__row">
              <div className="field">
                <label htmlFor="tournament-seats">Мест / слотов</label>
                <input
                  className="input"
                  id="tournament-seats"
                  type="number"
                  min="2"
                  value={form.seats}
                  onChange={update("seats")}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="tournament-sort">Порядок вывода</label>
                <input
                  className="input"
                  id="tournament-sort"
                  type="number"
                  value={form.sort}
                  onChange={update("sort")}
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="tournament-image">Картинка</label>
              <input
                className="input"
                id="tournament-image"
                value={form.image}
                onChange={update("image")}
              />
              <p className="admin-form__hint">
                Путь к файлу в /images, например /images/tournaments/cs2-cup.jpg
              </p>
            </div>

            <div className="field">
              <label htmlFor="tournament-description">Описание</label>
              <textarea
                className="textarea"
                id="tournament-description"
                value={form.description}
                onChange={update("description")}
                placeholder="Регламент, призовой фонд и условия участия"
              />
            </div>

            <label className="admin-checkbox" htmlFor="tournament-active">
              <input
                id="tournament-active"
                type="checkbox"
                checked={form.isActive}
                onChange={update("isActive")}
              />
              Показывать турнир на сайте
            </label>

            {feedback.errors.length > 0 && (
              <ul className="form__errors">
                {feedback.errors.map((error) => (
                  <li key={error}>{error}</li>
                ))}
              </ul>
            )}

            {feedback.message && <p className="form__note is-visible">{feedback.message}</p>}

            <div className="admin-actions">
              <button className="btn btn--primary" type="submit" disabled={feedback.saving}>
                {feedback.saving ? "Сохраняем…" : editingId ? "Сохранить турнир" : "Создать турнир"}
              </button>
              {editingId && (
                <div className="admin-actions">
                  {form.slug && (
                    <Link
                      className="btn btn--ghost btn--sm"
                      to={`/tournaments/${form.slug}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      На сайте
                    </Link>
                  )}
                  <button className="btn btn--ghost" type="button" onClick={startNew}>
                    Отменить
                  </button>
                  <button className="btn btn--ghost btn--danger" type="button" onClick={handleDelete}>
                    Удалить
                  </button>
                </div>
              )}
            </div>
          </form>
        </div>
      </div>

      {editingId && (
        <section className="admin-card">
          <div className="admin-card__head">
            <h2 className="admin-card__title">Заявки на турнир</h2>
            <span className="admin-muted">
              {registrations.items.filter((item) => item.status !== "cancelled").length} активных
              из {registrations.items.length}
            </span>
          </div>

          {registrations.error && <div className="admin-alert">{registrations.error}</div>}

          {registrations.loading ? (
            <p className="state-note">Загружаем заявки…</p>
          ) : registrations.items.length === 0 ? (
            <p className="state-note">Заявок пока нет. Откройте регистрацию на сайте.</p>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>№</th>
                    <th>Команда / игрок</th>
                    <th>Контакт</th>
                    <th>Аккаунт</th>
                    <th>Создана</th>
                    <th>Статус</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {registrations.items.map((item) => (
                    <tr key={item.id}>
                      <td className="admin-muted">#{item.id}</td>
                      <td>
                        <strong>{item.teamName}</strong>
                        <span className="admin-muted">{item.nickname}</span>
                      </td>
                      <td>{item.contact}</td>
                      <td>
                        {item.userNickname ? (
                          <>
                            <strong>{item.userNickname}</strong>
                            <span className="admin-muted">{item.userEmail}</span>
                          </>
                        ) : (
                          <span className="admin-muted">Без аккаунта</span>
                        )}
                      </td>
                      <td className="admin-muted">{formatDateTime(item.createdAt)}</td>
                      <td>
                        <select
                          className={`select admin-status-select status-select--${item.status}`}
                          value={item.status}
                          onChange={(event) =>
                            changeRegistrationStatus(item.id, event.target.value)
                          }
                          disabled={busyRegistration === item.id}
                          aria-label={`Статус заявки ${item.id}`}
                        >
                          {Object.entries(REGISTRATION_STATUS_LABELS).map(([value, label]) => (
                            <option key={value} value={value}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <button
                          className="admin-icon-btn"
                          type="button"
                          onClick={() => removeRegistration(item.id)}
                          disabled={busyRegistration === item.id}
                          aria-label={`Удалить заявку ${item.id}`}
                          title="Удалить заявку"
                        >
                          ✕
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </>
  );
}
