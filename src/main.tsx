import { useState } from "react";
import { createRoot } from "react-dom/client";
import { Training } from "./Training";
import { Tests } from "./Assessment";
import { History } from "./Progress";
import { Oge } from "./Oge";
import { Learn } from "./Learning";
import { Offline } from "./offline";
import "./style.css";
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
      <Offline />
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
