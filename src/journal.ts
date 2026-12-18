import { validApplied, type AppliedState } from "./applied";
import { type Plan, validPlan } from "./planner";
import { type Draft, type Mode, modes, validDraft } from "./exam";
import { skillsFor } from "./tasks";
import { type Guide, validGuide } from "./lessons";
import { formula, type Problem } from "./math";
export const actions = {
  ok: "Верный ответ",
  formula: "Формула верна",
  wrong: "Неверный ответ",
  domain: "Ошибка в области определения",
  hint: "Подсказка",
  solution: "Открыт разбор",
  skip: "Пропуск",
};
export type Entry = {
  id?: number;
  mode?: Mode;
  applied?: { topic: number; seed: number; numeric: boolean };
  name: string;
  time: number;
  q: Problem;
  input: string;
  status: keyof typeof actions;
  attempt: number;
  hints: number;
  session: string;
  index: number;
};
export const outcomes = {
  solo: "Самостоятельно",
  retry: "Со второй или последующей попытки",
  assisted: "С помощью",
  skip: "Пропущено",
  open: "Не завершено",
  missed: "Неверно",
};
export function groups(rows: Entry[]) {
  const map = new Map<string, Entry[]>();
  // Database order gives the sequence even when several clicks share a timestamp.
  for (const row of rows) {
    const key = JSON.stringify([row.name, row.session, row.index]);
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(row);
  }
  return Array.from(map, ([key, items]) => {
    const last = items[items.length - 1];
    const hints = items.filter((e) => e.status === "hint").length;
    const solution = items.some((e) => e.status === "solution");
    const attempts =
      last.mode === "oge"
        ? items.filter((e) =>
            ["formula", "ok", "wrong", "domain"].includes(e.status),
          ).length
        : items.filter((e) => ["ok", "wrong", "domain"].includes(e.status))
            .length;
    const result: keyof typeof outcomes =
      last.status === "skip"
        ? "skip"
        : (last.mode === "exam" || last.mode === "diagnostic") &&
            last.status !== "ok"
          ? "missed"
          : last.status !== "ok"
            ? "open"
            : solution || hints || last.hints
              ? "assisted"
              : (last.mode !== "oge" && attempts > 1) || last.attempt > 1
                ? "retry"
                : "solo";
    return { key, items, last, hints, solution, attempts, result };
  }).sort(
    (a, b) => b.last.time - a.last.time || (b.last.id ?? 0) - (a.last.id ?? 0),
  );
}
export type Group = ReturnType<typeof groups>[number];
export function csv(data: Group[]) {
  const lines = [
    [
      "Дата",
      "Режим",
      "Уровень",
      "Навык",
      "Формула",
      "Выразить",
      "Итог",
      "Попыток",
      "Подсказок",
      "Разбор",
    ],
    ...data.map(({ last: r, result, hints, solution, attempts }) => [
      new Date(r.time).toLocaleString("ru"),
      modes[r.mode ?? "training"],
      r.q.level,
      r.q.skill,
      r.q.eq,
      r.q.target,
      outcomes[result],
      attempts,
      hints,
      solution ? "Да" : "Нет",
    ]),
  ];
  return (
    "\uFEFF" +
    lines
      .map((line) =>
        line
          .map(
            (v) =>
              '"' +
              String(v)
                .replace(/^\s*[=+@-]/, "'$&")
                .replaceAll('"', '""') +
              '"',
          )
          .join(";"),
      )
      .join("\r\n")
  );
}
type Session = {
  plan?: Plan;
  level: number;
  length: number;
  index: number;
  session: string;
  seed: number;
  solved: boolean;
  answer: string;
  attempt: number;
  count: number;
  hints: number;
};
export type Profile = {
  name: string;
  state: Session | null;
  oge?: AppliedState | null;
  guide?: Guide | null;
  bridge?: Session | null;
  rows: Entry[];
  draft?: Draft | null;
  review?: (Session & { skill: string }) | null;
};
const str = (v: unknown) => typeof v === "string";
const nat = (v: number) => Number.isSafeInteger(v) && v >= 0;
const level = (v: number) => nat(v) && v >= 1 && v <= 5;
export function readBackup(text: string): Profile[] {
  const copy = JSON.parse(text);
  const invalid = () => {
    throw Error("invalid");
  };
  if (
    copy?.format !== "vyrazi" ||
    copy.version !== 1 ||
    !Array.isArray(copy.profiles) ||
    !copy.profiles.length
  )
    invalid();
  const profiles: Profile[] = copy.profiles;
  const seen = new Set<string>();
  for (const {
    name,
    state,
    rows,
    bridge,
    guide,
    draft,
    review,
    oge,
  } of profiles) {
    if (!str(name) || !name.trim() || seen.has(name) || !Array.isArray(rows))
      invalid();
    seen.add(name);
    if (oge != null && !validApplied(oge)) invalid();
    if (
      state?.plan !== undefined &&
      !validPlan(state.plan, state.level, state.length)
    )
      invalid();
    if (draft != null && !validDraft(draft)) invalid();
    if (
      review != null &&
      (!level(review.level) ||
        review.length !== 5 ||
        !skillsFor(review.level).includes(review.skill))
    )
      invalid();
    if (guide != null && !validGuide(guide)) invalid();
    if (bridge != null && (bridge.length !== 5 || bridge.level > 3)) invalid();
    for (const s of [state, bridge ?? null, review ?? null])
      if (
        s !== null &&
        (!str(s.session) ||
          !s.session ||
          !level(s.level) ||
          ![5, 10, 15, 20, 50, 100].includes(s.length) ||
          s.index > s.length ||
          s.count > s.length ||
          ![s.index, s.seed, s.count, s.attempt, s.hints].every(nat) ||
          typeof s.solved !== "boolean" ||
          !str(s.answer))
      )
        invalid();
    for (const r of rows) {
      if (
        r.name !== name ||
        (r.applied !== undefined &&
          (!nat(r.applied.topic) ||
            r.applied.topic > 3 ||
            !nat(r.applied.seed) ||
            r.applied.seed >= 25000 ||
            typeof r.applied.numeric !== "boolean")) ||
        (r.mode !== undefined &&
          (!str(r.mode) || !Object.hasOwn(modes, r.mode))) ||
        !str(r.session) ||
        !r.session ||
        ![r.index, r.time, r.attempt, r.hints].every(nat) ||
        r.time > 8640000000000000 ||
        !str(r.input) ||
        !str(r.status) ||
        !Object.hasOwn(actions, r.status)
      )
        invalid();
      const q = r.q;
      if (
        !level(q.level) ||
        !str(q.skill) ||
        !str(q.target) ||
        !/^[a-zA-Z]$/.test(q.target) ||
        !str(q.eq) ||
        q.eq.split("=").length !== 2 ||
        !str(q.answer) ||
        !Array.isArray(q.steps) ||
        !q.steps.every(str) ||
        !Array.isArray(q.nonzero) ||
        !q.nonzero.every(str) ||
        typeof q.positive !== "boolean"
      )
        invalid();
      formula(q.eq);
      formula(q.answer);
    }
  }
  return profiles;
}
export function importedNames(existing: string[], profiles: Profile[]) {
  const used = new Set(existing);
  return profiles.map((p) => {
    let name = p.name;
    for (let n = 2; used.has(name); n++) name = p.name + " (" + n + ")";
    used.add(name);
    return name;
  });
}
