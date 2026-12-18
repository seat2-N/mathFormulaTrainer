import { useLayoutEffect, useState } from "react";
import { MathText } from "./Editor";
import { lessons, type Guide } from "./lessons";
export function Learn({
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
  useLayoutEffect(() => {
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
