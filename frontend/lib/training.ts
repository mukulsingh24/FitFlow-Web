import type { Cardio, LiftSet, Workout, WorkoutInput } from "./fitness.ts";

export const exerciseKey = (name: string) =>
  name.trim().replace(/\s+/g, " ").toLowerCase();

// The shared API accepts one rep/load pair per exercise row. Keep identical
// consecutive sets together, preserving their order across a save and reload.
const warmupTag = " · Warm-ups";
const warmupPrefix = "Warm-up · ";
export function strengthInput(
  workout_date: string,
  workout_day: string,
  exercises: Workout["exercises"],
  split = ["Push", "Pull", "Legs"].includes(workout_day)
    ? "Push Pull Legs"
    : "Body Part Split",
): WorkoutInput {
  const rows: WorkoutInput["exercises"] = [];
  const tagged = exercises.some((e) => e.sets.some((s) => s.warmup));
  for (const exercise of exercises) {
    const base = exercise.name.trim();
    if (tagged && base.startsWith(warmupPrefix))
      throw Error(
        "Choose Warm-up in the set type and remove the Warm-up · prefix.",
      );
    for (const set of exercise.sets) {
      const name = (set.warmup ? warmupPrefix : "") + base;
      if (name.length > 100)
        throw Error(
          "Shorten the exercise name to 90 characters for warm-up sets.",
        );
      const last = rows.at(-1);
      if (
        last &&
        last.name === name &&
        last.reps === set.reps &&
        last.working_weight === set.weight &&
        last.sets < 20
      ) {
        last.sets++;
      } else {
        rows.push({
          name,
          reps: set.reps,
          working_weight: set.weight,
          sets: 1,
        });
      }
    }
  }
  if (rows.length > 100)
    throw Error(
      "Split this workout into two sessions. It has over 100 different set groups.",
    );
  return {
    workout_date,
    workout_day,
    split: tagged ? split + warmupTag : split,
    exercises: rows,
  };
}

export function cardioLabel({ minutes, km }: Cardio) {
  return minutes + " min" + (km ? " · " + km + " km" : "");
}

// The workout endpoint requires at least one exercise and one set. A single
// unloaded bout stores its readable time and distance on older clients, too.
export function cardioInput(
  workout_date: string,
  cardio: Cardio,
): WorkoutInput {
  return {
    workout_date,
    workout_day: "Cardio",
    split: "Cardio",
    exercises: [
      {
        name: cardio.activity.trim() + " · " + cardioLabel(cardio),
        sets: 1,
        reps: 1,
        working_weight: 0,
      },
    ],
  };
}

export type ApiWorkout = Omit<Workout, "exercises" | "cardio"> & {
  exercises: {
    id?: number;
    name: string;
    sets: { set_number?: number; reps: number; weight: number | null }[];
  }[];
};

export function readWorkout(w: ApiWorkout): Workout {
  if (
    w.split === "Cardio" &&
    w.workout_day === "Cardio" &&
    w.exercises.length === 1
  ) {
    const match = w.exercises[0].name.match(
      /^(.+) · (\d+) min(?: · (\d+(?:\.\d+)?) km)?$/,
    );
    if (match) {
      const [, activity, minutes, km] = match;
      return {
        ...w,
        exercises: [],
        cardio: {
          activity,
          minutes: Number(minutes),
          ...(km && { km: Number(km) }),
        },
      };
    }
  }
  const tagged = w.split.endsWith(warmupTag);
  const exercises: Workout["exercises"] = [];
  for (const row of [...w.exercises].sort(
    (a, b) => (a.id ?? 0) - (b.id ?? 0),
  )) {
    const warmup = tagged && row.name.startsWith(warmupPrefix);
    const name = warmup ? row.name.slice(warmupPrefix.length) : row.name;
    const sets = [...row.sets]
      .sort((a, b) => (a.set_number ?? 0) - (b.set_number ?? 0))
      .map(({ reps, weight }) => ({
        reps,
        weight: weight ?? 0,
        ...(warmup && { warmup }),
      }));
    const last = exercises.at(-1);
    if (last && last.name === name) last.sets.push(...sets);
    else exercises.push({ name, sets });
  }
  return {
    ...w,
    split: tagged ? w.split.slice(0, -warmupTag.length) : w.split,
    exercises,
  };
}

export type PersonalRecord = {
  name: string;
  date: string;
  focus: string;
  set?: LiftSet;
  cardio?: Cardio;
};

function better(candidate: PersonalRecord, best: PersonalRecord) {
  if (candidate.cardio && best.cardio) {
    const { km = 0, minutes } = candidate.cardio;
    const distance = km - (best.cardio.km ?? 0);
    if (distance) return distance > 0;
    if (minutes !== best.cardio.minutes)
      return km ? minutes < best.cardio.minutes : minutes > best.cardio.minutes;
  }
  if (candidate.set && best.set) {
    if (candidate.set.weight !== best.set.weight)
      return candidate.set.weight > best.set.weight;
    if (candidate.set.reps !== best.set.reps)
      return candidate.set.reps > best.set.reps;
  } else if (!!candidate.set !== !!best.set) {
    return !!candidate.set;
  }
  return candidate.date < best.date;
}

export function monthlyRecords(
  workouts: Workout[],
  month: string,
  today: string,
) {
  const records = new Map<string, PersonalRecord>();
  function update(record: PersonalRecord) {
    const key =
      (record.cardio ? "cardio:" : "lift:") + exerciseKey(record.name);
    const best = records.get(key);
    if (!best || better(record, best)) records.set(key, record);
  }
  for (const w of workouts) {
    const { workout_day: focus, workout_date: date, cardio } = w;
    if (focus === "Rest" || date > today || date.slice(0, 7) !== month)
      continue;
    if (cardio) update({ name: cardio.activity, date, focus, cardio });
    for (const { name, sets } of w.exercises) {
      for (const set of sets)
        update({
          name: name.trim(),
          date,
          focus,
          set: set.warmup ? undefined : set,
        });
    }
  }
  return [...records.values()].sort((a, b) => a.name.localeCompare(b.name));
}
