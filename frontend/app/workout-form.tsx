import { useId, useMemo, useRef, useState } from "react";
import {
  Bike,
  Check,
  ChevronDown,
  Dumbbell,
  Footprints,
  HeartPulse,
  History,
  Plus,
  Search,
  Timer,
  Trash2,
  Waves,
  X,
} from "lucide-react";
import library from "@/lib/library.json";
import type { Action } from "@/lib/client";
import type { Data, LiftSet, Workout } from "@/lib/fitness";
import { cardioInput, exerciseKey, strengthInput } from "@/lib/training";

type Props = {
  date: string;
  save: (action: Action) => void;
  editing?: Workout;
};
const plans: Record<string, string[]> = library;
const focuses = [
  ...Object.keys(plans).filter((f) => f !== "Rest"),
  "Full body",
];

function suggestions(focus: string, data: Data) {
  const items = new Map<string, { name: string; group: string }>();
  function add(name: string, group: string) {
    const key = exerciseKey(name);
    if (!items.has(key)) items.set(key, { name, group });
  }
  for (const w of data.workouts)
    if (w.workout_day === focus)
      for (const e of w.exercises) add(e.name, "Recent");
  for (const name of plans[focus] ?? []) add(name, focus);
  for (const w of data.workouts)
    if (w.workout_day !== "Rest")
      for (const e of w.exercises) add(e.name, "Recent");
  for (const group of focuses)
    for (const name of plans[group] ?? []) add(name, group);
  return [...items.values()];
}

function ExercisePicker({
  options,
  initial,
  number,
}: {
  options: ReturnType<typeof suggestions>;
  initial: string;
  number: number;
}) {
  const id = useId();
  const [value, setValue] = useState(initial);
  const [open, toggle] = useState(false);
  const [index, highlight] = useState(-1);
  const matches = useMemo(() => {
    const query = exerciseKey(value);
    if (!query) return options;
    const words = query.split(" ");
    const filtered = options.filter(({ name }) =>
      words.every((word) => exerciseKey(name).includes(word)),
    );
    if (!filtered.some((m) => exerciseKey(m.name) === query))
      filtered.push({ name: value.trim(), group: "Custom" });
    return filtered;
  }, [options, value]);
  function choose(name: string) {
    setValue(name);
    toggle(false);
    highlight(-1);
  }
  function move(next: number) {
    toggle(true);
    const active = (next + matches.length) % matches.length;
    highlight(active);
    requestAnimationFrame(() => {
      document
        .getElementById(id + "-" + active)
        ?.scrollIntoView({ block: "nearest" });
    });
  }
  return (
    <div className="exercisePicker">
      <div className="pickerField">
        <Search />
        <input
          role="combobox"
          aria-label={"Exercise " + number}
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={open ? id : undefined}
          aria-activedescendant={
            open && index >= 0 ? id + "-" + index : undefined
          }
          autoComplete="off"
          name="exercise"
          required
          pattern=".*\S.*"
          maxLength={100}
          placeholder="Search or enter an exercise"
          value={value}
          onFocus={(event) => {
            event.target.select();
            toggle(true);
          }}
          onClick={() => toggle(true)}
          onBlur={() => {
            toggle(false);
            highlight(-1);
          }}
          onChange={(event) => {
            setValue(event.target.value);
            toggle(true);
            highlight(-1);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              move(
                event.key === "ArrowDown"
                  ? index + 1
                  : index < 0
                    ? -1
                    : index - 1,
              );
            } else if (open && event.key === "Enter") {
              event.preventDefault();
              choose(matches[index]?.name ?? matches[0]?.name ?? value);
            } else if (open && event.key === "Escape") {
              event.preventDefault();
              event.stopPropagation();
              toggle(false);
              highlight(-1);
            }
          }}
        />
        <ChevronDown />
      </div>
      {open && (
        <div
          className="pickerMenu"
          id={id}
          role="listbox"
          aria-label="Exercise suggestions"
        >
          {matches.map(({ name, group }, i) => {
            const Icon =
              group === "Recent"
                ? History
                : group === "Custom"
                  ? Plus
                  : Dumbbell;
            return (
              <button
                key={name}
                id={id + "-" + i}
                type="button"
                tabIndex={-1}
                role="option"
                aria-selected={i === index}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(name)}
              >
                <Icon />
                <span>{name}</span>
                <small>{group}</small>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

type SetFields = { reps: string; weight: string; warmup: boolean };
function fields(set?: LiftSet): SetFields {
  return {
    reps: set ? String(set.reps) : "",
    weight: set?.weight ? String(set.weight) : "",
    warmup: !!set?.warmup,
  };
}
export function WorkoutForm({
  date,
  data,
  editing,
  save,
}: Props & { data: Data }) {
  const [focus, setFocus] = useState(editing?.workout_day ?? "Push");
  const [error, warn] = useState("");
  const [exercises, update] = useState(() =>
    (editing?.exercises.length
      ? editing.exercises
      : [{ name: "", sets: [] }]
    ).map((e, id) => ({
      id,
      name: e.name,
      sets: e.sets.length ? e.sets.map(fields) : [fields()],
    })),
  );
  const next = useRef(exercises.length);
  const form = useRef<HTMLFormElement>(null);
  const options = useMemo(() => suggestions(focus, data), [focus, data]);
  function changeSets(index: number, sets: SetFields[]) {
    update(exercises.map((e, i) => (i === index ? { ...e, sets } : e)));
  }
  return (
    <form
      className="liftForm"
      ref={form}
      onSubmit={(event) => {
        event.preventDefault();
        const f = new FormData(event.currentTarget);
        const names = f.getAll("exercise");
        try {
          const input = strengthInput(
            String(f.get("date")),
            focus,
            exercises.map((e, i) => ({
              name: String(names[i]),
              sets: e.sets.map((s) => ({
                reps: Number(s.reps),
                weight: Number(s.weight),
                warmup: s.warmup,
              })),
            })),
            focus === editing?.workout_day ? editing.split : undefined,
          );
          warn("");
          save({ type: "workout", input, id: editing?.id });
        } catch (error) {
          warn((error as Error).message);
        }
      }}
    >
      <h2>{editing ? "Edit workout" : "Log workout"}</h2>
      <div className="pair">
        <label>
          Training focus
          <select value={focus} onChange={(e) => setFocus(e.target.value)}>
            {Array.from(new Set([...focuses, focus])).map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
        </label>
        <label>
          Workout date
          <input name="date" type="date" defaultValue={date} required />
        </label>
      </div>
      {exercises.map(({ id, name, sets }, i) => (
        <div
          className="exercise"
          role="group"
          aria-label={"Exercise " + (i + 1)}
          key={id}
        >
          <div className="between">
            <strong>Exercise {i + 1}</strong>
            {exercises.length > 1 && (
              <button
                aria-label={"Remove exercise " + (i + 1)}
                type="button"
                onClick={() => update(exercises.filter((e) => e.id !== id))}
              >
                <Trash2 />
              </button>
            )}
          </div>
          <ExercisePicker options={options} initial={name} number={i + 1} />
          <div className="setGrid setHead" aria-hidden="true">
            <span>Set</span>
            <span>Type</span>
            <span>Reps</span>
            <span>Kg</span>
          </div>
          {sets.map((s, j) => {
            const change = (patch: Partial<SetFields>) =>
              changeSets(
                i,
                sets.map((x, k) => (k === j ? { ...x, ...patch } : x)),
              );
            return (
              <div className={"setGrid" + (s.warmup ? " warm" : "")} key={j}>
                <span>{j + 1}</span>
                <select
                  aria-label={"Set " + (j + 1) + " type"}
                  value={s.warmup ? "warmup" : "working"}
                  onChange={(e) =>
                    change({ warmup: e.target.value === "warmup" })
                  }
                >
                  <option value="working">Working</option>
                  <option value="warmup">Warm-up</option>
                </select>
                <input
                  aria-label={"Set " + (j + 1) + " reps"}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={100}
                  required
                  value={s.reps}
                  placeholder="—"
                  onChange={(e) => change({ reps: e.target.value })}
                />
                <input
                  aria-label={"Set " + (j + 1) + " weight (kg)"}
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={500}
                  step="0.01"
                  value={s.weight}
                  placeholder="0"
                  onChange={(e) => change({ weight: e.target.value })}
                />
                {sets.length > 1 && (
                  <button
                    type="button"
                    aria-label={"Remove set " + (j + 1)}
                    onClick={() =>
                      changeSets(
                        i,
                        sets.filter((_, k) => k !== j),
                      )
                    }
                  >
                    <X />
                  </button>
                )}
              </div>
            );
          })}
          <button
            type="button"
            className="addSet"
            onClick={() => {
              changeSets(i, [
                ...sets,
                { ...sets[sets.length - 1], warmup: false },
              ]);
              requestAnimationFrame(() => {
                const inputs = form.current
                  ?.querySelectorAll(".exercise")
                  [
                    i
                  ]?.querySelectorAll<HTMLInputElement>('input[inputmode="numeric"]');
                inputs?.[sets.length]?.focus();
                inputs?.[sets.length]?.select();
              });
            }}
          >
            <Plus /> Add set
          </button>
        </div>
      ))}
      <small>
        Leave kg blank for bodyweight. Warm-ups won’t count toward PRs.
      </small>
      {error && <div role="alert">{error}</div>}
      <div className="formActions">
        <button
          type="button"
          className="btn outline"
          onClick={() => {
            update([
              ...exercises,
              { id: next.current++, name: "", sets: [fields()] },
            ]);
            requestAnimationFrame(() => {
              form.current
                ?.querySelectorAll<HTMLInputElement>('[name="exercise"]')
                [exercises.length]?.focus();
            });
          }}
        >
          <Plus /> Add exercise
        </button>
        <button className="btn">
          <Check />
          {editing ? "Save changes" : "Save workout"}
        </button>
      </div>
    </form>
  );
}

export const activities = [
  ["Running", Footprints],
  ["Cycling", Bike],
  ["Walking", Footprints],
  ["Swimming", Waves],
  ["Rowing", Waves],
  ["Treadmill", Timer],
  ["Elliptical", HeartPulse],
  ["Stair climber", HeartPulse],
  ["Other", Plus],
] as const;

export function CardioForm({ date, editing, save }: Props) {
  const prior = editing?.cardio;
  const [activity, select] = useState(
    prior
      ? (activities.find(([name]) => name === prior.activity)?.[0] ?? "Other")
      : "Running",
  );
  return (
    <form
      className="cardioForm"
      onSubmit={(event) => {
        event.preventDefault();
        const f = new FormData(event.currentTarget);
        save({
          type: "workout",
          id: editing?.id,
          input: cardioInput(String(f.get("date")), {
            activity:
              activity === "Other" ? String(f.get("activity")) : activity,
            minutes: Number(f.get("minutes")),
            km: Number(f.get("km")) || undefined,
          }),
        });
      }}
    >
      <h2>{editing ? "Edit cardio" : "Log cardio"}</h2>
      <div className="sportChoices" role="group" aria-label="Cardio activity">
        {activities.map(([name, Icon]) => (
          <button
            type="button"
            key={name}
            aria-pressed={name === activity}
            onClick={() => select(name)}
          >
            <Icon />
            {name}
          </button>
        ))}
      </div>
      {activity === "Other" && (
        <label>
          Activity name
          <input
            name="activity"
            maxLength={65}
            pattern=".*\S.*"
            required
            defaultValue={prior?.activity}
            placeholder="e.g. Skipping"
          />
        </label>
      )}
      <div className="pair">
        <label>
          Duration (min)
          <input
            type="number"
            inputMode="numeric"
            name="minutes"
            required
            min={1}
            max={1440}
            defaultValue={prior?.minutes}
            placeholder="30"
          />
        </label>
        <label>
          Distance (km)
          <input
            type="number"
            inputMode="decimal"
            name="km"
            step="0.001"
            min={0.001}
            max={2000}
            defaultValue={prior?.km}
            placeholder="Optional"
          />
        </label>
      </div>
      <label>
        Activity date
        <input name="date" type="date" defaultValue={date} required />
      </label>
      <button className="btn">
        <Check />
        {editing ? "Save changes" : "Save cardio"}
      </button>
    </form>
  );
}
