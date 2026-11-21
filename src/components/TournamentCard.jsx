import { Link } from "react-router-dom";
import { TOURNAMENT_STATUS_LABELS, formatTournamentDate } from "../utils/format.js";

export default function TournamentCard({ tournament }) {
  const fill = Math.min(100, Math.round((tournament.seatsTaken / tournament.seats) * 100));

  return (
    <article className="tournament-card">
      <div className="tournament-card__media">
        <img
          src={tournament.image}
          width="1200"
          height="800"
          alt={tournament.title}
          loading="lazy"
        />
        <span className={`tournament-status tournament-status--${tournament.status}`}>
          {TOURNAMENT_STATUS_LABELS[tournament.status]}
        </span>
      </div>
      <div className="tournament-card__body">
        <p className="tournament-card__game">{tournament.game}</p>
        <h3 className="tournament-card__title">{tournament.title}</h3>
        <p className="tournament-card__date">{formatTournamentDate(tournament.startsAt)}</p>
        <div className="tournament-card__meta">
          <span>{tournament.format}</span>
          <span>{tournament.prize}</span>
        </div>
        <div className="tournament-card__seats">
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
        <div className="tournament-card__foot">
          <span className="tournament-card__fee">
            {tournament.entryFee > 0 ? `${tournament.entryFee} ₽ взнос` : "Вход свободный"}
          </span>
          <Link className="btn btn--ghost btn--sm" to={`/tournaments/${tournament.slug}`}>
            Подробнее
          </Link>
        </div>
      </div>
    </article>
  );
}
