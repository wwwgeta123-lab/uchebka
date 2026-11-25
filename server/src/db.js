import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ADMIN_SEED, USER_SEED, halls as hallsSeed, tournaments as tournamentsSeed } from "./data.js";
import { hashPassword } from "./auth.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, "..", "data");
mkdirSync(dataDir, { recursive: true });

export const dbPath = path.join(dataDir, "nexus.db");
export const db = new DatabaseSync(dbPath);

db.exec("PRAGMA journal_mode = WAL");
db.exec("PRAGMA foreign_keys = ON");

const SCHEMA = `
CREATE TABLE IF NOT EXISTS admins (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  login TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  admin_id INTEGER NOT NULL REFERENCES admins(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nickname TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  bonus_points INTEGER NOT NULL DEFAULT 0,
  total_spent INTEGER NOT NULL DEFAULT 0,
  is_blocked INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  last_login_at TEXT
);

CREATE TABLE IF NOT EXISTS user_sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS halls (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  tagline TEXT NOT NULL DEFAULT '',
  badge TEXT NOT NULL DEFAULT '',
  price INTEGER NOT NULL DEFAULT 0,
  unit TEXT NOT NULL DEFAULT '₽ / час',
  seats INTEGER NOT NULL DEFAULT 1,
  image TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  specs TEXT NOT NULL DEFAULT '[]',
  panel TEXT NOT NULL DEFAULT '[]',
  prices TEXT NOT NULL DEFAULT '[]',
  rules TEXT NOT NULL DEFAULT '[]',
  gallery TEXT NOT NULL DEFAULT '[]',
  is_active INTEGER NOT NULL DEFAULT 1,
  sort INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS bookings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  hall_id INTEGER REFERENCES halls(id) ON DELETE SET NULL,
  hall_name TEXT NOT NULL DEFAULT '',
  guests INTEGER NOT NULL DEFAULT 1,
  visit_date TEXT NOT NULL,
  visit_time TEXT NOT NULL,
  duration INTEGER NOT NULL DEFAULT 1,
  total_price INTEGER NOT NULL DEFAULT 0,
  comment TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'new',
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  bonus_awarded INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  contact TEXT NOT NULL,
  text TEXT NOT NULL,
  topic TEXT NOT NULL DEFAULT 'Общий вопрос',
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  is_read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS tournaments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  game TEXT NOT NULL,
  format TEXT NOT NULL DEFAULT '',
  starts_at TEXT NOT NULL,
  prize TEXT NOT NULL DEFAULT '',
  entry_fee INTEGER NOT NULL DEFAULT 0,
  seats INTEGER NOT NULL DEFAULT 16,
  description TEXT NOT NULL DEFAULT '',
  image TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'announced',
  is_active INTEGER NOT NULL DEFAULT 1,
  sort INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS tournament_registrations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tournament_id INTEGER NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  team_name TEXT NOT NULL,
  nickname TEXT NOT NULL,
  contact TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS bonus_transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount INTEGER NOT NULL,
  reason TEXT NOT NULL,
  booking_id INTEGER REFERENCES bookings(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

`;

db.exec(SCHEMA);

/** Добавляет колонку в старую базу, если её ещё нет. */
function ensureColumn(table, column, definition) {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all();
  if (!columns.some((item) => item.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

ensureColumn("bookings", "duration", "INTEGER NOT NULL DEFAULT 1");
ensureColumn("bookings", "total_price", "INTEGER NOT NULL DEFAULT 0");
ensureColumn("bookings", "user_id", "INTEGER");
ensureColumn("bookings", "bonus_awarded", "INTEGER NOT NULL DEFAULT 0");
ensureColumn("messages", "topic", "TEXT NOT NULL DEFAULT 'Общий вопрос'");
ensureColumn("messages", "user_id", "INTEGER");

db.exec(`
  CREATE INDEX IF NOT EXISTS idx_bookings_user ON bookings(user_id);
  CREATE INDEX IF NOT EXISTS idx_bookings_status ON bookings(status);
  CREATE INDEX IF NOT EXISTS idx_messages_user ON messages(user_id);
  CREATE INDEX IF NOT EXISTS idx_bonus_user ON bonus_transactions(user_id);
  CREATE INDEX IF NOT EXISTS idx_reg_tournament ON tournament_registrations(tournament_id);
  CREATE INDEX IF NOT EXISTS idx_user_sessions_expires ON user_sessions(expires_at);
`);

/* --- Пользователи и уровни лояльности ------------------------------------ */

export const LEVELS = {
  bronze: { label: "Bronze", min: 0, next: 5000 },
  silver: { label: "Silver", min: 5000, next: 15000 },
  gold: { label: "Gold", min: 15000, next: null },
};

export function loyaltyLevel(totalSpent = 0) {
  if (totalSpent >= LEVELS.gold.min) return "gold";
  if (totalSpent >= LEVELS.silver.min) return "silver";
  return "bronze";
}

export function levelInfo(totalSpent = 0) {
  const level = loyaltyLevel(totalSpent);
  const config = LEVELS[level];
  const progress = config.next
    ? Math.min(100, Math.round(((totalSpent - config.min) / (config.next - config.min)) * 100))
    : 100;
  return {
    level,
    label: config.label,
    nextLevel: config.next,
    toNextLevel: config.next ? Math.max(0, config.next - totalSpent) : 0,
    progress,
  };
}

export function userFromRow(row) {
  if (!row) return null;
  const totalSpent = Number(row.total_spent ?? 0);
  return {
    id: row.id,
    nickname: row.nickname,
    email: row.email,
    phone: row.phone,
    bonusPoints: Number(row.bonus_points ?? 0),
    totalSpent,
    isBlocked: Boolean(row.is_blocked),
    createdAt: row.created_at,
    lastLoginAt: row.last_login_at,
    ...levelInfo(totalSpent),
  };
}

export function findUserById(id) {
  return userFromRow(db.prepare("SELECT * FROM users WHERE id = ?").get(id));
}

export function findUserRowById(id) {
  return db.prepare("SELECT * FROM users WHERE id = ?").get(id) ?? null;
}

export function findUserByEmail(email) {
  return db.prepare("SELECT * FROM users WHERE email = ?").get(String(email).toLowerCase()) ?? null;
}

export function findUserByLogin(login) {
  const value = String(login ?? "").trim().toLowerCase();
  const digits = value.replace(/\D/g, "");
  return (
    db.prepare("SELECT * FROM users WHERE email = ?").get(value) ??
    (digits.length >= 10
      ? db
          .prepare(
            "SELECT * FROM users WHERE REPLACE(REPLACE(REPLACE(REPLACE(phone, ' ', ''), '(', ''), ')', ''), '-', '') LIKE ?"
          )
          .get(`%${digits.slice(-10)}`)
      : null) ??
    null
  );
}

export function insertUser({ nickname, email, phone, password }) {
  const info = db
    .prepare(
      "INSERT INTO users (nickname, email, phone, password_hash) VALUES (?, ?, ?, ?)"
    )
    .run(nickname, String(email).toLowerCase(), phone, hashPassword(password));
  return findUserById(info.lastInsertRowid);
}

export function updateUserProfile(id, { nickname, email, phone }) {
  db.prepare("UPDATE users SET nickname = ?, email = ?, phone = ? WHERE id = ?").run(
    nickname,
    String(email).toLowerCase(),
    phone,
    id
  );
  return findUserById(id);
}

export function updateUserPassword(id, password) {
  db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(hashPassword(password), id);
}

export function touchUserLogin(id) {
  db.prepare("UPDATE users SET last_login_at = datetime('now') WHERE id = ?").run(id);
}

export function listUsers(search = "") {
  const term = `%${String(search).trim().toLowerCase()}%`;
  const rows = search
    ? db
        .prepare(
          `SELECT u.*,
             (SELECT COUNT(*) FROM bookings b WHERE b.user_id = u.id) AS bookings_count,
             (SELECT COUNT(*) FROM bookings b WHERE b.user_id = u.id AND b.status IN ('confirmed', 'completed')) AS visits_count
           FROM users u
           WHERE lower(u.nickname) LIKE ? OR lower(u.email) LIKE ? OR u.phone LIKE ?
           ORDER BY u.created_at DESC, u.id DESC LIMIT 300`
        )
        .all(term, term, term)
    : db
        .prepare(
          `SELECT u.*,
             (SELECT COUNT(*) FROM bookings b WHERE b.user_id = u.id) AS bookings_count,
             (SELECT COUNT(*) FROM bookings b WHERE b.user_id = u.id AND b.status IN ('confirmed', 'completed')) AS visits_count
           FROM users u
           ORDER BY u.created_at DESC, u.id DESC LIMIT 300`
        )
        .all();
  return rows.map((row) => ({
    ...userFromRow(row),
    bookingsCount: Number(row.bookings_count ?? 0),
    visitsCount: Number(row.visits_count ?? 0),
  }));
}

export function setUserBlocked(id, blocked) {
  db.prepare("UPDATE users SET is_blocked = ? WHERE id = ?").run(blocked ? 1 : 0, id);
  return findUserById(id);
}

export function adjustUserBonus(id, amount, reason) {
  const user = findUserRowById(id);
  if (!user) return null;
  const delta = Math.trunc(Number(amount) || 0);
  if (delta === 0) return findUserById(id);
  db.prepare("UPDATE users SET bonus_points = MAX(0, bonus_points + ?) WHERE id = ?").run(delta, id);
  db.prepare(
    "INSERT INTO bonus_transactions (user_id, amount, reason) VALUES (?, ?, ?)"
  ).run(id, delta, reason || "Корректировка администратором");
  return findUserById(id);
}

export function deleteUser(id) {
  return db.prepare("DELETE FROM users WHERE id = ?").run(id).changes > 0;
}

/* --- Сессии пользователей ------------------------------------------------- */

export function createUserSession(token, userId, expiresAt) {
  db.prepare("INSERT INTO user_sessions (token, user_id, expires_at) VALUES (?, ?, ?)").run(
    token,
    userId,
    expiresAt
  );
}

export function findUserBySession(token) {
  return (
    db
      .prepare(
        `SELECT u.* FROM user_sessions s
         JOIN users u ON u.id = s.user_id
         WHERE s.token = ? AND s.expires_at > ?`
      )
      .get(token, new Date().toISOString()) ?? null
  );
}

export function deleteUserSession(token) {
  db.prepare("DELETE FROM user_sessions WHERE token = ?").run(token);
}

export function deleteExpiredSessions() {
  const now = new Date().toISOString();
  db.prepare("DELETE FROM user_sessions WHERE expires_at <= ?").run(now);
  db.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(now);
}

/* --- Бонусы --------------------------------------------------------------- */

export function listBonusTransactions(userId) {
  return db
    .prepare(
      `SELECT * FROM bonus_transactions WHERE user_id = ?
       ORDER BY created_at DESC, id DESC LIMIT 200`
    )
    .all(userId)
    .map((row) => ({
      id: row.id,
      amount: row.amount,
      reason: row.reason,
      bookingId: row.booking_id,
      createdAt: row.created_at,
    }));
}

export function bookingBonus(booking) {
  return Math.max(1, Math.round(Number(booking.total_price ?? 0) * 0.05));
}

function awardBookingBonus(bookingId) {
  const row = db.prepare("SELECT * FROM bookings WHERE id = ?").get(bookingId);
  if (!row || !row.user_id || row.bonus_awarded) return;
  const amount = bookingBonus(row);
  db.prepare(
    "UPDATE users SET bonus_points = bonus_points + ?, total_spent = total_spent + ? WHERE id = ?"
  ).run(amount, row.total_price, row.user_id);
  db.prepare(
    "INSERT INTO bonus_transactions (user_id, amount, reason, booking_id) VALUES (?, ?, ?, ?)"
  ).run(row.user_id, amount, `Бонус за бронь №${row.id}`, row.id);
  db.prepare("UPDATE bookings SET bonus_awarded = 1 WHERE id = ?").run(row.id);
}

function revokeBookingBonus(bookingId) {
  const row = db.prepare("SELECT * FROM bookings WHERE id = ?").get(bookingId);
  if (!row || !row.user_id || !row.bonus_awarded) return;
  const amount = bookingBonus(row);
  db.prepare(
    "UPDATE users SET bonus_points = MAX(0, bonus_points - ?), total_spent = MAX(0, total_spent - ?) WHERE id = ?"
  ).run(amount, row.total_price, row.user_id);
  db.prepare(
    "INSERT INTO bonus_transactions (user_id, amount, reason, booking_id) VALUES (?, ?, ?, ?)"
  ).run(row.user_id, -amount, `Отмена брони №${row.id}`, row.id);
  db.prepare("UPDATE bookings SET bonus_awarded = 0 WHERE id = ?").run(row.id);
}

/* --- Работа с залами ------------------------------------------------------ */

function parseJson(value, fallback) {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

export function hallFromRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    tagline: row.tagline,
    badge: row.badge,
    price: row.price,
    unit: row.unit,
    seats: row.seats,
    image: row.image,
    description: row.description,
    specs: parseJson(row.specs, []),
    panel: parseJson(row.panel, []),
    prices: parseJson(row.prices, []),
    rules: parseJson(row.rules, []),
    gallery: parseJson(row.gallery, []),
    isActive: Boolean(row.is_active),
    sort: row.sort,
  };
}

export function listHalls({ includeInactive = false } = {}) {
  const sql = includeInactive
    ? "SELECT * FROM halls ORDER BY sort ASC, id ASC"
    : "SELECT * FROM halls WHERE is_active = 1 ORDER BY sort ASC, id ASC";
  return db.prepare(sql).all().map(hallFromRow);
}

export function findHallBySlug(slug) {
  return hallFromRow(db.prepare("SELECT * FROM halls WHERE slug = ?").get(slug));
}

export function findHallById(id) {
  return hallFromRow(db.prepare("SELECT * FROM halls WHERE id = ?").get(id));
}

export function insertHall(hall) {
  const stmt = db.prepare(`
    INSERT INTO halls (slug, name, tagline, badge, price, unit, seats, image, description,
      specs, panel, prices, rules, gallery, is_active, sort)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const info = stmt.run(
    hall.slug,
    hall.name,
    hall.tagline ?? "",
    hall.badge ?? "",
    hall.price ?? 0,
    hall.unit ?? "₽ / час",
    hall.seats ?? 1,
    hall.image ?? "",
    hall.description ?? "",
    JSON.stringify(hall.specs ?? []),
    JSON.stringify(hall.panel ?? []),
    JSON.stringify(hall.prices ?? []),
    JSON.stringify(hall.rules ?? []),
    JSON.stringify(hall.gallery ?? []),
    hall.isActive === false ? 0 : 1,
    hall.sort ?? 0
  );
  return findHallById(info.lastInsertRowid);
}

export function updateHall(id, hall) {
  db.prepare(`
    UPDATE halls SET slug = ?, name = ?, tagline = ?, badge = ?, price = ?, unit = ?,
      seats = ?, image = ?, description = ?, specs = ?, panel = ?, prices = ?, rules = ?,
      gallery = ?, is_active = ?, sort = ?
    WHERE id = ?
  `).run(
    hall.slug,
    hall.name,
    hall.tagline ?? "",
    hall.badge ?? "",
    hall.price ?? 0,
    hall.unit ?? "₽ / час",
    hall.seats ?? 1,
    hall.image ?? "",
    hall.description ?? "",
    JSON.stringify(hall.specs ?? []),
    JSON.stringify(hall.panel ?? []),
    JSON.stringify(hall.prices ?? []),
    JSON.stringify(hall.rules ?? []),
    JSON.stringify(hall.gallery ?? []),
    hall.isActive === false ? 0 : 1,
    hall.sort ?? 0,
    id
  );
  return findHallById(id);
}

export function deleteHall(id) {
  return db.prepare("DELETE FROM halls WHERE id = ?").run(id).changes > 0;
}

/* --- Бронирования --------------------------------------------------------- */

export function bookingFromRow(row) {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    hallId: row.hall_id,
    hallName: row.hall_name,
    hallSlug: row.hall_slug ?? null,
    guests: row.guests,
    visitDate: row.visit_date,
    visitTime: row.visit_time,
    duration: row.duration ?? 1,
    totalPrice: row.total_price ?? 0,
    comment: row.comment,
    status: row.status,
    userId: row.user_id,
    userNickname: row.user_nickname ?? null,
    userEmail: row.user_email ?? null,
    bonusAwarded: Boolean(row.bonus_awarded),
    bonusAmount: row.user_id ? bookingBonus(row) : 0,
    createdAt: row.created_at,
  };
}

const BOOKING_SELECT = `
  SELECT b.*, h.slug AS hall_slug, u.nickname AS user_nickname, u.email AS user_email
  FROM bookings b
  LEFT JOIN halls h ON h.id = b.hall_id
  LEFT JOIN users u ON u.id = b.user_id
`;

export function listBookings({ status, userId, limit = 300 } = {}) {
  const where = [];
  const params = [];
  if (status) {
    where.push("b.status = ?");
    params.push(status);
  }
  if (userId) {
    where.push("b.user_id = ?");
    params.push(userId);
  }
  const sql = `${BOOKING_SELECT}${where.length ? ` WHERE ${where.join(" AND ")}` : ""}
    ORDER BY b.created_at DESC, b.id DESC LIMIT ?`;
  return db
    .prepare(sql)
    .all(...params, limit)
    .map(bookingFromRow);
}

export function findBookingById(id) {
  return bookingFromRow(db.prepare(`${BOOKING_SELECT} WHERE b.id = ?`).get(id));
}

export function insertBooking(booking) {
  const info = db
    .prepare(
      `INSERT INTO bookings
        (name, phone, hall_id, hall_name, guests, visit_date, visit_time, duration,
         total_price, comment, status, user_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      booking.name,
      booking.phone,
      booking.hallId,
      booking.hallName,
      booking.guests,
      booking.visitDate,
      booking.visitTime,
      booking.duration,
      booking.totalPrice,
      booking.comment,
      booking.status ?? "new",
      booking.userId ?? null
    );
  return findBookingById(info.lastInsertRowid);
}

export function setBookingStatus(id, status) {
  const current = db.prepare("SELECT * FROM bookings WHERE id = ?").get(id);
  if (!current) return null;

  if (["confirmed", "completed"].includes(status)) {
    awardBookingBonus(id);
  } else if (status === "cancelled" && current.bonus_awarded) {
    revokeBookingBonus(id);
  }

  db.prepare("UPDATE bookings SET status = ? WHERE id = ?").run(status, id);
  return findBookingById(id);
}

export function deleteBooking(id) {
  const current = db.prepare("SELECT * FROM bookings WHERE id = ?").get(id);
  if (!current) return false;
  if (current.bonus_awarded) revokeBookingBonus(id);
  db.prepare("DELETE FROM bookings WHERE id = ?").run(id);
  return true;
}

export function userBookingStats(userId) {
  const rows = db
    .prepare(
      `SELECT status, COUNT(*) AS count, COALESCE(SUM(total_price), 0) AS total
       FROM bookings WHERE user_id = ? GROUP BY status`
    )
    .all(userId);
  const stats = {
    new: 0,
    confirmed: 0,
    completed: 0,
    cancelled: 0,
    total: 0,
    totalSpent: 0,
  };
  for (const row of rows) {
    stats[row.status] = row.count;
    stats.total += row.count;
    if (["confirmed", "completed"].includes(row.status)) stats.totalSpent += row.total;
  }
  const next = db
    .prepare(
      `SELECT b.*, h.slug AS hall_slug, u.nickname AS user_nickname, u.email AS user_email
       FROM bookings b LEFT JOIN halls h ON h.id = b.hall_id
       LEFT JOIN users u ON u.id = b.user_id
       WHERE b.user_id = ? AND b.status IN ('new', 'confirmed')
       ORDER BY b.visit_date ASC, b.visit_time ASC LIMIT 1`
    )
    .get(userId);
  return { ...stats, nextBooking: next ? bookingFromRow(next) : null };
}

/* --- Турниры -------------------------------------------------------------- */

const TOURNAMENT_SELECT = `
  SELECT t.*,
    (SELECT COUNT(*) FROM tournament_registrations r
      WHERE r.tournament_id = t.id AND r.status <> 'cancelled') AS seats_taken
  FROM tournaments t
`;

export function tournamentFromRow(row) {
  if (!row) return null;
  const seatsTaken = Number(row.seats_taken ?? 0);
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    game: row.game,
    format: row.format,
    startsAt: row.starts_at,
    prize: row.prize,
    entryFee: row.entry_fee,
    seats: row.seats,
    seatsTaken,
    seatsLeft: Math.max(0, row.seats - seatsTaken),
    description: row.description,
    image: row.image,
    status: row.status,
    isActive: Boolean(row.is_active),
    sort: row.sort,
    createdAt: row.created_at,
  };
}

export function listTournaments({ includeInactive = false } = {}) {
  const where = includeInactive ? "" : "WHERE t.is_active = 1";
  return db
    .prepare(`${TOURNAMENT_SELECT} ${where} ORDER BY t.sort ASC, t.starts_at ASC, t.id ASC`)
    .all()
    .map(tournamentFromRow);
}

export function findTournamentBySlug(slug) {
  return tournamentFromRow(db.prepare(`${TOURNAMENT_SELECT} WHERE t.slug = ?`).get(slug));
}

export function findTournamentById(id) {
  return tournamentFromRow(db.prepare(`${TOURNAMENT_SELECT} WHERE t.id = ?`).get(id));
}

export function insertTournament(tournament) {
  const info = db
    .prepare(
      `INSERT INTO tournaments
        (slug, title, game, format, starts_at, prize, entry_fee, seats, description,
         image, status, is_active, sort)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      tournament.slug,
      tournament.title,
      tournament.game,
      tournament.format,
      tournament.startsAt,
      tournament.prize,
      tournament.entryFee,
      tournament.seats,
      tournament.description,
      tournament.image,
      tournament.status,
      tournament.isActive === false ? 0 : 1,
      tournament.sort
    );
  return findTournamentById(info.lastInsertRowid);
}

export function updateTournament(id, tournament) {
  db.prepare(
    `UPDATE tournaments SET slug = ?, title = ?, game = ?, format = ?, starts_at = ?,
      prize = ?, entry_fee = ?, seats = ?, description = ?, image = ?, status = ?,
      is_active = ?, sort = ? WHERE id = ?`
  ).run(
    tournament.slug,
    tournament.title,
    tournament.game,
    tournament.format,
    tournament.startsAt,
    tournament.prize,
    tournament.entryFee,
    tournament.seats,
    tournament.description,
    tournament.image,
    tournament.status,
    tournament.isActive === false ? 0 : 1,
    tournament.sort,
    id
  );
  return findTournamentById(id);
}

export function deleteTournament(id) {
  return db.prepare("DELETE FROM tournaments WHERE id = ?").run(id).changes > 0;
}

export function registrationFromRow(row) {
  return {
    id: row.id,
    tournamentId: row.tournament_id,
    userId: row.user_id,
    teamName: row.team_name,
    nickname: row.nickname,
    contact: row.contact,
    status: row.status,
    userNickname: row.user_nickname ?? null,
    userEmail: row.user_email ?? null,
    createdAt: row.created_at,
  };
}

export function listRegistrations(tournamentId) {
  return db
    .prepare(
      `SELECT r.*, u.nickname AS user_nickname, u.email AS user_email
       FROM tournament_registrations r
       LEFT JOIN users u ON u.id = r.user_id
       WHERE r.tournament_id = ?
       ORDER BY r.created_at DESC, r.id DESC`
    )
    .all(tournamentId)
    .map(registrationFromRow);
}

export function findRegistrationByUser(tournamentId, userId) {
  return (
    db
      .prepare(
        `SELECT r.*, u.nickname AS user_nickname, u.email AS user_email
         FROM tournament_registrations r LEFT JOIN users u ON u.id = r.user_id
         WHERE r.tournament_id = ? AND r.user_id = ? AND r.status <> 'cancelled'
         LIMIT 1`
      )
      .get(tournamentId, userId) ?? null
  );
}

export function findRegistrationByContact(tournamentId, contact) {
  return (
    db
      .prepare(
        `SELECT * FROM tournament_registrations
         WHERE tournament_id = ? AND lower(contact) = lower(?) AND status <> 'cancelled'
         LIMIT 1`
      )
      .get(tournamentId, contact) ?? null
  );
}

export function insertRegistration(registration) {
  const info = db
    .prepare(
      `INSERT INTO tournament_registrations
        (tournament_id, user_id, team_name, nickname, contact, status)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(
      registration.tournamentId,
      registration.userId ?? null,
      registration.teamName,
      registration.nickname,
      registration.contact,
      registration.status ?? "pending"
    );
  return registrationFromRow(
    db
      .prepare(
        `SELECT r.*, u.nickname AS user_nickname, u.email AS user_email
         FROM tournament_registrations r LEFT JOIN users u ON u.id = r.user_id
         WHERE r.id = ?`
      )
      .get(info.lastInsertRowid)
  );
}

export function setRegistrationStatus(id, status) {
  const info = db
    .prepare("UPDATE tournament_registrations SET status = ? WHERE id = ?")
    .run(status, id);
  if (info.changes === 0) return null;
  return registrationFromRow(
    db
      .prepare(
        `SELECT r.*, u.nickname AS user_nickname, u.email AS user_email
         FROM tournament_registrations r LEFT JOIN users u ON u.id = r.user_id
         WHERE r.id = ?`
      )
      .get(id)
  );
}

export function deleteRegistration(id) {
  return db.prepare("DELETE FROM tournament_registrations WHERE id = ?").run(id).changes > 0;
}

/* --- Наполнение базы ------------------------------------------------------ */

export function seedAdmin() {
  const existing = db.prepare("SELECT id FROM admins WHERE login = ?").get(ADMIN_SEED.login);
  if (existing) return false;
  db.prepare("INSERT INTO admins (login, password_hash) VALUES (?, ?)").run(
    ADMIN_SEED.login,
    hashPassword(ADMIN_SEED.password)
  );
  return true;
}

export function seedDemoUser() {
  const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(USER_SEED.email);
  if (existing) return false;
  insertUser(USER_SEED);
  return true;
}

export function seedHalls({ force = false } = {}) {
  const count = db.prepare("SELECT COUNT(*) AS c FROM halls").get().c;
  if (count > 0 && !force) return 0;
  if (force) db.exec("DELETE FROM halls");
  for (const hall of hallsSeed) insertHall(hall);
  return hallsSeed.length;
}

export function seedTournaments({ force = false } = {}) {
  const count = db.prepare("SELECT COUNT(*) AS c FROM tournaments").get().c;
  if (count > 0 && !force) return 0;
  if (force) db.exec("DELETE FROM tournaments");
  for (const tournament of tournamentsSeed) insertTournament(tournament);
  return tournamentsSeed.length;
}

const IMAGE_UPGRADES = {
  "/images/hero.svg": "/images/hero.jpg",
  "/images/about-1.svg": "/images/gallery/gallery-1.jpg",
  "/images/about-2.svg": "/images/gallery/gallery-2.jpg",
  "/images/about-3.svg": "/images/gallery/gallery-3.jpg",
  "/images/gallery-1.svg": "/images/gallery/gallery-1.jpg",
  "/images/gallery-2.svg": "/images/gallery/gallery-2.jpg",
  "/images/gallery-3.svg": "/images/gallery/gallery-3.jpg",
  "/images/gallery-4.svg": "/images/gallery/gallery-4.jpg",
  "/images/hall-standard.svg": "/images/halls/standard.jpg",
  "/images/hall-comfort.svg": "/images/halls/comfort.jpg",
  "/images/hall-vip.svg": "/images/halls/vip.jpg",
  "/images/hall-bootcamp.svg": "/images/halls/bootcamp.jpg",
  "/images/hall-ps5.svg": "/images/halls/playstation.jpg",
  "/images/team-1.svg": "/images/team/team-1.jpg",
  "/images/team-2.svg": "/images/team/team-2.jpg",
  "/images/team-3.svg": "/images/team/team-3.jpg",
  "/images/team-4.svg": "/images/team/team-4.jpg",
  "/images/game-cs2.svg": "/images/games/cs2.jpg",
  "/images/game-dota.svg": "/images/games/dota.jpg",
  "/images/game-valorant.svg": "/images/games/valorant.jpg",
  "/images/game-gta.svg": "/images/games/gta.jpg",
  "/images/game-fortnite.svg": "/images/games/fortnite.jpg",
  "/images/game-apex.svg": "/images/games/apex.jpg",
  "/images/game-fc.svg": "/images/games/fc.jpg",
  "/images/game-minecraft.svg": "/images/games/minecraft.jpg",
};

/** Обновляет пути к картинкам в уже наполненной базе. */
export function upgradeImages() {
  for (const [from, to] of Object.entries(IMAGE_UPGRADES)) {
    db.prepare("UPDATE halls SET image = ? WHERE image = ?").run(to, from);
  }
  for (const row of db.prepare("SELECT id, gallery FROM halls").all()) {
    const gallery = parseJson(row.gallery, []);
    const next = gallery.map((item) => IMAGE_UPGRADES[item] ?? item);
    if (next.some((item, index) => item !== gallery[index])) {
      db.prepare("UPDATE halls SET gallery = ? WHERE id = ?").run(JSON.stringify(next), row.id);
    }
  }
  for (const [from, to] of Object.entries(IMAGE_UPGRADES)) {
    db.prepare("UPDATE tournaments SET image = ? WHERE image = ?").run(to, from);
  }
}

export function seedIfEmpty() {
  seedAdmin();
  seedDemoUser();
  seedHalls();
  seedTournaments();
  upgradeImages();
  deleteExpiredSessions();
}
