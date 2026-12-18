import type { Problem } from "./math";
export const topics = ["Все темы", "Геометрия", "Физика", "Практика"];
type Template = {
  title: string;
  context: string;
  level: number;
  eq: string;
  target: string;
  answer: string;
  unit: string;
  steps: string[];
  values: (a: number, b: number, c: number) => Record<string, number>;
};
const bank: Template[] = [
  {
    title: "Площадь трапеции",
    context:
      "Основания трапеции a и b и высота h измерены в сантиметрах. Площадь S дана в см². Найди длину второго основания.",
    level: 3,
    eq: "S=(a+b)*h/2",
    target: "b",
    answer: "2*S/h-a",
    unit: "см",
    steps: [
      "Умножь обе части на 2.",
      "2*S=(a+b)*h",
      "Раздели на высоту h.",
      "2*S/h=a+b",
      "Вычти первое основание a.",
    ],
    values: (a, b, c) => ({ S: (a + b) * c, a, h: 2 * c, b }),
  },
  {
    title: "Площадь треугольника",
    context:
      "Площадь треугольника S дана в см², длина основания a — в сантиметрах. Найди высоту h к этому основанию.",
    level: 2,
    eq: "S=a*h/2",
    target: "h",
    answer: "2*S/a",
    unit: "см",
    steps: [
      "Умножь обе части на 2.",
      "2*S=a*h",
      "Раздели на длину основания a.",
    ],
    values: (a, b) => ({ S: a * b, a: 2 * a, h: b }),
  },
  {
    title: "Периметр прямоугольника",
    context:
      "У прямоугольника известны периметр P и длина a в метрах. Найди ширину b.",
    level: 2,
    eq: "P=2*(a+b)",
    target: "b",
    answer: "P/2-a",
    unit: "м",
    steps: ["Раздели обе части на 2.", "P/2=a+b", "Вычти a."],
    values: (a, b) => ({ P: 2 * (a + 2 * b), a: a + b, b }),
  },
  {
    title: "Объём призмы",
    context:
      "В основании прямой призмы лежит квадрат со стороной a. Высота h дана в сантиметрах, объём V — в см³. Найди сторону квадрата.",
    level: 4,
    eq: "V=a^2*h",
    target: "a",
    answer: "√(V/h)",
    unit: "см",
    steps: [
      "Раздели объём на высоту.",
      "V/h=a^2",
      "Извлеки положительный корень.",
    ],
    values: (a, b) => ({ V: a * a * b, h: b, a }),
  },
  {
    title: "Равномерное движение",
    context:
      "Автомобиль проехал s километров с постоянной скоростью v км/ч. Сколько часов t заняла поездка?",
    level: 1,
    eq: "s=v*t",
    target: "t",
    answer: "s/v",
    unit: "ч",
    steps: ["Раздели обе части на скорость v."],
    values: (a, b) => ({ s: 5 * (a + 5) * b, v: 10 * (a + 5), t: b / 2 }),
  },
  {
    title: "Закон Ома",
    context:
      "Сила тока I измеряется в амперах, напряжение U — в вольтах. Найди сопротивление R в омах.",
    level: 1,
    eq: "I=U/R",
    target: "R",
    answer: "U/I",
    unit: "Ом",
    steps: [
      "Умножь обе части на сопротивление R.",
      "I*R=U",
      "Раздели на силу тока I.",
    ],
    values: (a, b) => ({ I: a, U: a * b, R: b }),
  },
  {
    title: "Кинетическая энергия",
    context:
      "Тело массой m кг обладает кинетической энергией E джоулей. Найди скорость v в метрах в секунду.",
    level: 4,
    eq: "E=m*v^2/2",
    target: "v",
    answer: "√(2*E/m)",
    unit: "м/с",
    steps: [
      "Умножь на 2.",
      "2*E=m*v^2",
      "Раздели на массу m.",
      "2*E/m=v^2",
      "Выбери положительный корень.",
    ],
    values: (a, b) => ({ E: a * b * b, m: 2 * a, v: b }),
  },
  {
    title: "Гидростатическое давление",
    context:
      "Вода плотностью ρ кг/м³ создаёт на глубине h метров давление p паскалей. Ускорение свободного падения g дано в м/с². Найди глубину.",
    level: 2,
    eq: "p=ρ*g*h",
    target: "h",
    answer: "p/(ρ*g)",
    unit: "м",
    steps: ["Раздели на плотность воды.", "p/ρ=g*h", "Раздели обе части на g."],
    values: (a, b) => ({ p: 10000 * (a + b), ρ: 1000, g: 10, h: a + b }),
  },
  {
    title: "Стоимость поездки",
    context:
      "Такси берёт a рублей за подачу и b рублей за каждый километр. По итоговой цене C в рублях найди расстояние s.",
    level: 2,
    eq: "C=a+b*s",
    target: "s",
    answer: "(C-a)/b",
    unit: "км",
    steps: [
      "Вычти стоимость подачи a.",
      "C-a=b*s",
      "Раздели остаток на тариф b.",
    ],
    values: (a, b, c) => ({ C: a * 20 + 5 * b * c, a: a * 20, b: 5 * b, s: c }),
  },
  {
    title: "Цена до скидки",
    context:
      "После скидки p процентов товар стоит C рублей. Найди исходную цену x в рублях. Скидка меньше 100%.",
    level: 3,
    eq: "C=x*(100-p)/100",
    target: "x",
    answer: "100*C/(100-p)",
    unit: "₽",
    steps: [
      "Умножь обе части на 100.",
      "100*C=x*(100-p)",
      "Раздели на разность 100 и p.",
    ],
    values: (a, b) => ({ C: a * (100 - 5 * b), p: 5 * b, x: 100 * a }),
  },
  {
    title: "Совместная работа",
    context:
      "Две машины выпускают a и b деталей в час. Вместе за t часов они изготовили N деталей. Найди время работы.",
    level: 5,
    eq: "N=a*t+b*t",
    target: "t",
    answer: "N/(a+b)",
    unit: "ч",
    steps: [
      "Вынеси время t за скобки.",
      "N=(a+b)*t",
      "Раздели на сумму производительностей.",
    ],
    values: (a, b, c) => ({ N: (a + b) * c, a, b, t: c }),
  },
  {
    title: "Смесь двух сортов",
    context:
      "Купили m кг чая двух сортов по a и b рублей за килограмм. За покупку заплатили C рублей. Найди массу x первого сорта. Известно, что a больше b, а x меньше m.",
    level: 5,
    eq: "C=a*x+b*(m-x)",
    target: "x",
    answer: "(C-b*m)/(a-b)",
    unit: "кг",
    steps: [
      "Раскрой скобки.",
      "C=a*x+b*m-b*x",
      "Вычти произведение b и m.",
      "C-b*m=a*x-b*x",
      "Вынеси x за скобки.",
      "C-b*m=(a-b)*x",
      "Раздели на разность цен.",
    ],
    values: (a, b, c) => ({
      C: 100 * ((a + b) * c + b * a),
      m: a + c,
      a: 100 * (a + b),
      b: 100 * b,
      x: c,
    }),
  },
];
export type Applied = {
  q: Problem;
  context: string;
  unit: string;
  given: Record<string, number>;
  value: number;
  substitution: string;
};
export function applied(topic: number, index: number, seed: number): Applied {
  const size = topic ? 4 : bank.length;
  const n = seed + 73 * Math.floor(index / size);
  const k = topic
    ? (topic - 1) * 4 + ((seed + index) % 4)
    : ((seed + index) * 5) % 12;
  const { values, title, level, eq, target, answer, steps, unit, context } =
    bank[k];
  const given = values(
    2 + (n % 8),
    3 + (Math.floor(n / 8) % 8),
    2 + (Math.floor(n / 64) % 7),
  );
  const value = given[target];
  delete given[target];
  const substitution = answer.replace(/[a-zA-Zρ]/g, (key) =>
    String(given[key]),
  );
  return {
    q: {
      level,
      skill: title,
      eq,
      target,
      answer,
      steps,
      nonzero:
        k === 9 ? ["100-p"] : k === 11 ? ["a-b"] : k === 10 ? ["a+b"] : [],
      positive: true,
    },
    context,
    unit,
    given,
    value,
    substitution,
  };
}
export const decimal = (n: number) => String(n).replace(".", ",");
export function numeric(s: string, answer: number) {
  const value = s.trim().replace(",", ".");
  if (!/^\d{1,10}(?:\.\d{1,8})?$/.test(value)) return "invalid";
  return Number(value) === answer ? "ok" : "wrong";
}
export type AppliedState = {
  topic: number;
  index: number;
  seed: number;
  session: string;
  stage: "formula" | "number" | "done";
  formula: string;
  number: string;
  tries: number;
  calculations: number;
  help: boolean;
  skipped: boolean;
};
export function validApplied(s: AppliedState) {
  return (
    [s.topic, s.index, s.seed, s.tries, s.calculations].every(
      (v) => Number.isSafeInteger(v) && v >= 0,
    ) &&
    s.topic < topics.length &&
    s.seed < 25000 &&
    typeof s.session === "string" &&
    s.session.length > 0 &&
    ["formula", "number", "done"].includes(s.stage) &&
    typeof s.formula === "string" &&
    typeof s.number === "string" &&
    typeof s.help === "boolean" &&
    typeof s.skipped === "boolean"
  );
}
