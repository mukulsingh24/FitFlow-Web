"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import {
  ArrowRight,
  Bell,
  CalendarDays,
  ChartNoAxesCombined,
  Check,
  ChevronDown,
  Dumbbell,
  House,
  Info,
  LoaderCircle,
  LogOut,
  Plus,
  RefreshCw,
  Trash2,
  Utensils,
  X,
} from "lucide-react";
import { auth, load, change, type Action } from "@/lib/client";
import {
  day,
  goals,
  meals,
  totals,
  nutrients,
  summary,
  type Data,
} from "@/lib/fitness";
import { demo } from "@/lib/demo";
import { AuthForm } from "./auth";
import { HealthForm, MealForm, Targets, WorkoutForm } from "./forms";
import {
  Activity,
  Home,
  WeightChart,
  Week,
  Banner,
  WorkoutList,
  type View,
  type Modal,
} from "./dashboard";

const nav = [
  ["home", "Home", House],
  ["train", "Train", Dumbbell],
  ["meals", "Meals", Utensils],
  ["progress", "Progress", ChartNoAxesCombined],
] as const;
function Brand() {
  return (
    <a className="brand" href="#home">
      <span />
      FitFlow
    </a>
  );
}
function Dialog({
  children,
  close,
  busy,
  error,
  guest,
}: {
  children: React.ReactNode;
  close: () => void;
  busy: boolean;
  error: string;
  guest: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label="FitFlow"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="panel">
        <button
          className="circle close"
          aria-label="Close"
          disabled={busy}
          onClick={close}
        >
          <X />
        </button>
        <fieldset disabled={busy}>{children}</fieldset>
        {busy && <p role="status">Saving…</p>}
        {error && <p role="alert">{error}</p>}
        {guest && (
          <small className="hint">
            Demo mode · Changes reset when you leave or sign in.
          </small>
        )}
      </div>
    </dialog>
  );
}
function Loading() {
  return (
    <div className="loading">
      <Brand />
      <LoaderCircle className="spin" />
    </div>
  );
}
export default function Page() {
  const [user, setUser] = useState<User | null>();
  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_FITFLOW_KEY?.trim()) {
      const timer = setTimeout(() => setUser(null), 0);
      return () => clearTimeout(timer);
    }
    return onAuthStateChanged(auth(), setUser);
  }, []);
  if (user === undefined) return <Loading />;
  return <Journal key={user?.uid ?? "demo"} user={user} />;
}
function Journal({ user }: { user: User | null }) {
  const [now, clock] = useState(() => new Date());
  const [data, setData] = useState<Data | null>(() =>
    user ? null : demo(now),
  );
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
    if (!user || lock.current) return;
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
      viewAs(nav.find(([k]) => k === target)?.[0] ?? "home");
      window.scrollTo(0, 0);
    };
    const initialize = () => {
      const legacy = new URLSearchParams(location.search).get("open");
      if (legacy) {
        const tab = nav.find(([k]) => k === legacy);
        history.replaceState(null, "", "/#" + (tab?.[0] ?? "home"));
        if (legacy === "water" || legacy === "profile")
          show(legacy === "profile" && !user ? "login" : legacy);
        if (
          !user &&
          (legacy === "login" || legacy === "register" || legacy === "forgot")
        )
          show(legacy);
      }
      route();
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
    pick(d);
    if (location.hash !== "#" + v) history.pushState(null, "", "#" + v);
    viewAs(v);
    window.scrollTo(0, 0);
    open(null);
  }
  async function save(a: Action) {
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
      notify(user ? "Saved to FitFlow" : "Updated in demo mode");
    } catch (e) {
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
  if (!data)
    return offline ? (
      <div className="loading">
        <Brand />
        <p>Couldn’t load your journal.</p>
        <button className="btn" onClick={refresh}>
          Try again
        </button>
        <button onClick={() => signOut(auth())}>Sign out</button>
      </div>
    ) : (
      <Loading />
    );
  const props = { data, now, open, go, save };
  const today = day(now),
    target = goals(data),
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
    food = view === "meals";
  const monthly = data.workouts.filter(
    (w) =>
      w.workout_date.startsWith(today.slice(0, 7)) &&
      w.workout_date <= today &&
      w.workout_day !== "Rest",
  );
  const login = modal === "login" || modal === "register" || modal === "forgot";
  const isGuest = !user;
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
      <header>
        <div className="wrap bar">
          <Brand />
          <nav>
            {nav.map(([key, name, Icon]) => (
              <a
                key={key}
                href={"#" + key}
                onClick={() => pick(today)}
                aria-current={view === key ? "page" : undefined}
              >
                <Icon />
                {name}
              </a>
            ))}
          </nav>
          {user ? (
            <div className="account">
              <button
                aria-label="Refresh journal"
                onClick={refresh}
                disabled={syncing}
              >
                <RefreshCw className={syncing ? "spin" : ""} />
              </button>
              <button
                aria-label="Notifications"
                className={data.alerts.some((a) => !a.is_read) ? "unread" : ""}
                onClick={() => open("alerts")}
              >
                <Bell />
              </button>
              <button
                className="circle"
                aria-label="Profile"
                onClick={() => open("profile")}
              >
                {(first || user.email || "F")[0].toUpperCase()}
              </button>
            </div>
          ) : (
            <div className="account">
              <button className="text" onClick={() => open("register")}>
                Sign up
              </button>
              <button className="btn" onClick={() => open("login")}>
                Sign in <ArrowRight />
              </button>
            </div>
          )}
        </div>
      </header>
      <main className="wrap">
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
                ? user
                  ? greeting + (first ? ", " + first : "")
                  : "Today’s overview"
                : train
                  ? "Train"
                  : food
                    ? "Meals"
                    : "Progress"}
            </h1>
          </div>
          {home ? (
            isGuest ? (
              <button className="demo" onClick={() => open("demo")}>
                <Info />
                Demo mode
              </button>
            ) : (
              <button className="text" onClick={() => open("profile")}>
                My account <ChevronDown />
              </button>
            )
          ) : (
            actions
          )}
        </div>
        {offline && (
          <button className="notice" onClick={refresh}>
            Your journal may be out of date. Tap to reconnect.
          </button>
        )}
        {!modal && error && <p role="alert">{error}</p>}
        {home ? (
          <Home {...props} />
        ) : (
          <>
            {(train || food) && (
              <div className="dates">
                <input
                  aria-label="Log date"
                  type="date"
                  value={date}
                  onChange={(e) => pick(e.target.value || today)}
                />
                <button className="text" onClick={() => pick(today)}>
                  Today
                </button>
              </div>
            )}
            {train ? (
              <div className="dashboard">
                <div className="stack training">
                  <Week {...props} />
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
                <WorkoutList items={monthly} />
                <Activity {...props} />
              </div>
            )}
          </>
        )}
      </main>
      {modal && (
        <Dialog
          key={modal}
          close={() => open(null)}
          busy={busy}
          error={error}
          guest={isGuest && !login && modal !== "demo"}
        >
          {login ? (
            <AuthForm initial={modal} />
          ) : modal === "goals" ? (
            <Targets {...props} />
          ) : modal === "food" ? (
            <MealForm date={food ? date : today} save={save} now={now} />
          ) : modal === "water" || modal === "weight" ? (
            <HealthForm water={modal === "water"} {...props} />
          ) : modal === "workout" ? (
            <WorkoutForm save={save} date={train ? date : today} />
          ) : modal === "activity" ? (
            <Activity {...props} all />
          ) : modal === "alerts" ? (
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
          ) : modal === "profile" ? (
            <>
              <h2>{data.name || "My account"}</h2>
              <p>{user?.email}</p>
              <button className="btn" onClick={() => open("goals")}>
                Edit goals
              </button>
              <button className="text" onClick={() => signOut(auth())}>
                <LogOut />
                Sign out
              </button>
            </>
          ) : (
            <>
              <h2>Try FitFlow</h2>
              <p>
                You’re exploring a sample journal. Demo changes disappear when
                you reload or sign in.
              </p>
              <p>
                Use the same account as the FitFlow app to see and update your
                own data.
              </p>
              <button className="btn" onClick={() => open("login")}>
                Sign in <ArrowRight />
              </button>
              <button className="text" onClick={() => open("register")}>
                Create an account
              </button>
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
