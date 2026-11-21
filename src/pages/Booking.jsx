import { Link, useSearchParams } from "react-router-dom";
import BookingForm from "../components/BookingForm.jsx";
import PageHero from "../components/PageHero.jsx";
import { useAuth } from "../auth.jsx";
import { CLUB } from "../data/site.js";
import { useHalls } from "../useHalls.js";

const STEPS = [
  ["Выберите зал и время", "Форма сразу показывает стоимость и бонусы за бронь."],
  ["Дождитесь звонка", "Администратор проверит свободные места и подтвердит визит."],
  ["Оплатите на стойке", "Наличными, картой или бонусами личного кабинета."],
];

export default function Booking() {
  const { status, halls, error, reload } = useHalls();
  const { user, isAuthenticated } = useAuth();
  const [params] = useSearchParams();
  const defaultHall = params.get("hall") || "";

  return (
    <>
      <PageHero
        crumbs={[{ label: "Бронирование" }]}
        title="Забронировать место"
        text="Оставьте заявку на удобный зал и время. Бронь держится 15 минут после начала, оплата — на стойке. Для команд от пяти человек лучше позвонить: соберём места рядом."
      />

      <section className="section">
        <div className="container">
          <div className="booking-layout">
            <div className="form-card">
              <h2 className="form-card__title">Детали визита</h2>
              <p className="form-card__text">
                Если вы вошли в аккаунт, бронь автоматически появится в личном кабинете, а после
                подтверждения начислим бонусы.
              </p>

              {!isAuthenticated && (
                <div className="inline-note">
                  <span>
                    Нет аккаунта? <Link to="/register">Зарегистрируйтесь</Link> — это 30 секунд,
                    а бонусы за брони копятся автоматически.
                  </span>
                  <Link className="btn btn--ghost btn--sm" to="/login">
                    Войти
                  </Link>
                </div>
              )}

              {isAuthenticated && (
                <div className="inline-note inline-note--accent">
                  <span>
                    Вы вошли как <strong>{user.nickname}</strong>. На счету{" "}
                    <strong>{user.bonusPoints} бонусов</strong>, уровень {user.label}.
                  </span>
                  <Link className="btn btn--ghost btn--sm" to="/account">
                    Кабинет
                  </Link>
                </div>
              )}

              {status === "error" ? (
                <div className="notice notice--error">
                  <p>Не удалось загрузить список залов: {error}</p>
                  <button className="btn btn--ghost btn--sm" type="button" onClick={reload}>
                    Повторить
                  </button>
                </div>
              ) : status === "loading" ? (
                <p className="state-note">Загружаем залы…</p>
              ) : (
                <BookingForm halls={halls} defaultHall={defaultHall} />
              )}
            </div>

            <aside className="booking-side">
              <div className="booking-side__card">
                <p className="eyebrow">Как это работает</p>
                <ol className="steps">
                  {STEPS.map(([title, text], index) => (
                    <li key={title}>
                      <span className="steps__num">{index + 1}</span>
                      <div>
                        <p className="steps__title">{title}</p>
                        <p className="steps__text">{text}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="booking-side__card booking-side__card--accent">
                <p className="booking-side__label">Бонусная программа</p>
                <p className="booking-side__value">5%</p>
                <p className="booking-side__text">
                  от суммы подтверждённой брони возвращается бонусами. 1 бонус = 1 ₽ скидки на
                  следующую игру.
                </p>
                <Link className="link-more" to="/account/bonus">
                  Как работают уровни
                </Link>
              </div>

              <div className="booking-side__card">
                <p className="booking-side__label">Нужна помощь?</p>
                <p className="booking-side__text">
                  Позвоните администратору — подскажем свободные места и поможем с компанией.
                </p>
                <a className="booking-side__phone" href={CLUB.phoneHref}>
                  {CLUB.phone}
                </a>
                <p className="booking-side__note">{CLUB.hours}</p>
              </div>
            </aside>
          </div>
        </div>
      </section>
    </>
  );
}
