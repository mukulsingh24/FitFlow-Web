import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  HeartPulse,
  History,
  Pencil,
  Plus,
  Search,
  Trophy,
} from "lucide-react";
import { day, summary, type LiftSet, type Workout } from "@/lib/fitness";
import {
  cardioLabel,
  exerciseKey,
  monthlyRecords,
  type PersonalRecord,
} from "@/lib/training";
import { Week, type Context } from "./dashboard";
import { activities } from "./workout-form";

function shortDate(value: string) {
  return new Date(value + "T12:00").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
  });
}
function sportIcon(activity: string) {
  return (
    activities.find(([name]) => name === activity && name !== "Other")?.[1] ??
    HeartPulse
  );
}
function bestResult({ set, cardio }: PersonalRecord) {
  if (cardio?.km)
    return (
      <>
        <b>{cardio.km} km</b> in {cardio.minutes}&nbsp;min
      </>
    );
  if (cardio) return <b>{cardio.minutes} min</b>;
  if (!set) return <small>Warm-ups only</small>;
  const count = set.reps + (set.reps === 1 ? " rep" : " reps");
  if (!set.weight)
    return (
      <>
        <b>{count}</b> · Bodyweight
      </>
    );
  return (
    <>
      <b>{set.weight} kg</b> × {count}
    </>
  );
}

export function Progress({ data, now, go }: Context) {
  const today = day(now);
  const current = today.slice(0, 7);
  const [selected, select] = useState<string | null>(null);
  const [query, search] = useState("");
  const month = selected ?? current;
  const date = new Date(month + "-01T12:00");
  const label = date.toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
  });
  const records = useMemo(
    () => monthlyRecords(data.workouts, month, today),
    [data.workouts, month, today],
  );
  const visible = records.filter((r) =>
    exerciseKey(r.name).includes(exerciseKey(query)),
  );
  const hasCardio = records.some((r) => r.cardio);
  const hasLifts = records.some((r) => !r.cardio);
  function move(by: number) {
    const next = day(
      new Date(date.getFullYear(), date.getMonth() + by, 1),
    ).slice(0, 7);
    select(next === current ? null : next);
    search("");
  }
  return (
    <div className="progressPage">
      <div className="between intro">
        <h1>Progress</h1>
        <div className="monthNav">
          {month !== current && (
            <button
              className="text"
              onClick={() => {
                select(null);
                search("");
              }}
            >
              This month
            </button>
          )}
          <div className="monthPicker">
            <button aria-label="Previous month" onClick={() => move(-1)}>
              <ChevronLeft />
            </button>
            <strong aria-live="polite">
              <CalendarDays />
              {label}
            </strong>
            <button
              aria-label="Next month"
              disabled={month >= current}
              onClick={() => move(1)}
            >
              <ChevronRight />
            </button>
          </div>
        </div>
      </div>
      <section className="card records">
        <div className="recordHeader">
          <span className="circle lime">
            <Trophy />
          </span>
          <div>
            <h2>Monthly personal records</h2>
            <small>
              {(!hasCardio || hasLifts) &&
                "Heaviest working set per exercise. Warm-ups excluded."}
              {hasCardio &&
                " Cardio uses the longest distance or, without distance, the longest time."}
            </small>
          </div>
          {!!records.length && (
            <div className="recordSearch">
              <Search />
              <input
                type="search"
                aria-label="Search exercises"
                placeholder="Search exercises"
                value={query}
                onChange={(event) => search(event.target.value)}
              />
            </div>
          )}
        </div>
        {visible.length ? (
          <table aria-label={"Personal records for " + label}>
            <thead>
              <tr>
                <th>Exercise</th>
                <th>Monthly PR</th>
                <th className="wideCell">Focus</th>
                <th className="wideCell">Date</th>
                <th aria-label="Open training day" />
              </tr>
            </thead>
            <tbody>
              {visible.map((r) => {
                const Icon = r.cardio ? sportIcon(r.name) : Dumbbell;
                return (
                  <tr key={(r.cardio ? "c-" : "w-") + r.name}>
                    <th scope="row">
                      <button
                        className="recordLink"
                        onClick={() => go("train", r.date)}
                        aria-label={
                          "View " + r.name + " on " + shortDate(r.date)
                        }
                      >
                        <span
                          className={
                            "circle " + (r.cardio ? "sky" : "liftTone")
                          }
                        >
                          <Icon />
                        </span>
                        <span>
                          {r.name}
                          <small>{r.focus}</small>
                        </span>
                      </button>
                    </th>
                    <td className="result">
                      {bestResult(r)}
                      <small className="mobileDate">{shortDate(r.date)}</small>
                    </td>
                    <td className="wideCell">{r.focus}</td>
                    <td className="wideCell">{shortDate(r.date)}</td>
                    <td>
                      <ArrowUpRight />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <div className="emptyRecord">
            {records.length ? (
              <>
                <strong>No matching exercises in {label}</strong>
                <button className="text" onClick={() => search("")}>
                  Clear search
                </button>
              </>
            ) : (
              <>
                <strong>No exercises logged in {label}</strong>
                <button
                  className="btn lime"
                  onClick={() =>
                    go("train", month === current ? today : day(date))
                  }
                >
                  Open Train <ArrowUpRight />
                </button>
              </>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

type TrainProps = Context & { date: string; edit: (w: Workout) => void };
export function Training(props: TrainProps) {
  const { data, date, go, open, edit } = props;
  const history = new Map<string, string[]>();
  const sessions = data.workouts.filter((w) => w.workout_date === date);
  const strength = sessions.filter((w) => !w.cardio);
  const cardio = sessions.filter((w) => w.cardio);
  for (const w of data.workouts) {
    const names = history.get(w.workout_date) ?? [];
    names.push(w.cardio?.activity ?? w.workout_day);
    history.set(w.workout_date, names);
  }
  return (
    <div className="dashboard trainPage">
      <div className="stack training">
        <section className="card sessionCard">
          <div className="between">
            <h2>
              <Dumbbell />
              Strength
            </h2>
            <button className="btn lime" onClick={() => open("workout")}>
              <Plus />
              Log workout
            </button>
          </div>
          {!strength.length && (
            <p>No strength workouts on {shortDate(date)}.</p>
          )}
          {strength.map((w) => {
            const total = summary(w);
            return (
              <details key={w.id} open={strength.length === 1}>
                <summary className="row">
                  <span>
                    {w.workout_day}
                    <small>
                      {total.sets} sets · {total.reps} reps ·{" "}
                      {total.volume.toLocaleString("en-US")} kg
                    </small>
                  </span>
                  <ChevronRight />
                </summary>
                {w.exercises.map((e, i) => (
                  <LoggedExercise key={i} name={e.name} sets={e.sets} />
                ))}
                {w.workout_day !== "Rest" && (
                  <button className="text" onClick={() => edit(w)}>
                    <Pencil /> Edit workout
                  </button>
                )}
              </details>
            );
          })}
        </section>
        <section className="card sessionCard">
          <div className="between">
            <h2>
              <HeartPulse />
              Cardio
            </h2>
            <button className="btn lime" onClick={() => open("cardio")}>
              <Plus />
              Log cardio
            </button>
          </div>
          {!cardio.length && (
            <p>
              No cardio on {shortDate(date)}. Log an activity with its duration
              and optional distance.
            </p>
          )}
          {cardio.map((w) => {
            const session = w.cardio!;
            const Icon = sportIcon(session.activity);
            return (
              <div className="row" key={w.id}>
                <span className="circle sky">
                  <Icon />
                </span>
                <span>
                  {session.activity}
                  <small>{cardioLabel(session)}</small>
                </span>
                <button
                  className="text"
                  aria-label={"Edit " + session.activity}
                  onClick={() => edit(w)}
                >
                  <Pencil /> Edit
                </button>
              </div>
            );
          })}
        </section>
      </div>
      <div className="stack training">
        <Week {...props} selected={date} />
        <section className="card sessionHistory">
          <h2>
            <History />
            Training history
          </h2>
          {!history.size && <p>Your training days will appear here.</p>}
          {[...history.keys()]
            .sort()
            .reverse()
            .map((d) => (
              <button
                key={d}
                className="row"
                aria-pressed={d === date}
                onClick={() => go("train", d)}
              >
                <time dateTime={d}>
                  {shortDate(d)} {d.slice(0, 4)}
                </time>
                <span>{history.get(d)?.join(", ")}</span>
                <ChevronRight />
              </button>
            ))}
        </section>
      </div>
    </div>
  );
}

function LoggedExercise({ name, sets }: { name: string; sets: LiftSet[] }) {
  const first = sets[0];
  const repeated =
    sets.length > 1 &&
    sets.every(
      (set) =>
        set.weight === first.weight &&
        set.reps === first.reps &&
        set.warmup === first.warmup,
    );
  return (
    <div className={"loggedExercise" + (repeated ? " repeated" : "")}>
      <strong>{name}</strong>
      <div>
        {(repeated ? [first] : sets).map((s, j) => (
          <span key={j} className={s.warmup ? "warm" : ""}>
            {s.warmup && <b>Warm-up </b>}
            {repeated && sets.length + " sets · "}
            {s.weight ? s.weight + " kg × " + s.reps : s.reps + " reps · BW"}
          </span>
        ))}
      </div>
    </div>
  );
}
