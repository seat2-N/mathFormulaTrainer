export type Expr = string | [string, Expr, Expr];
const invalid = (): never => {
  throw Error("input");
};
const limit = (): never => {
  throw Error("limit");
};

export const greekLetters: Record<string, string> = {
  ρ: "\\rho",
  α: "\\alpha",
  β: "\\beta",
  γ: "\\gamma",
  δ: "\\delta",
};
export function parse(input: string): Expr {
  if (input.length > 500) limit();
  for (const [letter, command] of Object.entries(greekLetters))
    input = input.replaceAll(command, letter);
  const s = input
    .replace(/\\lparen\b/g, "(")
    .replace(/\\rparen\b/g, ")")
    .replace(/\\(?:cdotp|cdot|times)\b/g, "*")
    .replace(/\\ /g, "")
    .replace(/²/g, "^{2}")
    .replace(/\\(?:left|right|mleft|mright|,|;|!|:)|\s/g, "")
    .replace(/\\(?:dfrac|tfrac|frac)/g, "@")
    .replace(/\\sqrt/g, "√")
    .replace(/\\(?:cdot|times)|[×·]/g, "*")
    .replace(/\\div|÷/g, "/")
    .replace(/−/g, "-")
    // MathLive sometimes leaves an empty TeX group at an old script position.
    // Preserve it as a token so a required fraction argument cannot disappear.
    .replaceAll("{}", "∅")
    .replaceAll("{", "(")
    .replaceAll("}", ")");
  if (s.length > 120) limit();
  let i = 0;
  function atom(): Expr {
    const op = s[i++];
    if (!op) return invalid();
    if (op === "(") {
      const v = sum();
      if (s[i++] !== ")") invalid();
      return v;
    }
    if (op === "@") return ["/", atom(), atom()];
    if (op === "√") return ["√", atom(), "0"];
    if (/[a-zA-Zαβγδρ]/.test(op)) return op;
    if (/\d/.test(op)) {
      let n = op;
      while (/\d/.test(s[i] || "")) n += s[i++];
      return n;
    }
    return invalid();
  }
  function unary(): Expr {
    if (s[i] === "-") {
      i++;
      return ["-", "0", unary()];
    }
    while (s[i] === "∅") i++;
    const a = atom();
    while (s[i] === "∅") i++;
    if (s[i] === "^") {
      i++;
      const b = atom();
      if (typeof b !== "string" || !/^[1-9]$/.test(b)) limit();
      return ["^", a, b];
    }
    return a;
  }
  function product(): Expr {
    let v = unary();
    while (s[i] === "∅") i++;
    while (i < s.length && !"+-)".includes(s[i])) {
      const op = "*/".includes(s[i]) ? s[i++] : "*";
      v = [op, v, unary()];
      while (s[i] === "∅") i++;
    }
    return v;
  }
  function sum(): Expr {
    let v = product();
    while (s[i] === "+" || s[i] === "-") v = [s[i++], v, product()];
    return v;
  }
  const result = sum();
  if (i !== s.length) invalid();
  return result;
}

export function latex(e: Expr, prec = 0): string {
  if (typeof e === "string") return greekLetters[e] ? greekLetters[e] + " " : e;
  const [op, a, b] = e;
  if (op === "-" && a === "0") {
    const body = "-" + latex(b, 2);
    return prec > 0 ? "(" + body + ")" : body;
  }
  if (op === "/") return "\\frac{" + latex(a) + "}{" + latex(b) + "}";
  if (op === "√") return "\\sqrt{" + latex(a) + "}";
  if (op === "^") {
    const base =
      typeof a === "string" || a[0] === "√"
        ? latex(a)
        : "\\left(" + latex(a) + "\\right)";
    return base + "^{" + latex(b) + "}";
  }
  const p = op === "*" ? 2 : 1;
  const body =
    latex(a, p) + (op === "*" ? "\\cdot " : op) + latex(b, op === "-" ? 2 : p);
  return p < prec ? "(" + body + ")" : body;
}
export const formula = (s: string) =>
  s
    .split("=")
    .map((x) => latex(parse(x)))
    .join("=");

// Sorted letters represent monomials. Coefficients stay exact.
type Poly = Map<string, bigint>;
const one: Poly = new Map([["", 1n]]);
const zero: Poly = new Map();
function add(a: Poly, b: Poly, k = 1n) {
  const c = new Map(a);
  for (const [x, v] of b) {
    const t = (c.get(x) || 0n) + v * k;
    if (t) c.set(x, t);
    else c.delete(x);
  }
  return c;
}
function mul(a: Poly, b: Poly) {
  if (a.size * b.size > 2000) limit();
  const c: Poly = new Map();
  for (const [x, v] of a)
    for (const [y, w] of b) {
      if (x.length + y.length > 40) limit();
      const m = (x + y).split("").sort().join("");
      const t = (c.get(m) || 0n) + v * w;
      if (t.toString().length > 250) limit();
      if (t) c.set(m, t);
      else c.delete(m);
    }
  return c;
}
type Fraction = { n: Poly; d: Poly };
function rational(e: Expr, denoms: Poly[]): Fraction {
  if (typeof e === "string")
    return {
      n: e.match(/^\d/)
        ? BigInt(e)
          ? new Map([["", BigInt(e)]])
          : zero
        : new Map([[e, 1n]]),
      d: one,
    };
  const [op, l, r] = e;
  if (op === "√") return limit();
  const a = rational(l, denoms),
    b = rational(r, denoms);
  if (op === "^") {
    let f = a;
    for (let i = 1; i < Number(r); i++)
      f = { n: mul(f.n, a.n), d: mul(f.d, a.d) };
    return f;
  }
  if (op === "/") {
    if (!b.n.size) throw Error("zero");
    denoms.push(b.n);
    return { n: mul(a.n, b.d), d: mul(a.d, b.n) };
  }
  return {
    n:
      op === "*"
        ? mul(a.n, b.n)
        : add(mul(a.n, b.d), mul(b.n, a.d), op === "+" ? 1n : -1n),
    d: mul(a.d, b.d),
  };
}
// A factor cannot vanish if it is proportional to a known nonzero polynomial.
function covered(p: Poly, allowed: Poly[], positive: boolean) {
  if (
    positive &&
    p.size > 0 &&
    ([...p.values()].every((v) => v > 0n) ||
      [...p.values()].every((v) => v < 0n))
  )
    return true;
  if (p.size === 1)
    return [...p.keys()][0]
      .split("")
      .every((x) => allowed.some((q) => q.size === 1 && q.has(x)));
  return allowed.some((q) => {
    const [m, v] = [...p][0],
      w = q.get(m);
    return (
      w &&
      p.size === q.size &&
      [...p].every(([k, c]) => c * w === v * (q.get(k) || 0n))
    );
  });
}
export type Problem = {
  eq: string;
  target: string;
  answer: string;
  nonzero: string[];
  positive: boolean;
  steps: string[];
  skill: string;
  level: number;
};
// For strictly positive variables the sign is known for products, quotients
// and powers of positive factors. Never square an expression of unknown sign.
function positiveSquare(e: Expr): Expr {
  if (typeof e === "string") return ["^", e, "2"];
  const [op, l, r] = e;
  if (op === "√") {
    // Only lift a nested radical if its own radicand is known non-negative.
    if (!nonnegative(l)) return limit();
    return l;
  }
  if (op === "*" || op === "/")
    return [op, positiveSquare(l), positiveSquare(r)];
  if (op === "^") return ["^", positiveSquare(l), r];
  if (op === "+" && nonnegative(e)) return ["^", e, "2"];
  return limit();
}
function nonnegative(e: Expr): boolean {
  if (typeof e === "string") return true;
  if (e[0] === "-") return false;
  return nonnegative(e[1]) && nonnegative(e[2]);
}

export function check(q: Problem, input: string) {
  try {
    let a = parse(input),
      b = parse(q.answer);
    const symbols = (e: Expr): string[] =>
      typeof e === "string"
        ? /^\d/.test(e)
          ? []
          : [e]
        : [...symbols(e[1]), ...symbols(e[2])];
    const vars = symbols(a);
    if (vars.includes(q.target)) return "target";
    if (vars.some((v) => !q.eq.includes(v))) return "variable";
    if (
      typeof a !== "string" &&
      a[0] === "√" &&
      typeof b !== "string" &&
      b[0] === "√"
    ) {
      a = a[1];
      b = b[1];
    } else if (q.positive && typeof b !== "string" && b[0] === "√") {
      if (
        typeof a !== "string" &&
        a[0] === "-" &&
        a[1] === "0" &&
        nonnegative(a[2])
      )
        return "wrong";
      a = positiveSquare(a);
      b = b[1];
    }
    const ds: Poly[] = [];
    const x = rational(a, ds),
      y = rational(b, []);
    if (add(mul(x.n, y.d), mul(y.n, x.d), -1n).size) return "wrong";
    const allowed = q.nonzero.map((s) => rational(parse(s), []).n);
    if (q.positive)
      for (const v of q.eq.match(/[a-zA-Zαβγδρ]/g) || [])
        allowed.push(new Map([[v, 1n]]));
    for (const d of ds)
      if (!covered(d, allowed, q.positive)) {
        // Setting a common variable to zero kills the entire denominator.
        // Each declared nonzero polynomial must remain nontrivial after substitution.
        if (
          !q.positive &&
          [...d.keys()][0]
            .split("")
            .some(
              (v) =>
                [...d.keys()].every((k) => k.includes(v)) &&
                allowed.every((p) => [...p.keys()].some((k) => !k.includes(v))),
            )
        )
          return "domain";
        return "unknown";
      }
    return "ok";
  } catch (e) {
    if (e instanceof Error && e.message === "zero") return "zero";
    return e instanceof Error && e.message === "input" ? "input" : "unknown";
  }
}
