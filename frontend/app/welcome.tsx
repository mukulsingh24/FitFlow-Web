import Image from "next/image";
import { useEffect, useState } from "react";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  Droplets,
  Dumbbell,
  Menu,
  RefreshCw,
  Sparkles,
  TrendingUp,
  Utensils,
  X,
} from "lucide-react";
import { AuthForm, type AuthMode } from "./auth";
import { AppDownload, Brand, Dialog, InstallAndroid } from "./shared";
import { journalView } from "./navigation";
import "./welcome.css";

const features = [
  {
    title: "Workouts",
    icon: Dumbbell,
    tone: "lime",
    description: "Log exercises, sets, reps and weights for each session.",
    details:
      "Choose a training focus, pick exercises from the FitFlow library or enter your own. Open a previous training day to see what you lifted last time.",
  },
  {
    title: "Nutrition",
    icon: Utensils,
    tone: "peach",
    description: "Plan meals and track calories, protein, carbs and fat.",
    details:
      "Search for foods like roti, dal and paneer, or enter the values from a package label. Adjust the serving size and mark planned meals as eaten when you’re ready. Only eaten meals count toward your daily totals.",
  },
  {
    title: "Hydration",
    icon: Droplets,
    tone: "sky",
    description: "Add a glass or bottle of water and follow your daily total.",
    details:
      "Pick a common serving size or enter the amount in millilitres. Your water ring updates with each drink logged on your phone or the web. You can also set reminders on your phone.",
  },
  {
    title: "Progress",
    icon: TrendingUp,
    tone: "lilac",
    description: "See weight trends, weekly training days and monthly totals.",
    details:
      "Compare weight entries over a week, a month or a year. Check how often you trained and see the total weight you lifted across your sets this month.",
  },
];

const questions = [
  [
    "Do I need the mobile app?",
    "You can create an account and use FitFlow in your browser. If you already use the app, sign in with the same email and password or Google account to open your existing journal.",
  ],
  [
    "How do I see updates from my phone?",
    "Sign in to the same account on both devices. FitFlow refreshes when you return to the browser tab and every 90 seconds while it’s open. You can also use the refresh button on the web or pull down to refresh in the app.",
  ],
  [
    "Which features are only on my phone?",
    "Exercise guides, progress photos and water reminders stay in the mobile app. Flow coach on the web can log workouts, meals, water and body weight. Both devices share your saved entries and nutrition goals.",
  ],
];

export function Welcome() {
  const [mode, setMode] = useState<AuthMode | null>(null);
  const [profile, setProfile] = useState(false);
  const [selected, select] = useState<(typeof features)[number] | null>(null);
  const [menu, toggle] = useState(false);

  useEffect(() => {
    function followLink() {
      const requested = new URLSearchParams(location.search).get("open");
      const tab = journalView(requested || location.hash.slice(1));
      setProfile(tab === "profile");
      select(null);
      toggle(false);
      if (requested === "forgot" || requested === "register")
        setMode(requested);
      else setMode(requested || (tab && tab !== "home") ? "login" : null);
    }
    const timer = setTimeout(followLink, 0);
    window.addEventListener("hashchange", followLink);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("hashchange", followLink);
    };
  }, []);

  function open(m: AuthMode | null) {
    select(null);
    setProfile(false);
    setMode(m);
    toggle(false);
    if (!m && (location.search || journalView(location.hash.slice(1))))
      history.replaceState(null, "", "/");
  }

  return (
    <div className="welcome" id="home">
      <header>
        <div className="welcomeWidth topbar">
          <Brand />
          <div
            role="navigation"
            aria-label="About FitFlow"
            className={"siteLinks" + (menu ? " open" : "")}
            id="site-links"
            onClick={() => toggle(false)}
          >
            <a href="#features">Features</a>
            <a href="#flow-coach">Flow coach</a>
            <a href="#how-it-works">How it works</a>
            <a href="#faq">FAQ</a>
            <a href="#profile">Profile</a>
          </div>
          <div className="account">
            <button className="btn" onClick={() => open("login")}>
              Sign in <ArrowUpRight />
            </button>
            <button
              className="mobileMenu"
              aria-controls="site-links"
              aria-expanded={menu}
              aria-label={menu ? "Close menu" : "Open menu"}
              onClick={() => toggle(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>

      <main className="welcomeWidth" onClick={() => toggle(false)}>
        <section className="hero">
          <Image
            src="/train.png"
            alt=""
            fill
            sizes="(max-width: 760px) 100vw, (max-width: 1400px) 85vw, 1060px"
            preload
          />
          <div className="heroCopy">
            <div className="eyebrow">
              <Activity /> Fitness journal
            </div>
            <h1>
              Your fitness,
              <br />
              <em>in one place.</em>
            </h1>
            <p>
              Track workouts, meals and water in one journal that stays in sync
              across your phone and the web.
            </p>
            <div className="heroActions">
              <button className="btn lime" onClick={() => open("register")}>
                Get started <ArrowRight />
              </button>
              <InstallAndroid />
            </div>
          </div>
        </section>
        <section id="features" aria-labelledby="feature-title">
          <h2 id="feature-title">What you can track</h2>
          <div className="featureList">
            {features.map((feature) => {
              const { title, icon: Icon, description, tone } = feature;
              return (
                <button
                  key={title}
                  className="feature"
                  onClick={() => select(feature)}
                  aria-haspopup="dialog"
                >
                  <span className={"circle " + tone}>
                    <Icon />
                  </span>
                  <ArrowUpRight className="cornerArrow" />
                  <strong>{title}</strong>
                  <span className="featureCopy">{description}</span>
                </button>
              );
            })}
          </div>
          <div className="coachInvite" id="flow-coach">
            <span className="circle lime">
              <Sparkles />
            </span>
            <div>
              <h3>Log it with Flow coach</h3>
              <p>
                Type “I ate two rotis” or “I did 20 push-ups” to add it to your
                journal. Ask for today’s totals anytime.
              </p>
            </div>
            <button
              className="btn lime"
              onClick={() => {
                history.replaceState(null, "", "/#coach");
                open("login");
              }}
            >
              Try Flow coach <ArrowUpRight />
            </button>
          </div>
        </section>

        <section id="how-it-works" className="syncBlock">
          <div className="syncArt" aria-hidden="true">
            <div className="computer">
              <i />
            </div>
            <div className="phone">
              <i />
            </div>
            <span>
              <RefreshCw />
            </span>
          </div>
          <div className="syncCopy">
            <div className="eyebrow">How it works</div>
            <h2>One account, two screens.</h2>
            <p>
              Log a workout on your phone and review your sets on the web. Sign
              in with the same account on both devices to keep your entries
              together.
            </p>
            <div className="syncActions">
              <AppDownload />
              <button className="text" onClick={() => open("login")}>
                Open my journal <ArrowRight />
              </button>
            </div>
            <small>
              In Google Drive, select <strong>fitflow.apk</strong> and choose
              Download.
            </small>
          </div>
        </section>
        <section id="faq">
          <h2>Frequently asked questions</h2>
          <div>
            {questions.map(([q, a]) => (
              <details key={q}>
                <summary>
                  {q}
                  <ChevronDown />
                </summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
      <footer className="welcomeWidth">
        <Brand />
        <a href="#features">Features</a>
        <a href="#faq">FAQ</a>
        <button className="text" onClick={() => open("register")}>
          Create account <ArrowUpRight />
        </button>
      </footer>

      {mode && (
        <Dialog close={() => open(null)}>
          <AuthForm initial={mode} profile={profile} />
        </Dialog>
      )}
      {selected && (
        <Dialog close={() => select(null)}>
          <div className="featureDetail">
            <span className={"circle " + selected.tone}>
              <selected.icon />
            </span>
            <h2>{selected.title}</h2>
            <p>{selected.details}</p>
            <button className="btn" onClick={() => open("register")}>
              Get started <ArrowRight />
            </button>
            <button className="text center" onClick={() => open("login")}>
              Already have an account? Sign in
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
