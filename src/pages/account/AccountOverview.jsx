import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../api.js";
import { useAuth } from "../../auth.jsx";
import {
  BOOKING_STATUS_LABELS,
  formatDateTime,
  formatMoney,
  formatVisit,
} from "../../utils/format.js";

export default function AccountOverview() {
  const { user, updateUser } = useAuth();
  const [state, setState] = useState({ loading: true, error: "", stats: null, bonus: null });

  useEffect(() => {
    let active = true;
    Promise.all([api.account.overview(), api.account.bonus()])
      .then(([overview, bonus]) => {
        if (!active) return;
        updateUser(overview.user);
        setState({ loading: false, error: "", stats: overview.stats, bonus });
      })
      .catch((error) => {
        if (active) setState({ loading: false, error: error.message, stats: null, bonus: null });
      });
    return () => {
      active = false;
    };
  }, [updateUser]);

  if (state.loading) return <p className="state-note">Загружаем кабинет…</p>;
  if (state.error) return <div className="admin-alert">{state.error}</div>;

  const { stats, bonus } = state;
  const next = stats.nextBooking;

  return (
    <>
      <div className="account-head">
        <p className="eyebrow">Личный кабинет</p>
        <h1 className="account-title">Привет, {user.nickname}</h1>
        <p className="account-subtitle">
          Здесь ваши брони, бонусы и уровень. Чем больше играете — тем выгоднее следующий час.
        </p>
      </div>

      <div className="account-stats">
        <article className="account-stat account-stat--accent">
          <p className="account-stat__value">{user.bonusPoints}</p>
          <p className="account-stat__label">Бонусов на счету</p>
        </article>
        <article className="account-stat">
          <p className="account-stat__value">{stats.confirmed + stats.completed}</p>
          <p className="account-stat__label">Подтверждённых визитов</p>
        </article>
        <article className="account-stat">
          <p className="account-stat__value">{stats.total}</p>
          <p className="account-stat__label">Всего броней</p>
        </article>
        <article className="account-stat">
          <p className="account-stat__value">{formatMoney(bonus.totalSpent)}</p>
          <p className="account-stat__label">Потрачено в клубе</p>
        </article>
      </div>

      <div className="account-columns">
        <section className="account-panel">
          <div className="account-panel__head">
            <h2 className="account-panel__title">Ближайшая бронь</h2>
            <Link className="admin-link" to="/account/bookings">
              Все брони →
            </Link>
          </div>

          {next ? (
            <div className="next-booking">
              <div className="next-booking__top">
                <div>
                  <p className="next-booking__hall">{next.hallName}</p>
                  <p className="next-booking__date">
                    {formatVisit(next.visitDate, next.visitTime)} · {next.duration} ч
                  </p>
                </div>
                <span className={`status-pill status-pill--${next.status}`}>
                  {BOOKING_STATUS_LABELS[next.status]}
                </span>
              </div>
              <div className="next-booking__meta">
                <span>Гостей: {next.guests}</span>
                <span>Сумма: {formatMoney(next.totalPrice)}</span>
                <span>Бронь №{next.id}</span>
              </div>
              {next.comment && <p className="next-booking__comment">{next.comment}</p>}
              <div className="next-booking__actions">
                <Link className="btn btn--ghost btn--sm" to="/account/bookings">
                  Управлять бронью
                </Link>
                <Link className="btn btn--primary btn--sm" to="/booking">
                  Новая бронь
                </Link>
              </div>
            </div>
          ) : (
            <div className="account-empty">
              <p>Ближайших броней нет. Самое время выбрать зал и время.</p>
              <Link className="btn btn--primary btn--sm" to="/booking">
                Забронировать
              </Link>
            </div>
          )}
        </section>

        <section className="account-panel">
          <div className="account-panel__head">
            <h2 className="account-panel__title">Уровень {bonus.levelLabel}</h2>
            <span className={`level-badge level-badge--${bonus.level}`}>{bonus.levelLabel}</span>
          </div>
          <div className="level-progress">
            <div className="level-progress__bar">
              <span style={{ width: `${bonus.progress}%` }} />
            </div>
            <p className="level-progress__text">
              {bonus.nextLevel
                ? `До следующего уровня осталось ${formatMoney(bonus.toNextLevel)}`
                : "Максимальный уровень — скидка 10% на все залы"}
            </p>
          </div>
          <ul className="level-perks">
            <li>5% бонусами с каждой подтверждённой брони</li>
            <li>Silver — приоритетная регистрация на турниры</li>
            <li>Gold — скидка 10% и бесплатный кофе на сеансе</li>
          </ul>
          <Link className="link-more" to="/account/bonus">
            История бонусов
          </Link>
        </section>
      </div>

      <section className="account-panel">
        <div className="account-panel__head">
          <h2 className="account-panel__title">Последние бонусы</h2>
          <Link className="admin-link" to="/account/bonus">
            Все операции →
          </Link>
        </div>
        {bonus.transactions.length === 0 ? (
          <p className="state-note">
            Пока пусто. Бонусы появятся после подтверждения первой брони.
          </p>
        ) : (
          <ul className="bonus-list">
            {bonus.transactions.slice(0, 4).map((item) => (
              <li key={item.id}>
                <div>
                  <p className="bonus-list__reason">{item.reason}</p>
                  <p className="bonus-list__date">{formatDateTime(item.createdAt)}</p>
                </div>
                <span className={item.amount >= 0 ? "bonus-list__plus" : "bonus-list__minus"}>
                  {item.amount >= 0 ? "+" : ""}
                  {item.amount}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
