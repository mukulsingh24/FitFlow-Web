import { useState, type FormEvent } from "react";
import { Check, Droplet, Plus, Search } from "lucide-react";
import { day, goals, nutrients, type Data, type Meal } from "@/lib/fitness";
import type { Action } from "@/lib/client";
import { catalog } from "@/lib/catalog";
type Save = (action: Action) => void;
type Props = { save: Save; data: Data; now: Date };
function fields(e: FormEvent<HTMLFormElement>) {
  e.preventDefault();
  return new FormData(e.currentTarget);
}
export function Targets({ data, save }: Props) {
  const target = goals(data);
  const [previous] = useState(
    () => data.entries.find((e) => e.key === "goals")?.revision ?? 0,
  );
  return (
    <form
      onSubmit={(e) => {
        const f = fields(e);
        save({
          type: "journal",
          key: "goals",
          previous,
          payload: {
            kind: "goals",
            kcal: Number(f.get("kcal")),
            protein: Number(f.get("protein")),
            carbs: Number(f.get("carbs")),
            fat: Number(f.get("fat")),
            sessions: Number(f.get("sessions")),
            diet: String(f.get("diet")),
            focus: String(f.get("focus")),
          },
        });
      }}
    >
      <h2>Edit goals</h2>
      <div className="pair">
        {nutrients.map((n, i) => (
          <label key={n}>
            {["Calories (kcal)", "Protein (g)", "Carbs (g)", "Fat (g)"][i]}
            <input
              name={n}
              type="number"
              min="1"
              max={i ? 2000 : 50000}
              required
              defaultValue={target[n]}
            />
          </label>
        ))}
      </div>
      <label>
        Training days per week
        <input
          name="sessions"
          type="number"
          min="1"
          max="7"
          required
          defaultValue={target.sessions}
        />
      </label>
      <div className="pair">
        <label>
          Focus
          <select name="focus" defaultValue={target.focus}>
            {["Strength", "Fitness", "Muscle"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label>
          Diet
          <select name="diet" defaultValue={target.diet}>
            {["Any", "Vegetarian", "Vegan"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
      </div>
      <button className="btn">Save goals</button>
    </form>
  );
}
export function HealthForm({
  data,
  save,
  water,
}: {
  data: Data;
  save: Save;
  water: boolean;
}) {
  const [value, set] = useState(
    water ? "250" : String(data.weights[0]?.weight ?? ""),
  );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save({ type: water ? "water" : "weight", value: Number(value) });
      }}
    >
      <h2>{water ? "Add water" : "Log weight"}</h2>
      {water && (
        <div className="choices">
          {[250, 350, 500, 750].map((x) => (
            <button
              type="button"
              className={Number(value) === x ? "selected" : ""}
              onClick={() => set(String(x))}
              key={x}
            >
              <Droplet />
              {x} ml
            </button>
          ))}
        </div>
      )}
      <label>
        {water ? "Amount (ml)" : "Body weight (kg)"}
        <input
          required
          type="number"
          min={water ? 1 : 0.01}
          max={water ? 100000 : 1500}
          step={water ? 1 : 0.01}
          value={value}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <button className="btn">
        <Plus />
        {water ? "Add water" : "Save weight"}
      </button>
    </form>
  );
}
export function MealForm({
  save,
  date,
  now,
}: {
  save: Save;
  date: string;
  now: Date;
}) {
  const [query, setQuery] = useState("");
  const [choice, choose] = useState<number | null>(null);
  const [qty, setQty] = useState("1");
  const item = choice === null ? null : catalog[choice];
  const words = query.toLowerCase().trim().split(/\s+/);
  const matches = catalog
    .map((f, i) => ({ ...f, i }))
    .filter((f) => words.every((w) => f.search.includes(w)));
  if (choice === null)
    return (
      <>
        <h2>Log food</h2>
        <div className="search">
          <Search />
          <input
            type="search"
            aria-label="Search foods"
            placeholder="Search foods, e.g. roti"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <button className="text" onClick={() => choose(-1)}>
          <Plus />
          Custom food
        </button>
        <div className="results">
          {matches.map((f) => (
            <button className="row" key={f.i} onClick={() => choose(f.i)}>
              <span>
                {f.name}
                <small>{f.unit}</small>
              </span>
              <small>{Math.round(f.kcal)} kcal</small>
            </button>
          ))}
          {!matches.length && (
            <p>No matches. Try a different name or add custom food.</p>
          )}
        </div>
        <small>
          Nutrition values are estimates.{" "}
          <a href="/NOTICE.txt" target="_blank" rel="noreferrer">
            Data credits
          </a>
        </small>
      </>
    );
  return (
    <form
      onSubmit={(e) => {
        const f = fields(e);
        const payload: Meal = {
          kind: "meal",
          day: String(f.get("day")),
          planned: f.has("planned"),
          qty: Number(qty),
          slot: String(f.get("slot")),
          name: item?.name ?? String(f.get("name")).trim(),
          unit: item?.unit ?? String(f.get("unit")).trim(),
          source: item?.source ?? "Custom",
          kcal: item?.kcal ?? Number(f.get("kcal")),
          protein: item?.protein ?? Number(f.get("protein")),
          carbs: item?.carbs ?? Number(f.get("carbs")),
          fat: item?.fat ?? Number(f.get("fat")),
        };
        save({ type: "journal", payload });
      }}
    >
      <button type="button" className="text" onClick={() => choose(null)}>
        ← All foods
      </button>
      <h2>{item?.name ?? "Custom food"}</h2>
      {item ? (
        <p>
          {item.unit} · {Math.round(item.kcal * Number(qty))} kcal ·{" "}
          {Math.round(item.protein * Number(qty))} g protein
        </p>
      ) : (
        <>
          <label>
            Food name
            <input name="name" maxLength={160} required pattern=".*\S.*" />
          </label>
          <label>
            Serving size
            <input
              name="unit"
              maxLength={160}
              placeholder="1 bowl"
              required
              pattern=".*\S.*"
            />
          </label>
          <div className="pair">
            {nutrients.map((n, i) => (
              <label key={n}>
                {["Calories (kcal)", "Protein (g)", "Carbs (g)", "Fat (g)"][i]}
                <input
                  type="number"
                  name={n}
                  min="0"
                  max={i ? 5000 : 50000}
                  step="any"
                  required
                  defaultValue={i ? 0 : undefined}
                />
              </label>
            ))}
          </div>
        </>
      )}
      <div className="pair">
        <label>
          Servings
          <input
            type="number"
            step="any"
            required
            min="0.01"
            max="100"
            value={qty}
            onChange={(e) => setQty(e.target.value)}
          />
        </label>
        <label>
          Meal
          <select
            name="slot"
            defaultValue={
              now.getHours() < 11
                ? "Breakfast"
                : now.getHours() < 15
                  ? "Lunch"
                  : now.getHours() < 18
                    ? "Snack"
                    : "Dinner"
            }
          >
            {["Breakfast", "Lunch", "Snack", "Dinner"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
      </div>
      <label>
        Date
        <input name="day" type="date" defaultValue={date} required />
      </label>
      <label className="inline">
        <input
          type="checkbox"
          name="planned"
          defaultChecked={date > day(now)}
        />
        Plan for later
      </label>
      <button className="btn">
        <Check />
        Save food
      </button>
    </form>
  );
}
