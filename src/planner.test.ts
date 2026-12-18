import { test, expect } from "vitest";
import { defaults, makePlan, problem, retry, validPlan } from "./planner";
import { task, skillsFor } from "./tasks";
import { groups, type Entry } from "./journal";
import { question, type Draft } from "./exam";
const row = (level: number, index: number, status: Entry["status"]): Entry => ({
  name: "A",
  index,
  time: index,
  session: "a",
  status,
  attempt: 1,
  input: "",
  hints: 0,
  q: task(level, 0),
});
test("Журнал увеличивает вес проблемной темы и регулирует долю повторения", () => {
  const history = groups([
    row(1, 1, "ok"),
    row(3, 2, "skip"),
    row(3, 3, "wrong"),
  ]);
  const settings = { ...defaults, adaptive: true, repeat: 25 };
  const plan = makePlan(3, 100, 124, settings, history);
  expect(plan.slots.filter((s) => s.level === 1)).toHaveLength(25);
  const count = (position: number) =>
    plan.slots.filter((s) => s.level === 3 && s.position === position).length;
  expect(count(0)).toBeGreaterThan(count(1) * 2);
  const next = retry(plan, 0, 124);
  expect(next.slots.slice(0, 6)).toEqual(plan.slots.slice(0, 6));
  expect(
    next.slots
      .slice(6, 12)
      .some(
        (s) => s.reason === "retry" && s.position === plan.slots[0].position,
      ),
  ).toBe(true);
  expect(new Set(next.slots.map((s) => problem(s).eq)).size).toBe(100);
});
test("Каждую тему можно тренировать отдельно", () => {
  for (let l = 1; l <= 5; l++)
    for (const topic of skillsFor(l)) {
      const p = makePlan(
        l,
        100,
        l,
        {
          ...defaults,
          topics: [topic],
          format: "fraction",
          negative: true,
          greek: true,
        },
        [],
      );
      expect(p.slots.every((s) => problem(s).skill === topic)).toBe(true);
      expect(validPlan(p, l, 100)).toBe(true);
      expect(new Set(p.slots.map((s) => problem(s).eq)).size).toBe(100);
    }
});
test("Черновик без версии сохраняет формулы 1.3", () => {
  const d: Draft = {
    answers: Array(20).fill(""),
    session: "x",
    index: 0,
    level: 3,
    mode: "exam",
    seed: 214,
  };
  for (let i = 0; i < 20; i++) expect(question(d, i)).toEqual(task(3, i, 325));
});

import { mastery } from "./planner";
test("Рекомендация учитывает только последние 20 завершённых задач выбранного уровня", () => {
  const rows = Array.from({ length: 20 }, (_, i) =>
    row(2, i, i < 2 ? "skip" : "ok"),
  );
  expect(mastery(groups(rows.slice(1)), 2).ready).toBe(false);
  expect(
    mastery(groups([...rows, row(3, 20, "skip"), row(2, 21, "wrong")]), 2),
  ).toEqual({ ready: true, solo: 18, total: 20 });
  expect(
    mastery(
      groups([
        ...rows,
        row(2, 20, "skip"),
        row(2, 21, "skip"),
        row(2, 22, "skip"),
      ]),
      2,
    ).ready,
  ).toBe(false);
});
