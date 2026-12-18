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
    "1/0": "input",
  }))
    expect(check(q, s)).toBe(status);
});
