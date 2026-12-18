import { useEffect, useState } from "react";
interface InstallEvent extends Event {
  prompt: () => Promise<unknown>;
}
const local = location.protocol === "file:";
export function Offline() {
  const [status, set] = useState(
    local ? "Автономный файл" : "Подготовка к работе без сети…",
  );
  const [install, offer] = useState<InstallEvent | null>(null);
  useEffect(() => {
    if (local) return;
    if (!import.meta.env.PROD || !("serviceWorker" in navigator)) {
      set("Версия для браузера");
      return;
    }
    const available = (e: Event) => {
      e.preventDefault();
      offer(e as InstallEvent);
    };
    const installed = () => offer(null);
    window.addEventListener("beforeinstallprompt", available);
    window.addEventListener("appinstalled", installed);
    const failed = () =>
      set(
        "Не удалось сохранить приложение. Проверь подключение и обнови страницу.",
      );
    navigator.serviceWorker
      .register(import.meta.env.BASE_URL + "sw.js", { updateViaCache: "none" })
      .then((reg) => {
        const status = () => {
          if (reg.waiting && reg.active)
            set(
              "Обновление готово. Закрой все окна тренажёра и открой его заново.",
            );
          else if (reg.active) set("Можно работать без сети");
          else if (!reg.installing) failed();
        };
        function track() {
          reg.installing?.addEventListener("statechange", status);
        }
        track();
        reg.addEventListener("updatefound", track);
        if (reg.active) status();
        navigator.serviceWorker.ready.then(status);
      })
      .catch(failed);
    return () => {
      window.removeEventListener("beforeinstallprompt", available);
      window.removeEventListener("appinstalled", installed);
    };
  }, []);
  return (
    <footer>
      <span>Вырази! · 2.0.1</span>
      <span>{status}</span>
      {install && (
        <button
          onClick={async () => {
            offer(null);
            await install.prompt();
          }}
        >
          Установить
        </button>
      )}
      <details>
        <summary>{local ? "Хранение данных" : "Установка и данные"}</summary>
        {!local && (
          <p>
            В Chrome или Edge выбери «Установить приложение» в меню браузера. На
            iPhone или iPad открой сайт в Safari и нажми «Поделиться» → «На
            экран Домой». Перед отключением сети дождись сообщения «Можно
            работать без сети».
          </p>
        )}
        <p>
          Профили доступны всем пользователям этого браузера. Чтобы сохранить
          историю перед очисткой данных или переносом, открой «Прогресс» →
          «Резервная копия и перенос» и сохрани JSON.
        </p>
      </details>
    </footer>
  );
}
