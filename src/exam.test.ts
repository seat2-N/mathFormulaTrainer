import { test, expect } from "vitest";
import { draft, question, finish, grade } from "./exam";
import { groups, readBackup } from "./journal";
import { skillsFor, similar } from "./tasks";
test("Варианты сбалансированы, без дубликатов, с проверяемыми ответами", () => {
  for (const level of [0, 1, 2, 3, 4, 5, 6]) {
    const d = level === 6 ? draft("diagnostic") : draft("exam", level);
    const questions = d.answers.map((_, i) => question(d, i));
    expect(new Set(questions.map((q) => q.eq)).size).toBe(questions.length);
    if (!d.level)
      for (let l = 1; l <= 5; l++)
        expect(questions.filter((q) => q.level === l)).toHaveLength(
          questions.length / 5,
        );
    else expect(questions.every((q) => q.level === level)).toBe(true);
    d.answers = questions.map((q) => q.answer);
    expect(finish(d, "A", 1).every((e) => e.status === "ok")).toBe(true);
  }
});
test("Незавершённый ввод не оценивается, пропуски и ошибки различаются", () => {
  const d = draft("diagnostic");
  d.answers[0] = "(";
  expect(() => finish(d, "A", 1)).toThrow();
  d.answers[0] = "0";
  const rows = finish(d, "A", 1);
  const g = groups(rows);
  expect(g.filter((r) => r.result === "missed")).toHaveLength(1);
  expect(g.filter((r) => r.result === "skip")).toHaveLength(9);
  expect([0, 9, 10, 13, 14, 17, 18, 20].map((n) => grade(n, 20))).toEqual([
    2, 2, 3, 3, 4, 4, 5, 5,
  ]);
  const p = { name: "A", state: null, rows, draft: d };
  expect(
    readBackup(
      JSON.stringify({ version: 1, format: "vyrazi", profiles: [p] }),
    )[0].draft,
  ).toEqual(d);
});
test("Повторение сохраняет навык и меняет формулу", () => {
  for (let l = 1; l <= 5; l++)
    for (const skill of skillsFor(l)) {
      const tasks = Array.from({ length: 5 }, (_, i) =>
        similar(l, skill, i, 241),
      );
      expect(tasks.every((q) => q.skill === skill)).toBe(true);
      expect(new Set(tasks.map((q) => q.eq)).size).toBe(5);
    }
});
