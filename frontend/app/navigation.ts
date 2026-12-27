import {
  ChartNoAxesCombined,
  CircleUserRound,
  Dumbbell,
  House,
  Sparkles,
  Utensils,
} from "lucide-react";

export const tabs = [
  ["home", "Home", House],
  ["train", "Train", Dumbbell],
  ["meals", "Meals", Utensils],
  ["progress", "Progress", ChartNoAxesCombined],
  ["coach", "Coach", Sparkles],
  ["profile", "Profile", CircleUserRound],
] as const;

export type View = (typeof tabs)[number][0];

export function journalView(key: string) {
  return tabs.find(([view]) => view === key)?.[0];
}
