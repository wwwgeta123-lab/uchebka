import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../api.js";
import {
  BOOKING_STATUS_LABELS,
  formatDateTime,
  formatMoney,
  formatVisit,
} from "../../utils/format.js";

const FILTERS = [
  { value: "", label: "Все" },
  { value: "new", label: "Новые" },
  { value: "confirmed", label: "Подтверждённые" },
  { value: "completed", label: "Завершённые" },
  { value: "cancelled", label: "Отменённые" },
];

export default function AccountBookings() {
  const [state, setState] = useState({ loading: true, error: "", bookings: [] });
  const [filter, setFilter] = useState("");
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setState((current) => ({ ...current, loading: true, error: "" }));
    try {
      const bookings = await api.account.bookings();
      setState({ loading: false, error: "", bookings });
    } catch (error) {
      setState({ loading: false, error: error.message, bookings: [] });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const visible = useMemo(
    () => (filter ? state.bookings.filter((item) => item.status === filter) : state.bookings),
    [filter, state.bookings]
  );

  async function cancel(id) {
    if (!window.confirm("Отменить бронь? Место освободится для других гостей.")) return;
    setBusyId(id);
    try {
      const updated = await api.account.cancelBooking(id);
      setState((current) => ({
        ...current,
        bookings: current.bookings.map((item) => (item.id === id ? updated : item)),
      }));
    } catch (error) {
      setState((current) => ({ ...current, error: error.message }));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <div className="account-head">
        <p className="eyebrow">Личный кабинет</p>
        <h1 className="account-title">Мои брони</h1>
        <p className="account-subtitle">
          Здесь все заявки, включая гостевые визиты и брони, созданные в аккаунте.
        </p>
      </div>

      <div className="account-toolbar">
        <div className="admin-filters">
          {FILTERS.map((item) => (
            <button
              key={item.value}
              type="button"
              className={`admin-filter${filter === item.value ? " is-active" : ""}`}
              onClick={() => setFilter(item.value)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <button className="btn btn--ghost btn--sm" type="button" onClick={load}>
          Обновить
        </button>
      </div>

      {state.error && <div className="admin-alert">{state.error}</div>}

      {state.loading ? (
        <p className="state-note">Загружаем брони…</p>
      ) : visible.length === 0 ? (
        <div className="account-empty account-empty--panel">
          <p>В этом разделе пока нет броней.</p>
          <Link className="btn btn--primary btn--sm" to="/booking">
            Забронировать место
          </Link>
        </div>
      ) : (
        <div className="booking-list">
          {visible.map((booking) => {
            const canCancel = ["new", "confirmed"].includes(booking.status);
            return (
              <article className="booking-item" key={booking.id}>
                <div className="booking-item__head">
                  <div>
                    <p className="booking-item__hall">
                      {booking.hallName}
                      <span className="booking-item__id">№{booking.id}</span>
                    </p>
                    <p className="booking-item__date">
                      {formatVisit(booking.visitDate, booking.visitTime)} · {booking.duration} ч
                    </p>
                  </div>
                  <span className={`status-pill status-pill--${booking.status}`}>
                    {BOOKING_STATUS_LABELS[booking.status]}
                  </span>
                </div>

                <div className="booking-item__meta">
                  <span>Гостей: {booking.guests}</span>
                  <span>Сумма: {formatMoney(booking.totalPrice)}</span>
                  <span>Создана: {formatDateTime(booking.createdAt)}</span>
                  {booking.bonusAwarded && <span className="booking-item__bonus">Бонусы начислены</span>}
                </div>

                {booking.comment && <p className="booking-item__comment">{booking.comment}</p>}

                <div className="booking-item__actions">
                  <Link className="btn btn--ghost btn--sm" to={`/catalog/${booking.hallSlug ?? ""}`}>
                    О зале
                  </Link>
                  {canCancel && (
                    <button
                      className="btn btn--ghost btn--sm btn--danger"
                      type="button"
                      onClick={() => cancel(booking.id)}
                      disabled={busyId === booking.id}
                    >
                      {busyId === booking.id ? "Отменяем…" : "Отменить бронь"}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}
