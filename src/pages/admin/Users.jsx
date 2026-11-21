import { useCallback, useEffect, useState } from "react";
import { api } from "../../api.js";
import { formatDateTime } from "./helpers.js";

export default function Users() {
  const [state, setState] = useState({ loading: true, error: "", users: [] });
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [selected, setSelected] = useState(null);
  const [bonus, setBonus] = useState({ delta: "", reason: "" });
  const [feedback, setFeedback] = useState("");

  const load = useCallback(async (term = "") => {
    setState((current) => ({ ...current, loading: true, error: "" }));
    try {
      const users = await api.admin.users(term);
      setState({ loading: false, error: "", users });
    } catch (error) {
      setState({ loading: false, error: error.message, users: [] });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function toggleBlock(user) {
    setBusyId(user.id);
    setFeedback("");
    try {
      const updated = await api.admin.updateUser(user.id, { isBlocked: !user.isBlocked });
      setState((current) => ({
        ...current,
        users: current.users.map((item) => (item.id === user.id ? { ...item, ...updated } : item)),
      }));
    } catch (error) {
      setState((current) => ({ ...current, error: error.message }));
    } finally {
      setBusyId(null);
    }
  }

  async function applyBonus(event) {
    event.preventDefault();
    if (!selected) return;
    const delta = Number(bonus.delta);
    if (!Number.isFinite(delta) || delta === 0) {
      setFeedback("Укажите число бонусов, например 100 или -50");
      return;
    }
    setBusyId(selected.id);
    setFeedback("");
    try {
      const updated = await api.admin.updateUser(selected.id, {
        bonusDelta: delta,
        bonusReason: bonus.reason || "Корректировка администратором",
      });
      setState((current) => ({
        ...current,
        users: current.users.map((item) =>
          item.id === selected.id ? { ...item, ...updated } : item
        ),
      }));
      setSelected({ ...selected, ...updated });
      setBonus({ delta: "", reason: "" });
      setFeedback("Баланс бонусов обновлён");
    } catch (error) {
      setFeedback(error.message);
    } finally {
      setBusyId(null);
    }
  }

  async function remove(user) {
    if (!window.confirm(`Удалить аккаунт ${user.nickname}? Брони останутся в архиве.`)) return;
    setBusyId(user.id);
    try {
      await api.admin.deleteUser(user.id);
      setState((current) => ({
        ...current,
        users: current.users.filter((item) => item.id !== user.id),
      }));
      if (selected?.id === user.id) setSelected(null);
    } catch (error) {
      setState((current) => ({ ...current, error: error.message }));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <div className="admin-head">
        <h1 className="admin-title">Пользователи</h1>
        <p className="admin-subtitle">
          Аккаунты гостей: контакты, бонусы, история броней и блокировка. Здесь же можно
          начислить или списать бонусы вручную.
        </p>
      </div>

      <div className="admin-toolbar">
        <form
          className="admin-search"
          onSubmit={(event) => {
            event.preventDefault();
            load(search);
          }}
        >
          <input
            className="input"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Поиск по нику, почте или телефону"
          />
          <button className="btn btn--ghost btn--sm" type="submit">
            Найти
          </button>
        </form>
        <button className="btn btn--ghost btn--sm" type="button" onClick={() => load(search)}>
          Обновить
        </button>
      </div>

      {state.error && <div className="admin-alert">{state.error}</div>}

      <section className="admin-card">
        <div className="admin-card__head">
          <h2 className="admin-card__title">Аккаунты</h2>
          <span className="admin-muted">Всего: {state.users.length}</span>
        </div>

        {state.loading ? (
          <p className="state-note">Загружаем пользователей…</p>
        ) : state.users.length === 0 ? (
          <p className="state-note">Пользователи не найдены.</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Гость</th>
                  <th>Контакты</th>
                  <th>Уровень</th>
                  <th>Бонусы</th>
                  <th>Брони</th>
                  <th>Регистрация</th>
                  <th>Статус</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {state.users.map((user) => (
                  <tr key={user.id}>
                    <td>
                      <strong>{user.nickname}</strong>
                      <span className="admin-muted">ID {user.id}</span>
                    </td>
                    <td>
                      <span>{user.email}</span>
                      <span className="admin-muted">{user.phone}</span>
                    </td>
                    <td>
                      <span className={`level-badge level-badge--${user.level}`}>
                        {user.label}
                      </span>
                      <span className="admin-muted">{user.totalSpent.toLocaleString("ru-RU")} ₽</span>
                    </td>
                    <td>{user.bonusPoints}</td>
                    <td>
                      {user.bookingsCount}
                      <span className="admin-muted">{user.visitsCount} визитов</span>
                    </td>
                    <td className="admin-muted">{formatDateTime(user.createdAt)}</td>
                    <td>
                      <span className={`status-pill ${user.isBlocked ? "status-pill--cancelled" : "status-pill--confirmed"}`}>
                        {user.isBlocked ? "Заблокирован" : "Активен"}
                      </span>
                    </td>
                    <td>
                      <div className="admin-row-actions">
                        <button
                          className="btn btn--ghost btn--sm"
                          type="button"
                          onClick={() => {
                            setSelected(user);
                            setFeedback("");
                          }}
                        >
                          Бонусы
                        </button>
                        <button
                          className="btn btn--ghost btn--sm"
                          type="button"
                          onClick={() => toggleBlock(user)}
                          disabled={busyId === user.id}
                        >
                          {user.isBlocked ? "Разблокировать" : "Блокировать"}
                        </button>
                        <button
                          className="admin-icon-btn"
                          type="button"
                          onClick={() => remove(user)}
                          disabled={busyId === user.id}
                          aria-label={`Удалить пользователя ${user.nickname}`}
                          title="Удалить"
                        >
                          ✕
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {selected && (
        <section className="admin-card admin-bonus-panel">
          <div className="admin-card__head">
            <h2 className="admin-card__title">
              Бонусы: {selected.nickname}
            </h2>
            <button className="admin-link" type="button" onClick={() => setSelected(null)}>
              Закрыть ✕
            </button>
          </div>
          <div className="admin-bonus-panel__body">
            <p className="admin-muted">
              Текущий баланс: <strong>{selected.bonusPoints}</strong> бонусов. Уровень:{" "}
              {selected.label}. Положительное число начислит бонусы, отрицательное — спишет.
            </p>
            <form className="admin-bonus-form" onSubmit={applyBonus}>
              <div className="field">
                <label htmlFor="bonus-delta">Изменение</label>
                <input
                  className="input"
                  id="bonus-delta"
                  type="number"
                  value={bonus.delta}
                  onChange={(event) =>
                    setBonus((current) => ({ ...current, delta: event.target.value }))
                  }
                  placeholder="100"
                />
              </div>
              <div className="field">
                <label htmlFor="bonus-reason">Причина</label>
                <input
                  className="input"
                  id="bonus-reason"
                  value={bonus.reason}
                  onChange={(event) =>
                    setBonus((current) => ({ ...current, reason: event.target.value }))
                  }
                  placeholder="Компенсация или акция"
                />
              </div>
              <button className="btn btn--primary" type="submit" disabled={busyId === selected.id}>
                {busyId === selected.id ? "Сохраняем…" : "Применить"}
              </button>
            </form>
            {feedback && <p className="form__note is-visible">{feedback}</p>}
          </div>
        </section>
      )}
    </>
  );
}
