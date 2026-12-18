import { useEffect, useMemo, useRef, useState, createElement } from "react";
import { createRoot } from "react-dom/client";
import { MathfieldElement, convertLatexToMarkup } from "mathlive";
import "mathlive/static.css";
import Dexie, { type Table } from "dexie";
import { formula, check } from "./math";
import { task } from "./tasks";
import {
  groups,
  actions,
  outcomes,
  readBackup,
  importedNames,
  csv,
  type Entry,
  type Group,
} from "./journal";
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
  function record(status: Entry["status"]) {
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
    if (r === "ok" || r === "wrong" || r === "domain") {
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
function download(filename: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
function Backups({
  name,
  names,
  onImport,
}: {
  name: string;
  names: string[];
  onImport: (n: string[]) => void;
}) {
  const [note, say] = useState("");
  const [busy, lock] = useState(false);
  async function save(selected: string[]) {
    lock(true);
    try {
      const profiles = await Promise.all(
        selected.map(async (name) => ({
          name,
          state: JSON.parse(localStorage.getItem("session:" + name) || "null"),
          rows: await events.where("name").equals(name).toArray(),
        })),
      );
      const text = JSON.stringify({ format: "vyrazi", version: 1, profiles });
      readBackup(text);
      download(
        "Vyrazi-" + new Date().toISOString().slice(0, 10) + ".json",
        text,
        "application/json",
      );
      say(
        "Профилей в копии — " +
          profiles.length +
          ". Сохрани файл в надёжном месте.",
      );
    } catch {
      say("Не удалось создать копию. Проверь доступ к данным браузера.");
    } finally {
      lock(false);
    }
  }
  async function restore(file: File) {
    lock(true);
    say("");
    try {
      const profiles = readBackup(await file.text());
      const targets = importedNames(names, profiles);
      if (
        !confirm(
          "Добавить профили? Существующие данные сохранятся.\n" +
            profiles
              .map(
                (p, i) =>
                  p.name + " → " + targets[i] + " · событий " + p.rows.length,
              )
              .join("\n"),
        )
      )
        return;
      const previous = localStorage.getItem("names");
      const added: string[] = [];
      try {
        await db.transaction("rw", events, async () => {
          for (const [i, p] of profiles.entries()) {
            const name = targets[i];
            if (
              localStorage.getItem("session:" + name) !== null ||
              (await events.where("name").equals(name).count())
            )
              throw Error("conflict");
            await events.bulkAdd(
              p.rows.map(({ id, ...r }) => ({ ...r, name })),
            );
            if (p.state) {
              localStorage.setItem("session:" + name, JSON.stringify(p.state));
              added.push(name);
            }
          }
          localStorage.names = JSON.stringify([...names, ...targets]);
        });
      } catch (e) {
        for (const n of added) localStorage.removeItem("session:" + n);
        if (previous === null) localStorage.removeItem("names");
        else localStorage.names = previous;
        throw e;
      }
      onImport(targets);
    } catch {
      say("Импорт отменён. Проверь формат копии и свободное место в браузере.");
    } finally {
      lock(false);
    }
  }
  return (
    <details className="backups">
      <summary>Резервная копия и перенос</summary>
      <p>
        Профили, текущие серии и журнал хранятся в этом браузере. Перед
        переходом на другое устройство или новую версию сохрани копию JSON. При
        совпадении имён появится отдельный профиль.
      </p>
      <div className="tools">
        <button disabled={busy} onClick={() => save([name])}>
          Сохранить профиль
        </button>
        <button disabled={busy} onClick={() => save(names)}>
          Сохранить все профили
        </button>
      </div>
      <label>
        Загрузить копию JSON
        <input
          disabled={busy}
          type="file"
          accept=".json,application/json"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void restore(file);
          }}
        />
      </label>
      <p role="status">{note}</p>
    </details>
  );
}
function Timeline({ group: g }: { group: Group }) {
  const { last: r } = g;
  return (
    <details className="exercise">
      <summary>
        <span className={"outcome " + g.result}>{outcomes[g.result]}</span> ·{" "}
        {new Date(r.time).toLocaleString("ru")}
        <div className="topic">
          Уровень {r.q.level} · {r.q.skill} · Выразить{" "}
          <MathText s={r.q.target} />
        </div>
        <small>
          Попыток {g.attempts} · Подсказок {g.hints}
          {g.solution ? " · Открыт разбор" : ""}
        </small>
      </summary>
      <div className="original">
        <MathText s={r.q.eq} />
      </div>
      <ol>
        {g.items.map((e, i) => (
          <li key={e.id}>
            <time>{new Date(e.time).toLocaleTimeString("ru")}</time>{" "}
            {actions[e.status]}
            {e.status === "hint" && (
              <>
                {" "}
                № {e.hints + 1}
                {e.q.steps[e.hints] && (
                  <div>
                    {e.hints % 2 ? (
                      <Answer s={e.q.steps[e.hints]} />
                    ) : (
                      e.q.steps[e.hints]
                    )}
                  </div>
                )}
              </>
            )}
            {["ok", "wrong", "domain"].includes(e.status) && (
              <div>
                <MathText s={r.q.target} /> = <Answer s={e.input} />
              </div>
            )}
          </li>
        ))}
      </ol>
      {(g.result !== "open" || g.solution) && (
        <p>
          Ответ <MathText s={r.q.target + "=" + r.q.answer} />
        </p>
      )}
    </details>
  );
}
function History(props: {
  name: string;
  names: string[];
  onImport: (n: string[]) => void;
}) {
  const { name } = props;
  const [rows, set] = useState<Entry[]>([]);
  const [error, fail] = useState(false);
  const [level, filterLevel] = useState("");
  const [skill, filterSkill] = useState("");
  const [result, filterResult] = useState("");
  const [from, start] = useState("");
  const [until, end] = useState("");
  const [limit, more] = useState(25);
  useEffect(() => {
    let active = true;
    events
      .where("name")
      .equals(name)
      .toArray()
      .then((r) => {
        if (active) set(r);
      })
      .catch(() => fail(true));
    return () => {
      active = false;
    };
  }, [name]);
  const all = useMemo(() => groups(rows), [rows]);
  const skills = [
    ...new Set(
      all
        .filter((g) => !level || g.last.q.level === +level)
        .map((g) => g.last.q.skill),
    ),
  ];
  const data = all.filter((g) => {
    const { q, time } = g.last;
    const date = new Date(time).toLocaleDateString("sv-SE");
    return (
      (!level || q.level === +level) &&
      (!skill || q.skill === skill) &&
      (!result || g.result === result) &&
      (!from || date >= from) &&
      (!until || date <= until)
    );
  });
  const total = (key: string) => data.filter((g) => g.result === key).length;
  const solved = total("solo") + total("retry") + total("assisted");
  return (
    <section className="history">
      <h2>Прогресс · {name}</h2>
      <Backups {...props} />
      <div className="filters" onChange={() => more(25)}>
        <label>
          Уровень
          <select
            value={level}
            onChange={(e) => {
              filterLevel(e.target.value);
              filterSkill("");
            }}
          >
            <option value="">Все уровни</option>
            {levels.map((l, i) => (
              <option key={l} value={i + 1}>
                {i + 1} · {l}
              </option>
            ))}
          </select>
        </label>
        <label>
          Навык
          <select value={skill} onChange={(e) => filterSkill(e.target.value)}>
            <option value="">Все навыки</option>
            {skills.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label>
          Результат
          <select value={result} onChange={(e) => filterResult(e.target.value)}>
            <option value="">Все результаты</option>
            {Object.entries(outcomes).map(([v, s]) => (
              <option key={v} value={v}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <label>
          С даты
          <input
            type="date"
            value={from}
            max={until}
            onChange={(e) => start(e.target.value)}
          />
        </label>
        <label>
          По дату
          <input
            type="date"
            value={until}
            min={from}
            onChange={(e) => end(e.target.value)}
          />
        </label>
      </div>
      <div className="tools">
        <button
          onClick={() => {
            filterLevel("");
            filterSkill("");
            filterResult("");
            start("");
            end("");
            more(25);
          }}
        >
          Сбросить фильтры
        </button>
        <button
          disabled={!data.length}
          onClick={() =>
            download("Vyrazi.csv", csv(data), "text/csv;charset=utf-8")
          }
        >
          Скачать выборку CSV
        </button>
      </div>
      <div className="stats">
        <strong>Решено {solved}</strong>
        <span>Сразу без помощи {total("solo")}</span>
        <span>После исправления {total("retry")}</span>
        <span>С помощью {total("assisted")}</span>
        <span>Пропущено {total("skip")}</span>
        <span>Не завершено {total("open")}</span>
      </div>
      <h3>Журнал · {data.length}</h3>
      {error
        ? "Не удалось прочитать журнал."
        : !all.length
          ? "Здесь появятся твои попытки."
          : !data.length
            ? "По этим фильтрам заданий нет."
            : null}
      {data.slice(0, limit).map((g) => (
        <Timeline key={g.key} group={g} />
      ))}
      {data.length > limit && (
        <button onClick={() => more(limit + 25)}>Показать ещё</button>
      )}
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
        {history && (
          <History
            key={name}
            name={name}
            names={names}
            onImport={(targets) => {
              list([...names, ...targets]);
              choose(targets[0]);
              localStorage.active = targets[0];
            }}
          />
        )}
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
