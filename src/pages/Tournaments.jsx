import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import PageHero from "../components/PageHero.jsx";
import TournamentCard from "../components/TournamentCard.jsx";
import { api } from "../api.js";
import { CLUB } from "../data/site.js";

const FILTERS = [
  { value: "all", label: "Все" },
  { value: "registration", label: "Регистрация" },
  { value: "announced", label: "Анонсы" },
  { value: "finished", label: "Завершённые" },
];

export default function Tournaments() {
  const [state, setState] = useState({ status: "loading", tournaments: [], error: "" });
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    let active = true;
    api
      .tournaments()
      .then((tournaments) => {
        if (active) setState({ status: "ready", tournaments, error: "" });
      })
      .catch((error) => {
        if (active) setState({ status: "error", tournaments: [], error: error.message });
      });
    return () => {
      active = false;
    };
  }, []);

  const visible = useMemo(() => {
    if (filter === "all") return state.tournaments;
    return state.tournaments.filter((item) => item.status === filter);
  }, [filter, state.tournaments]);

  return (
    <>
      <PageHero
        crumbs={[{ label: "Турниры" }]}
        title="Турниры и лиги клуба"
        text="Каждый месяц собираем сетки по CS2, Dota 2 и FC. Регистрация открывается за две недели, участие — для команд любого уровня: от школьных составов до полупрофессионалов."
      />

      <section className="section">
        <div className="container">
          <div className="tournament-toolbar">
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
            <Link className="link-more" to="/contacts#feedback">
              Предложить турнир
            </Link>
          </div>

          {state.status === "loading" && <p className="state-note">Загружаем турниры…</p>}

          {state.status === "error" && (
            <div className="notice notice--error">
              <p>Не удалось загрузить турниры: {state.error}</p>
            </div>
          )}

          {state.status === "ready" && visible.length === 0 && (
            <p className="state-note">В этой категории пока нет турниров. Загляните позже.</p>
          )}

          {state.status === "ready" && visible.length > 0 && (
            <div className="tournaments">
              {visible.map((tournament) => (
                <TournamentCard key={tournament.id} tournament={tournament} />
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="section section--soft">
        <div className="container">
          <div className="cta">
            <div>
              <h2 className="cta__title">Хотите провести свой турнир?</h2>
              <p className="cta__text">
                Закроем VIP-зал или весь клуб, поможем с сеткой, судьёй и трансляцией. Напишите
                администратору — соберём смету под ваш формат.
              </p>
            </div>
            <div className="cta__actions">
              <Link className="btn btn--primary" to="/contacts#feedback">
                Написать нам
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
