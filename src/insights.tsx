import { useState, useMemo } from "react";
import type { Group } from "./journal";

function dateKey(d: Date) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export function activity(data: Group[], days: number, end: Date) {
  const buckets = new Map<
    string,
    { key: string; label: string; total: number; solo: number; solved: number }
  >();
  for (let n = days - 1; n >= 0; n--) {
    const d = new Date(end.getFullYear(), end.getMonth(), end.getDate() - n);
    const key = dateKey(d);
    buckets.set(key, {
      key,
      label: d.toLocaleDateString("ru", { day: "numeric", month: "short" }),
      total: 0,
      solo: 0,
      solved: 0,
    });
  }
  for (const g of data) {
    const row = buckets.get(dateKey(new Date(g.last.time)));
    if (!row || g.result === "open") continue;
    row.total++;
    if (g.result === "solo") row.solo++;
    if (["solo", "retry", "assisted"].includes(g.result)) row.solved++;
  }
  return [...buckets.values()];
}
export function milestones(all: Group[]) {
  let run = 0,
    best = 0,
    solo = 0,
    applied = 0,
    retries = 0;
  const days = new Set<string>(),
    levels = new Set<number>();
  for (const g of [...all].reverse()) {
    if (g.result === "open") continue;
    if (g.result === "solo") {
      solo++;
      run++;
      best = Math.max(best, run);
      levels.add(g.last.q.level);
      days.add(dateKey(new Date(g.last.time)));
      if (g.last.mode === "oge") applied++;
    } else {
      run = 0;
      if (g.result === "retry") retries++;
    }
  }
  const badges: [string, string, number, number][] = [
    ["Первый шаг", "Самостоятельное решение", solo, 1],
    [
      "Ошибка исправлена",
      "Верный ответ после исправления без подсказок",
      retries,
      1,
    ],
    ["Пять подряд", "Самостоятельные решения подряд", best, 5],
    ["Все уровни", "Уровни с самостоятельным решением", levels.size, 5],
    [
      "Неделя практики",
      "Разные дни с самостоятельными решениями",
      days.size,
      7,
    ],
    [
      "Формулы в деле",
      "Прикладные задачи без помощи с первой попытки",
      applied,
      5,
    ],
    ["Первая сотня", "Самостоятельные решения", solo, 100],
  ];
  return {
    best,
    badges,
    earned: badges.filter(([, , n, goal]) => n >= goal).length,
  };
}
export function Insights({
  all,
  data,
  until,
}: {
  all: Group[];
  data: Group[];
  until: string;
}) {
  const [days, range] = useState(7);
  const [selected, pick] = useState("");
  const stats = useMemo(() => milestones(all), [all]);
  if (!all.length) return null;
  const buckets = activity(
    data,
    days,
    until ? new Date(until + "T12:00:00") : new Date(),
  );
  const max = Math.max(1, ...buckets.map((b) => b.total));
  const focus = buckets.find((b) => b.key === selected) ?? buckets.at(-1)!;
  const summary = (b: typeof focus) =>
    b.label +
    " · Завершено " +
    b.total +
    " · Решено " +
    b.solved +
    " · Самостоятельно " +
    b.solo;
  return (
    <div className="insights">
      <div className="insightGrid">
        <article>
          <div className="row">
            <h3>Занятия</h3>
            <select
              value={days}
              aria-label="Период графика"
              onChange={(e) => {
                range(+e.target.value);
                pick("");
              }}
            >
              {[7, 14, 28].map((n) => (
                <option key={n} value={n}>
                  {n} дней
                </option>
              ))}
            </select>
          </div>
          <small>Завершённые задания по дням</small>
          <div className="plot">
            {buckets.map((b) => (
              <button
                key={b.key}
                type="button"
                aria-label={summary(b)}
                title={summary(b)}
                aria-pressed={focus.key === b.key}
                onClick={() => pick(b.key)}
              >
                <span style={{ height: (b.total / max) * 100 + "%" }}>
                  <span
                    style={{
                      height: (b.total ? (100 * b.solo) / b.total : 0) + "%",
                    }}
                  />
                </span>
              </button>
            ))}
          </div>
          <div className="row">
            <small>{buckets[0].label}</small>
            <small>{buckets.at(-1)!.label}</small>
          </div>
          <p className="legend">
            Зелёным отмечены самостоятельные решения с первой попытки
          </p>
          <div aria-live="polite">{summary(focus)}</div>
        </article>
        <article>
          <h3>По уровням</h3>
          <small>Самостоятельно из всех завершённых</small>
          {[1, 2, 3, 4, 5].map((level) => {
            const items = data.filter(
              (g) => g.last.q.level === level && g.result !== "open",
            );
            const n = items.filter((g) => g.result === "solo").length;
            return (
              <div key={level} className="byLevel">
                <span>Ур. {level}</span>
                <progress
                  max={items.length || 1}
                  value={n}
                  aria-label={"Уровень " + level}
                />
                <span>{items.length ? n + " из " + items.length : "—"}</span>
              </div>
            );
          })}
          <small>Оба графика учитывают фильтры журнала.</small>
        </article>
      </div>
      <Calendar all={all} />
      <details className="awards">
        <summary>
          Достижения · {stats.earned} из {stats.badges.length}　 Рекорд подряд ·{" "}
          {stats.best}
        </summary>
        <p>
          За всё время для этого профиля. Перерыв между занятиями не прерывает
          серию.
        </p>
        <div className="badgeGrid">
          {stats.badges.map(([title, text, n, goal]) => (
            <div key={title} className={n >= goal ? "earned" : ""}>
              <strong>
                {n >= goal ? "✓ " : ""}
                {title}
              </strong>
              <small>
                {text} · {Math.min(n, goal)} из {goal}
              </small>
            </div>
          ))}
        </div>
      </details>
    </div>
  );
}

function Calendar({ all }: { all: Group[] }) {
  const now = new Date();
  const [month, change] = useState(
    () => new Date(now.getFullYear(), now.getMonth(), 1),
  );
  const [selected, pick] = useState(dateKey(now));
  const first = (month.getDay() + 6) % 7;
  const last = new Date(month.getFullYear(), month.getMonth() + 1, 0);
  const days = activity(all, last.getDate(), last);
  const chosen = days.find((b) => b.key === selected);
  const go = (delta: number) => {
    const next = new Date(month.getFullYear(), month.getMonth() + delta, 1);
    change(next);
    pick(dateKey(next));
  };
  return (
    <details className="calendar">
      <summary>Календарь занятий · весь профиль</summary>
      <div className="month">
        <div className="row">
          <button aria-label="Предыдущий месяц" onClick={() => go(-1)}>
            ←
          </button>
          <strong>
            {month.toLocaleDateString("ru", { month: "long", year: "numeric" })}
          </strong>
          <button
            disabled={last >= now || dateKey(last) === dateKey(now)}
            aria-label="Следующий месяц"
            onClick={() => go(1)}
          >
            →
          </button>
        </div>
        <div className="dates">
          {["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((d) => (
            <small key={d}>{d}</small>
          ))}
          {days.map((b, i) => (
            <button
              key={b.key}
              disabled={b.key > dateKey(now)}
              aria-pressed={selected === b.key}
              aria-label={b.label + " · завершено " + b.total}
              style={i === 0 ? { gridColumnStart: first + 1 } : undefined}
              className={b.total >= 10 ? "many" : b.total ? "some" : ""}
              onClick={() => pick(b.key)}
            >
              {i + 1}
            </button>
          ))}
        </div>
        <small>Светлая отметка — 1–9 заданий, насыщенная — 10 и больше.</small>
        {chosen && (
          <p aria-live="polite">
            {chosen.label} · Завершено {chosen.total} · Самостоятельно{" "}
            {chosen.solo}
          </p>
        )}
      </div>
    </details>
  );
}
