import { Link } from "react-router-dom";
import PageHero from "../components/PageHero.jsx";
import { BAR_MENU, CLUB } from "../data/site.js";

export default function Bar() {
  return (
    <>
      <PageHero
        crumbs={[{ label: "Бар" }]}
        title="Бар и кухня"
        text="Кофе, энергетики, хот-доги и пицца — приносим прямо к рабочему месту. Заказ можно сделать у стойки или попросить администратора во время игры."
      />

      <section className="section">
        <div className="container">
          <div className="bar-hero">
            <img src="/images/bar.jpg" width="1200" height="800" alt="Бар клуба NEXUS" />
            <div className="bar-hero__card">
              <p className="eyebrow">Режим бара</p>
              <p className="bar-hero__time">{CLUB.hours}</p>
              <p className="bar-hero__text">
                Кухня работает до 01:30. Ночью доступны напитки, снеки и разогрев готовых блюд.
              </p>
              <ul className="bar-hero__list">
                <li>Оплата на стойке или с бонусного счёта</li>
                <li>Доставка к компьютеру без очереди</li>
                <li>Свои напитки можно приносить</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section className="section section--soft">
        <div className="container">
          <div className="section__head">
            <div className="section__head-text">
              <p className="eyebrow">Меню</p>
              <h2 className="section__title">Что есть на баре</h2>
              <p className="section__text">
                Цены фиксированные, порции стандартные. Если нужен заказ на команду — предупредите
                администратора заранее.
              </p>
            </div>
            <Link className="link-more" to="/booking">
              Забронировать место
            </Link>
          </div>

          <div className="bar-menu">
            {BAR_MENU.map((group) => (
              <article className="bar-group" key={group.category}>
                <div className="bar-group__head">
                  <h3>{group.category}</h3>
                  <p>{group.note}</p>
                </div>
                <ul className="bar-group__list">
                  {group.items.map((item) => (
                    <li key={item.name}>
                      <div>
                        <p className="bar-item__name">{item.name}</p>
                        <p className="bar-item__desc">{item.desc}</p>
                      </div>
                      <span className="bar-item__price">{item.price}</span>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="cta">
            <div>
              <h2 className="cta__title">Закажите к столу</h2>
              <p className="cta__text">
                Скажите администратору номер места — принесём заказ за пару минут. Для дней
                рождения и турниров собираем отдельное меню на компанию.
              </p>
            </div>
            <div className="cta__actions">
              <Link className="btn btn--primary" to="/contacts#feedback">
                Связаться с нами
              </Link>
              <a className="btn btn--ghost" href={CLUB.phoneHref}>
                {CLUB.phone}
              </a>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
