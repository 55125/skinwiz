import { ACTIVE_DEFINITIONS } from "@/db/actives";
import { activeUse } from "@/db/active-uses";
import { allergensInIngredient, getAllergen, type ContactAllergen } from "@/db/contact-allergens";
import { checksFailedByIngredient } from "@/db/ingredient-flags";
import { MONOGRAPH_RANGES, formatRangeWithUse } from "@/db/monograph-ranges";
import { pregnancyEntryFor } from "@/db/pregnancy-lactation";
import { AUTHORITIES, substancesForIngredient } from "@/db/regulatory-status";
import { FEATURES } from "@/lib/feature-flags";
import { getIngredient, getIngredientStats, getProduct } from "@/lib/queries";
import { ttlCache } from "@/lib/ttl-cache";
import type { VersusPair } from "@/lib/versus";

// The catalog facts shown under a /vs page's verdict, one row per question a
// shopper asks, filled for each side from the same sources the ingredient
// pages use. Nothing here is a judgment: the verdict above the table is.

export type IngredientFacts = {
  id: string;
  name: string;
  summary?: string;
  use?: string;
  products: number;
  brands: number;
  monograph: string[];
  allergens: ContactAllergen[];
  failedChecks: string[];
  regulatory: string[];
  /** Short names of regulators that ban it (in some products), and of those reviewing or limiting it. */
  bannedBy: string[];
  reviewedBy: string[];
  pregnancy?: { level: string; note: string };
};

const KIND_LABEL: Record<string, string> = {
  ban: "banned",
  "ban-leave-on": "banned in leave-on products",
  "ban-rinse-off": "banned in rinse-off products",
  limit: "limited",
  review: "under review",
  warning: "warning label required",
  "local-ban": "sale banned locally",
};

export const ingredientFacts = ttlCache((id: string): IngredientFacts | null => {
  const ingredient = getIngredient(id);
  if (!ingredient) return null;
  const def = ACTIVE_DEFINITIONS.find((d) => d.id === id);
  const stats = getIngredientStats(id);
  const names = [ingredient.name, ...ingredient.aliases];
  const allergens = [...new Set(names.flatMap(allergensInIngredient))]
    .map(getAllergen)
    .filter((a): a is ContactAllergen => !!a);
  const regulatory = substancesForIngredient(id).flatMap((s) =>
    s.actions.map((a) => `${AUTHORITIES[a.authority].name}: ${KIND_LABEL[a.kind] ?? a.kind} (${a.scope.toLowerCase()})`),
  );
  const actions = substancesForIngredient(id).flatMap((s) => s.actions);
  const shorts = (pred: (k: string) => boolean) => [...new Set(actions.filter((a) => pred(a.kind)).map((a) => AUTHORITIES[a.authority].short))];
  const bannedBy = shorts((k) => k.startsWith("ban"));
  const reviewedBy = shorts((k) => !k.startsWith("ban") && k !== "local-ban").filter((x) => !bannedBy.includes(x));
  const preg = FEATURES.PREGNANCY_MODE ? pregnancyEntryFor(id)?.pregnancy : undefined;
  return {
    id,
    name: def?.canonicalName ?? ingredient.name,
    summary: def?.summary,
    use: def ? activeUse(id) : undefined,
    products: stats.products,
    brands: stats.brands,
    monograph: (MONOGRAPH_RANGES[id] ?? []).map((r) => `${formatRangeWithUse(r)} (${r.cite})`),
    allergens,
    failedChecks: checksFailedByIngredient(names).map((c) => c.label),
    regulatory,
    bannedBy,
    reviewedBy,
    pregnancy: preg ? { level: preg.level, note: preg.note } : undefined,
  };
});

/** Both sides exist in the live catalog (a reseed could drop a product or an ingredient). */
export function versusPairResolves(p: VersusPair): boolean {
  if (p.kind === "ingredient") return !!getIngredient(p.a) && !!getIngredient(p.b);
  return !!getProduct(p.a) && !!getProduct(p.b);
}
