import { Insights } from "./insights";
import {
  applied,
  decimal,
  numeric,
  topics,
  type AppliedState,
} from "./applied";
import {
  defaults,
  formats,
  makePlan,
  mastery,
  problem,
  retry,
  type Plan,
  type Settings,
} from "./planner";
import { useEffect, useMemo, useRef, useState, createElement } from "react";
import { createRoot } from "react-dom/client";
import { MathfieldElement, convertLatexToMarkup } from "mathlive";
import "mathlive/static.css";
import Dexie, { type Table } from "dexie";
import { formula, check, greekLetters } from "./math";
import { task, similar, skillsFor, templates } from "./tasks";
import {
  modes,
  question,
  finish,
  evaluate,
  draft,
  grade,
  type Draft,
} from "./exam";
import type { Problem } from "./math";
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
import { lessons, bridge, tracks, type Guide } from "./lessons";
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
function Editor({
  q,
  field,
  answer,
  solved,
  submit,
  onChange,
}: {
  q: Problem;
  field: React.RefObject<MathfieldElement | null>;
  answer: string;
  solved: boolean;
  submit: () => void;
  onChange: (s: string) => void;
}) {
  useEffect(() => {
    const f = field.current;
    if (!f) return;
    f.mathVirtualKeyboardPolicy = "manual";
    f.smartFence = false;
    f.menuItems = [];
    f.value = answer || "";
  }, []);
  const letters = [...new Set(q.eq.match(/[a-zA-Zαβγδρ]/g))].filter(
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
        )[k] ??
          greekLetters[k] ??
          k,
      );
  }
  return (
    <>
      {" "}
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
              onChange(field.current?.value || "");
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
    </>
  );
}
function Tuning({
  level,
  initial,
  apply,
  cancel,
}: {
  level: number;
  initial: Settings;
  apply: (settings: Settings) => void;
  cancel: () => void;
}) {
  const [cfg, edit] = useState(initial);
  const topics = templates(level);
  const [selected, pick] = useState(
    initial.topics.length ? initial.topics : skillsFor(level),
  );
  function toggle(t: string) {
    pick(
      selected.includes(t) ? selected.filter((v) => v !== t) : [...selected, t],
    );
  }
  return (
    <div className="tuning">
      <div className="row">
        <h2>Настройки серии</h2>
        <button onClick={cancel}>Закрыть</button>
      </div>
      <p>
        Уровень {level} · {levels[level - 1]}
      </p>
      <div className="topicHead">
        <strong>
          Темы · {selected.length} из {topics.length}
        </strong>
        <button
          onClick={() =>
            pick(selected.length === topics.length ? [] : skillsFor(level))
          }
        >
          {selected.length === topics.length ? "Снять все" : "Выбрать все"}
        </button>
      </div>
      <div className="templates">
        {topics.map(({ eq, skill }) => (
          <label key={skill}>
            <input
              type="checkbox"
              checked={selected.includes(skill)}
              onChange={() => toggle(skill)}
            />
            <span>
              {skill}
              <span className="sample">
                <MathText s={eq.toLowerCase()} />
              </span>
            </span>
          </label>
        ))}
      </div>
      <label>
        Параметр a в примерах
        <select
          value={cfg.format}
          onChange={(e) =>
            edit({ ...cfg, format: e.target.value as Settings["format"] })
          }
        >
          {Object.entries(formats).map(([v, s]) => (
            <option key={v} value={v}>
              {s}
            </option>
          ))}
        </select>
      </label>
      <small>
        В серии буквы меняются. Числа заменяют один параметр, остальные остаются
        буквами.
      </small>
      {level !== 4 && cfg.format !== "letters" && (
        <label>
          <input
            type="checkbox"
            checked={cfg.negative}
            onChange={(e) => edit({ ...cfg, negative: e.target.checked })}
          />
          Включать отрицательные числа
        </label>
      )}
      {level === 4 && <small>На этом уровне все величины положительны.</small>}
      <label>
        <input
          type="checkbox"
          checked={cfg.greek}
          onChange={(e) => edit({ ...cfg, greek: e.target.checked })}
        />
        Греческие буквы α, β, γ, δ
      </label>
      <label>
        <input
          type="checkbox"
          checked={cfg.adaptive}
          onChange={(e) => edit({ ...cfg, adaptive: e.target.checked })}
        />
        Чаще давать трудные темы
      </label>
      <small>
        Учитываются последние шесть задач каждой темы. После ошибки, подсказки
        или пропуска похожая задача вернётся через 5–10 примеров, если в серии
        есть место.
      </small>
      {level > 1 && (
        <>
          <label>
            Повторение пройденных уровней · {cfg.repeat}%
            <input
              aria-label="Доля повторения"
              type="range"
              min="0"
              max="50"
              step="5"
              value={cfg.repeat}
              onChange={(e) => edit({ ...cfg, repeat: +e.target.value })}
            />
          </label>
          <small>
            Эта часть серии берётся из предыдущих уровней с завершёнными
            заданиями. На неё не распространяется выбор тем выше.
          </small>
        </>
      )}
      {!selected.length && <p role="alert">Выбери хотя бы одну тему.</p>}
      <div className="actions">
        <button
          className="primary"
          disabled={!selected.length}
          onClick={() =>
            apply({
              ...cfg,
              topics: selected.length === topics.length ? [] : selected,
            })
          }
        >
          Начать серию
        </button>
        <button
          onClick={() => {
            edit(defaults);
            pick(skillsFor(level));
          }}
        >
          Сбросить настройки
        </button>
      </div>
    </div>
  );
}

function LevelAdvice({
  name,
  level,
  advance,
}: {
  name: string;
  level: number;
  advance: () => void;
}) {
  const [result, set] = useState<ReturnType<typeof mastery> | null>(null);
  useEffect(() => {
    let alive = true;
    events
      .where("name")
      .equals(name)
      .toArray()
      .then((rows) => {
        if (alive) set(mastery(groups(rows), level));
      })
      .catch(() => set(null));
    return () => {
      alive = false;
    };
  }, [name, level]);
  if (!result) return null;
  return (
    <article className="advice">
      <strong>
        Уровень {level} · {result.solo} из {result.total} самостоятельно
      </strong>
      <p>
        {result.ready
          ? level === 5
            ? "Все пять уровней доступны для смешанной контрольной."
            : "Можно переходить на следующий уровень."
          : "Ориентир — 18 самостоятельных решений в последних 20 завершённых заданиях этого уровня."}
      </p>
      {result.ready && level < 5 && (
        <button className="primary" onClick={advance}>
          Перейти на уровень {level + 1}
        </button>
      )}
    </article>
  );
}
function firstTraining() {
  const s = fresh();
  return { ...s, plan: makePlan(s.level, s.length, s.seed, defaults, []) };
}
function Training({
  name,
  transition = false,
  review,
}: {
  name: string;
  transition?: boolean;
  review?: { skill: string; leave: () => void };
}) {
  const key = (review ? "review:" : transition ? "bridge:" : "session:") + name;
  const [state, set] = useState<ReturnType<typeof fresh> & { plan?: Plan }>(
    () =>
      JSON.parse(localStorage.getItem(key) || "null") ??
      (transition ? fresh(1, 5) : firstTraining()),
  );
  const { level, length, index, hints, solved, attempt, count } = state;
  const [tuning, configure] = useState(false);
  const [warning, warn] = useState("");
  const slot = state.plan?.slots[index];
  const q = slot
    ? problem(slot)
    : review
      ? similar(level, review.skill, index, state.seed)
      : transition
        ? bridge(level - 1, index)
        : task(level, index, state.seed);
  const [msg, show] = useState<Status | "">(solved ? "ok" : "");
  const field = useRef<MathfieldElement>(null);
  const [failed, fail] = useState(false);
  const [saving, save] = useState(false);
  const done = index >= length;
  useEffect(() => {
    localStorage.setItem(
      key,
      JSON.stringify(review ? { ...state, skill: review.skill } : state),
    );
  }, [state, key]);
  async function start(l = level, len = length, config?: Settings) {
    if (
      !done &&
      (index || attempt || hints || state.answer || field.current?.value) &&
      !confirm("Начать серию заново? Записи в журнале сохранятся.")
    )
      return;
    const next = fresh(l, len);
    if (transition || review) set(next);
    else {
      save(true);
      try {
        const base = state.plan?.settings ?? defaults;
        const options = config ?? {
          ...base,
          topics: l === level ? base.topics : [],
        };
        const history =
          options.adaptive || (l > 1 && options.repeat)
            ? groups(await events.where("name").equals(name).toArray())
            : [];
        const plan = makePlan(l, len, next.seed, options, history);
        set({ ...next, plan });
        warn("");
        configure(false);
      } catch (e) {
        warn(e instanceof Error ? e.message : "Не удалось составить серию.");
      } finally {
        save(false);
      }
    }
    show("");
  }
  async function record(status: Entry["status"]) {
    if (transition) return;
    save(true);
    await events
      .add({
        name,
        mode: review ? "review" : "training",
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
    save(false);
  }
  async function next() {
    if (saving) return;
    if (!solved) await record("skip");
    set({
      ...state,
      plan:
        state.plan && (!solved || hints || attempt > 1)
          ? retry(state.plan, index, state.seed)
          : state.plan,
      index: index + 1,
      answer: "",
      solved: false,
      hints: 0,
      attempt: 0,
    });
    show("");
  }
  async function submit() {
    if (saving) return;
    if (solved) return next();
    const r = check(q, field.current?.value || "");
    if (r === "ok" || r === "wrong" || r === "domain") {
      await record(r);
      const ok = r === "ok";
      set({
        ...state,
        answer: field.current?.value || "",
        solved: ok,
        attempt: attempt + 1,
        count: count + Number(ok && !attempt && !hints),
      });
    }
    show(r);
  }
  async function help(full: boolean) {
    if (saving) return;
    await record(full ? "solution" : "hint");
    set({ ...state, hints: full ? q.steps.length + 1 : hints + 1 });
  }
  if (tuning)
    return (
      <section inert={saving} className="settingsPanel">
        <Tuning
          level={level}
          initial={state.plan?.settings ?? defaults}
          apply={(options) => start(level, length, options)}
          cancel={() => {
            configure(false);
            warn("");
          }}
        />
        {warning && <p role="alert">{warning}</p>}
      </section>
    );
  return (
    <div
      inert={saving}
      className={transition ? "layout lessons bridge" : "layout"}
    >
      {review ? (
        <aside className="reviewInfo">
          <h3>Работа над ошибками</h3>
          <p>{review.skill}</p>
          <small>Пять похожих задач · Уровень {level}</small>
          <button onClick={review.leave}>К списку тем</button>
        </aside>
      ) : transition ? (
        <aside>
          <h3>Числа → Буквы</h3>
          {tracks.map((t, i) => (
            <button
              key={t}
              aria-pressed={i + 1 === level}
              onClick={() => i + 1 !== level && start(i + 1)}
            >
              <b>{i + 1}</b>
              {t}
            </button>
          ))}
          <select
            aria-label="Тип формулы"
            value={level}
            onChange={(e) => start(+e.target.value)}
          >
            {tracks.map((t, i) => (
              <option value={i + 1} key={t}>
                {t}
              </option>
            ))}
          </select>
          <small>Учебная серия не входит в журнал тренировок.</small>
        </aside>
      ) : (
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
          <button className="setup" onClick={() => configure(true)}>
            Настроить серию
          </button>
        </aside>
      )}
      <section>
        {warning && <p role="alert">{warning}</p>}
        {failed && <p role="alert">Не удалось сохранить запись в журнале.</p>}
        {done ? (
          <div className="finish">
            <h1>Серия завершена</h1>
            <p>
              С первой попытки без подсказок — {count} из {length}
            </p>
            {!review && !transition && (
              <LevelAdvice
                name={name}
                level={level}
                advance={() => start(level + 1)}
              />
            )}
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
            {slot && slot.reason !== "normal" && (
              <p className="reason">
                {slot.reason === "recap"
                  ? "Повторение · Уровень " + q.level
                  : slot.reason === "retry"
                    ? "Похожее задание"
                    : "Дополнительная практика"}
              </p>
            )}
            {transition && (
              <p className="stage">
                {
                  [
                    "Сначала реши уравнение с числами.",
                    "Теперь вместо 12 стоит y. Порядок действий тот же.",
                    "Замени 3 на a. Представь, что a — известное число.",
                    "Вместо 6 появилась буква b. Сохрани порядок действий.",
                    "Все буквы изменились. Найди t тем же способом.",
                  ][index]
                }
              </p>
            )}
            <Editor
              key={state.session + ":" + index}
              field={field}
              q={q}
              answer={state.answer}
              solved={solved}
              submit={submit}
              onChange={(answer) => {
                show("");
                set((s) => ({ ...s, answer }));
              }}
            />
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
          oge: JSON.parse(localStorage.getItem("oge:" + name) || "null"),
          draft: JSON.parse(localStorage.getItem("draft:" + name) || "null"),
          review: JSON.parse(localStorage.getItem("review:" + name) || "null"),
          guide: JSON.parse(localStorage.getItem("guide:" + name) || "null"),
          bridge: JSON.parse(localStorage.getItem("bridge:" + name) || "null"),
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
            for (const [prefix, value] of [
              ["session:", p.state],
              ["guide:", p.guide],
              ["oge:", p.oge],
              ["draft:", p.draft],
              ["review:", p.review],
              ["bridge:", p.bridge],
            ] as const)
              if (value) {
                const key = prefix + name;
                if (localStorage.getItem(key) !== null) throw Error("conflict");
                localStorage.setItem(key, JSON.stringify(value));
                added.push(key);
              }
          }
          localStorage.names = JSON.stringify([...names, ...targets]);
        });
      } catch (e) {
        for (const n of added) localStorage.removeItem(n);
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
          {modes[r.mode ?? "training"]} · Уровень {r.q.level} · {r.q.skill} ·
          Выразить <MathText s={r.q.target} />
        </div>
        <small>
          {r.mode === "oge" ? "Проверок" : "Попыток"} {g.attempts} · Подсказок{" "}
          {g.hints}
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
            {e.applied?.numeric
              ? "Вычисление · "
              : e.applied && e.status !== "formula"
                ? "Формула · "
                : ""}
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
            {["ok", "wrong", "domain", "formula"].includes(e.status) && (
              <div>
                <MathText s={r.q.target} /> ={" "}
                {e.applied?.numeric ? e.input : <Answer s={e.input} />}
              </div>
            )}
          </li>
        ))}
      </ol>
      {g.result !== "open" && <AppliedResult entry={r} />}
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
  const [mode, filterMode] = useState("");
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
      (!mode || (g.last.mode ?? "training") === mode) &&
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
          Режим
          <select value={mode} onChange={(e) => filterMode(e.target.value)}>
            <option value="">Все режимы</option>
            {Object.entries(modes).map(([v, s]) => (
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
            filterMode("");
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
        <span>Неверно {total("missed")}</span>
        <span>Не завершено {total("open")}</span>
      </div>
      <Insights all={all} data={data} until={until} />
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
function Learn({
  name,
  theory,
  go,
}: {
  name: string;
  theory: boolean;
  go: (tab: string) => void;
}) {
  const key = "guide:" + name;
  const [guide, update] = useState<Guide>(
    () =>
      JSON.parse(localStorage.getItem(key) || "null") ?? {
        topic: 0,
        step: 0,
        alt: false,
        completed: [],
      },
  );
  const [feedback, tell] = useState("");
  useEffect(() => {
    localStorage.setItem(key, JSON.stringify(guide));
  }, [key, guide]);
  const { topic, step, alt, completed } = guide;
  const lesson = lessons[topic];
  const route = alt && lesson.alternative ? lesson.alternative : lesson.route;
  const finished = step === route.length;
  function choose(topic: number) {
    update({ ...guide, topic, step: 0, alt: false });
    tell("");
  }
  function advance(other: boolean) {
    const path = other ? lesson.alternative! : route;
    const end = step + 1 === path.length;
    update({
      ...guide,
      step: step + 1,
      alt: other || alt,
      completed: end ? [...new Set([...completed, topic])] : completed,
    });
    tell("");
  }
  const options = finished
    ? []
    : [
        { text: route[step][0], act: () => advance(false) },
        ...(step === 0 && lesson.alternative
          ? [{ text: lesson.alternative[0][0], act: () => advance(true) }]
          : []),
        ...lesson.detours[step].map(([text, note]) => ({
          text,
          act: () => tell(note),
        })),
      ];
  const offset = (topic + step * 2 + 1) % 3;
  const visible = theory ? lesson.route : route.slice(0, step);
  return (
    <div className="layout lessons">
      <aside>
        <h3>
          Темы · {completed.length} из {lessons.length}
        </h3>
        {lessons.map((l, i) => (
          <button
            key={i}
            aria-pressed={topic === i}
            onClick={() => topic !== i && choose(i)}
          >
            <b>{completed.includes(i) ? "✓" : i + 1}</b>
            {l.title}
          </button>
        ))}
        <select
          aria-label="Тема урока"
          value={topic}
          onChange={(e) => choose(+e.target.value)}
        >
          {lessons.map((l, i) => (
            <option key={i} value={i}>
              {completed.includes(i) ? "✓ " : ""}
              {i + 1}. {l.title}
            </option>
          ))}
        </select>
      </aside>
      <section>
        <div className="row">
          <small>Уровень {lesson.level}</small>
          <small>
            {theory
              ? "Разбор примера"
              : finished
                ? "Готово"
                : "Шаг " + (step + 1) + " из " + route.length}
          </small>
        </div>
        <h2>{lesson.title}</h2>
        {theory && <p>{lesson.rule}</p>}
        <div className="paper">
          <strong>
            Вырази <MathText s={lesson.target} />
          </strong>
          <div className="equation">
            <MathText s={lesson.eq} />
          </div>
          <small>{lesson.condition}</small>
        </div>
        {visible.map(([action, eq, why], i) => (
          <div className="move" key={i}>
            <strong>
              {i + 1}. {action}
            </strong>
            <div>
              <MathText s={eq} />
            </div>
            <small>{why}</small>
          </div>
        ))}
        {theory ? (
          <>
            <button
              className="primary"
              onClick={() => {
                if (finished) choose(topic);
                tell("");
                go("Обучение");
              }}
            >
              {step && !finished ? "Продолжить урок" : "Решить по шагам"}
            </button>
            {lesson.alternative && (
              <details>
                <summary>Другой путь</summary>
                {lesson.alternative.map(([action, eq, why]) => (
                  <p key={eq}>
                    {action}
                    <br />
                    <MathText s={eq} />
                    <br />
                    {why}
                  </p>
                ))}
              </details>
            )}
          </>
        ) : finished ? (
          <>
            <p className="good" role="status">
              Верно! Теперь {lesson.target} стоит отдельно.
            </p>
            <div className="actions">
              <button
                className="primary"
                onClick={() =>
                  topic === lessons.length - 1
                    ? go("Тренировка")
                    : choose(topic + 1)
                }
              >
                {topic === lessons.length - 1
                  ? "К тренировке"
                  : "Следующая тема"}
              </button>
              <button onClick={() => choose(topic)}>Повторить</button>
            </div>
          </>
        ) : (
          <>
            <h3>Какой следующий шаг?</h3>
            <div className="options">
              {[...options.slice(offset), ...options.slice(0, offset)].map(
                (o) => (
                  <button key={o.text} onClick={o.act}>
                    {o.text}
                  </button>
                ),
              )}
            </div>
            <div className="notice" role="status">
              {feedback}
            </div>
            <button className="link" onClick={() => go("Теория")}>
              Посмотреть правило
            </button>
            {step > 0 && <button onClick={() => choose(topic)}>Сначала</button>}
          </>
        )}
      </section>
    </div>
  );
}

function Paper({
  initial,
  name,
  close,
  complete,
}: {
  initial: Draft;
  name: string;
  close: () => void;
  complete: (r: Entry[]) => void;
}) {
  const field = useRef<MathfieldElement>(null);
  const [d, set] = useState(initial);
  const [note, say] = useState("");
  const [saving, lock] = useState(false);
  const { answers, index } = d;
  const n = answers.length;
  const filled = answers.filter((a) => a.trim()).length;
  function change(next: Draft) {
    localStorage.setItem("draft:" + name, JSON.stringify(next));
    set(next);
    say("");
  }
  function move(i: number) {
    change({ ...d, index: i });
  }
  async function submit() {
    if (saving) return;
    for (let i = 0; i < n; i++) {
      const status = evaluate(d, i);
      if (
        status === "input" ||
        status === "unknown" ||
        status === "variable" ||
        status === "target" ||
        status === "zero"
      ) {
        move(i);
        say(
          "Задание " +
            (i + 1) +
            ". " +
            messages[status] +
            " Исправь запись или очисти поле для пропуска.",
        );
        return;
      }
    }
    if (
      !confirm(
        (n - filled ? "Без ответа — " + (n - filled) + " из " + n + ". " : "") +
          "Сдать работу? После сдачи ответы изменить нельзя.",
      )
    )
      return;
    lock(true);
    try {
      const entries = finish(d, name, Date.now());
      await db.transaction("rw", events, async () => {
        const existing = await events
          .where("name")
          .equals(name)
          .filter((r) => r.session === d.session)
          .first();
        if (!existing) await events.bulkAdd(entries);
      });
      localStorage.removeItem("draft:" + name);
      complete(entries);
    } catch {
      say("Не удалось сохранить результат. Черновик остался в браузере.");
      lock(false);
    }
  }
  return (
    <section inert={saving} className="paperTest">
      <div className="row">
        <strong>
          {modes[d.mode]} · {index + 1} из {n}
        </strong>
        <button onClick={close}>Сохранить и выйти</button>
      </div>
      <small>
        Заполнено {filled} из {n} · Проверка после сдачи
      </small>
      <div className="numbers">
        {answers.map((a, i) => (
          <button
            key={i}
            aria-label={"Задание " + (i + 1)}
            aria-pressed={i === index}
            className={a.trim() ? "filled" : ""}
            onClick={() => move(i)}
          >
            {i + 1}
          </button>
        ))}
      </div>
      <Editor
        key={index}
        q={question(d)}
        field={field}
        answer={answers[index]}
        solved={false}
        submit={() => (index + 1 < n ? move(index + 1) : void submit())}
        onChange={(s) =>
          change({
            ...d,
            answers: answers.map((a, i) => (i === index ? s : a)),
          })
        }
      />
      <div role="status" className="notice">
        {note}
      </div>
      <div className="actions">
        <button disabled={!index} onClick={() => move(index - 1)}>
          Назад
        </button>
        {index + 1 < n && (
          <button className="primary" onClick={() => move(index + 1)}>
            {answers[index].trim() ? "Дальше →" : "Пропустить"}
          </button>
        )}
        <button className={index + 1 === n ? "primary" : ""} onClick={submit}>
          Сдать работу
        </button>
      </div>
    </section>
  );
}

function Report({
  rows,
  close,
  practice,
}: {
  rows: Entry[];
  close: () => void;
  practice: (q: Problem) => void;
}) {
  const correct = rows.filter((r) => r.status === "ok").length;
  const skipped = rows.filter((r) => r.status === "skip").length;
  const exam = rows[0].mode === "exam";
  const issues = rows.filter((r) => r.status !== "ok");
  const skills = [...new Set(rows.map((r) => r.q.skill))];
  return (
    <section className="report">
      <button className="link" onClick={close}>
        ← К списку работ
      </button>
      <h2>
        {exam ? "Контрольная" : "Диагностика"} · {correct} из {rows.length}
      </h2>
      <p>
        Ошибок {issues.length - skipped} · Пропущено {skipped}
        {exam ? " · Оценка " + grade(correct, rows.length) : ""}
      </p>
      {exam ? (
        <small>
          Учебная шкала из 20 заданий. От 18 — «5», от 14 — «4», от 10 — «3»,
          ниже — «2».
        </small>
      ) : (
        <p>
          {issues.length
            ? "Начни повторение с темы «" + issues[0].q.skill + "»."
            : "Все ответы верны. Можно попробовать смешанную контрольную."}{" "}
          Два задания на уровень дают предварительную оценку.
        </p>
      )}
      <h3>По навыкам</h3>
      {skills.map((s) => {
        const subset = rows.filter((r) => r.q.skill === s);
        const miss = subset.find((r) => r.status !== "ok");
        return (
          <div key={s} className="skillLine">
            <span>
              {subset[0].q.level} · {s}
            </span>
            <strong>
              {subset.filter((r) => r.status === "ok").length} из{" "}
              {subset.length}
            </strong>
            {miss && (
              <button onClick={() => practice(miss.q)}>Повторить</button>
            )}
          </div>
        );
      })}
      <h3>Разбор заданий</h3>
      {rows.map((r) => (
        <details key={r.index}>
          <summary>
            № {r.index + 1} · {r.q.skill} ·{" "}
            {r.status === "ok"
              ? "Верно"
              : r.status === "skip"
                ? "Пропущено"
                : "Неверно"}
          </summary>
          <p>
            <MathText s={r.q.eq} /> · Выразить {r.q.target}
          </p>
          <p>
            Твой ответ — <Answer s={r.input} />
          </p>
          {r.q.steps.map((s, i) => (
            <p key={i}>{i % 2 ? <Answer s={s} /> : s}</p>
          ))}
          <strong>
            Ответ <MathText s={r.q.target + "=" + r.q.answer} />
          </strong>
        </details>
      ))}
    </section>
  );
}

function Tests({ name }: { name: string }) {
  const key = "draft:" + name;
  const [rows, set] = useState<Entry[]>([]);
  const [level, choose] = useState(0);
  const [error, fail] = useState(false);
  const [active, show] = useState<Draft | null>(null);
  const [report, view] = useState<Entry[] | null>(null);
  const [skill, train] = useState("");
  const [version, refresh] = useState(0);
  const pending: Draft | null = JSON.parse(localStorage.getItem(key) || "null");
  const review = JSON.parse(localStorage.getItem("review:" + name) || "null");
  useEffect(() => {
    let alive = true;
    events
      .where("name")
      .equals(name)
      .toArray()
      .then((list) => {
        if (alive) set(list);
      })
      .catch(() => fail(true));
    return () => {
      alive = false;
    };
  }, [name, version]);
  function start(mode: Draft["mode"]) {
    const d = draft(mode, level);
    localStorage.setItem(key, JSON.stringify(d));
    show(d);
  }
  function practice(q: Problem) {
    if (
      review &&
      review.index < 5 &&
      review.skill !== q.skill &&
      !confirm(
        "Заменить текущую серию повторения? Записи в журнале сохранятся.",
      )
    )
      return;
    if (!review || review.index >= 5 || review.skill !== q.skill) {
      const state = { ...fresh(q.level, 5), skill: q.skill };
      while (
        Array.from(
          { length: 5 },
          (_, i) => similar(q.level, q.skill, i, state.seed).eq,
        ).includes(q.eq)
      )
        state.seed++;
      localStorage.setItem("review:" + name, JSON.stringify(state));
    }
    train(q.skill);
  }
  if (active)
    return (
      <Paper
        initial={active}
        name={name}
        close={() => show(null)}
        complete={(entries) => {
          show(null);
          view(entries);
          refresh(version + 1);
        }}
      />
    );
  if (skill)
    return (
      <Training
        name={name}
        review={{
          skill,
          leave: () => {
            train("");
            refresh(version + 1);
          },
        }}
      />
    );
  if (report)
    return (
      <Report rows={report} close={() => view(null)} practice={practice} />
    );
  const works = new Map<string, Entry[]>();
  for (const r of rows)
    if (r.mode === "diagnostic" || r.mode === "exam") {
      if (!works.has(r.session)) works.set(r.session, []);
      works.get(r.session)!.push(r);
    }
  const weak = new Map<
    string,
    { q: Problem; streak: number; needed: boolean }
  >();
  for (const g of groups(rows).reverse()) {
    const q = g.last.q;
    if (!skillsFor(q.level).includes(q.skill)) continue;
    const item = weak.get(q.skill) ?? { q, streak: 0, needed: false };
    if (g.result === "solo") {
      item.streak++;
      if (item.streak >= 3) item.needed = false;
    } else if (g.result !== "open" || g.attempts || g.hints || g.solution) {
      item.streak = 0;
      item.needed = true;
      item.q = q;
    }
    weak.set(q.skill, item);
  }
  const topics = [...weak.values()].filter((i) => i.needed);
  return (
    <section className="tests">
      <h2>Проверка знаний</h2>
      <p>
        Решай в тетради. До сдачи можно вернуться к любому заданию. Подсказки и
        разбор появятся после сдачи.
      </p>
      {pending ? (
        <article>
          <h3>{modes[pending.mode]} · черновик</h3>
          <p>
            Заполнено {pending.answers.filter((a) => a.trim()).length} из{" "}
            {pending.answers.length}
          </p>
          <button className="primary" onClick={() => show(pending)}>
            Продолжить работу
          </button>
          <button
            onClick={() => {
              if (confirm("Удалить незавершённую работу и её ответы?")) {
                localStorage.removeItem(key);
                refresh(version + 1);
              }
            }}
          >
            Удалить черновик
          </button>
        </article>
      ) : (
        <div className="testChoices">
          <article>
            <h3>Диагностика</h3>
            <p>
              10 заданий · По два на каждый уровень. Узнай, какие темы стоит
              повторить.
            </p>
            <button className="primary" onClick={() => start("diagnostic")}>
              Начать диагностику
            </button>
          </article>
          <article>
            <h3>Контрольная</h3>
            <p>20 заданий · Оценка по пятибалльной шкале.</p>
            <select
              aria-label="Уровень контрольной"
              value={level}
              onChange={(e) => choose(+e.target.value)}
            >
              <option value={0}>Все уровни</option>
              {levels.map((s, i) => (
                <option key={s} value={i + 1}>
                  {i + 1} · {s}
                </option>
              ))}
            </select>
            <button className="primary" onClick={() => start("exam")}>
              Начать контрольную
            </button>
          </article>
        </div>
      )}
      <h3>Работа над ошибками</h3>
      {error && <p role="alert">Не удалось загрузить журнал.</p>}
      {review && review.index < 5 && (
        <button className="link" onClick={() => train(review.skill)}>
          Продолжить повторение · {review.skill}
        </button>
      )}
      <p>
        {topics.length
          ? "Здесь собраны темы с ошибками, пропусками или подсказками. Три самостоятельных решения подряд убирают тему из списка."
          : "Пока нет тем для повторения. Они появятся после ошибок, пропусков или подсказок."}
      </p>
      {topics.map(({ q, streak }) => (
        <div key={q.skill} className="skillLine">
          <span>
            {q.level} · {q.skill}
          </span>
          <small>{streak} из 3</small>
          <button onClick={() => practice(q)}>Повторить</button>
        </div>
      ))}
      {!!works.size && <h3>Завершённые работы</h3>}
      {[...works.values()].reverse().map((list) => (
        <button
          className="work"
          key={list[0].session}
          onClick={() => view(list)}
        >
          {modes[list[0].mode!]} · {new Date(list[0].time).toLocaleString("ru")}{" "}
          · {list.filter((r) => r.status === "ok").length} из {list.length}
        </button>
      ))}
    </section>
  );
}

function newOge(topic = 0): AppliedState {
  return {
    topic,
    seed: Math.floor(Math.random() * 25000),
    index: 0,
    session: crypto.randomUUID(),
    stage: "formula",
    tries: 0,
    calculations: 0,
    formula: "",
    number: "",
    help: false,
    skipped: false,
  };
}
function Oge({ name }: { name: string }) {
  const key = "oge:" + name;
  const [s, set] = useState<AppliedState>(
    () => JSON.parse(localStorage.getItem(key) || "null") ?? newOge(),
  );
  const [note, say] = useState("");
  const [saving, lock] = useState(false);
  const field = useRef<MathfieldElement>(null);
  const item = applied(s.topic, s.index, s.seed);
  const { q, context, unit, given, value, substitution } = item;
  const done = s.stage === "done";
  const calculation = s.stage === "number";
  useEffect(() => {
    localStorage.setItem(key, JSON.stringify(s));
  }, [key, s]);
  async function record(
    status: Entry["status"],
    next: AppliedState,
    feedback = "",
  ) {
    if (saving) return;
    lock(true);
    try {
      await events.add({
        name,
        mode: "oge",
        q,
        time: Date.now(),
        session: s.session,
        index: s.index,
        status,
        attempt: Math.max(next.tries, next.calculations),
        input: calculation ? s.number : s.formula,
        hints: Number(s.help),
        applied: { topic: s.topic, seed: s.seed, numeric: calculation },
      });
      localStorage.setItem(key, JSON.stringify(next));
      set(next);
      say(feedback);
    } catch {
      say("Не удалось сохранить результат. Проверь доступ к памяти браузера.");
    } finally {
      lock(false);
    }
  }
  async function submit() {
    if (done || saving) return;
    if (calculation) {
      const r = numeric(s.number, value);
      if (r === "invalid")
        return say(
          "Введи число без единиц измерения. Дробную часть можно отделить запятой.",
        );
      await record(
        r,
        {
          ...s,
          calculations: s.calculations + 1,
          stage: r === "ok" ? "done" : "number",
        },
        r === "wrong"
          ? "Формула верна. Перепроверь подстановку и вычисления."
          : "",
      );
    } else {
      const result = check(q, field.current?.value || "");
      if (result !== "ok" && result !== "wrong" && result !== "domain")
        return say(messages[result]);
      await record(
        result === "ok" ? "formula" : result,
        {
          ...s,
          formula: field.current!.value,
          tries: s.tries + 1,
          stage: result === "ok" ? "number" : "formula",
        },
        result === "ok" ? "" : messages[result],
      );
    }
  }
  async function changeTopic(topic: number) {
    if (!done && (s.tries || s.formula || s.help)) {
      if (
        !confirm(
          "Перейти к другой теме? Текущее задание будет отмечено как пропущенное.",
        )
      )
        return;
      await record("skip", newOge(topic));
    } else {
      set(newOge(topic));
      say("");
    }
  }
  return (
    <section className="oge" inert={saving}>
      <div className="row">
        <h2>Формулы на ОГЭ</h2>
        <select
          aria-label="Тема ОГЭ"
          value={s.topic}
          onChange={(e) => changeTopic(+e.target.value)}
        >
          {topics.map((t, i) => (
            <option key={t} value={i}>
              {t}
            </option>
          ))}
        </select>
      </div>
      <small>Авторские задачи для подготовки к заданию № 12</small>
      <h3>
        {s.index + 1}. {q.skill}
      </h3>
      <p>{context}</p>
      {!done && (
        <div className="steps">
          <strong className={!calculation ? "current" : ""}>
            1. Вырази букву
          </strong>
          <strong className={calculation ? "current" : ""}>
            2. Подставь числа
          </strong>
        </div>
      )}
      {s.stage === "formula" ? (
        <Editor
          key={s.session + s.index}
          field={field}
          q={q}
          answer={s.formula}
          solved={false}
          submit={submit}
          onChange={(formula) => {
            set((p) => ({ ...p, formula }));
            say("");
          }}
        />
      ) : (
        <>
          {calculation && (
            <p className="good">Формула верна. Теперь вычисли ответ.</p>
          )}
          <div className="paper">
            <div className="original">
              <MathText s={q.eq} />
            </div>
            <div className="original">
              <MathText s={q.target + "=" + q.answer} />
            </div>
          </div>
          <p>
            Дано{" "}
            {Object.entries(given).map(([v, n], i) => (
              <span key={v}>
                {i ? ", " : ""}
                <MathText s={v + "=" + n} />
              </span>
            ))}
          </p>
          {calculation && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void submit();
              }}
            >
              <label className="numberLine">
                <MathText s={q.target} />=
                <input
                  autoFocus
                  aria-label="Числовой ответ"
                  inputMode="decimal"
                  autoComplete="off"
                  value={s.number}
                  onChange={(e) => {
                    set({ ...s, number: e.target.value });
                    say("");
                  }}
                />
                {unit}
              </label>
            </form>
          )}
        </>
      )}
      <div role="status" className="notice">
        {note}
      </div>
      {done ? (
        <>
          <p className={s.skipped ? "notice" : "good"}>
            {s.skipped ? "Задание пропущено." : "Верно! Оба этапа пройдены."}
          </p>
          <p className="original">
            <MathText s={q.target + "=" + substitution} /> = {decimal(value)}{" "}
            {unit}
          </p>
          <button
            className="primary"
            onClick={() => {
              set({
                ...newOge(s.topic),
                index: s.index + 1,
                seed: s.seed,
                session: s.session,
              });
              say("");
            }}
          >
            Следующая задача
          </button>
        </>
      ) : (
        <div className="actions">
          <button className="primary" onClick={submit}>
            {calculation ? "Проверить число" : "Проверить формулу"}
          </button>
          {!s.help && (
            <button onClick={() => record("solution", { ...s, help: true })}>
              Разбор
            </button>
          )}
          <button
            onClick={() =>
              record("skip", { ...s, stage: "done", skipped: true })
            }
          >
            Пропустить
          </button>
        </div>
      )}
      {(s.help || s.skipped) && (
        <article>
          <strong>
            Как выразить <MathText s={q.target} />
          </strong>
          {q.steps.map((t, i) => (
            <p key={i}>{i % 2 ? <MathText s={t} /> : t}</p>
          ))}
          <MathText s={q.target + "=" + q.answer} />
          {calculation && (
            <p>
              Подстановка <MathText s={q.target + "=" + substitution} />
            </p>
          )}
        </article>
      )}
    </section>
  );
}
function AppliedResult({ entry: r }: { entry: Entry }) {
  if (!r.applied) return null;
  const a = applied(r.applied.topic, r.index, r.applied.seed);
  return (
    <p>
      Подстановка <MathText s={r.q.target + "=" + a.substitution} /> ={" "}
      {decimal(a.value)} {a.unit}
    </p>
  );
}

function App() {
  const [names, list] = useState<string[]>(() =>
    JSON.parse(localStorage.names || '["Гость"]'),
  );
  const [name, choose] = useState(localStorage.active || names[0]);
  const [tab, open] = useState("Тренировка");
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
            {[
              "Тренировка",
              "Обучение",
              "Числа → Буквы",
              "Теория",
              "ОГЭ",
              "Проверка",
              "Прогресс",
            ].map((t) => (
              <button key={t} aria-pressed={tab === t} onClick={() => open(t)}>
                {t}
              </button>
            ))}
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
        <div hidden={tab !== "Тренировка"}>
          <Training key={name} name={name} />
        </div>
        {tab === "Числа → Буквы" && (
          <Training key={"bridge" + name} name={name} transition />
        )}
        {(tab === "Обучение" || tab === "Теория") && (
          <Learn key={name} name={name} theory={tab === "Теория"} go={open} />
        )}
        {tab === "ОГЭ" && <Oge key={name} name={name} />}
        {tab === "Проверка" && <Tests key={name} name={name} />}
        {tab === "Прогресс" && (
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
