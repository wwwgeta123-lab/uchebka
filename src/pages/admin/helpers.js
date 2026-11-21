import {
  BOOKING_STATUS_LABELS,
  REGISTRATION_STATUS_LABELS,
  TOURNAMENT_STATUS_LABELS,
  formatDateTime,
  formatTournamentDate,
  formatVisit,
} from "../../utils/format.js";

export {
  BOOKING_STATUS_LABELS,
  REGISTRATION_STATUS_LABELS,
  TOURNAMENT_STATUS_LABELS,
  formatDateTime,
  formatTournamentDate,
  formatVisit,
};

export const STATUS_LABELS = BOOKING_STATUS_LABELS;

export const STATUS_FILTERS = [
  { value: "", label: "Все" },
  { value: "new", label: "Новые" },
  { value: "confirmed", label: "Подтверждённые" },
  { value: "completed", label: "Завершённые" },
  { value: "cancelled", label: "Отменённые" },
];

export const TOURNAMENT_STATUS_FILTERS = [
  { value: "", label: "Все" },
  { value: "announced", label: "Анонсы" },
  { value: "registration", label: "Регистрация" },
  { value: "live", label: "Идут" },
  { value: "finished", label: "Завершены" },
];

export function linesToArray(value) {
  return String(value ?? "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

export function arrayToLines(value) {
  return Array.isArray(value) ? value.join("\n") : "";
}

export function linesToPairs(value) {
  return linesToArray(value)
    .map((line) => {
      const [label, ...rest] = line.split("|");
      return { label: label.trim(), value: rest.join("|").trim() };
    })
    .filter((pair) => pair.label || pair.value);
}

export function pairsToLines(value) {
  if (!Array.isArray(value)) return "";
  return value.map((pair) => `${pair.label} | ${pair.value}`).join("\n");
}
