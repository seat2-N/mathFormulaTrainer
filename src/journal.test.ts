import { test, expect } from "vitest";
import { groups, readBackup, importedNames, csv, type Entry } from "./journal";
import { task } from "./tasks";
const event = (status: Entry["status"], id: number, session = "a"): Entry => ({
  name: "Гость",
  time: 1000,
  id,
  q: task(3, 1),
  status,
  input: "",
  index: 0,
  hints: 0,
  attempt: 1,
  session,
});
test("Одна карточка на задачу, одинаковые формулы из разных серий не объединяются", () => {
  const rows = [
    ...Array.from({ length: 5 }, (_, i) => event("hint", i + 1)),
    event("skip", 6),
    event("wrong", 7, "b"),
    event("ok", 8, "b"),
    event("solution", 9, "c"),
    event("ok", 10, "c"),
    event("ok", 11, "d"),
    event("wrong", 12, "e"),
  ];
  const data = groups(rows);
  expect(data.map((g) => g.result)).toEqual([
    "open",
    "solo",
    "assisted",
    "retry",
    "skip",
  ]);
  expect(data[4].hints).toBe(5);
  expect(data[4].attempts).toBe(0);
  expect(data[3].attempts).toBe(2);
  expect(data[4].items.map((r) => r.id)).toEqual([1, 2, 3, 4, 5, 6]);
  expect(csv(data).split("\r\n")).toHaveLength(6);
});
test("Копия проверяется до записи, совпадающие имена не заменяются", () => {
  const p = { name: "Гость", state: null, rows: [event("ok", 1)] };
  const json = JSON.stringify({ format: "vyrazi", version: 1, profiles: [p] });
  expect(importedNames(["Гость", "Гость (2)"], readBackup(json))).toEqual([
    "Гость (3)",
  ]);
  for (const bad of [
    "{}",
    json.replace('"version":1', '"version":2'),
    json.replace('"ok"', '"error"'),
    json.replace('"level":3', '"level":0'),
  ])
    expect(() => readBackup(bad)).toThrow();
});
