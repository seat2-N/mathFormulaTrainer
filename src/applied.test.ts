import { test, expect } from "vitest";
import { applied, numeric, decimal } from "./applied";
import { check, formula, parse, type Expr } from "./math";
import { groups, type Entry } from "./journal";
import { milestones, activity } from "./insights";
function compute(e: Expr, vars: Record<string, number>): number {
  if (typeof e === "string") return vars[e] ?? Number(e);
  const [op, l, r] = e,
    a = compute(l, vars),
    b = compute(r, vars);
  return {
    "+": a + b,
    "-": a - b,
    "*": a * b,
    "/": a / b,
    "^": a ** b,
    "√": Math.sqrt(a),
  }[op]!;
}
test("Прикладные формулы, все шаги и подстановки для 1200 вариантов", () => {
  const topics = new Set();
  for (let n = 0; n < 1200; n++) {
    const { q, value, given, substitution } = applied(0, n, 167);
    topics.add(q.skill);
    const vars = { ...given, [q.target]: value };
    expect(value).toBeGreaterThan(0);
    expect(check(q, formula(q.answer)), q.skill).toBe("ok");
    for (const line of [
      q.eq,
      ...q.steps.filter((s) => s.includes("=")),
      q.target + "=" + q.answer,
    ]) {
      const [a, b] = formula(line)
        .split("=")
        .map((s) => compute(parse(s), vars));
      expect(a, line).toBeCloseTo(b);
    }
    expect(compute(parse(substitution), {})).toBeCloseTo(value);
    expect(numeric(decimal(value), value)).toBe("ok");
  }
  expect(topics.size).toBe(12);
});
test("Числовой ответ отличает неверное вычисление от ошибки ввода", () => {
  for (const a of ["2.5", "2,50", " 2,5 "]) expect(numeric(a, 2.5)).toBe("ok");
  for (const a of ["", "2.", "2,5ч", "2+5", "0xF"])
    expect(numeric(a, 2.5)).toBe("invalid");
  expect(numeric("5", 2.5)).toBe("wrong");
});
test("Два этапа учитываются как одно задание. Достижения сохраняются после ошибки", () => {
  const q = applied(0, 0, 0).q;
  const rows: Entry[] = [];
  const time = new Date(2026, 1, 1, 12);
  for (let i = 0; i < 6; i++)
    for (const status of ["formula", "ok"] as const)
      rows.push({
        index: i,
        time: +time + i,
        mode: "oge",
        name: "А",
        input: "",
        status,
        attempt: i === 5 ? 2 : 1,
        session: "1",
        q,
        hints: 0,
      });
  const data = groups(rows);
  expect(data[0].result).toBe("retry");
  expect(milestones(data).best).toBe(5);
  const days = activity(data, 7, new Date(2026, 1, 2));
  expect(days[5]).toMatchObject({ total: 6, solo: 5, solved: 6 });
  expect(days[6].total).toBe(0);
});
