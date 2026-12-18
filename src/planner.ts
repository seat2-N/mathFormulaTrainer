import { generate, templates, skillsFor } from "./tasks";
import type { Group } from "./journal";
export const formats = {
  letters: "Буквы",
  integer: "Целые числа",
  fraction: "Обыкновенные дроби",
  mixed: "Числа и буквы",
};
export type Settings = {
  format: keyof typeof formats;
  negative: boolean;
  greek: boolean;
  adaptive: boolean;
  repeat: number;
  topics: string[];
};
export const defaults: Settings = {
  format: "letters",
  negative: false,
  greek: false,
  adaptive: false,
  repeat: 15,
  topics: [],
};
export type Slot = {
  level: number;
  position: number;
  variant: number;
  coefficient: string;
  greek: boolean;
  reason: "normal" | "weak" | "recap" | "retry";
};
export type Plan = { settings: Settings; slots: Slot[] };
export function problem(s: Slot) {
  return generate(s.level, s.position, s.variant, s.coefficient, s.greek);
}
const integer = (v: number) => Number.isSafeInteger(v) && v >= 0;
export function validPlan(p: Plan, level: number, length: number) {
  const s = p.settings;
  return (
    typeof s.format === "string" &&
    Object.hasOwn(formats, s.format) &&
    [s.negative, s.greek, s.adaptive].every((v) => typeof v === "boolean") &&
    integer(s.repeat) &&
    s.repeat <= 50 &&
    Array.isArray(s.topics) &&
    s.topics.every((t) => skillsFor(level).includes(t)) &&
    Array.isArray(p.slots) &&
    p.slots.length === length &&
    p.slots.every(
      (r) =>
        integer(r.level) &&
        r.level >= 1 &&
        r.level <= level &&
        integer(r.position) &&
        r.position < templates(r.level).length &&
        integer(r.variant) &&
        typeof r.greek === "boolean" &&
        typeof r.coefficient === "string" &&
        /^(?:[2-9]|\(-[2-9]\)|\(-?[2-9]\/[2-9]\))?$/.test(r.coefficient) &&
        !(r.level === 4 && r.coefficient.includes("-")) &&
        ["normal", "weak", "recap", "retry"].includes(r.reason),
    )
  );
}
function random(seed: number) {
  let state = seed;
  return (max: number) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor((state / 4294967296) * max);
  };
}
function variant(
  level: number,
  position: number,
  settings: Settings,
  rand: (max: number) => number,
  seen: Set<string>,
  reason: Slot["reason"],
) {
  for (let tries = 0; tries < 500; tries++) {
    const format =
      settings.format === "mixed"
        ? (["letters", "integer", "fraction"] as const)[rand(3)]
        : settings.format;
    const negative = settings.negative && level !== 4 && rand(2) === 1;
    const denominator = 3 + rand(7);
    const number =
      format === "fraction"
        ? 2 + rand(denominator - 2) + "/" + denominator
        : String(2 + rand(8));
    const coefficient =
      format === "letters"
        ? ""
        : format === "fraction" || negative
          ? "(" + (negative ? "-" : "") + number + ")"
          : number;
    const slot = {
      level,
      position,
      variant: rand(240000),
      coefficient,
      greek: settings.greek,
      reason,
    };
    const eq = problem(slot).eq;
    if (!seen.has(eq)) {
      seen.add(eq);
      return slot;
    }
  }
  throw Error(
    "В выбранной теме закончились уникальные формулы. Выбери больше тем или сократи серию.",
  );
}
export function makePlan(
  level: number,
  length: number,
  seed: number,
  settings: Settings,
  history: Group[],
): Plan {
  const rand = random(seed);
  const seen = new Set<string>();
  const available = templates(level)
    .map((_, i) => i)
    .filter(
      (i) =>
        !settings.topics.length ||
        settings.topics.includes(skillsFor(level)[i]),
    );
  if (!available.length) throw Error("Выбери хотя бы одну тему.");
  const previous = [
    ...new Set(
      history
        .filter((g) => g.last.q.level < level && g.result !== "open")
        .map((g) => g.last.q.level),
    ),
  ];
  const recaps = previous.length
    ? Math.round((length * settings.repeat) / 100)
    : 0;
  const weights = skillsFor(level).map((skill) => {
    if (!settings.adaptive) return 1;
    const last = history.filter((g) => g.last.q.skill === skill).slice(0, 6);
    if (last.length >= 3 && last.slice(0, 3).every((g) => g.result === "solo"))
      return 1;
    return 1 + Math.min(2, last.filter((g) => g.result !== "solo").length);
  });
  const usages = weights.map(() => 0);
  const slots: Slot[] = [];
  let last = -1;
  for (let i = 0; i < length; i++) {
    if (
      Math.floor(((i + 1) * recaps) / length) >
      Math.floor((i * recaps) / length)
    ) {
      const l = previous[rand(previous.length)];
      slots.push(
        variant(l, rand(templates(l).length), settings, rand, seen, "recap"),
      );
      last = -1;
      continue;
    }
    const choices = available.filter(
      (p) => available.length === 1 || p !== last,
    );
    const score = (p: number) => (usages[p] + 1) / weights[p];
    const best = Math.min(...choices.map(score));
    const tied = choices.filter((p) => score(p) === best);
    const position = tied[rand(tied.length)];
    usages[position]++;
    slots.push(
      variant(
        level,
        position,
        settings,
        rand,
        seen,
        weights[position] > 1 ? "weak" : "normal",
      ),
    );
    last = position;
  }
  return { settings, slots };
}
// Swap a later exercise into the repetition window when possible. Keep the
// scheduled number of earlier-level tasks and never rewrite a visited slot.
export function retry(plan: Plan, index: number, seed: number): Plan {
  if (!plan.settings.adaptive) return plan;
  const from = plan.slots[index];
  if (from.reason === "recap") return plan;
  const slots = plan.slots.slice();
  const target = slots.findIndex(
    (s, i) =>
      i >= index + 6 &&
      i <= index + 11 &&
      s.reason !== "recap" &&
      s.reason !== "retry",
  );
  if (target < 0) return plan;
  const match = slots.findIndex(
    (s, i) =>
      i >= target &&
      s.level === from.level &&
      s.position === from.position &&
      s.reason !== "retry",
  );
  if (match >= 0) {
    const next = slots[match];
    slots[match] = slots[target];
    slots[target] = { ...next, reason: "retry" };
  } else {
    try {
      slots[target] = variant(
        from.level,
        from.position,
        plan.settings,
        random(seed + index),
        new Set(slots.map((s) => problem(s).eq)),
        "retry",
      );
    } catch {
      return plan;
    }
  }
  return { ...plan, slots };
}

export function mastery(history: Group[], level: number) {
  const recent = history
    .filter((g) => g.last.q.level === level && g.result !== "open")
    .slice(0, 20);
  const solo = recent.filter((g) => g.result === "solo").length;
  return {
    solo,
    total: recent.length,
    ready: recent.length === 20 && solo >= 18,
  };
}
