import { day, shift, session, type Data, type Meal } from "./fitness";

export function demo(now: Date): Data {
  const at = (offset: number, h: number, min = 0) => {
    const d = shift(now, offset);
    d.setHours(h, min);
    return d;
  };
  const food = (
    name: string,
    slot: string,
    kcal: number,
    protein: number,
    carbs: number,
    fat: number,
  ): Meal => ({
    kind: "meal",
    name,
    slot,
    unit: "1 serving",
    qty: 1,
    source: "Custom",
    day: day(now),
    planned: slot === "Dinner",
    kcal,
    protein,
    carbs,
    fat,
  });
  const foods = [
    food("Oats with banana", "Breakfast", 420, 18, 60, 12),
    food("Paneer rice bowl", "Lunch", 650, 34, 88, 18),
    food("Greek yogurt & berries", "Snack", 210, 16, 25, 5),
    food("Dal and roti", "Dinner", 480, 22, 78, 9),
  ];
  return {
    name: "",
    alerts: [],
    target: 2000,
    entries: foods.map((payload, i) => ({
      key: "demo" + i,
      revision: at(0, 8 + i * 3).valueOf() * 1000,
      payload,
    })),
    workouts: [-1, -3, -5, -8, -10, -12].map((offset, i) =>
      session(
        {
          workout_day: ["Push", "Legs", "Pull"][i % 3],
          workout_date: day(shift(now, offset)),
          split: "Push Pull Legs",
          exercises: [
            ["Bench Press", "Incline Dumbbell Press", "Rope Pushdown"],
            ["Squat", "Leg Extension", "Leg Curl"],
            ["Pull Ups", "Seated Cable Row", "Hammer Curl"],
          ][i % 3].map((name, k) => ({
            name,
            reps: 10,
            sets: 3,
            working_weight: [50, 30, 15][k],
          })),
        },
        at(offset, 18, 30),
      ),
    ),
    weights: [
      72.4, 72.6, 72.5, 72.9, 73.1, 72.8, 73, 73.4, 73.5, 73.2, 73.6, 73.8,
      73.5, 74,
    ].map((weight, i) => ({
      id: i,
      weight,
      created_at: at(-i * 2, 7, 15).toISOString(),
    })),
    water: [250, 500, 500, 500].map((amount_ml, i) => ({
      id: i,
      amount_ml,
      created_at: at(0, 16 - 3 * i, 15).toISOString(),
    })),
  };
}
