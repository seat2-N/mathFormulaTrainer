import { test, expect } from "vitest";
import { check, parse, formula, type Expr } from "./math";
import { task } from "./tasks";

function value(e: Expr, vars: Record<string, number>): number {
  if (typeof e === "string") return vars[e] ?? Number(e);
  const [op, l, r] = e,
    a = value(l, vars),
    b = value(r, vars);
  switch (op) {
    case "+":
      return a + b;
    case "-":
      return a - b;
    case "*":
      return a * b;
    case "/":
      return a / b;
    case "^":
      return a ** b;
    case "√":
      return Math.sqrt(a);
    default:
      throw Error(op);
  }
}
for (let level = 1; level <= 5; level++)
  test(
    "Уровень " + level,
    () => {
      const seen = new Set();
      for (let i = 0; i < 10000; i++) {
        const q = task(level, i, 73);
        if (i < 100) seen.add(q.eq);
        if (check(q, formula(q.answer)) !== "ok" || check(q, "0") === "ok")
          throw Error(JSON.stringify(q));
        const vars = Object.fromEntries(
          [...new Set(q.eq.match(/[a-z]/g))].map((v, j) => [
            v,
            2 + j * 3 + (i % 11),
          ]),
        );
        const calc = (s: string) => value(parse(s), vars);
        vars[q.target] = calc(q.answer);
        for (const line of [q.eq, ...q.steps.filter((s) => s.includes("="))]) {
          const [a, b] = line.split("=").map(calc);
          if (!(Math.abs(a - b) < 1e-7))
            throw Error(JSON.stringify({ i, q, line, vars }));
        }
      }
      expect(seen.size).toBe(100);
    },
    30000,
  );
test("Приёмка", () => {
  const q = task(3, 0);
  expect(q.eq).toBe("x=a*(b/(c+1))");
  for (const s of [
    "x(c+1)/a",
    "(x/a)(c+1)",
    "(xc+x)/a",
    "(1+c)x/a",
    "\\frac{x\\left(c+1\\right)}{a}",
  ])
    expect(check(q, s)).toBe("ok");
  for (const [s, status] of Object.entries({
    "xc+1/a": "wrong",
    "x^2(c+1)/(ax)": "domain",
    b: "target",
    "(": "input",
    z: "variable",
    "1/0": "zero",
  }))
    expect(check(q, s)).toBe(status);
});

test("Квадрат относится ко всей дроби, в том числе в разборе", () => {
  const q = task(4, 0, 10562);
  expect(q.eq).toBe("m=x*√(u/y)");
  const square = String.raw`\left(\frac{m}{x}\right)^{2}`;
  expect(formula(q.steps[3])).toBe(square + "=\\frac{u}{y}");
  expect(formula(q.answer)).toBe("y\\cdot " + square);
  for (const s of [
    "(m/x)^2*y",
    "y*m^2/x^2",
    "(\\frac{m}{x})^2\\cdot y",
    "(\\frac{m}{x}){}^2\\cdot y{}",
    "\\lparen\\frac{m}{x}\\rparen^2\\cdot{}y",
    "(m/x)²·y",
  ])
    expect(check(q, s)).toBe("ok");
  expect(check(q, "y*m^2/x")).toBe("wrong");
  expect(check(q, "\\frac{m}{}x")).toBe("input");
  expect(check(q, "\\frac{}{x}")).toBe("input");
});

import { lessons, tracks, bridge } from "./lessons";
test("В каждом уроке обе стороны равны на каждом шаге обоих путей", () => {
  for (const lesson of lessons) {
    const vars: Record<string, number> = {
      a: 5,
      b: 3,
      c: 2,
      d: 13,
      y: 14,
      m: 18,
      x: 2,
      E: 36,
    };
    const calc = (s: string) => value(parse(s), vars);
    for (const route of [lesson.route, lesson.alternative]) {
      if (!route) continue;
      const final = route.at(-1)![1].split("=");
      expect(final[0]).toBe(lesson.target);
      vars[lesson.target] = calc(final[1]);
      expect(route.length).toBe(lesson.detours.length);
      for (const line of [lesson.eq, ...route.map((m) => m[1])]) {
        const [a, b] = formula(line).split("=").map(calc);
        expect(a, line).toBeCloseTo(b);
      }
    }
  }
});
test("Каждая серия от чисел к буквам сохраняет решение при замене значений", () => {
  const vars: Record<string, number> = { a: 3, b: 6, y: 12, k: 3, n: 6, p: 12 };
  tracks.forEach((_, track) => {
    for (let i = 0; i < 5; i++) {
      const q = bridge(track, i);
      const x = [2, 30, -2][track];
      vars[q.target] = x;
      expect(check(q, formula(q.answer))).toBe("ok");
      if (!i) expect(check(q, String(x))).toBe("ok");
      for (const s of [q.eq, q.steps[1], q.target + "=" + q.answer]) {
        const [a, b] = s.split("=").map((v) => value(parse(v), vars));
        expect(a, s).toBeCloseTo(b);
      }
    }
  });
});
import { defaults, makePlan, problem, validPlan } from "./planner";
test("50 000 заданий расширенного набора: совпадение эталона и всех шагов", () => {
  for (let level = 1; level <= 5; level++) {
    const skills = new Set();
    for (let n = 0; n < 100; n++) {
      const plan = makePlan(
        level,
        100,
        n * 239,
        { ...defaults, greek: n % 2 === 0, format: "mixed", negative: true },
        [],
      );
      expect(validPlan(plan, level, 100)).toBe(true);
      const seen = new Set();
      for (const slot of plan.slots) {
        const q = problem(slot);
        seen.add(q.eq);
        skills.add(q.skill);
        const result = check(q, formula(q.answer));
        if (result !== "ok") throw Error(JSON.stringify({ result, q }));
        const vars = Object.fromEntries(
          [...new Set(q.eq.match(/[a-zαβγδ]/g))].map((v, j) => [
            v,
            13 + 7 * j + (n % 5),
          ]),
        );
        const calc = (s: string) => value(parse(s), vars);
        vars[q.target] = calc(q.answer);
        for (const line of [q.eq, ...q.steps.filter((s) => s.includes("="))]) {
          const [a, b] = formula(line).split("=").map(calc);
          if (!(Math.abs(a - b) < 1e-7))
            throw Error(JSON.stringify({ q, line, a, b }));
        }
      }
      expect(seen.size).toBe(100);
    }
    expect(skills.size).toBe([8, 8, 9, 8, 7][level - 1]);
  }
}, 60000);
test("Разложение положительного корня и проверка знака", () => {
  const q = { ...task(4, 0), eq: "E=m*v^2/2", target: "v", answer: "√(2*E/m)" };
  for (const s of ["√(2*E)/√(m)", "√(2)*√(E)/√(m)", "√(2*E*m)/m"])
    expect(check(q, s)).toBe("ok");
  for (const s of ["-√(2*E/m)", "2*E/m", "√(2*E)/m", "0"])
    expect(check(q, s)).toBe("wrong");
  expect(check(q, "√(-2*E)/√(-m)")).not.toBe("ok");
  expect(check(q, "√(2*E)/√(0)")).toBe("zero");
  expect(check({ ...q, positive: false }, "√(2*E)/√(m)")).not.toBe("ok");
});

test("Вычитаемое в n=d-r требует минуса перед n", () => {
  const q = {
    ...task(1, 0, 0),
    eq: "n=d-r",
    target: "r",
    answer: "d-n",
    nonzero: [],
    positive: false,
  };
  expect(check(q, "n+d")).toBe("wrong");
  expect(check(q, "-n+d")).toBe("ok");
  expect(check(q, "−n+d")).toBe("ok");
  expect(check(q, "d-n")).toBe("ok");
});
