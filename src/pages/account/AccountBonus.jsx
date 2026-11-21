import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../api.js";
import { formatDateTime, formatMoney } from "../../utils/format.js";

export default function AccountBonus() {
  const [state, setState] = useState({ loading: true, error: "", data: null });

  useEffect(() => {
    let active = true;
    api.account
      .bonus()
      .then((data) => {
        if (active) setState({ loading: false, error: "", data });
      })
      .catch((error) => {
        if (active) setState({ loading: false, error: error.message, data: null });
      });
    return () => {
      active = false;
    };
  }, []);

  if (state.loading) return <p className="state-note">Загружаем бонусы…</p>;
  if (state.error) return <div className="admin-alert">{state.error}</div>;

  const data = state.data;

  return (
    <>
      <div className="account-head">
        <p className="eyebrow">Личный кабинет</p>
        <h1 className="account-title">Бонусы и уровень</h1>
        <p className="account-subtitle">
          5% от суммы подтверждённой брони возвращается бонусами. 1 бонус = 1 ₽ скидки на
          следующую игру.
        </p>
      </div>

      <div className="bonus-hero">
        <div>
          <p className="bonus-hero__label">Баланс бонусов</p>
          <p className="bonus-hero__value">{data.balance}</p>
          <p className="bonus-hero__note">Потрачено в клубе: {formatMoney(data.totalSpent)}</p>
        </div>
        <div className="bonus-hero__level">
          <span className={`level-badge level-badge--${data.level}`}>{data.levelLabel}</span>
          <div className="level-progress">
            <div className="level-progress__bar">
              <span style={{ width: `${data.progress}%` }} />
            </div>
            <p className="level-progress__text">
              {data.nextLevel
                ? `До ${data.nextLevel === 5000 ? "Silver" : "Gold"} осталось ${formatMoney(data.toNextLevel)}`
                : "Максимальный уровень"}
            </p>
          </div>
        </div>
      </div>

      <div className="account-columns">
        <section className="account-panel">
          <div className="account-panel__head">
            <h2 className="account-panel__title">Как копить бонусы</h2>
          </div>
          <ol className="rules rules--compact">
            <li>Забронируйте место в личном кабинете или на странице бронирования.</li>
            <li>Дождитесь подтверждения администратора — бронь должна быть оплачена.</li>
            <li>Получите 5% от суммы на бонусный счёт и используйте на следующей игре.</li>
          </ol>
        </section>

        <section className="account-panel">
          <div className="account-panel__head">
            <h2 className="account-panel__title">Уровни</h2>
          </div>
          <ul className="level-list">
            <li>
              <span className="level-badge level-badge--bronze">Bronze</span>
              <span>от 0 ₽ — базовые бонусы 5%</span>
            </li>
            <li>
              <span className="level-badge level-badge--silver">Silver</span>
              <span>от 5 000 ₽ — приоритет на турнирах</span>
            </li>
            <li>
              <span className="level-badge level-badge--gold">Gold</span>
              <span>от 15 000 ₽ — скидка 10% и кофе в подарок</span>
            </li>
          </ul>
          <Link className="link-more" to="/booking">
            Забронировать и получить бонусы
          </Link>
        </section>
      </div>

      <section className="account-panel">
        <div className="account-panel__head">
          <h2 className="account-panel__title">История операций</h2>
          <span className="admin-muted">Всего: {data.transactions.length}</span>
        </div>
        {data.transactions.length === 0 ? (
          <p className="state-note">Пока нет операций. Первая подтверждённая бронь всё изменит.</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Дата</th>
                  <th>Операция</th>
                  <th>Бронь</th>
                  <th>Бонусы</th>
                </tr>
              </thead>
              <tbody>
                {data.transactions.map((item) => (
                  <tr key={item.id}>
                    <td className="admin-muted">{formatDateTime(item.createdAt)}</td>
                    <td>{item.reason}</td>
                    <td className="admin-muted">{item.bookingId ? `№${item.bookingId}` : "—"}</td>
                    <td>
                      <span className={item.amount >= 0 ? "bonus-list__plus" : "bonus-list__minus"}>
                        {item.amount >= 0 ? "+" : ""}
                        {item.amount}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
