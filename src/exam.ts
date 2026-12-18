import { check } from "./math";
import { task, generate, skillsFor } from "./tasks";
import type { Entry } from "./journal";
export const modes = {
  training: "Тренировка",
  oge: "ОГЭ",
  diagnostic: "Диагностика",
  exam: "Контрольная",
  review: "Работа над ошибками",
};
export type Mode = keyof typeof modes;
export type Draft = {
  bank?: 2;
  session: string;
  mode: "diagnostic" | "exam";
  seed: number;
  level: number;
  index: number;
  answers: string[];
};
export function draft(mode: Draft["mode"], level = 0): Draft {
  return {
    bank: 2,
    session: crypto.randomUUID(),
    mode,
    seed: Math.floor(Math.random() * 25000),
    level: mode === "diagnostic" ? 0 : level,
    index: 0,
    answers: Array(mode === "exam" ? 20 : 10).fill(""),
  };
}
export function validDraft(d: Draft) {
  return (
    (d.bank === undefined || d.bank === 2) &&
    (d.mode === "diagnostic" || d.mode === "exam") &&
    typeof d.session === "string" &&
    d.session.length > 0 &&
    Number.isInteger(d.seed) &&
    d.seed >= 0 &&
    d.seed < 25000 &&
    Number.isInteger(d.level) &&
    d.level >= 0 &&
    d.level <= (d.mode === "exam" ? 5 : 0) &&
    Array.isArray(d.answers) &&
    d.answers.length === (d.mode === "exam" ? 20 : 10) &&
    d.answers.every((a) => typeof a === "string") &&
    Number.isInteger(d.index) &&
    d.index >= 0 &&
    d.index < d.answers.length
  );
}
export function question(d: Draft, index = d.index) {
  const level = d.level || 1 + Math.floor(index / (d.answers.length / 5));
  if (d.bank === 2) {
    const i = d.level ? index : index % (d.answers.length / 5);
    return generate(
      level,
      (d.seed + level * 37 + i) % skillsFor(level).length,
      d.seed + level * 37 + i,
    );
  }
  return task(
    level,
    d.level ? index : index % (d.answers.length / 5),
    d.seed + level * 37,
  );
}
export function evaluate(d: Draft, index: number) {
  const input = d.answers[index];
  return input.trim() ? check(question(d, index), input) : "skip";
}
export function finish(d: Draft, name: string, time: number): Entry[] {
  return d.answers.map((input, index) => {
    const status = evaluate(d, index);
    if (
      status !== "skip" &&
      status !== "ok" &&
      status !== "wrong" &&
      status !== "domain"
    )
      throw Error("Unverified input");
    return {
      name,
      time,
      index,
      q: question(d, index),
      mode: d.mode,
      session: d.session,
      input,
      status,
      attempt: status === "skip" ? 0 : 1,
      hints: 0,
    };
  });
}
export function grade(correct: number, total: number) {
  const ratio = correct / total;
  return ratio >= 0.9 ? 5 : ratio >= 0.7 ? 4 : ratio >= 0.5 ? 3 : 2;
}
