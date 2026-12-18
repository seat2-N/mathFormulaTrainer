import { useLayoutEffect, createElement } from "react";
import { MathfieldElement, convertLatexToMarkup } from "mathlive";
import "mathlive/static.css";
import { type Problem, formula, greekLetters } from "./math";
MathfieldElement.fontsDirectory =
  location.protocol === "file:" ? null : import.meta.env.BASE_URL + "fonts";
MathfieldElement.soundsDirectory = null;
export function MathText({ s }: { s: string }) {
  return (
    <span
      className="math"
      dangerouslySetInnerHTML={{ __html: convertLatexToMarkup(formula(s)) }}
    />
  );
}
export function Editor({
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
  useLayoutEffect(() => {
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
export function Answer({ s }: { s: string }) {
  try {
    formula(s);
    return <MathText s={s} />;
  } catch {
    return <>{s || "—"}</>;
  }
}
