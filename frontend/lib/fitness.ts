export type Goals = {
  kind: "goals";
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  sessions: number;
  focus: string;
  diet: string;
};
export type Meal = {
  kind: "meal";
  name: string;
  unit: string;
  source: string;
  day: string;
  planned: boolean;
  slot: string;
  qty: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
};
export type Payload =
  | Goals
  | Meal
  | { kind: "measure"; metric: string; cm: number; day: string }
  | null;
export type Change = { key: string; revision: number; payload: Payload };
export type WorkoutInput = {
  workout_day: string;
  workout_date: string;
  split: string;
  exercises: {
    name: string;
    reps: number;
    sets: number;
    working_weight: number;
  }[];
};
export type LiftSet = { reps: number; weight: number; warmup?: boolean };
export type Cardio = { activity: string; minutes: number; km?: number };
export type Workout = {
  id: number;
  workout_day: string;
  workout_date: string;
  split: string;
  created_at: string;
  exercises: { name: string; sets: LiftSet[] }[];
  cardio?: Cardio;
};
export type Weight = { id: number; created_at: string; weight: number };
export type Water = { id: number; created_at: string; amount_ml: number };
export type Alert = {
  id: number;
  is_read: boolean;
  title: string;
  message: string;
};
export type Data = {
  name: string;
  entries: Change[];
  workouts: Workout[];
  water: Water[];
  weights: Weight[];
  target: number;
  alerts: Alert[];
};
export const defaults: Goals = {
  kind: "goals",
  kcal: 2000,
  protein: 100,
  carbs: 250,
  fat: 67,
  sessions: 4,
  diet: "Any",
  focus: "Fitness",
};
export const nutrients = ["kcal", "protein", "carbs", "fat"] as const;
export function day(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}
export function shift(date: Date, n: number) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + n, 12);
}
// FastAPI also returns naive UTC timestamps from the original trackers.
export const stamp = (s: string) =>
  new Date(/(Z|[+-]\d\d:\d\d)$/i.test(s) ? s : s + "Z");
export function week(date: Date) {
  return Array.from({ length: 7 }, (_, i) =>
    shift(date, i - ((date.getDay() + 6) % 7)),
  );
}
export function trained(workouts: Workout[], today: string) {
  return new Set(
    workouts
      .filter((w) => w.workout_day !== "Rest" && w.workout_date <= today)
      .map((w) => w.workout_date),
  );
}
export function goals(data: Data): Goals {
  const saved = data.entries.find((e) => e.key === "goals")?.payload;
  return saved?.kind === "goals"
    ? saved
    : { ...defaults, kcal: data.target > 0 ? Math.round(data.target) : 2000 };
}
export function meals(data: Data, date: string) {
  return data.entries.flatMap(({ key, payload }) =>
    payload?.kind === "meal" && payload.day === date
      ? [{ ...payload, key }]
      : [],
  );
}
export function totals(items: Meal[]) {
  const sum = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  for (const meal of items)
    if (!meal.planned)
      for (const name of nutrients) sum[name] += meal[name] * meal.qty;
  return sum;
}
export function revision(nowMs: number, previous = 0) {
  return Math.max(previous + 1, nowMs * 1000);
}
export function session(input: WorkoutInput, now: Date): Workout {
  return {
    ...input,
    created_at: now.toISOString(),
    id: now.valueOf(),
    exercises: input.exercises.map((e) => ({
      name: e.name,
      sets: Array.from({ length: e.sets }, () => ({
        reps: e.reps,
        weight: e.working_weight,
      })),
    })),
  };
}
export function summary(w: Workout) {
  const sets = w.exercises.flatMap((e) => e.sets);
  return {
    sets: sets.length,
    reps: sets.reduce((s, e) => s + e.reps, 0),
    volume: sets.reduce((s, e) => s + e.reps * e.weight, 0),
  };
}
