import { useEffect, useRef, useState } from "react";
import type { MathfieldElement } from "mathlive";
import { Editor, MathText } from "./Editor";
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
import { Answer } from "./Editor";
import { Training } from "./Training";
import { levels, messages, db, events, fresh } from "./session";
import { similar, skillsFor } from "./tasks";
import { groups, type Entry } from "./journal";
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
            {r.status === "skip" ? (
              "Ответ не введён"
            ) : (
              <>
                Твой ответ <Answer s={r.q.target + "=" + r.input} />
              </>
            )}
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

export function Tests({ name }: { name: string }) {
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
