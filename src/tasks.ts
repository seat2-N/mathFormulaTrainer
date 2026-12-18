import type { Problem } from "./math";
type Row = [string, string, string, string, ...string[]];
// Equation, answer, nonzero factors, skill, then alternating instructions and intermediate equations.
const bank: Row[][] = [
  [
    ["Y=X+A", "Y-A", "", "Сложение", "Вычти A из обеих частей."],
    [
      "Y=A-X",
      "A-Y",
      "",
      "Вычитаемое",
      "Прибавь X к обеим частям.",
      "Y+X=A",
      "Вычти Y из обеих частей.",
    ],
    ["Y=X-A", "Y+A", "", "Вычитание", "Прибавь A к обеим частям."],
    ["Y=A*X", "Y/A", "A", "Произведение", "Раздели обе части на A."],
    ["Y=X/A", "Y*A", "A", "Делимое", "Умножь обе части на A."],
    [
      "Y=A/X",
      "A/Y",
      "A Y",
      "Делитель",
      "Умножь обе части на X.",
      "Y*X=A",
      "Раздели обе части на Y.",
    ],
  ],
  [
    [
      "Y=A*X+B",
      "(Y-B)/A",
      "A",
      "Линейная формула",
      "Вычти B из обеих частей.",
      "Y-B=A*X",
      "Раздели обе части на A.",
    ],
    [
      "Y=A*(X+B)",
      "Y/A-B",
      "A",
      "Множитель перед скобками",
      "Раздели обе части на A.",
      "Y/A=X+B",
      "Вычти B.",
    ],
    [
      "Y=(X+A)/B",
      "Y*B-A",
      "B",
      "Сумма в числителе",
      "Умножь обе части на B.",
      "Y*B=X+A",
      "Вычти A.",
    ],
    [
      "Y=A-X/B",
      "B*(A-Y)",
      "B",
      "Вычитание дроби",
      "Вычти обе части из A.",
      "A-Y=X/B",
      "Умножь на B.",
    ],
    [
      "Y=A/(X+B)",
      "A/Y-B",
      "A Y",
      "Сумма в знаменателе",
      "Найди делитель. Раздели A на Y.",
      "X+B=A/Y",
      "Вычти B.",
    ],
  ],
  [
    [
      "Y=A*(X/(B+1))",
      "Y*(B+1)/A",
      "A B+1",
      "Составная дробь",
      "Раздели обе части на A.",
      "Y/A=X/(B+1)",
      "Умножь обе части на сумму в знаменателе.",
    ],
    [
      "Y=(A*X+B)/C",
      "(Y*C-B)/A",
      "A C",
      "Линейный числитель",
      "Умножь обе части на C.",
      "Y*C=A*X+B",
      "Вычти B.",
      "Y*C-B=A*X",
      "Раздели на A.",
    ],
    [
      "Y=A*(B*X+C)",
      "(Y/A-C)/B",
      "A B",
      "Скобки",
      "Раздели обе части на A.",
      "Y/A=B*X+C",
      "Вычти C.",
      "Y/A-C=B*X",
      "Раздели на B.",
    ],
    [
      "Y=A/(B*X+C)",
      "(A/Y-C)/B",
      "A B Y",
      "Линейный знаменатель",
      "Найди делитель.",
      "B*X+C=A/Y",
      "Вычти C.",
      "B*X=A/Y-C",
      "Раздели на B.",
    ],
    [
      "Y=(A-B*X)/(C+2)",
      "(A-Y*(C+2))/B",
      "B C+2",
      "Разность в числителе",
      "Умножь обе части на знаменатель.",
      "Y*(C+2)=A-B*X",
      "Вычти обе части из A.",
      "A-Y*(C+2)=B*X",
      "Раздели на B.",
    ],
  ],
  [
    [
      "Y=A*X^2",
      "√(Y/A)",
      "",
      "Квадрат",
      "Раздели на A.",
      "Y/A=X^2",
      "Возьми положительный корень.",
    ],
    [
      "Y=A*X^2/2",
      "√(2*Y/A)",
      "",
      "Квадрат в дроби",
      "Умножь обе части на 2.",
      "2*Y=A*X^2",
      "Раздели на A.",
      "2*Y/A=X^2",
      "Возьми положительный корень.",
    ],
    [
      "Y=A*√(X/B)",
      "B*(Y/A)^2",
      "",
      "Корень из дроби",
      "Раздели на A.",
      "Y/A=√(X/B)",
      "Возведи обе части в квадрат.",
      "(Y/A)^2=X/B",
      "Умножь на B.",
    ],
    [
      "Y=√(A*X)",
      "Y^2/A",
      "",
      "Корень из произведения",
      "Возведи обе части в квадрат.",
      "Y^2=A*X",
      "Раздели на A.",
    ],
  ],
  [
    [
      "Y=A*X+B*X",
      "Y/(A+B)",
      "A+B",
      "Общий множитель",
      "Вынеси X за скобки.",
      "Y=(A+B)*X",
      "Раздели на сумму в скобках.",
    ],
    [
      "Y=A*X-B*X+C",
      "(Y-C)/(A-B)",
      "A-B",
      "Разность коэффициентов",
      "Вычти C.",
      "Y-C=A*X-B*X",
      "Вынеси X за скобки.",
      "Y-C=(A-B)*X",
      "Раздели на разность коэффициентов.",
    ],
    [
      "A*X+B=C*X+Y",
      "(Y-B)/(A-C)",
      "A-C",
      "По обе стороны",
      "Вычти произведение C и X из обеих частей, затем вычти B.",
      "A*X-C*X=Y-B",
      "Вынеси X за скобки.",
      "(A-C)*X=Y-B",
      "Раздели на разность коэффициентов.",
    ],
    [
      "Y=(X+A)/(X+B)",
      "(A-Y*B)/(Y-1)",
      "Y-1 A-B",
      "Дробь с неизвестной",
      "Умножь на знаменатель и раскрой скобки.",
      "Y*X+Y*B=X+A",
      "Собери слагаемые с X слева.",
      "Y*X-X=A-Y*B",
      "Вынеси X за скобки.",
      "(Y-1)*X=A-Y*B",
      "Раздели на коэффициент при X.",
    ],
  ],
];
// The original bank remains in the same order for drafts and sessions from 1.3.
const extended: Row[][] = [
  [
    ["A+X=Y", "Y-A", "", "Сумма слева", "Вычти A из обеих частей."],
    ["X*A=Y", "Y/A", "A", "Произведение слева", "Раздели обе части на A."],
  ],
  [
    [
      "Y=A*X-B",
      "(Y+B)/A",
      "A",
      "Разность с произведением",
      "Прибавь B к обеим частям.",
      "Y+B=A*X",
      "Раздели на A.",
    ],
    [
      "Y=A/(B-X)",
      "B-A/Y",
      "A Y",
      "Разность в знаменателе",
      "Найди делитель.",
      "B-X=A/Y",
      "Вычти обе части из B.",
    ],
    [
      "Y=X/A+B",
      "A*(Y-B)",
      "A",
      "Дробь и слагаемое",
      "Вычти B.",
      "Y-B=X/A",
      "Умножь на A.",
    ],
  ],
  [
    [
      "Y=(A*X-B)/C",
      "(Y*C+B)/A",
      "C A",
      "Разность над чертой",
      "Умножь обе части на C.",
      "Y*C=A*X-B",
      "Прибавь B.",
      "Y*C+B=A*X",
      "Раздели на A.",
    ],
    [
      "Y=A*(B-X)/C",
      "B-Y*C/A",
      "A C",
      "Разность под множителем",
      "Умножь обе части на C.",
      "Y*C=A*(B-X)",
      "Раздели на A.",
      "Y*C/A=B-X",
      "Вычти обе части из B.",
    ],
    [
      "Y=A+B/(X-C)",
      "C+B/(Y-A)",
      "B Y-A",
      "Сдвиг дроби",
      "Вычти A.",
      "Y-A=B/(X-C)",
      "Найди делитель.",
      "X-C=B/(Y-A)",
      "Прибавь C.",
    ],
    [
      "Y=A/(B-X)+C",
      "B-A/(Y-C)",
      "A Y-C",
      "Делитель и слагаемое",
      "Вычти C.",
      "Y-C=A/(B-X)",
      "Найди делитель.",
      "B-X=A/(Y-C)",
      "Вычти обе части из B.",
    ],
  ],
  [
    [
      "Y=X^2/A",
      "√(Y*A)",
      "",
      "Квадрат над чертой",
      "Умножь обе части на A.",
      "Y*A=X^2",
      "Извлеки положительный корень.",
    ],
    [
      "Y=A/X^2",
      "√(A/Y)",
      "",
      "Квадрат в знаменателе",
      "Найди делитель.",
      "X^2=A/Y",
      "Извлеки положительный корень.",
    ],
    [
      "Y=√(X/A)",
      "A*Y^2",
      "",
      "Корень из частного",
      "Возведи обе части в квадрат.",
      "Y^2=X/A",
      "Умножь на A.",
    ],
    [
      "Y=√(A/X)",
      "A/Y^2",
      "",
      "Делитель под корнем",
      "Возведи обе части в квадрат.",
      "Y^2=A/X",
      "Найди делитель.",
    ],
  ],
  [
    [
      "Y=X+A*X",
      "Y/(1+A)",
      "1+A",
      "Единичный коэффициент",
      "Вынеси X за скобки.",
      "Y=(1+A)*X",
      "Раздели на сумму в скобках.",
    ],
    [
      "A*(X+B)=C*X+Y",
      "(Y-A*B)/(A-C)",
      "A-C",
      "Скобки слева",
      "Раскрой скобки.",
      "A*X+A*B=C*X+Y",
      "Собери слагаемые с X слева.",
      "A*X-C*X=Y-A*B",
      "Вынеси X за скобки.",
      "(A-C)*X=Y-A*B",
      "Раздели на разность коэффициентов.",
    ],
    [
      "Y=X/A+B*X",
      "Y*A/(1+A*B)",
      "A 1+A*B",
      "Дробь и произведение",
      "Умножь обе части на A.",
      "Y*A=X+A*B*X",
      "Вынеси X за скобки.",
      "Y*A=(1+A*B)*X",
      "Раздели на коэффициент при X.",
    ],
  ],
];
const allRows = bank.map((rows, i) => [...rows, ...extended[i]]);
export function templates(level: number) {
  return allRows[level - 1].map(([eq, , , skill]) => ({ eq, skill }));
}

export function task(level: number, index: number, seed = 0): Problem {
  const rows = bank[level - 1];
  return render(
    rows[(index + seed) % rows.length],
    level,
    Math.floor(index / rows.length) + seed,
  );
}
export function generate(
  level: number,
  position: number,
  n: number,
  coefficient = "",
  greek = false,
) {
  return render(allRows[level - 1][position], level, n, coefficient, greek);
}
function render(
  row: Row,
  level: number,
  n: number,
  coefficient = "",
  greek = false,
): Problem {
  const [eq, answer, nz, skill, ...steps] = row;
  const original = n;
  const pool = [..."xabcdymnpkrtuv"];
  const map: Record<string, string> = {};
  for (const v of "YAXBC") {
    const k = n % pool.length;
    map[v] = pool.splice(k, 1)[0];
    n = Math.floor(n / (pool.length + 1));
  }
  if (coefficient) map.A = coefficient;
  if (greek) map.Y = "αβγδ"[original % 4];
  const fill = (s: string) => s.replace(/[YAXBC]/g, (x) => map[x]);
  return {
    level,
    eq: fill(eq),
    target: map.X,
    answer: fill(answer),
    nonzero: nz
      ? nz
          .split(" ")
          .map(fill)
          .filter((s) => /[a-zαβγδ]/.test(s))
      : [],
    positive: level === 4,
    skill,
    steps: steps.map(fill),
  };
}

export function skillsFor(level: number) {
  return allRows[level - 1].map((row) => row[3]);
}
// Hold the structure fixed and advance only the substitution of letters.
export function similar(
  level: number,
  skill: string,
  index: number,
  seed: number,
) {
  const skills = skillsFor(level);
  const position = skills.indexOf(skill);
  if (position < 0) throw Error("Unknown skill");
  if (position >= bank[level - 1].length)
    return generate(level, position, seed + index);
  const offset =
    (position + bank[level - 1].length - (seed % bank[level - 1].length)) %
    bank[level - 1].length;
  return task(level, index * bank[level - 1].length + offset, seed);
}
