import Dexie, { type Table } from "dexie";
import type { Entry } from "./journal";
export const levels = [
  "Простые действия",
  "Два действия",
  "Скобки и дроби",
  "Степени и корни",
  "Общий множитель",
];
export const messages = {
  ok: "Верно! Можно идти дальше.",
  wrong: "Пока не получилось. Проверь порядок действий.",
  target: "Справа осталась искомая буква.",
  variable: "Проверь буквы в формуле.",
  input: "Проверь скобки и заполни все части выражения.",
  zero: "Знаменатель равен нулю. Делить на ноль нельзя.",
  domain:
    "Твой знаменатель может обратиться в ноль при допустимых значениях букв.",
  unknown:
    "Не удалось проверить эту запись. Попробуй другую форму. Попытка не засчитана.",
  skip: "Пропуск",
  hint: "Подсказка",
  solution: "Разбор",
};
export type Status = keyof typeof messages;
export const db = new Dexie("vyrazi");
db.version(1).stores({ events: "++id,name" });
export const events: Table<Entry, number> = db.table("events");
export const fresh = (level = 1, length = 10) => ({
  level,
  length,
  seed: Math.floor(Math.random() * 25000),
  session: crypto.randomUUID(),
  index: 0,
  hints: 0,
  attempt: 0,
  solved: false,
  count: 0,
  answer: "",
});
