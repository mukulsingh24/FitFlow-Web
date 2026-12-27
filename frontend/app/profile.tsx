import type { User } from "firebase/auth";
import {
  Bell,
  ChevronRight,
  History,
  LogOut,
  Scale,
  SlidersHorizontal,
  Target,
} from "lucide-react";
import { goals, type Data } from "@/lib/fitness";
import type { Modal } from "./dashboard";

export function Profile({
  user,
  data,
  open,
  leave,
}: {
  user: User;
  data: Data | null;
  open: (modal: Modal) => void;
  leave: () => void;
}) {
  const name =
    data?.name.trim() ||
    user.displayName ||
    user.email?.split("@")[0] ||
    "My account";
  const target = data && goals(data);
  const unread = data?.alerts.filter((a) => !a.is_read).length;
  return (
    <>
      <div className="intro">
        <h1>Profile</h1>
      </div>
      <div className="dashboard profile">
        <div className="stack">
          <section className="card identity">
            <span className="circle lime" aria-hidden="true">
              {name[0].toUpperCase()}
            </span>
            <div>
              <h2>{name}</h2>
              <small>{user.email}</small>
            </div>
            <button className="btn outline" onClick={leave}>
              <LogOut /> Sign out
            </button>
          </section>
          {data && (
            <section className="card shortcuts">
              <h2>My journal</h2>
              <button className="row" onClick={() => open("weight")}>
                <span className="circle lilac">
                  <Scale />
                </span>
                <span>
                  Log weight
                  {data.weights[0] && (
                    <small>Latest entry · {data.weights[0].weight} kg</small>
                  )}
                </span>
                <ChevronRight />
              </button>
              <button className="row" onClick={() => open("activity")}>
                <span className="circle peach">
                  <History />
                </span>
                <span>Recent activity</span>
                <ChevronRight />
              </button>
              <button className="row" onClick={() => open("alerts")}>
                <span className="circle sky">
                  <Bell />
                </span>
                <span>
                  Notifications
                  <small>
                    {unread ? unread + " unread" : "You’re all caught up"}
                  </small>
                </span>
                <ChevronRight />
              </button>
            </section>
          )}
        </div>
        {target && (
          <section className="card profileGoals">
            <div className="between">
              <h2>My goals</h2>
              <button className="text" onClick={() => open("goals")}>
                <SlidersHorizontal /> Edit goals
              </button>
            </div>
            <div className="row">
              <span className="circle lime">
                <Target />
              </span>
              <span>
                {target.focus}
                <small>
                  {target.sessions} training{" "}
                  {target.sessions === 1 ? "day" : "days"} per week
                </small>
              </span>
            </div>
            <h3>Daily nutrition</h3>
            <dl className="pair">
              <div>
                <dt>Calories</dt>
                <dd>{target.kcal} kcal</dd>
              </div>
              <div>
                <dt>Protein</dt>
                <dd>{target.protein} g</dd>
              </div>
              <div>
                <dt>Carbs</dt>
                <dd>{target.carbs} g</dd>
              </div>
              <div>
                <dt>Fat</dt>
                <dd>{target.fat} g</dd>
              </div>
            </dl>
            <div className="between">
              Diet preference <strong>{target.diet}</strong>
            </div>
          </section>
        )}
      </div>
    </>
  );
}
