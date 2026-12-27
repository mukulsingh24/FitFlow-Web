import Image from "next/image";
import { useState } from "react";
import {
  ArrowUpRight,
  ArrowRight,
  Check,
  ChevronRight,
  Droplet,
  Dumbbell,
  Plus,
  Scale,
  SlidersHorizontal,
  Utensils,
  Zap,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import {
  day,
  shift,
  stamp,
  week,
  trained,
  goals,
  meals,
  totals,
  summary,
  type Data,
  type Workout,
} from "@/lib/fitness";
import type { View } from "./navigation";
export type Modal =
  | "food"
  | "water"
  | "weight"
  | "workout"
  | "goals"
  | "activity"
  | "alerts";
export type Context = {
  data: Data;
  now: Date;
  open: (modal: Modal) => void;
  go: (view: View, date?: string) => void;
};
const num = (n: number) => Math.round(n).toLocaleString("en-US");
const fmt = (d: Date) =>
  d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
export function Rings({ levels }: { levels: number[] }) {
  return (
    <div className="rings">
      <svg viewBox="0 0 200 200" aria-hidden="true">
        {levels.map((value, i) => (
          <g key={i} fill="none" strokeWidth="16">
            <circle cx="100" cy="100" r={91 - 22 * i} stroke="#304b45" />
            {value > 0 && (
              <circle
                className="arc"
                cx="100"
                cy="100"
                r={91 - 22 * i}
                stroke={["var(--lime)", "var(--peach)", "var(--sky)"][i]}
                pathLength="100"
                strokeDasharray={Math.min(100, value * 100) + " 100"}
                strokeLinecap="round"
                transform="rotate(-90 100 100)"
              />
            )}
          </g>
        ))}
      </svg>
      <Zap fill="currentColor" strokeWidth={1.4} />
    </div>
  );
}
function Daily({ data, now, open, go }: Context) {
  const hasGoals = data.entries.some(
    (entry) => entry.payload?.kind === "goals",
  );
  const target = goals(data),
    today = day(now),
    sum = totals(meals(data, today));
  const ml = data.water.reduce(
    (v, x) => (day(stamp(x.created_at)) === today ? v + x.amount_ml : v),
    0,
  );
  const metrics = [
    ["Calories", sum.kcal, target.kcal, "kcal"],
    ["Protein", sum.protein, target.protein, "g"],
    ["Water", ml, 3000, "ml"],
  ] as const;
  return (
    <section className="card daily">
      <div className="between">
        <h2>Daily goals</h2>
        <button className="text editGoals" onClick={() => open("goals")}>
          <SlidersHorizontal /> Edit goals
        </button>
      </div>
      {!hasGoals && (
        <button className="targetHint" onClick={() => open("goals")}>
          {data.target > 0
            ? "Using your calorie target and starter goals."
            : "Using starter goals."}{" "}
          <span>Personalize goals</span>
        </button>
      )}
      <div className="dials">
        <Rings levels={metrics.map(([, v, t]) => v / t)} />
        <div className="legend">
          {metrics.map(([label, v, t, unit], i) => (
            <button
              key={label}
              onClick={() => (i === 2 ? open("water") : go("meals"))}
            >
              <span>
                <i />
                {label}
              </span>
              <b>{num(v)}</b>{" "}
              <small>
                / {num(t)} {unit}
              </small>
            </button>
          ))}
        </div>
      </div>
      <div className="pair">
        <button className="btn lime" onClick={() => open("food")}>
          <Plus />
          Log food
        </button>
        <button className="btn outline" onClick={() => open("water")}>
          <Droplet />
          Add water
        </button>
      </div>
    </section>
  );
}
export function Week({
  data,
  now,
  go,
  selected,
}: Context & { selected?: string }) {
  const days = week(now),
    today = day(now),
    logs = trained(data.workouts, today);
  const count = days.filter((d) => logs.has(day(d))).length;
  return (
    <section className="card week">
      <div className="between">
        <h2>This week</h2>
        <button className="text" onClick={() => go("progress")}>
          {count} / {goals(data).sessions} days <ArrowUpRight />
        </button>
      </div>
      <div className="days">
        {days.map((d) => {
          const date = day(d),
            done = logs.has(date);
          return (
            <button
              key={date}
              onClick={() => go("train", date)}
              aria-pressed={selected ? selected === date : undefined}
              aria-label={fmt(d) + (done ? ", trained" : "")}
              className={done ? "done" : date === today ? "today" : ""}
            >
              {d.toLocaleDateString("en-GB", { weekday: "short" })}
              <span>{done ? <Check /> : d.getDate()}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
export function Banner({ data, open }: Context) {
  return (
    <button
      aria-label="Start a workout"
      className="banner"
      onClick={() => open("workout")}
    >
      <Image
        className="photo"
        src="/train.png"
        fill
        sizes="(max-width:850px) 92vw, 540px"
        loading="eager"
        alt=""
      />
      <span>
        <small>Training &nbsp;/&nbsp; {goals(data).focus}</small>Start a workout
      </span>
      <span className="circle">
        <ArrowUpRight />
      </span>
    </button>
  );
}
export function Activity({
  data,
  now,
  open,
  all = false,
}: Context & { all?: boolean }) {
  const events = [
    ...data.entries.flatMap((e) =>
      e.payload?.kind === "meal" && !e.payload.planned
        ? [
            {
              icon: Utensils,
              color: "peach",
              title: e.payload.name,
              sub:
                e.payload.slot +
                " · " +
                num(e.payload.qty * e.payload.kcal) +
                " kcal",
              time: new Date(e.revision / 1000),
            },
          ]
        : [],
    ),
    ...data.water.map((x) => ({
      icon: Droplet,
      color: "sky",
      title: "Water added",
      sub: num(x.amount_ml) + " ml",
      time: stamp(x.created_at),
    })),
    ...data.weights.map((x) => ({
      icon: Scale,
      color: "lilac",
      title: "Weight logged",
      sub: x.weight + " kg",
      time: stamp(x.created_at),
    })),
    ...data.workouts.map((w) => ({
      icon: Dumbbell,
      color: "lime",
      title: w.workout_day + " workout",
      sub: summary(w).sets + " sets · " + summary(w).reps + " reps",
      time: stamp(w.created_at),
    })),
  ].sort((a, b) => b.time.valueOf() - a.time.valueOf());
  return (
    <section className={all ? "" : "card activity"}>
      <div className="between">
        <h2>Recent activity</h2>
        {!all && (
          <button onClick={() => open("activity")} className="text">
            View all <ArrowRight />
          </button>
        )}
      </div>
      {events
        .slice(0, all ? undefined : 3)
        .map(({ icon: Icon, title, sub, color, time }, i) => (
          <div className="row" key={i}>
            <span className={"circle " + color}>
              <Icon />
            </span>
            <span>
              {title}
              <small>{sub}</small>
            </span>
            <small>
              {day(time) === day(now)
                ? time.toLocaleTimeString("en-US", {
                    hour: "numeric",
                    minute: "2-digit",
                  })
                : fmt(time)}
            </small>
          </div>
        ))}
      {!events.length && <p>Your latest entries will appear here.</p>}
    </section>
  );
}
export function WeightChart({ data, open, now }: Context) {
  const [span, select] = useState(30);
  const [hover, point] = useState<number | null>(null);
  const entries = data.weights
    .filter((e) => day(stamp(e.created_at)) >= day(shift(now, 1 - span)))
    .reverse();
  const values = entries.map((e) => e.weight);
  const times = entries.map((entry) => stamp(entry.created_at).valueOf());
  const duration = times[times.length - 1] - times[0];
  const high = Math.max(...values),
    low = Math.min(...values);
  const coords = values.map((v, i) => [
    duration ? ((times[i] - times[0]) * 500) / duration : 250,
    high === low ? 52 : 10 + (86 * (high - v)) / (high - low),
  ]);
  const last = values.length - 1,
    idx = hover === null ? last : Math.min(hover, last);
  const diff = idx < 0 ? 0 : Number((values[idx] - values[0]).toFixed(2));
  const path = coords
    .map(([x, y], i) => (i ? "L" : "M") + x + "," + y)
    .join(" ");
  return (
    <section className="card weight">
      <div className="between">
        <h2>Body weight</h2>
        <button onClick={() => open("weight")} className="text">
          <Plus /> Log weight
        </button>
      </div>
      <div className="between readings">
        <div>
          <b>{values[idx] ?? "—"}</b> kg{" "}
          {idx > 0 && diff !== 0 && (
            <span>
              {diff < 0 ? <TrendingDown /> : <TrendingUp />}
              {Math.abs(diff)} kg
            </span>
          )}
        </div>
        <select
          aria-label="Weight range"
          value={span}
          onChange={(e) => {
            point(null);
            select(Number(e.target.value));
          }}
        >
          {[7, 30, 90, 365].map((n) => (
            <option value={n} key={n}>
              Last {n} days
            </option>
          ))}
        </select>
      </div>
      {idx >= 0 ? (
        <>
          <svg
            className="chart"
            role="img"
            aria-label={
              "Weight from " + values[0] + " to " + values[last] + " kg"
            }
            viewBox="0 0 500 114"
            preserveAspectRatio="none"
            onPointerMove={(e) => {
              const box = e.currentTarget.getBoundingClientRect();
              const x = (500 * (e.clientX - box.left)) / box.width;
              point(
                coords.reduce(
                  (nearest, [px], i) =>
                    Math.abs(px - x) < Math.abs(coords[nearest][0] - x)
                      ? i
                      : nearest,
                  0,
                ),
              );
            }}
            onPointerLeave={() => point(null)}
          >
            <defs>
              <linearGradient id="area" x1="0" x2="0" y1="0" y2="1">
                <stop stopColor="#76c8a5" stopOpacity=".45" />
                <stop offset="1" stopColor="#afdcc5" stopOpacity=".06" />
              </linearGradient>
            </defs>
            {[10, 53, 96].map((y) => (
              <path
                key={y}
                d={"M0 " + y + "H500"}
                stroke="#dfe8df"
                strokeDasharray="4 5"
              />
            ))}
            {last > 0 && (
              <>
                <path d={path + " V114 H0 Z"} fill="url(#area)" />
                <path
                  d={path}
                  fill="none"
                  stroke="var(--green)"
                  strokeWidth="3"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />
              </>
            )}
            <circle
              cx={coords[idx][0]}
              cy={coords[idx][1]}
              r="5.5"
              stroke="white"
              strokeWidth="2"
              fill="var(--green)"
            />
          </svg>
          <div className="between axis">
            <small>{fmt(stamp(entries[0].created_at))}</small>
            <small>
              {hover !== null ? fmt(stamp(entries[idx].created_at)) : ""}
            </small>
            <small>
              {last > 0 ? fmt(stamp(entries[last].created_at)) : ""}
            </small>
          </div>
        </>
      ) : (
        <p>Log a weight to see your trend for this period.</p>
      )}
    </section>
  );
}
export function WorkoutList({
  items,
  monthly = false,
}: {
  items: Workout[];
  monthly?: boolean;
}) {
  return (
    <section className="card">
      <h2>Workouts</h2>
      {!items.length && (
        <p>No workouts logged {monthly ? "this month" : "for this date"}.</p>
      )}
      {items.map((w) => (
        <details key={w.id}>
          <summary className="row">
            <span className="circle lime">
              <Dumbbell />
            </span>
            <span>
              {w.workout_day}
              <small>
                {fmt(new Date(w.workout_date + "T12:00"))} · {summary(w).sets}{" "}
                sets · {num(summary(w).volume)} kg
              </small>
            </span>
            <ChevronRight />
          </summary>
          {w.exercises.map((e, i) => (
            <p key={i}>
              {e.name} ·{" "}
              {e.sets.map((s) => s.reps + " × " + s.weight + " kg").join(", ")}
            </p>
          ))}
        </details>
      ))}
    </section>
  );
}
export function Home(props: Context) {
  return (
    <div className="dashboard">
      <Daily {...props} />
      <div className="stack">
        <Week {...props} />
        <Banner {...props} />
      </div>
      <Activity {...props} />
      <WeightChart {...props} />
    </div>
  );
}
