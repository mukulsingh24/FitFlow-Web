"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { signOut, type User } from "firebase/auth";
import {
  Bell,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Check,
  Sparkles,
  LoaderCircle,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { auth, load, change, type Action } from "@/lib/client";
import {
  day,
  goals,
  meals,
  totals,
  nutrients,
  shift,
  summary,
  type Data,
} from "@/lib/fitness";
import { Brand, Dialog, InstallAndroid } from "./shared";
import { tabs, journalView, type View } from "./navigation";
import { Profile } from "./profile";
import { Coach } from "./coach";
import { HealthForm, MealForm, Targets, WorkoutForm } from "./forms";
import {
  Activity,
  Home,
  WeightChart,
  Week,
  Banner,
  WorkoutList,
  type Modal,
} from "./dashboard";

export default function Journal({ user }: { user: User }) {
  async function leave() {
    history.replaceState(null, "", "/");
    window.scrollTo(0, 0);
    await signOut(auth());
  }
  const [now, clock] = useState(() => new Date());
  const [data, setData] = useState<Data | null>(null);
  const [view, viewAs] = useState<View>("home");
  const [selected, selectDate] = useState<string | null>(null);
  const date = selected ?? day(now);
  const pick = (d: string) => selectDate(d === day(now) ? null : d);
  const [modal, show] = useState<Modal | null>(null);
  const [error, warn] = useState("");
  const [offline, failed] = useState(false);
  const [syncing, sync] = useState(false);
  const [busy, saving] = useState(false);
  const [message, notify] = useState("");
  const lock = useRef(false),
    sequence = useRef(0);
  const refresh = useCallback(async () => {
    clock(new Date());
    if (lock.current) return;
    const id = ++sequence.current;
    sync(true);
    try {
      const current = await load(user);
      if (id === sequence.current) {
        setData(current);
        failed(false);
      }
    } catch {
      if (id === sequence.current) failed(true);
    } finally {
      if (id === sequence.current) sync(false);
    }
  }, [user]);
  useEffect(() => {
    const visible = () => {
      if (!document.hidden) void refresh();
    };
    const timer = setInterval(visible, 90000);
    document.addEventListener("visibilitychange", visible);
    window.addEventListener("online", visible);
    const initial = setTimeout(refresh, 0);
    return () => {
      clearTimeout(initial);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("online", visible);
    };
  }, [refresh]);
  useEffect(() => {
    const route = () => {
      const target = window.location.hash.slice(1);
      viewAs(journalView(target) ?? "home");
      notify("");
      show(null);
      warn("");
      window.scrollTo(0, 0);
    };
    const initialize = () => {
      const legacy = new URLSearchParams(location.search).get("open");
      if (legacy)
        history.replaceState(null, "", "/#" + (journalView(legacy) ?? "home"));
      route();
      if (legacy === "water") show("water");
    };
    const initial = setTimeout(initialize, 0);
    window.addEventListener("hashchange", route);
    window.addEventListener("popstate", route);
    return () => {
      clearTimeout(initial);
      window.removeEventListener("hashchange", route);
      window.removeEventListener("popstate", route);
    };
  }, [user]);
  useEffect(() => {
    const timer = setTimeout(() => notify(""), 3000);
    return () => clearTimeout(timer);
  }, [message]);
  function open(m: Modal | null) {
    if (!lock.current) {
      warn("");
      show(m);
    }
  }
  function go(v: View, d = day(now)) {
    notify("");
    pick(d);
    if (location.hash !== "#" + v) history.pushState(null, "", "#" + v);
    viewAs(v);
    window.scrollTo(0, 0);
    open(null);
  }
  async function save(a: Action, fromCoach = false) {
    if (!data || lock.current) return;
    sequence.current++;
    lock.current = true;
    sync(false);
    saving(true);
    warn("");
    try {
      const next = await change(user, data, a);
      setData(next);
      clock(new Date());
      show(null);
      if (a.type === "journal" && a.payload?.kind === "meal")
        pick(a.payload.day);
      if (a.type === "workout") pick(a.input.workout_date);
      if (!fromCoach) notify("Saved to FitFlow");
      return next;
    } catch (e) {
      if (fromCoach) throw e;
      warn(
        e instanceof Error && !(e instanceof TypeError)
          ? e.message
          : "Could not confirm the update. Refresh before retrying.",
      );
    } finally {
      saving(false);
      lock.current = false;
    }
  }
  const today = day(now);
  const header = (
    <header className="journalHeader">
      <div className="wrap bar">
        <Brand />
        <nav aria-label="Journal">
          {tabs.map(([key, name, Icon]) => (
            <a
              key={key}
              href={"#" + key}
              onClick={() => {
                pick(today);
                if (view === key) window.scrollTo(0, 0);
              }}
              aria-current={view === key ? "page" : undefined}
            >
              <Icon />
              {name}
            </a>
          ))}
        </nav>
        <div className="account">
          <InstallAndroid />
          <button
            aria-label="Refresh journal"
            title="Refresh journal"
            onClick={refresh}
            disabled={syncing || busy}
          >
            <RefreshCw className={syncing ? "spin" : ""} />
          </button>
          <button
            aria-label="Notifications"
            title="Notifications"
            disabled={!data}
            className={data?.alerts.some((a) => !a.is_read) ? "unread" : ""}
            onClick={() => open("alerts")}
          >
            <Bell />
          </button>
        </div>
      </div>
    </header>
  );
  const profile = view === "profile" && (
    <Profile data={data} user={user} open={open} leave={leave} />
  );
  if (!data)
    return (
      <>
        {header}
        <main className="wrap">
          {profile}
          <div className="journalStatus" role="status">
            {offline ? (
              <>
                <p>Couldn’t load your journal.</p>
                <button className="btn" onClick={refresh} disabled={syncing}>
                  {syncing ? "Reconnecting…" : "Try again"}
                </button>
                {!profile && <button onClick={leave}>Sign out</button>}
              </>
            ) : (
              <>
                <LoaderCircle className="spin" /> Loading your journal…
              </>
            )}
          </div>
        </main>
      </>
    );
  const props = { data, now, open, go, save };
  const target = goals(data),
    items = meals(data, date),
    sum = totals(items);
  const first = data.name.trim().split(" ")[0];
  const greeting =
    now.getHours() < 12
      ? "Good morning"
      : now.getHours() < 18
        ? "Good afternoon"
        : "Good evening";
  const home = view === "home",
    train = view === "train",
    food = view === "meals",
    coach = view === "coach";
  const monthly = data.workouts.filter(
    (w) =>
      w.workout_date.startsWith(today.slice(0, 7)) &&
      w.workout_date <= today &&
      w.workout_day !== "Rest",
  );
  const moveDay = (amount: number) =>
    pick(day(shift(new Date(date + "T12:00"), amount)));
  const actions = (
    <button
      className="btn lime"
      onClick={() => open(train ? "workout" : food ? "food" : "weight")}
    >
      <Plus />
      {train ? "Log workout" : food ? "Log food" : "Log weight"}
    </button>
  );
  return (
    <>
      {header}
      <main className={coach ? "wrap coachPage" : "wrap"}>
        {!coach && !profile && (
          <div className="between intro">
            <div>
              <div className="eyebrow">
                <CalendarDays />
                {now.toLocaleDateString("en-GB", {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                })}
              </div>
              <h1>
                {home
                  ? greeting + (first ? ", " + first : "")
                  : train
                    ? "Train"
                    : food
                      ? "Meals"
                      : "Progress"}
              </h1>
            </div>
            {home ? (
              <button className="btn askCoach" onClick={() => go("coach")}>
                <Sparkles /> Flow coach
              </button>
            ) : (
              actions
            )}
          </div>
        )}
        {offline && (
          <button className="notice" onClick={refresh}>
            Your journal may be out of date. Tap to reconnect.
          </button>
        )}
        {!modal && error && <p role="alert">{error}</p>}
        <Coach
          active={coach}
          data={data}
          now={now}
          busy={busy}
          save={(action) => save(action, true)}
          open={open}
        />
        {profile}
        {coach || profile ? null : home ? (
          <Home {...props} />
        ) : (
          <>
            {(train || food) && (
              <div className="dates">
                <button
                  className="circle"
                  aria-label="Previous day"
                  onClick={() => moveDay(-1)}
                >
                  <ChevronLeft />
                </button>
                <input
                  aria-label="Log date"
                  type="date"
                  value={date}
                  onChange={(e) => pick(e.target.value || today)}
                />
                <button
                  className="circle"
                  aria-label="Next day"
                  onClick={() => moveDay(1)}
                >
                  <ChevronRight />
                </button>
                <button className="text" onClick={() => pick(today)}>
                  Today
                </button>
              </div>
            )}
            {train ? (
              <div className="dashboard">
                <div className="stack training">
                  <Week {...props} selected={date} />
                  <Banner {...props} />
                </div>
                <div className="stack training">
                  <WorkoutList
                    items={data.workouts.filter((w) => w.workout_date === date)}
                  />
                  <section className="card">
                    <h2>Training history</h2>
                    {data.workouts.length === 0 && (
                      <p>Log your first workout to start your history.</p>
                    )}
                    {Array.from(
                      new Set(data.workouts.map((w) => w.workout_date)),
                    )
                      .sort()
                      .reverse()
                      .map((d) => (
                        <button
                          key={d}
                          className="row"
                          onClick={() => {
                            pick(d);
                            window.scrollTo(0, 0);
                          }}
                        >
                          {d}
                          <span>
                            {data.workouts
                              .filter((w) => w.workout_date === d)
                              .map((w) => w.workout_day)
                              .join(", ")}
                          </span>
                        </button>
                      ))}
                  </section>
                </div>
              </div>
            ) : food ? (
              <div className="dashboard">
                <section className="card nutrition">
                  <div className="between">
                    <h2>Daily intake</h2>
                    <button className="text" onClick={() => open("goals")}>
                      Edit goals
                    </button>
                  </div>
                  {nutrients.map((n, i) => (
                    <div key={n}>
                      <div className="between">
                        {["Calories", "Protein", "Carbs", "Fat"][i]}
                        <span>
                          {Math.round(sum[n])} / {target[n]} {i ? "g" : "kcal"}
                        </span>
                      </div>
                      <progress max={target[n]} value={sum[n]} />
                    </div>
                  ))}
                </section>
                <section className="card">
                  <h2>Food log</h2>
                  {!items.length && <p>No meals logged for this day.</p>}
                  {items.map(({ key, ...m }) => (
                    <div className="row" key={key}>
                      <span>
                        {m.name}
                        <small>
                          {m.slot} · {m.qty} × {m.unit} ·{" "}
                          {Math.round(m.qty * m.kcal)} kcal
                        </small>
                      </span>
                      {m.planned && (
                        <button
                          className="text"
                          disabled={busy}
                          onClick={() =>
                            save({
                              type: "journal",
                              key,
                              payload: { ...m, planned: false },
                            })
                          }
                        >
                          <Check />
                          Mark eaten
                        </button>
                      )}
                      <button
                        aria-label={"Remove " + m.name}
                        disabled={busy}
                        onClick={() => {
                          if (
                            confirm("Remove " + m.name + " from your journal?")
                          )
                            save({ type: "journal", key, payload: null });
                        }}
                      >
                        <Trash2 />
                      </button>
                    </div>
                  ))}
                </section>
              </div>
            ) : (
              <div className="dashboard">
                <section className="card stats">
                  <h2>
                    {now.toLocaleDateString("en-GB", { month: "long" })}{" "}
                    training
                  </h2>
                  <div className="trio">
                    {[
                      monthly.length,
                      ...(["sets", "reps"] as const).map((k) =>
                        monthly.reduce((s, w) => s + summary(w)[k], 0),
                      ),
                    ].map((v, i) => (
                      <div key={i}>
                        <b>{v}</b>
                        {["Workouts", "Sets", "Reps"][i]}
                      </div>
                    ))}
                  </div>
                  <p>
                    {monthly
                      .reduce((s, w) => s + summary(w).volume, 0)
                      .toLocaleString()}{" "}
                    kg total volume
                  </p>
                </section>
                <WeightChart {...props} />
                <WorkoutList items={monthly} monthly />
                <Activity {...props} />
              </div>
            )}
          </>
        )}
      </main>
      {modal && (
        <Dialog key={modal} close={() => open(null)} busy={busy} error={error}>
          {modal === "goals" ? (
            <Targets {...props} />
          ) : modal === "food" ? (
            <MealForm date={food ? date : today} save={save} now={now} />
          ) : modal === "water" || modal === "weight" ? (
            <HealthForm water={modal === "water"} {...props} />
          ) : modal === "workout" ? (
            <WorkoutForm save={save} date={train ? date : today} />
          ) : modal === "activity" ? (
            <Activity {...props} all />
          ) : (
            <>
              <h2>Notifications</h2>
              {data.alerts.length === 0 && <p>You’re all caught up.</p>}
              {data.alerts.some((a) => !a.is_read) && (
                <button className="text" onClick={() => save({ type: "read" })}>
                  Mark all as read
                </button>
              )}
              {data.alerts.map((a) => (
                <div className="row" key={a.id}>
                  <span>
                    {!a.is_read ? "● " : ""}
                    {a.title}
                    <small>{a.message}</small>
                  </span>
                </div>
              ))}
            </>
          )}
        </Dialog>
      )}
      {message && (
        <div className="toast" role="status">
          <Check />
          {message}
        </div>
      )}
    </>
  );
}
