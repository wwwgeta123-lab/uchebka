import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import PageHero from "../components/PageHero.jsx";
import TournamentRegisterForm from "../components/TournamentRegisterForm.jsx";
import { api } from "../api.js";
import {
  TOURNAMENT_STATUS_LABELS,
  formatMoney,
  formatTournamentDate,
} from "../utils/format.js";

const RULES = [
  "Регистрация подтверждается администратором после проверки состава.",
  "Взнос оплачивается на стойке не позднее чем за 30 минут до старта.",
  "Опоздание больше 15 минут — техническое поражение в первом матче.",
  "Читы, макросы и стороннее ПО запрещены: проверяем машины перед сеткой.",
  "Спорные моменты решает судья турнира, его решение окончательное.",
];

export default function Tournament() {
  const { slug } = useParams();
  const [state, setState] = useState({ status: "loading", tournament: null, error: "" });

  useEffect(() => {
    let active = true;
    setState({ status: "loading", tournament: null, error: "" });
    api
      .tournament(slug)
      .then((tournament) => {
        if (active) setState({ status: "ready", tournament, error: "" });
      })
      .catch((error) => {
        if (active) setState({ status: "error", tournament: null, error: error.message });
      });
    return () => {
      active = false;
    };
  }, [slug]);

  function handleRegistered() {
    setState((current) => ({
      ...current,
      tournament: {
        ...current.tournament,
        seatsTaken: current.tournament.seatsTaken + 1,
        seatsLeft: Math.max(0, current.tournament.seatsLeft - 1),
        myRegistration: { status: "pending", teamName: "Ваша заявка" },
      },
    }));
  }

  if (state.status === "loading") {
    return (
      <section className="section">
        <div className="container">
          <p className="state-note">Загружаем турнир…</p>
        </div>
      </section>
    );
  }

  if (state.status === "error" || !state.tournament) {
    return (
      <section className="section">
        <div className="container">
          <div className="notice notice--error">
            <p>{state.error || "Турнир не найден"}</p>
            <Link className="btn btn--ghost btn--sm" to="/tournaments">
              Все турниры
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const tournament = state.tournament;
  const fill = Math.min(100, Math.round((tournament.seatsTaken / tournament.seats) * 100));

  return (
    <>
      <PageHero
        crumbs={[{ label: "Турниры", to: "/tournaments" }, { label: tournament.title }]}
        title={tournament.title}
        text={tournament.description}
      >
        <div className="tournament-hero">
          <div className="tournament-hero__media">
            <img src={tournament.image} width="1200" height="800" alt={tournament.title} />
            <span className={`tournament-status tournament-status--${tournament.status}`}>
              {TOURNAMENT_STATUS_LABELS[tournament.status]}
            </span>
          </div>
          <div className="tournament-hero__panel">
            <div className="tournament-hero__row">
              <span>Игра</span>
              <strong>{tournament.game}</strong>
            </div>
            <div className="tournament-hero__row">
              <span>Формат</span>
              <strong>{tournament.format}</strong>
            </div>
            <div className="tournament-hero__row">
              <span>Старт</span>
              <strong>{formatTournamentDate(tournament.startsAt)}</strong>
            </div>
            <div className="tournament-hero__row">
              <span>Призовой фонд</span>
              <strong>{tournament.prize}</strong>
            </div>
            <div className="tournament-hero__row">
              <span>Взнос</span>
              <strong>{tournament.entryFee > 0 ? formatMoney(tournament.entryFee) : "Бесплатно"}</strong>
            </div>
            <div className="tournament-hero__seats">
              <div className="tournament-card__seats-line">
                <span>
                  {tournament.seatsTaken} из {tournament.seats} мест
                </span>
                <span>{tournament.seatsLeft > 0 ? `осталось ${tournament.seatsLeft}` : "мест нет"}</span>
              </div>
              <div className="progress">
                <span style={{ width: `${fill}%` }} />
              </div>
            </div>
          </div>
        </div>
      </PageHero>

      <section className="section">
        <div className="container">
          <div className="item-layout">
            <div>
              <div className="item-block">
                <h2 className="item-block__title">О турнире</h2>
                <p>{tournament.description}</p>
                <ul className="feature-list">
                  <li>Игра: {tournament.game}</li>
                  <li>Формат: {tournament.format}</li>
                  <li>Призовой фонд: {tournament.prize}</li>
                  <li>Взнос: {tournament.entryFee > 0 ? formatMoney(tournament.entryFee) : "бесплатно"}</li>
                </ul>
              </div>

              <div className="item-block">
                <h2 className="item-block__title">Регламент</h2>
                <ol className="rules">
                  {RULES.map((rule) => (
                    <li key={rule}>{rule}</li>
                  ))}
                </ol>
              </div>
            </div>

            <aside className="booking-card" id="register">
              <p className="booking-card__price">
                {tournament.entryFee > 0 ? formatMoney(tournament.entryFee) : "Бесплатно"}
              </p>
              <p className="booking-card__note booking-card__note--left">
                {tournament.seatsLeft > 0
                  ? `Свободно ${tournament.seatsLeft} из ${tournament.seats} мест`
                  : "Регистрация закрыта: мест нет"}
              </p>
              <TournamentRegisterForm tournament={tournament} onRegistered={handleRegistered} />
              <p className="booking-card__note">
                Вопросы по сетке — <Link to="/contacts#feedback">администратору клуба</Link>
              </p>
            </aside>
          </div>
        </div>
      </section>
    </>
  );
}
