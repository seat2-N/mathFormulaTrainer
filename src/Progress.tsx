import { useEffect, useState, useMemo } from "react";
import { modes } from "./exam";
import { Insights } from "./insights";
import { MathText, Answer } from "./Editor";
import { levels, db, events } from "./session";
import { applied, decimal } from "./applied";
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
export function History(props: {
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
