import type { Action } from "./client";
import { catalog } from "./catalog.ts";
import { cardioLabel } from "./training.ts";
import library from "./library.json" with { type: "json" };
import {
  day,
  shift,
  goals,
  meals,
  stamp,
  totals,
  summary,
  type Data,
  type Meal,
  type WorkoutInput,
} from "./fitness.ts";

// Only structured, validated FitFlow actions leave the browser.
export type LogAction = Extract<
  Action,
  { type: "water" | "weight" | "workout" | "batch" }
>;
export type Draft = {
  action: LogAction;
  title: string;
  detail: string;
  review: boolean;
};
export type Reply = {
  text: string;
  draft?: Draft;
  follow?: string;
  suggestions?: string[];
  form?: "food" | "workout" | "cardio" | "weight" | "water";
};

const numberWords: Record<string, string> = {
  zero: "0",
  one: "1",
  two: "2",
  three: "3",
  four: "4",
  five: "5",
  six: "6",
  seven: "7",
  eight: "8",
  nine: "9",
  ten: "10",
  eleven: "11",
  twelve: "12",
  fifteen: "15",
  twenty: "20",
  half: "0.5",
  ek: "1",
  teen: "3",
};
const normalize = (text: string) =>
  text
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[×✕]/g, "x")
    .replace(/[-_](?=[a-z])/g, " ")
    .replace(/\s+/g, " ")
    .trim();
const pretty = (n: number) => Number(n.toFixed(2));
const round = (n: number) => Math.round(n);
const ask = (text: string, follow: string, suggestions: string[]): Reply => ({
  text,
  follow,
  suggestions,
});
function entry(
  action: LogAction,
  title: string,
  detail: string,
  review = false,
): Reply {
  return {
    text: review ? "Check the details before I save this." : "",
    draft: { action, title, detail, review },
  };
}

export function todayStats(data: Data, now: Date) {
  const date = day(now);
  const sum = totals(meals(data, date));
  const ml = data.water.reduce(
    (n, w) => (day(stamp(w.created_at)) === date ? n + w.amount_ml : n),
    0,
  );
  const training = data.workouts.filter(
    (w) => w.workout_date === date && w.workout_day !== "Rest",
  );
  return { sum, ml, training, target: goals(data) };
}

function report(q: string, data: Data, now: Date): Reply {
  const { sum, ml, training, target } = todayStats(data, now);
  const food = meals(data, day(now)).filter((m) => !m.planned);
  const nutrition =
    round(sum.kcal) +
    " / " +
    target.kcal +
    " kcal and " +
    pretty(sum.protein) +
    " / " +
    target.protein +
    " g protein today.";
  const water = ml + " / 3000 ml of water today.";
  const sets = training.reduce((s, w) => s + summary(w).sets, 0);
  const minutes = training.reduce((s, w) => s + (w.cardio?.minutes ?? 0), 0);
  const train = training.length
    ? training.length +
      " workout" +
      (training.length === 1 ? "" : "s") +
      " today" +
      (sets ? ", " + sets + " sets" : "") +
      (minutes ? ", " + minutes + " min of cardio" : "") +
      "."
    : "No workouts logged today.";
  if (/\b(weight|weigh|weighed)\b/.test(q)) {
    const latest = data.weights[0];
    return {
      text: latest
        ? "Your latest weigh-in was " +
          latest.weight +
          " kg on " +
          day(stamp(latest.created_at)) +
          "."
        : "You haven’t logged your weight yet.",
    };
  }
  if (/\b(water|hydration|drink|drank)\b/.test(q))
    return {
      text: water + " " + Math.max(0, 3000 - ml) + " ml left to your goal.",
    };
  if (/\b(gym|workouts?|training|exercises?|sets?|reps?|cardio)\b/.test(q))
    return {
      text: [
        train,
        ...training.flatMap((w) =>
          w.cardio
            ? [w.cardio.activity + " · " + cardioLabel(w.cardio)]
            : w.exercises.map((e) => e.name + " · " + e.sets.length + " sets"),
        ),
      ].join("\n"),
    };
  if (/\b(meals?|ate|eat|eaten|food)\b/.test(q))
    return {
      text: food.length
        ? food
            .map((m) => m.name + " · " + round(m.kcal * m.qty) + " kcal")
            .join("\n") +
          "\n" +
          nutrition
        : "No meals marked as eaten today.",
    };
  if (/\b(protein|calories|kcal|macros|carbs|fat)\b/.test(q))
    return {
      text:
        nutrition +
        "\nRemaining to goal · " +
        Math.max(0, round(target.kcal - sum.kcal)) +
        " kcal, " +
        Math.max(0, pretty(target.protein - sum.protein)) +
        " g protein, " +
        Math.max(0, pretty(target.carbs - sum.carbs)) +
        " g carbs and " +
        Math.max(0, pretty(target.fat - sum.fat)) +
        " g fat.",
    };
  return { text: [nutrition, water, train].join("\n") };
}

const waterPattern =
  /\b(?:water|waetr|watre|waterr|wter|watr|paani|pani|hydration)\b/;
function drink(q: string): Reply {
  const clean = q
    .replace(
      /\b(?:i|just|have|had|drank|drink|drunk|drinking|consumed|log|add|another|some|of|glassful|today|please|piya|pee|maine|abhi|intake|aaj)\b/g,
      " ",
    )
    .replace(waterPattern, " ")
    .replace(/\b(?:a|an)\b/g, "1")
    .replace(/\s+/g, " ")
    .trim();
  const match = clean.match(
    /^(\d*\.?\d+)\s*(ml|millilit(?:er|re)s?|l|lt|lit(?:er|re)s?|glasses|glass|cups?)?$/,
  );
  if (!match || !match[2])
    return ask("How much water did you drink? Include ml or litres.", "water", [
      "250 ml",
      "500 ml",
      "1 L",
    ]);
  const unit = match[2];
  const glasses = /^(glass|cup)/.test(unit);
  const ml =
    Number(match[1]) * (glasses ? 250 : unit.startsWith("l") ? 1000 : 1);
  if (!Number.isInteger(ml) || ml < 1 || ml > 100000)
    return {
      text: "Enter a whole number of millilitres between 1 and 100,000.",
    };
  return entry(
    { type: "water", value: ml },
    ml + " ml water",
    glasses ? "Counting each glass or cup as 250 ml." : "Hydration · Today",
    glasses || ml > 2000,
  );
}

function weigh(q: string): Reply {
  const clean = q
    .replace(
      /\b(?:i|im|am|my|me|weigh|weighed|weighing|weight|bodyweight|body|in|log|add|record|update|set|to|is|was|at|currently|current|today|now|this morning|please|mera|hai|aaj)\b/g,
      " ",
    )
    .replace(/[:=]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const match = clean.match(
    /^(\d+(?:\.\d+)?)\s*(kg|kgs|kilos?|kilograms?|lbs?|pounds?)?$/,
  );
  if (!match)
    return ask("What’s your body weight? Include kg or lb.", "weight", []);
  const value = pretty(
    Number(match[1]) * (/^(lb|pound)/.test(match[2] ?? "") ? 0.45359237 : 1),
  );
  if (value <= 0 || value > 1500)
    return {
      text: "That weight is outside the tracker’s range. Check the number and unit.",
    };
  return entry(
    { type: "weight", value },
    value + " kg",
    "Body weight · Today",
    !match[2] || value < 20 || value > 300,
  );
}

const exercises = new Map<string, { name: string; group: string }>();
for (const [group, names] of Object.entries(library)) {
  if (group === "Rest") continue;
  for (const name of names) {
    const key = normalize(name);
    if (!exercises.has(key)) exercises.set(key, { name, group });
  }
}
for (const [key, name, group] of [
  ["pushups", "Push Ups", "Push"],
  ["pullups", "Pull Ups", "Pull"],
  ["sit ups", "Sit Ups", "Abs"],
  ["situps", "Sit Ups", "Abs"],
  ["bench", "Bench Press", "Push"],
  ["deadlift", "Deadlift", "Pull"],
  ["barbell squat", "Barbell Squat", "Legs"],
  ["bicep curl", "Dumbbell Curl", "Biceps"],
  ["biceps curl", "Dumbbell Curl", "Biceps"],
  ["lunges", "Lunges", "Legs"],
  ["leg press", "Leg Press", "Legs"],
  ["jumping jacks", "Jumping Jacks", "Full body"],
  ["burpees", "Burpees", "Full body"],
  ["dips", "Dips", "Push"],
])
  exercises.set(key, { name, group });
const lookupExercise = (name: string) =>
  exercises.get(name) ??
  exercises.get(name + "s") ??
  exercises.get(name.replace(/s$/, ""));

type Exercise = WorkoutInput["exercises"][number];
function exercise(q: string) {
  const pair = q.match(/\b(\d+)\s*x\s*(\d+)(?:\s*reps?)?\b/);
  const load = q.match(
    /\b(\d+(?:\.\d+)?)\s*(kg|kgs|kilos?|kilograms?|lbs?|pounds?)\b/,
  );
  const setCount = q.match(/\b(\d+)\s*sets?\b/);
  let clean = pair ? q.replace(pair[0], " ") : q;
  const repCount = clean.match(/\b(\d+)\s*(?:reps?|repetitions?|times)\b/);
  for (const m of [load, setCount, repCount])
    if (m) clean = clean.replace(m[0], " ");
  clean = clean
    .replace(
      /\b(i|ive|did|done|just|completed|finished|my|log|logged|add|record|of|with|at|for|each|per|set|workout|exercise|lifted|performed|today|please|bodyweight|using|aaj|maine|kiye|kiya)\b/g,
      " ",
    )
    .replace(/[:@,]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const bare = clean.match(/^(?:(\d+)\s+(.+)|(.+?)\s+(\d+))$/);
  const label = bare ? (bare[2] ?? bare[3]) : clean;
  const known = lookupExercise(label);
  if (!known && !pair && !setCount && !repCount) return null;
  if (
    !known &&
    (!/^[a-z][a-z ]{1,48}$/.test(label) || label.split(" ").length > 5)
  )
    return null;
  const name = known?.name ?? label.replace(/\b\w/g, (s) => s.toUpperCase());
  const sets = Number(pair?.[1] ?? setCount?.[1] ?? 1);
  const reps = Number(
    pair?.[2] ?? repCount?.[1] ?? bare?.[1] ?? bare?.[4] ?? 0,
  );
  const weight = load
    ? pretty(Number(load[1]) * (/^(lb|pound)/.test(load[2]) ? 0.45359237 : 1))
    : 0;
  return {
    group: known?.group ?? "Full body",
    name,
    sets,
    reps,
    working_weight: weight,
    custom: !known,
    incomplete: !pair && !repCount && !bare,
    uncertain: !!(
      (pair && (setCount || repCount || bare)) ||
      (repCount && bare)
    ),
  };
}

function training(parts: string[], date: string, when: string): Reply | null {
  const list: Exercise[] = [];
  const groups = new Set<string>();
  let review = false;
  for (const part of parts) {
    const e = exercise(part);
    if (!e) return null;
    if (e.incomplete && parts.length === 1)
      return ask(
        "How many sets and reps for " +
          e.name +
          "? Include the load if you used one.",
        (when === "Yesterday" ? "yesterday " : "") + part,
        /\d+\s*sets?\b/.test(part)
          ? ["8 reps", "12 reps"]
          : ["3 x 10", "3 x 8 at 40 kg"],
      );
    if (
      e.uncertain ||
      e.sets < 1 ||
      e.sets > 20 ||
      e.reps < 1 ||
      e.reps > 100 ||
      e.working_weight > 500
    )
      return {
        text: "Check the set and rep counts. Try “Bench press 3 x 8 at 40 kg”. The workout log accepts up to 20 sets, 100 reps per set and 500 kg.",
        form: "workout",
      };
    list.push({
      name: e.name,
      sets: e.sets,
      reps: e.reps,
      working_weight: e.working_weight,
    });
    groups.add(e.group);
    review ||=
      e.custom ||
      (!e.working_weight &&
        !/ups$|squat|lunge|burpee|jumping jack|crunch|dips/i.test(e.name));
  }
  const workout_day = Array.from(groups).join(" + ");
  const input = {
    workout_date: date,
    exercises: list,
    workout_day: workout_day.length <= 50 ? workout_day : "Full body",
    split:
      groups.size > 1
        ? "Mixed"
        : ["Push", "Pull", "Legs"].includes(workout_day)
          ? "Push Pull Legs"
          : "Body Part Split",
  };
  const label = list
    .map(
      (e) =>
        e.name +
        " · " +
        e.sets +
        " × " +
        e.reps +
        (e.working_weight ? " at " + e.working_weight + " kg" : ""),
    )
    .join("\n");
  return entry(
    { type: "workout", input },
    label,
    "Workout · " +
      when +
      (review && list.some((e) => !e.working_weight)
        ? " · No added load specified"
        : ""),
    review,
  );
}

type Food = (typeof catalog)[number];
const byName = new Map<string, Food>();
for (const food of catalog) {
  for (const label of [food.name, ...food.aliases]) {
    const key = normalize(label);
    if (!byName.has(key)) byName.set(key, food);
  }
}
function identify(name: string) {
  return (
    byName.get(name) ??
    byName.get(name.replace(/ies$/, "y")) ??
    byName.get(name.replace(/es$/, "")) ??
    byName.get(name.replace(/s$/, "")) ??
    byName.get(name + "s")
  );
}

function portion(raw: string) {
  const clean = raw
    .replace(
      /\b(i|ive|me|mine|just|ate|eat|eaten|eating|consumed|had|have|drink|drank|log|add|record|today|please|took|food|meal|this morning|maine|khaya|khaye|khayi|khaaya|aaj)\b/g,
      " ",
    )
    .replace(/\b(?:an?|half a)\b/g, "1")
    .replace(/\s+/g, " ")
    .trim()
    .replace(
      /^([a-z][a-z ]+?)\s+(\d+(?:\.\d+)?\s*(?:g|gm|gms|grams?|kg|ml))$/,
      "$2 $1",
    );
  const match = clean.match(
    /^(\d*\.?\d+)\s*(?:(g|gm|gms|grams?|kg|ml|servings?|slices?|glasses|glass|cups?|plates?|katoris?|bowls?|pieces?|scoops?|tbsp|tsp|x)\b\s*)?(?:of )?(.+)$/,
  );
  const label = (match?.[3] ?? clean)
    .replace(/^(?:medium|large|small)\s+/, "")
    .trim();
  return {
    label,
    amount: Number(match?.[1] ?? 1),
    unit: match?.[2],
    explicit: !!match,
    item: identify(label),
  };
}

function serving(item: Food, amount: number, unit?: string) {
  const unitLabel = item.unit.toLowerCase();
  const count = unitLabel.match(/^(\d+)\s+(?!g\b|ml\b)/);
  const size = Number(count?.[1] ?? 1);
  if (unit && /^(g|gm|gms|grams?|kg|ml)$/.test(unit)) {
    const value = unitLabel.match(
      unit === "ml" ? /(\d+)\s*ml\b/ : /(\d+)\s*g\b/,
    );
    if (!value || Number(value[1]) === 0) return null;
    return (amount * (unit === "kg" ? 1000 : 1)) / Number(value[1]);
  }
  if (unit && /^(servings?|x)$/.test(unit)) return amount;
  if (unit && unitLabel.includes(unit.replace(/s$/, ""))) return amount / size;
  if (unit && /^(bowls?|katoris?)$/.test(unit) && /katori|bowl/.test(unitLabel))
    return amount / size;
  if (unit && !/^pieces?$/.test(unit)) return null;
  if (/^\d+\s*(g|ml)\b/.test(unitLabel) && amount !== 1) return null;
  return amount / size;
}

function mealLog(
  parts: string[],
  date: string,
  slot: string,
  when: string,
): Reply {
  const found: Meal[] = [];
  let review = false;
  for (const part of parts) {
    const { item, amount, unit, explicit, label } = portion(part);
    if (!item) {
      if (!label || /^(?:this|that|something|it)$/.test(label))
        return ask(
          "What did you eat? Include a food and portion.",
          "I ate for " + slot + (when === "Yesterday" ? " yesterday" : ""),
          ["2 rotis", "100 g paneer", "1 banana"],
        );
      const candidates = catalog
        .filter((f) => f.search.includes(label))
        .sort(
          (a, b) =>
            Number(b.name.toLowerCase().startsWith(label)) -
            Number(a.name.toLowerCase().startsWith(label)),
        )
        .slice(0, 3);
      if (candidates.length) {
        return {
          text:
            "Which “" +
            label +
            "” did you mean? Pick a match or type the full name and quantity. Nothing saved yet.",
          suggestions: candidates.map(
            (f) =>
              "I ate " +
              parts
                .map((p) =>
                  p === part
                    ? (explicit
                        ? amount + " " + (unit ? unit + " " : "")
                        : "") + f.name
                    : p.replace(/^(?:i |just |ate |eat |had |log |add )+/, ""),
                )
                .join(" and ") +
              " for " +
              slot +
              (when === "Yesterday" ? " yesterday" : ""),
          ),
          form: "food",
        };
      }
      return {
        text:
          "I couldn’t match “" +
          label +
          "” to the food list. Nothing was logged. Try the full dish name or enter the nutrition label.",
        form: "food",
      };
    }
    const qty = serving(item, amount, unit);
    if (qty === null || qty <= 0 || qty > 100)
      return {
        text:
          item.name +
          " uses " +
          item.unit +
          " per serving. Tell me the number of servings, or use the food form to adjust the portion.",
        follow: "I ate",
        form: "food",
        suggestions: [
          "1 serving of " + item.name,
          "2 servings of " + item.name,
        ],
      };
    const { name, source, kcal, protein, carbs, fat } = item;
    found.push({
      kind: "meal",
      name,
      unit: item.unit,
      source,
      kcal,
      protein,
      carbs,
      fat,
      qty,
      slot,
      day: date,
      planned: false,
    });
    review ||=
      !explicit ||
      (!unit && /^\d+\s*(g|ml)\b/.test(item.unit)) ||
      qty > 8 ||
      /\b(?:small|large)\b/.test(part);
  }
  const sum = totals(found);
  const title = found
    .map((m) => m.name + " · " + pretty(m.qty) + " × " + m.unit)
    .join("\n");
  const detail =
    slot +
    " · " +
    when +
    " · ≈ " +
    round(sum.kcal) +
    " kcal · " +
    pretty(sum.protein) +
    " g protein";
  return entry(
    {
      type: "batch",
      rows: found.map((payload) => ({ key: crypto.randomUUID(), payload })),
    },
    title,
    detail,
    review,
  );
}

const guidance =
  "I can log meals, water, weight and workouts. Try “I ate 2 eggs”, “I drank 500 ml water”, “I weigh 72.5 kg” or “I did 3 sets of 10 squats”. You can also ask for today’s summary.";
export function interpret(
  message: string,
  data: Data,
  now: Date,
  follow?: string,
): Reply {
  let q = normalize(message)
    .replace(
      /^(?:can you |could you |please |hey |bro |fitflow |coach )+(?=add |log |record )/,
      "",
    )
    .replace(/^(add|log|record) (.*)\?$/, "$1 $2")
    .replace(/\btrack\b/g, "log")
    .replace(/[!.]+$/, "")
    .replace(/\b[a-z]+\b/g, (w) => numberWords[w] ?? w)
    .replace(/0\.5 (?:a|an) /g, "0.5 ");
  if (
    follow &&
    /^(?:\d|\.|kg\b|ml\b)/.test(q) &&
    !/\b(ate|drank|add|log|weigh|did)\b/.test(q)
  )
    q =
      follow.startsWith("I ate ") &&
      /^\d*\.?\d+\s*(?:g|gm|gms|grams?|kg|ml|servings?)?$/.test(q)
        ? follow.toLowerCase().replace(/^i ate /, "i ate " + q + " ")
        : follow.toLowerCase() + " " + q;
  if (!q || /^(hi|hello|hey|help|start|what can you do\??)$/.test(q))
    return { text: guidance };
  if (
    /\b(dont|didnt|wont|wasnt|havent|not|never|no|skip|skipped|avoid|delete|remove|instead|forgot|if|maybe|might|will|would|could have|planning|plan|want|going to|tomorrow|goal weight|target weight|suppose|usually|every day|daily|meant to|almost|try to|used to|already logged)\b/.test(
      q,
    ) ||
    /[-−]\d/.test(q)
  )
    return {
      text: "I haven’t changed your log. Tell me what you actually ate, drank, weighed or did. To reverse my most recent entry, type “undo”.",
    };
  const yesterday = /\byesterday\b/.test(q);
  if (
    /\b(?:last (?:night|week|month)|days? ago|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b|\d{1,4}[\/-]\d/.test(
      q,
    )
  )
    return {
      text: "I can log today’s entries, plus yesterday’s meals and workouts. Use the date picker in Meals or Train for other dates.",
    };
  const date = day(yesterday ? shift(now, -1) : now);
  const when = yesterday ? "Yesterday" : "Today";
  q = q.replace(/\byesterday\b/g, " ").trim();
  const nutritionQuery = q.match(
    /(?:calories|kcal|protein|macros|carbs|fat)\s+(?:in|for)\s+(.+?)\??$/,
  );
  if (nutritionQuery) {
    const { item, amount, unit } = portion(nutritionQuery[1]);
    const qty = item ? serving(item, amount, unit) : null;
    if (!item || !qty || qty > 100)
      return {
        text: "I couldn’t find that portion. Try “How many calories in 2 rotis?”",
      };
    return {
      text:
        item.name +
        " · " +
        pretty(qty) +
        " × " +
        item.unit +
        "\nAbout " +
        round(item.kcal * qty) +
        " kcal, " +
        pretty(item.protein * qty) +
        " g protein, " +
        pretty(item.carbs * qty) +
        " g carbs and " +
        pretty(item.fat * qty) +
        " g fat. Nothing logged.",
    };
  }
  if (
    /\b(?:how much|how many|show|summary|progress|remaining|left|what did|whats my|what is my|tell me|totals?|so far|status)\b/.test(
      q,
    )
  ) {
    if (yesterday || /\b(last month|week|month)\b/.test(q))
      return {
        text: "I can summarize today. For earlier dates, open Meals, Train or Progress.",
      };
    if (/\b(should|can i|need to|in a|in an|does|would|recommend)\b/.test(q))
      return { text: guidance };
    return report(q, data, now);
  }
  if (
    q.includes("?") ||
    /^(?:did|do|have|am|was) i\b/.test(q) ||
    /\b(?:should|would|example|imagine|suggest|explain|why|can i|what|recommend|help|how|when|is it|estimate)\b/.test(
      q,
    )
  )
    return { text: guidance };
  q = q
    .replace(/^(?:can you |could you |please |hey |bro |fitflow |coach )+/, "")
    .replace(/[,:]$/, "");
  const writeCue =
    /\b(?:log|add|record|track|ate|eat|eaten|eating|drank|drink|had|consumed|did|weigh|weighed|completed|finished|khaya|khayi|khaye|piya|kiya|kiye)\b/.test(
      q,
    );
  const slots = q.match(/\b(?:breakfast|lunch|dinner|snack)\b/g) ?? [];
  if (new Set(slots).size > 1 || (yesterday && /\btoday\b/.test(q)))
    return {
      text: "Send each meal or day in a separate message so I can use the right date and time. Nothing saved yet.",
    };
  const slotName = slots[0];
  const slot = slotName
    ? slotName[0].toUpperCase() + slotName.slice(1)
    : now.getHours() < 11
      ? "Breakfast"
      : now.getHours() < 15
        ? "Lunch"
        : now.getHours() < 18
          ? "Snack"
          : "Dinner";
  q = q
    .replace(
      /\b(?:(?:for|at|as|in) )?(?:my )?(?:breakfast|lunch|dinner|snack)\b:?/g,
      " ",
    )
    .replace(/\s+/g, " ")
    .trim();
  const parts = q
    .split(
      /\s+(?:and|plus|aur|then)\s+|\s*[+;&]\s*|,(?!\s*\d+\s*(?:reps?|sets?|kg|lbs?)\b)\s*/,
    )
    .filter(Boolean);
  if (parts.length > 8)
    return { text: "Please send up to eight foods or exercises at a time." };
  if (/\b(warm ?ups?)\b/.test(q))
    return {
      text: "Open the workout log to mark warm-ups and enter each set’s weight and reps.",
      form: "workout",
    };
  if (
    /\b(cardio|running|ran|walking(?! lunges?)|walked|cycling|cycled|swimming|swam|treadmill|elliptical)\b/.test(
      q,
    )
  )
    return {
      text: "Open the cardio log to choose your activity, time and distance.",
      form: "cardio",
    };
  const workout = parts.length ? training(parts, date, when) : null;
  let result: Reply;
  if (workout) result = workout;
  else if (
    parts.length > 1 &&
    parts.some(
      (p) =>
        waterPattern.test(p) ||
        /\b(?:weight|weigh|did|drank|workout)\b/.test(p),
    ) &&
    !parts.every((p) => portion(p).item)
  ) {
    return {
      text: "Please send different types of entries separately so I can log the right amount for each. Nothing was saved.",
      suggestions: parts.map((p) => p.trim() + (yesterday ? " yesterday" : "")),
    };
  } else if (
    (waterPattern.test(q) && !/\b(?:coconut|oatmeal)\b/.test(q)) ||
    /^(?:(?:i|drank|drink|had|add|log|just) )*\d+(?:\.\d+)?\s*(?:ml|lit(?:er|re)s?|l)$/.test(
      q,
    )
  ) {
    if (yesterday)
      return {
        text: "Water is timestamped when saved, so I can only add it for today.",
      };
    result = drink(q);
  } else if (
    /\b(?:weight|bodyweight|weigh|weighed|weighing)\b/.test(q) ||
    /^(?:(?:i|am|im|add|log) )*\d+(?:\.\d+)?\s*(?:kg|kgs|lb|lbs|pounds?)$/.test(
      q,
    )
  ) {
    if (yesterday)
      return {
        text: "Weigh-ins use the current time. I can only record today’s weight here.",
      };
    result = weigh(q);
  } else if (
    /\b(?:workout|exercise|gym|did|sets?|reps?|performed|lifted)\b/.test(q)
  ) {
    return {
      text: "Which exercise, and how many sets and reps? Try “Squats 3 x 10” or “Bench press 3 x 8 at 40 kg”.",
      form: "workout",
    };
  } else if (
    /\b(?:food|meal|eat|ate|eaten|had|consumed|drink|drank|khaya|khayi|khaye)\b/.test(
      q,
    ) ||
    slotName ||
    parts.some((p) => portion(p).item)
  ) {
    if (!parts.length)
      return ask(
        "What did you have for " + slot.toLowerCase() + "?",
        "I ate",
        [],
      );
    result = mealLog(parts, date, slot, when);
  } else return { text: guidance };
  if (result.draft && !writeCue && !/\bmy weight is\b/.test(q) && !follow) {
    result.draft.review = true;
    result.text = "Does this look right?";
  }
  if (
    result.draft?.review &&
    result.draft.action.type === "batch" &&
    result.draft.action.rows.length === 1
  ) {
    const meal = result.draft.action.rows[0].payload;
    if (meal?.kind === "meal") {
      result.follow =
        "I ate " +
        meal.name.toLowerCase() +
        " for " +
        slot.toLowerCase() +
        (yesterday ? " yesterday" : "");
      result.text =
        "Save this serving or tell me a different amount, like “100 g”.";
    }
  }
  return result;
}
