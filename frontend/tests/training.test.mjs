import test from "node:test";
import assert from "node:assert/strict";
import { session, summary, trained } from "../lib/fitness.ts";
import {
  cardioInput,
  monthlyRecords,
  readWorkout,
  strengthInput,
} from "../lib/training.ts";
import { interpret } from "../lib/coach.ts";
import { PUT } from "../app/api/[...path]/route.ts";

const now = new Date(2027, 0, 10, 12);
const today = "2027-01-10";
const saved = (input) => readWorkout(session(input, now));
const lift = (date, name, sets, focus = "Push") =>
  saved(strengthInput(date, focus, [{ name, sets }]));
const cardio = (date, activity, minutes, km) =>
  saved(cardioInput(date, { activity, minutes, km }));

test("varied sets and warm-ups round trip through the shared workout schema", () => {
  const sets = [
    { weight: 5, reps: 12, warmup: true },
    { weight: 7.5, reps: 8 },
    { weight: 10, reps: 6 },
    { weight: 10, reps: 6 },
    { weight: 7.5, reps: 7 },
  ];
  const exercises = [{ name: "Bench Press", sets }];
  const input = strengthInput(today, "Push", exercises);
  assert.deepEqual(
    input.exercises.map((e) => e.sets),
    [1, 1, 2, 1],
  );
  const workout = saved(input);
  assert.deepEqual(workout.exercises, exercises);
  assert.deepEqual(summary(workout), { sets: 5, reps: 39, volume: 292.5 });
  const api = session(input, now);
  api.exercises.forEach((e, i) => {
    e.id = i + 1;
  });
  api.exercises.reverse();
  assert.deepEqual(readWorkout(api), workout);
  assert.deepEqual(
    strengthInput(today, "Push", workout.exercises, workout.split),
    input,
  );
});

test("older workouts keep all sets in order and use zero for an unloaded set", () => {
  const w = readWorkout({
    workout_day: "Pull",
    split: "Body Part Split",
    workout_date: today,
    exercises: [
      {
        name: "Pull Ups",
        sets: [
          { set_number: 2, reps: 9, weight: 5 },
          { set_number: 1, reps: 12, weight: null },
        ],
      },
    ],
  });
  assert.deepEqual(w.exercises[0].sets, [
    { reps: 12, weight: 0 },
    { reps: 9, weight: 5 },
  ]);
  assert.equal(monthlyRecords([w], "2027-01", today)[0].set.weight, 5);
});

test("records are calendar-month only, grouped by exercise and ranked by kg, then reps", () => {
  const logs = [
    lift("2026-12-31", "Bench Press", [{ weight: 90, reps: 5 }]),
    lift("2026-01-03", "Bench Press", [{ weight: 80, reps: 5 }]),
    lift("2027-01-01", "Bench Press", [
      { weight: 15, reps: 12 },
      { weight: 20, reps: 5 },
    ]),
    lift(
      "2027-01-04",
      " BENCH   press ",
      [
        { weight: 20, reps: 7 },
        { weight: 40, reps: 10, warmup: true },
      ],
      "Chest",
    ),
    lift("2027-01-03", "Bench Press", [{ weight: 20, reps: 7 }]),
    lift("2027-01-11", "Bench Press", [{ weight: 100, reps: 8 }]),
    lift(today, "Rest Day Log", [{ weight: 0, reps: 1 }], "Rest"),
    lift(today, "Push Ups", [
      { weight: 0, reps: 8 },
      { weight: 0, reps: 16 },
    ]),
    lift(today, "Pec Deck", [{ weight: 20, reps: 9, warmup: true }]),
  ];
  const records = monthlyRecords(logs, "2027-01", today);
  assert.deepEqual(
    records.map((r) => r.name),
    ["Bench Press", "Pec Deck", "Push Ups"],
  );
  assert.equal(records[0].date, "2027-01-03");
  assert.deepEqual(records[0].set, { weight: 20, reps: 7 });
  assert.equal(records[1].set, undefined);
  assert.equal(records[2].set.reps, 16);
  assert.equal(monthlyRecords(logs, "2026-12", today)[0].set.weight, 90);
  assert.deepEqual(monthlyRecords(logs, "2026-11", today), []);
});

test("cardio sync keeps duration and distance separate from strength", () => {
  const run = cardio(today, "Running", 25, 5.125);
  assert.deepEqual(run.cardio, { activity: "Running", minutes: 25, km: 5.125 });
  assert.deepEqual(summary(run), { sets: 0, reps: 0, volume: 0 });
  assert.deepEqual([...trained([run], today)], [today]);
  const records = monthlyRecords(
    [
      run,
      cardio("2027-01-05", "running", 26, 5.125),
      cardio("2027-01-02", "Running", 70, 3),
      cardio("2027-01-01", "Running", 90),
      cardio("2026-12-31", "Running", 60, 10),
      cardio(today, "Jump rope", 15),
      cardio("2027-01-08", "Jump rope", 25),
    ],
    "2027-01",
    today,
  );
  assert.equal(records.length, 2);
  assert.deepEqual(records[0].cardio, { activity: "Jump rope", minutes: 25 });
  assert.equal(records[1].date, today);
  assert.deepEqual(records[1].cardio, run.cardio);
  const report = interpret(
    "Show my workouts",
    { workouts: [run], water: [], entries: [] },
    now,
  );
  assert.match(report.text, /Running · 25 min · 5.125 km/);
  assert.doesNotMatch(report.text, /sets/);
});

test("the coach directs warm-ups and cardio to the right forms", () => {
  assert.equal(interpret("I ran 5 km", {}, now).form, "cardio");
  assert.equal(interpret("I did 10 warm-up squats", {}, now).form, "workout");
});

test("workout edits forward the complete session only to an authenticated workout ID", async (t) => {
  const input = strengthInput(today, "Push", [
    {
      name: "Bench Press",
      sets: [
        { reps: 12, weight: 5, warmup: true },
        { reps: 7, weight: 10 },
      ],
    },
  ]);
  const fetch = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ message: "updated" }),
  );
  const request = (path, authenticated = true) =>
    new Request("https://localhost/api/" + path, {
      method: "PUT",
      body: JSON.stringify(input),
      headers: authenticated ? { authorization: "Bearer test" } : {},
    });
  assert.equal((await PUT(request("workouts/2", false))).status, 401);
  assert.equal((await PUT(request("workouts/0"))).status, 404);
  assert.equal((await PUT(request("water/2"))).status, 404);
  assert.equal((await PUT(request("workouts/2"))).status, 200);
  assert.equal(fetch.mock.callCount(), 1);
  const [url, options] = fetch.mock.calls[0].arguments;
  assert.equal(new URL(url).pathname, "/workouts/2");
  assert.equal(options.method, "PUT");
  assert.equal(options.headers.authorization, "Bearer test");
  assert.deepEqual(JSON.parse(options.body), input);
});
