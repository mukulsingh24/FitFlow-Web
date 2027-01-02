import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth, type User } from "firebase/auth";
import { apiRequest } from "./transport";
import { readWorkout, type ApiWorkout } from "./training";
import {
  revision,
  session,
  type Data,
  type Change,
  type Payload,
  type WorkoutInput,
  type Water,
  type Weight,
} from "./fitness";

export function auth() {
  return getAuth(
    getApps().length
      ? getApp()
      : initializeApp({
          apiKey: process.env.NEXT_PUBLIC_FITFLOW_KEY?.trim(),
          authDomain: "fitflow-app-1f4bd.firebaseapp.com",
          projectId: "fitflow-app-1f4bd",
          appId: "1:843672616688:web:badb4447e60e3f9ff94c35",
        }),
  );
}
async function request<T>(
  user: User,
  path: string,
  body?: unknown,
  method = body === undefined ? "GET" : "POST",
): Promise<T> {
  return apiRequest<T>(path, method, body, async () => {
    if (auth().currentUser?.uid !== user.uid)
      throw Error("Account changed. Please sign in again.");
    return user.getIdToken();
  });
}
export async function load(user: User): Promise<Data> {
  const me = await request<{ name: string }>(user, "me");
  const [entries, workouts, water, weights, calories, alerts] =
    await Promise.all([
      request<Change[]>(user, "v2/sync", []),
      request<ApiWorkout[]>(user, "workouts"),
      request<Water[]>(user, "water/history"),
      request<Weight[]>(user, "weight/history"),
      request<{ target_calories: number }[]>(user, "health/calories"),
      request<Data["alerts"]>(user, "notifications"),
    ]);
  return {
    name: me.name || user.displayName || "",
    target: calories[0]?.target_calories || 2000,
    entries,
    workouts: workouts.map(readWorkout),
    water,
    weights,
    alerts,
  };
}
type RowUpdate = { key: string; payload: Payload; previous?: number };
export type Action =
  | { type: "journal"; key?: string; payload: Payload; previous?: number }
  | { type: "batch"; rows: RowUpdate[] }
  | { type: "undo"; resource: "workouts" | "weight" | "water"; id: number }
  | { type: "water" | "weight"; value: number }
  | { type: "workout"; input: WorkoutInput; id?: number }
  | { type: "read" };
export async function change(
  user: User,
  d: Data,
  action: Action,
): Promise<Data> {
  const now = new Date();
  switch (action.type) {
    case "journal":
    case "batch": {
      const updates =
        action.type === "batch"
          ? action.rows
          : [{ ...action, key: action.key ?? crypto.randomUUID() }];
      const rows = updates.map(({ key, previous, payload }) => {
        const last = d.entries.find((e) => e.key === key)?.revision;
        if (previous !== undefined && previous !== (last ?? 0))
          throw Error("This entry changed. Refresh to see the latest values.");
        return { key, payload, revision: revision(now.valueOf(), last) };
      });
      const entries = await request<Change[]>(user, "v2/sync", rows);
      if (
        rows.some(
          (row) =>
            entries.find((e) => e.key === row.key)?.revision !== row.revision,
        )
      )
        throw Error("A newer entry exists. Refresh and try again.");
      return { ...d, entries };
    }
    case "undo": {
      const { resource, id } = action;
      await request(user, resource + "/" + id, undefined, "DELETE");
      const list = resource === "weight" ? "weights" : resource;
      return { ...d, [list]: d[list].filter((entry) => entry.id !== id) };
    }
    case "water": {
      const amount_ml = action.value;
      const entry = await request<Water>(user, "water", { amount_ml });
      return { ...d, water: [entry, ...d.water] };
    }
    case "weight": {
      const weight = action.value;
      const entry = await request<Weight>(user, "weight", { weight });
      return { ...d, weights: [entry, ...d.weights] };
    }
    case "workout": {
      const saved = readWorkout(session(action.input, now));
      if (action.id !== undefined) {
        await request(user, "workouts/" + action.id, action.input, "PUT");
        return {
          ...d,
          workouts: d.workouts.map((w) =>
            w.id === action.id
              ? { ...saved, id: w.id, created_at: w.created_at }
              : w,
          ),
        };
      }
      const { workout_id } = await request<{ workout_id: number }>(
        user,
        "workouts",
        action.input,
      );
      return {
        ...d,
        workouts: [{ ...saved, id: workout_id }, ...d.workouts],
      };
    }
    case "read":
      await request(user, "notifications/read-all", undefined, "PATCH");
      return { ...d, alerts: d.alerts.map((a) => ({ ...a, is_read: true })) };
  }
}
