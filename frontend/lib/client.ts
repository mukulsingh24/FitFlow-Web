import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth, type User } from "firebase/auth";
import { apiRequest } from "./transport";
import {
  revision,
  session,
  type Data,
  type Change,
  type Payload,
  type WorkoutInput,
  type Workout,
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
      request<Workout[]>(user, "workouts"),
      request<Water[]>(user, "water/history"),
      request<Weight[]>(user, "weight/history"),
      request<{ target_calories: number }[]>(user, "health/calories"),
      request<Data["alerts"]>(user, "notifications"),
    ]);
  return {
    name: me.name || user.displayName || "",
    target: calories[0]?.target_calories || 2000,
    entries,
    workouts,
    water,
    weights,
    alerts,
  };
}
export type Action =
  | { type: "journal"; key?: string; payload: Payload; previous?: number }
  | { type: "water" | "weight"; value: number }
  | { type: "workout"; input: WorkoutInput }
  | { type: "read" };
export async function change(
  user: User | null,
  d: Data,
  action: Action,
): Promise<Data> {
  const now = new Date();
  switch (action.type) {
    case "journal": {
      const key = action.key ?? crypto.randomUUID();
      const last = d.entries.find((e) => e.key === key)?.revision;
      if (action.previous !== undefined && action.previous !== (last ?? 0))
        throw Error(
          "Changed on another device. Reopen this form to use the new values.",
        );
      const row = {
        key,
        payload: action.payload,
        revision: revision(now.valueOf(), last),
      };
      const entries = user
        ? await request<Change[]>(user, "v2/sync", [row])
        : [...d.entries.filter((e) => e.key !== key), row];
      if (entries.find((e) => e.key === key)?.revision !== row.revision)
        throw Error("A newer entry exists. Refresh and try again.");
      return { ...d, entries };
    }
    case "water": {
      const amount_ml = action.value;
      const entry = user
        ? await request<Water>(user, "water", { amount_ml })
        : { amount_ml, created_at: now.toISOString(), id: now.valueOf() };
      return { ...d, water: [entry, ...d.water] };
    }
    case "weight": {
      const weight = action.value;
      const entry = user
        ? await request<Weight>(user, "weight", { weight })
        : { weight, created_at: now.toISOString(), id: now.valueOf() };
      return { ...d, weights: [entry, ...d.weights] };
    }
    case "workout": {
      if (!user)
        return { ...d, workouts: [session(action.input, now), ...d.workouts] };
      const { workout_id } = await request<{ workout_id: number }>(
        user,
        "workouts",
        action.input,
      );
      return {
        ...d,
        workouts: [
          { ...session(action.input, now), id: workout_id },
          ...d.workouts,
        ],
      };
    }
    case "read":
      if (user)
        await request(user, "notifications/read-all", undefined, "PATCH");
      return { ...d, alerts: d.alerts.map((a) => ({ ...a, is_read: true })) };
  }
}
