import { useLayoutEffect, useRef, useState } from "react";
import type { MathfieldElement } from "mathlive";
import { Editor, MathText } from "./Editor";
import {
  applied,
  decimal,
  numeric,
  topics,
  type AppliedState,
} from "./applied";
import { check } from "./math";
import { messages, events } from "./session";
import type { Entry } from "./journal";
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
export function Oge({ name }: { name: string }) {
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
  useLayoutEffect(() => {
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
