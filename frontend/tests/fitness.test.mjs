import test from "node:test";
import assert from "node:assert/strict";
import {
  day,
  shift,
  week,
  trained,
  stamp,
  summary,
  meals,
  totals,
  goals,
  revision,
  session,
} from "../lib/fitness.ts";

test("phone and web count a serving only after it is eaten", () => {
  const meal = {
    kind: "meal",
    day: "2026-12-26",
    qty: 1.5,
    kcal: 130,
    protein: 4,
    carbs: 10,
    fat: 8,
    planned: false,
  };
  const entries = [
    meal,
    { ...meal, planned: true },
    { ...meal, day: "2026-12-25" },
    null,
  ].map((payload, key) => ({ payload, key }));
  assert.deepEqual(totals(meals({ entries }, meal.day)), {
    kcal: 195,
    protein: 6,
    carbs: 15,
    fat: 12,
  });
});
test("naive timestamps are UTC, calendar days are local", () => {
  assert.equal(
    stamp("2026-12-26T21:15:00").getTime(),
    Date.parse("2026-12-26T21:15:00Z"),
  );
  assert.equal(day(shift(new Date(2027, 0, 1), -1)), "2026-12-31");
  assert.equal(day(week(new Date(2027, 0, 3))[0]), "2026-12-28");
});
test("training skips rest and future sessions and counts unique days", () => {
  const dates = trained(
    ["Push", "Pull", "Rest", "Pull"].map((workout_day, i) => ({
      workout_day,
      workout_date: ["2026-12-22", "2026-12-22", "2026-12-21", "2026-12-30"][i],
    })),
    "2026-12-26",
  );
  assert.deepEqual([...dates], ["2026-12-22"]);
  assert.deepEqual(
    summary(
      session(
        {
          exercises: [{ name: "Bench", sets: 3, reps: 8, working_weight: 50 }],
        },
        new Date(),
      ),
    ),
    { sets: 3, reps: 24, volume: 1200 },
  );
});
test("goals override calculator fallback and revisions always advance", () => {
  assert.equal(goals({ target: 2100.8, entries: [] }).kcal, 2101);
  assert.equal(
    goals({
      target: 2100,
      entries: [{ key: "goals", payload: { kind: "goals", kcal: 2200 } }],
    }).kcal,
    2200,
  );
  assert.equal(revision(5000), 5000000);
  assert.equal(revision(5000, 5000200), 5000201);
});
