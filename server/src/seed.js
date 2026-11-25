// Сброс и повторное наполнение базы: залы, турниры, пользователи и админ.
// Запуск: npm run seed
import { db, seedAdmin, seedDemoUser, seedHalls, seedTournaments } from "./db.js";

db.exec(
  "DELETE FROM bonus_transactions; DELETE FROM tournament_registrations; DELETE FROM bookings; DELETE FROM messages; DELETE FROM user_sessions; DELETE FROM sessions;"
);
seedAdmin();
seedDemoUser();
const halls = seedHalls({ force: true });
const tournaments = seedTournaments({ force: true });

console.log(
  `База пересоздана: ${halls} залов, ${tournaments} турниров. ` +
    "Админ: admin / admin123. Гость: player@nexus.ru / player123."
);
