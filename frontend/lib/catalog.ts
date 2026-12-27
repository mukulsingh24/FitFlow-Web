import foods from "./foods.json" with { type: "json" };
import aliases from "./aliases.json" with { type: "json" };

export const catalog = foods.map(
  ([name, unit, source, kcal, protein, carbs, fat]) => ({
    name: String(name),
    unit: String(unit),
    source: String(source),
    kcal: +kcal,
    protein: +protein,
    carbs: +carbs,
    fat: +fat,
    aliases: (aliases as Record<string, string[]>)[name] ?? [],
    search: [
      name,
      source,
      ...((aliases as Record<string, string[]>)[name] ?? []),
    ]
      .join(" ")
      .toLowerCase(),
  }),
);
