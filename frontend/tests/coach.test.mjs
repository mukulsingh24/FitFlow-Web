import test from "node:test";
import assert from "node:assert/strict";
import { interpret } from "../lib/coach.ts";

const now = new Date(2026, 11, 27, 14, 3);
const empty = { water: [], weights: [], workouts: [], entries: [], alerts: [] };
function ask(text, follow) {
  return interpret(text, empty, now, follow);
}
function automatic(text, follow) {
  const result = ask(text, follow);
  assert.equal(result.draft?.review, false, text + " -> " + result.text);
  return result.draft.action;
}

test("natural food messages use catalog aliases and preserve portions", () => {
  const log = automatic(
    "I ate two chapatis and 150 g paneer for dinner yesterday",
  );
  assert.equal(log.type, "batch");
  assert.notEqual(log.rows[0].key, log.rows[1].key);
  assert.deepEqual(
    log.rows.map(({ payload: m }) => [m.name, m.qty, m.day, m.slot, m.planned]),
    [
      ["Roti", 2, "2026-12-26", "Dinner", false],
      ["Paneer", 1.5, "2026-12-26", "Dinner", false],
    ],
  );
  assert.equal(automatic("I had 2 idlis").rows[0].payload.qty, 1);
  assert.equal(automatic("I ate 2 boiled eggs").rows[0].payload.name, "Egg");
  assert.equal(automatic("I ate curd 200g").rows[0].payload.qty, 2);
});
test("unknown portions are reviewed and can be corrected in a follow-up", () => {
  const portion = ask("I ate rice for dinner");
  assert.equal(portion.draft.review, true);
  const correction = automatic("180 g", portion.follow).rows[0].payload;
  assert.deepEqual(
    [correction.name, correction.qty, correction.slot],
    ["Rice", 1.5, "Dinner"],
  );
  const q = ask("I ate 2 rotis and dal");
  assert.equal(q.draft, undefined);
  assert.ok(q.suggestions.some((s) => s.includes("2 rotis and Dal")));
  assert.equal(ask("I ate 1 banana and something mysterious").draft, undefined);
});
test("water asks for a missing amount, converts litres, and reviews glass sizes", () => {
  const q = ask("I drank water");
  assert.equal(q.draft, undefined);
  assert.deepEqual(automatic("500 ml", q.follow), {
    type: "water",
    value: 500,
  });
  assert.equal(automatic("I drank half a litre of water").value, 500);
  assert.equal(automatic("Add 1.5 L water").value, 1500);
  assert.equal(ask("I drank 2 glasses of water").draft.review, true);
  assert.equal(ask("I had coconut water").draft.action.type, "batch");
});
test("body weights and exercise loads stay separate", () => {
  assert.deepEqual(automatic("my weight is 72.5kg"), {
    type: "weight",
    value: 72.5,
  });
  assert.equal(automatic("I weigh 165 lb").value, 74.84);
  assert.equal(ask("Add weight 74").draft.review, true);
  assert.equal(ask("Add weight").draft, undefined);
  const bench = automatic("I did 3 sets of bench press, 8 reps at 40 kg");
  assert.equal(bench.type, "workout");
  assert.deepEqual(bench.input.exercises, [
    { name: "Bench Press", sets: 3, reps: 8, working_weight: 40 },
  ]);
});
test("workout follow-ups preserve dates and support several exercises", () => {
  const q = ask("I did bench press yesterday");
  assert.equal(q.draft, undefined);
  const result = automatic("3 x 8 at 40 kg", q.follow);
  assert.equal(result.input.workout_date, "2026-12-26");
  assert.deepEqual(
    automatic("I did 20 push-ups and 3x10 squats").input.exercises.map((x) => [
      x.name,
      x.sets,
      x.reps,
    ]),
    [
      ["Push Ups", 1, 20],
      ["Squat", 3, 10],
    ],
  );
  assert.equal(ask("I did 3 x 10 Bulgarian split squats").draft.review, true);
  assert.deepEqual(automatic("I did 3 x 10 reps of push-ups").input.exercises, [
    { name: "Push Ups", sets: 3, reps: 10, working_weight: 0 },
  ]);
});
test("questions and different meal times don't create misleading records", () => {
  for (const text of [
    "Did I do 20 squats",
    "Have I had two rotis",
    "I had 3 rotis for breakfast and 1 egg for dinner",
    "I ate one apple yesterday and two today",
  ]) {
    assert.equal(ask(text).draft, undefined, text);
  }
});
test("negated actions, plans, invalid amounts and questions never write", () => {
  for (const message of [
    "I didn’t eat 2 eggs",
    "I plan to do 3x8 squats",
    "I weigh -10 kg",
    "I drank 0 ml",
    "I did 25 sets of 3 squats",
    "How much water?",
    "I ate 2 bananas tomorrow",
    "what if I ate 2 eggs",
    "I ate 2 eggs and drank 1 L of water",
    "I had 500ml water yesterday",
    "how many calories in 2 rotis?",
    "I should eat 1 banana",
    "I drank 200ml water?",
  ]) {
    assert.equal(ask(message).draft, undefined, message);
  }
  assert.match(ask("How many calories in 2 rotis?").text, /204 kcal/);
});
test("summaries use the current account’s local day and eaten meals only", () => {
  const food = automatic("I ate 2 rotis").rows[0];
  const data = {
    ...empty,
    entries: [food, { ...food, payload: { ...food.payload, planned: true } }],
    water: [
      { amount_ml: 250, created_at: now.toISOString() },
      { amount_ml: 500, created_at: "2026-12-18T15:00:00Z" },
    ],
  };
  const result = interpret("Today's summary", data, now);
  assert.match(result.text, /204 \/ 2000/);
  assert.match(result.text, /250 \/ 3000/);
  assert.match(interpret("Protein left?", data, now).text, /92 g protein/);
});
