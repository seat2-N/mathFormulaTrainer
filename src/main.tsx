import { useEffect, useRef, useState, createElement } from "react";
import { createRoot } from "react-dom/client";
import { MathfieldElement, convertLatexToMarkup } from "mathlive";
import "mathlive/static.css";
import Dexie, { type Table } from "dexie";
import { formula, check, type Problem } from "./math";
import { task } from "./tasks";
import "./style.css";

MathfieldElement.fontsDirectory =
  location.protocol === "file:" ? null : import.meta.env.BASE_URL + "fonts";
MathfieldElement.soundsDirectory = null;
const levels = [
  "Простые действия",
  "Два действия",
  "Скобки и дроби",
  "Степени и корни",
  "Общий множитель",
];
const messages = {
  ok: "Верно! Можно идти дальше.",
  wrong: "Пока не получилось. Проверь порядок действий.",
  target: "Справа осталась искомая буква.",
  variable: "Проверь буквы в формуле.",
  input: "Проверь скобки и заполни все части выражения.",
  zero: "Знаменатель равен нулю. Делить на ноль нельзя.",
  domain:
    "Твой знаменатель может обратиться в ноль при допустимых значениях букв.",
  unknown:
    "Не удалось проверить эту запись. Попробуй другую форму. Попытка не засчитана.",
  skip: "Пропуск",
  hint: "Подсказка",
  solution: "Разбор",
};
type Status = keyof typeof messages;
type Entry = {
  id?: number;
  name: string;
  time: number;
  q: Problem;
  input: string;
  status: Status;
  attempt: number;
  hints: number;
  session: string;
  index: number;
};
const db = new Dexie("vyrazi");
db.version(1).stores({ events: "++id,name" });
const events: Table<Entry, number> = db.table("events");
const fresh = (level = 1, length = 10) => ({
  level,
  length,
  seed: Math.floor(Math.random() * 25000),
  session: crypto.randomUUID(),
  index: 0,
  hints: 0,
  attempt: 0,
  solved: false,
  count: 0,
  answer: "",
});
function MathText({ s }: { s: string }) {
  return (
    <span
      className="math"
      dangerouslySetInnerHTML={{ __html: convertLatexToMarkup(formula(s)) }}
    />
  );
}
function Training({ name }: { name: string }) {
  const key = "session:" + name;
  const [state, set] = useState<ReturnType<typeof fresh>>(
    () => JSON.parse(localStorage.getItem(key) || "null") ?? fresh(),
  );
  const { level, length, index, hints, solved, attempt, count } = state;
  const q = task(level, index, state.seed);
  const [msg, show] = useState<Status | "">(solved ? "ok" : "");
  const field = useRef<MathfieldElement>(null);
  const [failed, fail] = useState(false);
  const done = index >= length;
  useEffect(() => {
    localStorage.setItem(key, JSON.stringify(state));
  }, [state, key]);
  useEffect(() => {
    const f = field.current;
    if (!f) return;
    f.mathVirtualKeyboardPolicy = "manual";
    f.smartFence = false;
    f.menuItems = [];
    f.value = state.answer || "";
  }, [index, state.session]);
  function start(l = level, len = length) {
    if (
      !done &&
      (index || attempt || hints || field.current?.value) &&
      !confirm("Начать серию заново? Записи в журнале сохранятся.")
    )
      return;
    set(fresh(l, len));
    show("");
  }
  function record(status: Status) {
    events
      .add({
        name,
        time: Date.now(),
        q,
        input: field.current?.value || "",
        status,
        attempt: attempt + Number(["ok", "wrong", "domain"].includes(status)),
        hints,
        session: state.session,
        index,
      })
      .catch(() => fail(true));
  }
  function next() {
    if (!solved) record("skip");
    set({
      ...state,
      index: index + 1,
      answer: "",
      solved: false,
      hints: 0,
      attempt: 0,
    });
    show("");
  }
  function submit() {
    if (solved) return next();
    const r = check(q, field.current?.value || "");
    show(r);
    if (["ok", "wrong", "domain"].includes(r)) {
      record(r);
      const ok = r === "ok";
      set({
        ...state,
        answer: field.current?.value || "",
        solved: ok,
        attempt: attempt + 1,
        count: count + Number(ok && !attempt && !hints),
      });
    }
  }
  function help(full: boolean) {
    record(full ? "solution" : "hint");
    set({ ...state, hints: full ? q.steps.length + 1 : hints + 1 });
  }
  const letters = [...new Set(q.eq.match(/[a-z]/g))].filter(
    (v) => v !== q.target,
  );
  function enter(k: string) {
    const f = field.current!;
    f.focus();
    if (k === "⌫") f.executeCommand("deleteBackward");
    else if (k === "←" || k === "→")
      f.executeCommand(k === "←" ? "moveToPreviousChar" : "moveToNextChar");
    else if (k === "÷") f.insert("\\frac{#@}{#?}");
    else
      f.insert(
        (
          { "×": "\\cdot", "√": "\\sqrt{#0}", "²": "^{2}" } as Record<
            string,
            string
          >
        )[k] ?? k,
      );
  }
  return (
    <div className="layout">
      <aside>
        <h3>Уровень сложности</h3>
        {levels.map((label, i) => (
          <button
            key={label}
            aria-pressed={i + 1 === level}
            onClick={() => i + 1 !== level && start(i + 1)}
          >
            <b>{i + 1}</b>
            {label}
          </button>
        ))}
        <label>
          Задач в серии
          <select
            value={length}
            onChange={(e) => start(level, +e.target.value)}
          >
            {[5, 10, 15, 20, 50, 100].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
      </aside>
      <section>
        {failed && <p role="alert">Не удалось сохранить запись в журнале.</p>}
        {done ? (
          <div className="finish">
            <h1>Серия завершена</h1>
            <p>
              С первой попытки без подсказок — {count} из {length}
            </p>
            <button className="primary" onClick={() => start()}>
              Ещё одна серия
            </button>
          </div>
        ) : (
          <>
            <div className="row">
              <strong>
                Задание {index + 1} из {length}
              </strong>
              <small>Самостоятельно · {count}</small>
            </div>
            <progress max={length} value={index + Number(solved)} />
            <div className="paper">
              <h2>
                Вырази <MathText s={q.target} />
              </h2>
              <div className="equation">
                <MathText s={q.eq} />
              </div>
              <small>
                {q.positive
                  ? "Все величины положительны"
                  : q.nonzero.length
                    ? q.nonzero.map((x, i) => (
                        <span key={x}>
                          {i ? ", " : ""}
                          <MathText s={x} /> ≠ 0
                        </span>
                      ))
                    : q.skill}
              </small>
            </div>
            <div
              className="answer"
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (!e.repeat) submit();
                }
              }}
            >
              <MathText s={q.target} />=
              {createElement("math-field", {
                ref: field,
                "aria-label": "Твой ответ",
                "read-only": solved ? true : undefined,
                onInput: () => {
                  if (!solved) {
                    show("");
                    set((s) => ({ ...s, answer: field.current?.value || "" }));
                  }
                },
              })}
            </div>
            {!solved && (
              <div className="keys">
                {[
                  ...letters,
                  "+",
                  "-",
                  "×",
                  "÷",
                  "(",
                  ")",
                  "²",
                  "√",
                  "←",
                  "→",
                  "⌫",
                  ..."1234567890",
                ].map((k) => (
                  <button
                    key={k}
                    className={letters.includes(k) ? "letter" : ""}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => enter(k)}
                  >
                    {k === "÷" ? "▭⁄▭" : k}
                  </button>
                ))}
              </div>
            )}
            <div role="status" className={msg === "ok" ? "good" : "notice"}>
              {msg && messages[msg]}
            </div>
            <div className="actions">
              <button className="primary" onClick={submit}>
                {solved
                  ? index + 1 === length
                    ? "Итоги"
                    : "Дальше →"
                  : "Проверить"}
              </button>
              {!solved && (
                <>
                  <button
                    disabled={hints >= q.steps.length}
                    onClick={() => help(false)}
                  >
                    Подсказка
                  </button>
                  <button onClick={next}>Пропустить</button>
                </>
              )}
            </div>
            {!solved && hints <= q.steps.length && (
              <button className="link" onClick={() => help(true)}>
                Показать решение
              </button>
            )}
            {hints > 0 && (
              <article>
                {q.steps.slice(0, hints).map((s, i) => (
                  <p key={i}>{i % 2 ? <MathText s={s} /> : s}</p>
                ))}
                {hints > q.steps.length && (
                  <MathText s={q.target + "=" + q.answer} />
                )}
              </article>
            )}
          </>
        )}
      </section>
    </div>
  );
}

function Answer({ s }: { s: string }) {
  try {
    formula(s);
    return <MathText s={s} />;
  } catch {
    return <>{s || "—"}</>;
  }
}
function History({ name }: { name: string }) {
  const [rows, set] = useState<Entry[]>([]);
  useEffect(() => {
    let active = true;
    events
      .where("name")
      .equals(name)
      .reverse()
      .toArray()
      .then((r) => {
        if (active) set(r);
      });
    return () => {
      active = false;
    };
  }, [name]);
  const solved = rows.filter((r) => r.status === "ok");
  return (
    <section>
      <h2>Прогресс · {name}</h2>
      <p>
        Решено {solved.length} · С первой попытки без помощи{" "}
        {solved.filter((r) => !r.hints && r.attempt === 1).length}
      </p>
      <h3>Журнал</h3>
      {!rows.length && "Здесь появятся твои попытки."}
      {rows.map((r) => (
        <details key={r.id}>
          <summary>
            {new Date(r.time).toLocaleString("ru")} · Уровень {r.q.level} ·{" "}
            {messages[r.status]}
          </summary>
          <p>
            <MathText s={r.q.eq} /> · Выразить {r.q.target}
          </p>
          <p>
            Твой ответ — <Answer s={r.input} />
          </p>
          <p>
            Ответ <MathText s={r.q.target + "=" + r.q.answer} />
          </p>
        </details>
      ))}
    </section>
  );
}
function App() {
  const [names, list] = useState<string[]>(() =>
    JSON.parse(localStorage.names || '["Гость"]'),
  );
  const [name, choose] = useState(localStorage.active || names[0]);
  const [history, open] = useState(false);
  const [dark, toggle] = useState(localStorage.theme === "dark");
  function profile(v: string) {
    if (!v) v = prompt("Имя нового профиля")?.trim() || "";
    if (!v) return;
    if (!names.includes(v)) {
      list([...names, v]);
      localStorage.names = JSON.stringify([...names, v]);
    }
    choose(v);
    localStorage.active = v;
  }
  return (
    <div className={dark ? "app dark" : "app"}>
      <header>
        <nav>
          <strong className="logo">
            <i>𝑥</i>Вырази!
          </strong>
          <div className="tabs">
            <button aria-pressed={!history} onClick={() => open(false)}>
              Тренировка
            </button>
            <button aria-pressed={history} onClick={() => open(true)}>
              Прогресс
            </button>
          </div>
          <button
            aria-label="Сменить тему"
            onClick={() => {
              localStorage.theme = dark ? "light" : "dark";
              toggle(!dark);
            }}
          >
            {dark ? "☀" : "☾"}
          </button>
          <select
            aria-label="Профиль"
            value={name}
            onChange={(e) => profile(e.target.value)}
          >
            {names.map((n) => (
              <option key={n}>{n}</option>
            ))}
            <option value="">＋ Новый профиль</option>
          </select>
        </nav>
      </header>
      <main>
        <div hidden={history}>
          <Training key={name} name={name} />
        </div>
        {history && <History key={name} name={name} />}
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
