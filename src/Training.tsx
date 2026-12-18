import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { MathfieldElement } from "mathlive";
import { Editor, MathText } from "./Editor";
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
import { check } from "./math";
import { groups, type Entry } from "./journal";
import { levels, messages, events, fresh, type Status } from "./session";
import { task, similar, skillsFor, templates } from "./tasks";
import { bridge, tracks } from "./lessons";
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
export function Training({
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
  useLayoutEffect(() => {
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
          <span className="level-name">{levels[level - 1]}</span>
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
