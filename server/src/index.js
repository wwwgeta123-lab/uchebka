import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createToken, verifyPassword } from "./auth.js";
import {
  db,
  seedIfEmpty,
  listHalls,
  findHallBySlug,
  findHallById,
  insertHall,
  updateHall,
  deleteHall,
  userFromRow,
  findUserByLogin,
  findUserByEmail,
  findUserRowById,
  insertUser,
  updateUserProfile,
  updateUserPassword,
  touchUserLogin,
  createUserSession,
  findUserBySession,
  deleteUserSession,
  listUsers,
  setUserBlocked,
  adjustUserBonus,
  deleteUser,
  listBookings,
  findBookingById,
  insertBooking,
  setBookingStatus,
  deleteBooking,
  userBookingStats,
  listBonusTransactions,
  bookingBonus,
  levelInfo,
  listTournaments,
  findTournamentBySlug,
  findTournamentById,
  insertTournament,
  updateTournament,
  deleteTournament,
  registrationFromRow,
  listRegistrations,
  findRegistrationByUser,
  findRegistrationByContact,
  insertRegistration,
  setRegistrationStatus,
  deleteRegistration,
} from "./db.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 4000;
const CLIENT_DIST = path.join(__dirname, "..", "..", "dist");

seedIfEmpty();

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "200kb" }));

/* --- Сессии --------------------------------------------------------------- */

const ADMIN_COOKIE = "nexus_session";
const USER_COOKIE = "nexus_user";
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function parseCookies(header = "") {
  return header.split(";").reduce((acc, part) => {
    const index = part.indexOf("=");
    if (index > 0) {
      const key = part.slice(0, index).trim();
      const value = part.slice(index + 1).trim();
      try {
        acc[key] = decodeURIComponent(value);
      } catch {
        acc[key] = value;
      }
    }
    return acc;
  }, {});
}

function currentAdmin(req) {
  const token = parseCookies(req.headers.cookie)[ADMIN_COOKIE];
  if (!token) return null;
  return (
    db
      .prepare(
        `SELECT a.id, a.login FROM sessions s
         JOIN admins a ON a.id = s.admin_id
         WHERE s.token = ? AND s.expires_at > ?`
      )
      .get(token, new Date().toISOString()) ?? null
  );
}

function requireAdmin(req, res, next) {
  const admin = currentAdmin(req);
  if (!admin) return res.status(401).json({ error: "Требуется вход в админку" });
  req.admin = admin;
  next();
}

function currentUserRow(req) {
  const token = parseCookies(req.headers.cookie)[USER_COOKIE];
  if (!token) return null;
  return findUserBySession(token);
}

function requireUser(req, res, next) {
  const row = currentUserRow(req);
  if (!row) return res.status(401).json({ error: "Войдите в аккаунт" });
  if (row.is_blocked) {
    return res.status(403).json({ error: "Аккаунт заблокирован. Свяжитесь с администратором клуба." });
  }
  req.userRow = row;
  req.user = userFromRow(row);
  next();
}

function optionalUser(req, _res, next) {
  const row = currentUserRow(req);
  req.userRow = row && !row.is_blocked ? row : null;
  req.user = req.userRow ? userFromRow(req.userRow) : null;
  next();
}

function startUserSession(res, userId) {
  const token = createToken();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
  createUserSession(token, userId, expiresAt);
  res.cookie(USER_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_MS,
  });
}

/* --- Валидация ------------------------------------------------------------ */

const BOOKING_STATUSES = ["new", "confirmed", "completed", "cancelled"];
const TOURNAMENT_STATUSES = ["announced", "registration", "live", "finished"];
const REGISTRATION_STATUSES = ["pending", "confirmed", "cancelled"];
const MESSAGE_TOPICS = ["Общий вопрос", "Бронирование", "Турнир", "Бар", "Буткемп"];

function text(value, max = 200) {
  return String(value ?? "").trim().slice(0, max);
}

function digits(value) {
  return String(value ?? "").replace(/\D/g, "");
}

function isDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00`);
  return !Number.isNaN(date.getTime());
}

function isTime(value) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
}

function normalizeStrings(value) {
  if (!Array.isArray(value)) return [];
  return value.map((item) => text(item, 300)).filter(Boolean);
}

function normalizePairs(value) {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => ({ label: text(item?.label, 120), value: text(item?.value, 120) }))
    .filter((item) => item.label || item.value);
}

function readHallBody(body = {}) {
  return {
    slug: text(body.slug, 40).toLowerCase(),
    name: text(body.name, 60),
    tagline: text(body.tagline, 80),
    badge: text(body.badge, 60),
    price: Number(body.price),
    unit: text(body.unit, 40) || "₽ / час",
    seats: Number(body.seats),
    image: text(body.image, 200),
    description: text(body.description, 2000),
    specs: normalizeStrings(body.specs),
    panel: normalizePairs(body.panel),
    prices: normalizePairs(body.prices),
    rules: normalizeStrings(body.rules),
    gallery: normalizeStrings(body.gallery),
    isActive: body.isActive !== false,
    sort: Number.isFinite(Number(body.sort)) ? Number(body.sort) : 0,
  };
}

function validateHall(hall) {
  const errors = [];
  if (!/^[a-z0-9-]{2,40}$/.test(hall.slug)) {
    errors.push("Слаг: латиница, цифры и дефис, от 2 до 40 символов");
  }
  if (hall.name.length < 2) errors.push("Укажите название зала");
  if (!Number.isFinite(hall.price) || hall.price < 0) errors.push("Цена должна быть числом");
  if (!Number.isFinite(hall.seats) || hall.seats < 1) errors.push("Мест должно быть не меньше одного");
  return errors;
}

function readTournamentBody(body = {}) {
  return {
    slug: text(body.slug, 60).toLowerCase(),
    title: text(body.title, 100),
    game: text(body.game, 60),
    format: text(body.format, 80),
    startsAt: text(body.startsAt, 20),
    prize: text(body.prize, 40),
    entryFee: Number.isFinite(Number(body.entryFee)) ? Math.max(0, Number(body.entryFee)) : 0,
    seats: Number(body.seats),
    description: text(body.description, 2000),
    image: text(body.image, 200),
    status: TOURNAMENT_STATUSES.includes(body.status) ? body.status : "announced",
    isActive: body.isActive !== false,
    sort: Number.isFinite(Number(body.sort)) ? Number(body.sort) : 0,
  };
}

function validateTournament(tournament) {
  const errors = [];
  if (!/^[a-z0-9-]{2,60}$/.test(tournament.slug)) {
    errors.push("Слаг: латиница, цифры и дефис, от 2 до 60 символов");
  }
  if (tournament.title.length < 2) errors.push("Укажите название турнира");
  if (tournament.game.length < 2) errors.push("Укажите игру");
  if (!tournament.startsAt || Number.isNaN(new Date(tournament.startsAt).getTime())) {
    errors.push("Укажите дату и время турнира");
  }
  if (!Number.isFinite(tournament.seats) || tournament.seats < 2) {
    errors.push("Мест должно быть не меньше двух");
  }
  return errors;
}

function messageFromRow(row) {
  return {
    id: row.id,
    name: row.name,
    contact: row.contact,
    text: row.text,
    topic: row.topic ?? "Общий вопрос",
    userId: row.user_id,
    isRead: Boolean(row.is_read),
    createdAt: row.created_at,
  };
}

/* --- Публичное API -------------------------------------------------------- */

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.get("/api/halls", (_req, res) => {
  res.json(listHalls());
});

app.get("/api/halls/:slug", (req, res) => {
  const hall = findHallBySlug(req.params.slug);
  if (!hall || !hall.isActive) {
    return res.status(404).json({ error: "Зал не найден" });
  }
  res.json(hall);
});

app.post("/api/bookings", optionalUser, (req, res) => {
  const body = req.body ?? {};
  const name = text(body.name, 60) || req.user?.nickname || "";
  const phone = text(body.phone, 25) || req.user?.phone || "";
  const hallSlug = text(body.hall, 40);
  const guests = Number(body.guests);
  const visitDate = text(body.visitDate, 10);
  const visitTime = text(body.visitTime, 5);
  const duration = Number(body.duration);
  const comment = text(body.comment, 500);

  const errors = [];
  if (name.length < 2) errors.push("Укажите, как к вам обращаться");
  if (digits(phone).length < 10) errors.push("Укажите телефон целиком");
  if (!isDate(visitDate)) errors.push("Выберите дату визита");
  if (!isTime(visitTime)) errors.push("Выберите время визита");
  if (!Number.isInteger(guests) || guests < 1 || guests > 12) errors.push("Гостей — от 1 до 12");
  if (!Number.isInteger(duration) || duration < 1 || duration > 12) {
    errors.push("Длительность — от 1 до 12 часов");
  }

  const hall = findHallBySlug(hallSlug);
  if (!hall || !hall.isActive) errors.push("Выберите зал");

  if (errors.length) return res.status(400).json({ errors });

  const totalPrice = hall.price * duration;
  const booking = insertBooking({
    name,
    phone,
    hallId: hall.id,
    hallName: hall.name,
    guests,
    visitDate,
    visitTime,
    duration,
    totalPrice,
    comment,
    userId: req.user?.id ?? null,
  });

  res.status(201).json({
    booking,
    totalPrice,
    bonusPreview: req.user ? bookingBonus(booking) : 0,
    message: req.user
      ? "Бронь создана и добавлена в личный кабинет. Администратор подтвердит её по телефону."
      : "Заявка принята. Администратор позвонит, чтобы подтвердить бронь. Войдите в аккаунт, чтобы видеть брони и получать бонусы.",
  });
});

app.post("/api/messages", optionalUser, (req, res) => {
  const body = req.body ?? {};
  const name = text(body.name, 60) || req.user?.nickname || "";
  const contact = text(body.contact, 120) || req.user?.email || "";
  const messageText = text(body.text, 1000);
  const topic = MESSAGE_TOPICS.includes(body.topic) ? body.topic : "Общий вопрос";

  const errors = [];
  if (name.length < 2) errors.push("Укажите имя");
  if (contact.length < 5) errors.push("Оставьте телефон или почту для ответа");
  if (messageText.length < 5) errors.push("Напишите сообщение");

  if (errors.length) return res.status(400).json({ errors });

  const info = db
    .prepare("INSERT INTO messages (name, contact, text, topic, user_id) VALUES (?, ?, ?, ?, ?)")
    .run(name, contact, messageText, topic, req.user?.id ?? null);

  res.status(201).json({
    id: Number(info.lastInsertRowid),
    message: "Сообщение отправлено. Ответим в рабочее время.",
  });
});

/* --- Аккаунты ------------------------------------------------------------- */

app.post("/api/auth/register", (req, res) => {
  const body = req.body ?? {};
  const nickname = text(body.nickname, 40);
  const email = text(body.email, 120).toLowerCase();
  const phone = text(body.phone, 25);
  const password = String(body.password ?? "");

  const errors = [];
  if (nickname.length < 2) errors.push("Никнейм — от 2 символов");
  if (!isEmail(email)) errors.push("Укажите корректную почту");
  if (digits(phone).length < 10) errors.push("Укажите телефон целиком");
  if (password.length < 6) errors.push("Пароль — не меньше 6 символов");
  if (findUserByEmail(email)) errors.push("Аккаунт с такой почтой уже существует");

  const phoneClash = db
    .prepare("SELECT id FROM users WHERE REPLACE(REPLACE(REPLACE(phone, ' ', ''), '(', ''), ')', '') LIKE ?")
    .get(`%${digits(phone).slice(-10)}`);
  if (phoneClash) errors.push("Аккаунт с таким телефоном уже существует");

  if (errors.length) return res.status(400).json({ errors });

  const created = insertUser({ nickname, email, phone, password });
  startUserSession(res, created.id);
  touchUserLogin(created.id);
  res.status(201).json({ user: userFromRow(findUserRowById(created.id)) });
});

app.post("/api/auth/login", (req, res) => {
  const login = text(req.body?.login, 120);
  const password = String(req.body?.password ?? "");
  const row = findUserByLogin(login);

  if (!row || !verifyPassword(password, row.password_hash)) {
    return res.status(401).json({ error: "Неверная почта, телефон или пароль" });
  }
  if (row.is_blocked) {
    return res.status(403).json({ error: "Аккаунт заблокирован. Свяжитесь с администратором клуба." });
  }

  startUserSession(res, row.id);
  touchUserLogin(row.id);
  res.json({ user: userFromRow(findUserRowById(row.id)) });
});

app.post("/api/auth/logout", (req, res) => {
  const token = parseCookies(req.headers.cookie)[USER_COOKIE];
  if (token) deleteUserSession(token);
  res.clearCookie(USER_COOKIE, { path: "/" });
  res.json({ ok: true });
});

app.get("/api/auth/me", requireUser, (req, res) => {
  res.json({ user: req.user });
});

app.patch("/api/auth/profile", requireUser, (req, res) => {
  const body = req.body ?? {};
  const nickname = text(body.nickname, 40);
  const email = text(body.email, 120).toLowerCase();
  const phone = text(body.phone, 25);

  const errors = [];
  if (nickname.length < 2) errors.push("Никнейм — от 2 символов");
  if (!isEmail(email)) errors.push("Укажите корректную почту");
  if (digits(phone).length < 10) errors.push("Укажите телефон целиком");

  const emailClash = db
    .prepare("SELECT id FROM users WHERE email = ? AND id <> ?")
    .get(email, req.userRow.id);
  if (emailClash) errors.push("Эта почта уже используется");

  if (errors.length) return res.status(400).json({ errors });

  const updated = updateUserProfile(req.userRow.id, { nickname, email, phone });
  res.json({ user: updated });
});

app.post("/api/auth/password", requireUser, (req, res) => {
  const currentPassword = String(req.body?.currentPassword ?? "");
  const newPassword = String(req.body?.newPassword ?? "");

  const errors = [];
  if (!verifyPassword(currentPassword, req.userRow.password_hash)) {
    errors.push("Текущий пароль указан неверно");
  }
  if (newPassword.length < 6) errors.push("Новый пароль — не меньше 6 символов");
  if (errors.length) return res.status(400).json({ errors });

  updateUserPassword(req.userRow.id, newPassword);
  res.json({ ok: true, message: "Пароль обновлён" });
});

app.get("/api/account/overview", requireUser, (req, res) => {
  res.json({
    user: req.user,
    stats: userBookingStats(req.userRow.id),
  });
});

app.get("/api/account/bookings", requireUser, (req, res) => {
  res.json(listBookings({ userId: req.userRow.id }));
});

app.post("/api/account/bookings/:id/cancel", requireUser, (req, res) => {
  const booking = findBookingById(Number(req.params.id));
  if (!booking || booking.userId !== req.userRow.id) {
    return res.status(404).json({ error: "Бронь не найдена" });
  }
  if (!["new", "confirmed"].includes(booking.status)) {
    return res.status(400).json({ error: "Эту бронь уже нельзя отменить" });
  }
  res.json(setBookingStatus(booking.id, "cancelled"));
});

app.get("/api/account/bonus", requireUser, (req, res) => {
  res.json({
    balance: req.user.bonusPoints,
    level: req.user.level,
    levelLabel: req.user.label,
    nextLevel: req.user.nextLevel,
    toNextLevel: req.user.toNextLevel,
    progress: req.user.progress,
    totalSpent: req.user.totalSpent,
    transactions: listBonusTransactions(req.userRow.id),
  });
});

/* --- Турниры (публичные) -------------------------------------------------- */

app.get("/api/tournaments", (_req, res) => {
  res.json(listTournaments());
});

app.get("/api/tournaments/:slug", optionalUser, (req, res) => {
  const tournament = findTournamentBySlug(req.params.slug);
  if (!tournament || !tournament.isActive) {
    return res.status(404).json({ error: "Турнир не найден" });
  }
  const myRegistration = req.user
    ? findRegistrationByUser(tournament.id, req.user.id)
    : null;
  res.json({
    ...tournament,
    myRegistration: myRegistration ? registrationFromRow(myRegistration) : null,
  });
});

app.post("/api/tournaments/:id/register", optionalUser, (req, res) => {
  const tournament = findTournamentById(Number(req.params.id));
  if (!tournament || !tournament.isActive) {
    return res.status(404).json({ error: "Турнир не найден" });
  }
  if (["finished", "live"].includes(tournament.status)) {
    return res.status(400).json({ error: "Регистрация на этот турнир уже закрыта" });
  }

  const body = req.body ?? {};
  const teamName = text(body.teamName, 60);
  const nickname = text(body.nickname, 40) || req.user?.nickname || "";
  const contact = text(body.contact, 120) || req.user?.email || "";

  const errors = [];
  if (teamName.length < 2) errors.push("Укажите название команды или ник");
  if (nickname.length < 2) errors.push("Укажите игровой ник");
  if (contact.length < 5) errors.push("Оставьте телефон или почту");
  if (tournament.seatsLeft <= 0) errors.push("Свободных мест на турнире не осталось");

  if (req.user && findRegistrationByUser(tournament.id, req.user.id)) {
    errors.push("Вы уже зарегистрированы на этот турнир");
  } else if (findRegistrationByContact(tournament.id, contact)) {
    errors.push("Заявка с таким контактом уже есть");
  }

  if (errors.length) return res.status(400).json({ errors });

  const registration = insertRegistration({
    tournamentId: tournament.id,
    userId: req.user?.id ?? null,
    teamName,
    nickname,
    contact,
    status: "pending",
  });

  res.status(201).json({
    registration,
    message: "Заявка на турнир отправлена. Администратор подтвердит участие и напишет вам.",
  });
});

/* --- Админка: вход -------------------------------------------------------- */

app.post("/api/admin/login", (req, res) => {
  const login = text(req.body?.login, 60).toLowerCase();
  const password = String(req.body?.password ?? "");
  const admin = db.prepare("SELECT * FROM admins WHERE login = ?").get(login);

  if (!admin || !verifyPassword(password, admin.password_hash)) {
    return res.status(401).json({ error: "Неверный логин или пароль" });
  }

  const token = createToken();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
  db.prepare("INSERT INTO sessions (token, admin_id, expires_at) VALUES (?, ?, ?)").run(
    token,
    admin.id,
    expiresAt
  );

  res.cookie(ADMIN_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_MS,
  });
  res.json({ login: admin.login });
});

app.post("/api/admin/logout", (req, res) => {
  const token = parseCookies(req.headers.cookie)[ADMIN_COOKIE];
  if (token) db.prepare("DELETE FROM sessions WHERE token = ?").run(token);
  res.clearCookie(ADMIN_COOKIE, { path: "/" });
  res.json({ ok: true });
});

app.get("/api/admin/me", requireAdmin, (req, res) => {
  res.json({ login: req.admin.login });
});

/* --- Админка: данные ------------------------------------------------------ */

app.get("/api/admin/stats", requireAdmin, (_req, res) => {
  const rows = db.prepare("SELECT status, COUNT(*) AS count FROM bookings GROUP BY status").all();
  const counts = { new: 0, confirmed: 0, completed: 0, cancelled: 0 };
  for (const row of rows) counts[row.status] = row.count;
  const total = Object.values(counts).reduce((sum, value) => sum + value, 0);

  const revenue = db
    .prepare(
      "SELECT COALESCE(SUM(total_price), 0) AS sum FROM bookings WHERE status IN ('confirmed', 'completed')"
    )
    .get().sum;
  const unread = db.prepare("SELECT COUNT(*) AS c FROM messages WHERE is_read = 0").get().c;
  const messages = db.prepare("SELECT COUNT(*) AS c FROM messages").get().c;
  const halls = db.prepare("SELECT COUNT(*) AS c FROM halls WHERE is_active = 1").get().c;
  const users = db.prepare("SELECT COUNT(*) AS c FROM users").get().c;
  const blockedUsers = db.prepare("SELECT COUNT(*) AS c FROM users WHERE is_blocked = 1").get().c;
  const tournaments = db.prepare("SELECT COUNT(*) AS c FROM tournaments WHERE is_active = 1").get().c;
  const registrations = db
    .prepare("SELECT COUNT(*) AS c FROM tournament_registrations WHERE status = 'pending'")
    .get().c;

  res.json({
    bookings: { ...counts, total, revenue },
    messages: { unread, total: messages },
    halls,
    users: { total: users, blocked: blockedUsers },
    tournaments: { total: tournaments, pendingRegistrations: registrations },
  });
});

app.get("/api/admin/bookings", requireAdmin, (req, res) => {
  const status = text(req.query.status, 20);
  res.json(
    listBookings({
      status: status && BOOKING_STATUSES.includes(status) ? status : undefined,
    })
  );
});

app.patch("/api/admin/bookings/:id", requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const status = text(req.body?.status, 20);
  if (!BOOKING_STATUSES.includes(status)) {
    return res.status(400).json({ error: "Неизвестный статус заявки" });
  }
  const updated = setBookingStatus(id, status);
  if (!updated) return res.status(404).json({ error: "Заявка не найдена" });
  res.json(updated);
});

app.delete("/api/admin/bookings/:id", requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!deleteBooking(id)) return res.status(404).json({ error: "Заявка не найдена" });
  res.json({ ok: true });
});

app.get("/api/admin/messages", requireAdmin, (_req, res) => {
  const rows = db
    .prepare("SELECT * FROM messages ORDER BY created_at DESC, id DESC LIMIT 300")
    .all();
  res.json(rows.map(messageFromRow));
});

app.patch("/api/admin/messages/:id", requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const isRead = req.body?.isRead ? 1 : 0;
  const info = db.prepare("UPDATE messages SET is_read = ? WHERE id = ?").run(isRead, id);
  if (info.changes === 0) return res.status(404).json({ error: "Сообщение не найдено" });
  res.json(messageFromRow(db.prepare("SELECT * FROM messages WHERE id = ?").get(id)));
});

app.delete("/api/admin/messages/:id", requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const info = db.prepare("DELETE FROM messages WHERE id = ?").run(id);
  if (info.changes === 0) return res.status(404).json({ error: "Сообщение не найдено" });
  res.json({ ok: true });
});

app.get("/api/admin/halls", requireAdmin, (_req, res) => {
  res.json(listHalls({ includeInactive: true }));
});

app.post("/api/admin/halls", requireAdmin, (req, res) => {
  const hall = readHallBody(req.body);
  const errors = validateHall(hall);
  if (db.prepare("SELECT id FROM halls WHERE slug = ?").get(hall.slug)) {
    errors.push("Такой слаг уже занят");
  }
  if (errors.length) return res.status(400).json({ errors });
  res.status(201).json(insertHall(hall));
});

app.patch("/api/admin/halls/:id", requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!findHallById(id)) return res.status(404).json({ error: "Зал не найден" });

  const hall = readHallBody(req.body);
  const errors = validateHall(hall);
  const clash = db.prepare("SELECT id FROM halls WHERE slug = ? AND id <> ?").get(hall.slug, id);
  if (clash) errors.push("Такой слаг уже занят");
  if (errors.length) return res.status(400).json({ errors });

  res.json(updateHall(id, hall));
});

app.delete("/api/admin/halls/:id", requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!deleteHall(id)) return res.status(404).json({ error: "Зал не найден" });
  res.json({ ok: true });
});

/* --- Админка: пользователи ------------------------------------------------ */

app.get("/api/admin/users", requireAdmin, (req, res) => {
  res.json(listUsers(text(req.query.search, 120)));
});

app.patch("/api/admin/users/:id", requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!findUserRowById(id)) return res.status(404).json({ error: "Пользователь не найден" });

  if (typeof req.body?.isBlocked === "boolean") {
    setUserBlocked(id, req.body.isBlocked);
  }
  if (req.body?.bonusDelta !== undefined) {
    const delta = Number(req.body.bonusDelta);
    if (!Number.isFinite(delta) || delta === 0) {
      return res.status(400).json({ error: "Укажите число бонусов" });
    }
    adjustUserBonus(id, delta, text(req.body?.bonusReason, 120) || "Корректировка администратором");
  }
  res.json(userFromRow(findUserRowById(id)));
});

app.delete("/api/admin/users/:id", requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!deleteUser(id)) return res.status(404).json({ error: "Пользователь не найден" });
  res.json({ ok: true });
});

/* --- Админка: турниры ----------------------------------------------------- */

app.get("/api/admin/tournaments", requireAdmin, (_req, res) => {
  res.json(listTournaments({ includeInactive: true }));
});

app.post("/api/admin/tournaments", requireAdmin, (req, res) => {
  const tournament = readTournamentBody(req.body);
  const errors = validateTournament(tournament);
  if (db.prepare("SELECT id FROM tournaments WHERE slug = ?").get(tournament.slug)) {
    errors.push("Такой слаг уже занят");
  }
  if (errors.length) return res.status(400).json({ errors });
  res.status(201).json(insertTournament(tournament));
});

app.patch("/api/admin/tournaments/:id", requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!findTournamentById(id)) return res.status(404).json({ error: "Турнир не найден" });

  const tournament = readTournamentBody(req.body);
  const errors = validateTournament(tournament);
  const clash = db
    .prepare("SELECT id FROM tournaments WHERE slug = ? AND id <> ?")
    .get(tournament.slug, id);
  if (clash) errors.push("Такой слаг уже занят");
  if (errors.length) return res.status(400).json({ errors });

  res.json(updateTournament(id, tournament));
});

app.delete("/api/admin/tournaments/:id", requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!deleteTournament(id)) return res.status(404).json({ error: "Турнир не найден" });
  res.json({ ok: true });
});

app.get("/api/admin/tournaments/:id/registrations", requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!findTournamentById(id)) return res.status(404).json({ error: "Турнир не найден" });
  res.json(listRegistrations(id));
});

app.patch("/api/admin/registrations/:id", requireAdmin, (req, res) => {
  const status = text(req.body?.status, 20);
  if (!REGISTRATION_STATUSES.includes(status)) {
    return res.status(400).json({ error: "Неизвестный статус заявки" });
  }
  const updated = setRegistrationStatus(Number(req.params.id), status);
  if (!updated) return res.status(404).json({ error: "Заявка не найдена" });
  res.json(updated);
});

app.delete("/api/admin/registrations/:id", requireAdmin, (req, res) => {
  if (!deleteRegistration(Number(req.params.id))) {
    return res.status(404).json({ error: "Заявка не найдена" });
  }
  res.json({ ok: true });
});

/* --- Статика собранного фронтенда ----------------------------------------- */

if (fs.existsSync(CLIENT_DIST)) {
  app.use(express.static(CLIENT_DIST));
  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api/")) return next();
    res.sendFile(path.join(CLIENT_DIST, "index.html"));
  });
}

app.use("/api", (_req, res) => {
  res.status(404).json({ error: "Метод не найден" });
});

app.use((error, _req, res, _next) => {
  if (error?.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Некорректный JSON в запросе" });
  }
  console.error(error);
  res.status(500).json({ error: "Внутренняя ошибка сервера" });
});

app.listen(PORT, "127.0.0.1", () => {
  console.log(`NEXUS API: http://127.0.0.1:${PORT}`);
});
