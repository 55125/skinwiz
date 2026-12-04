import type { ComboPair } from "@/lib/combos";
import { ACTIVE_DEFINITIONS } from "@/db/actives";
import { activeUse } from "@/db/active-uses";
import { allergensInIngredient, getAllergen, type ContactAllergen } from "@/db/contact-allergens";
import { checksFailedByIngredient } from "@/db/ingredient-flags";
import { MONOGRAPH_RANGES, formatRangeWithUse } from "@/db/monograph-ranges";
import { pregnancyEntryFor } from "@/db/pregnancy-lactation";
import { AUTHORITIES, substancesForIngredient } from "@/db/regulatory-status";
import { FEATURES } from "@/lib/feature-flags";
import { db } from "@/db/client";
import { sql } from "drizzle-orm";
import { getIngredient, getIngredientStats, getProduct } from "@/lib/queries";
import { listRxProducts } from "@/lib/rx-catalog";
import { getEquivalenceGroup } from "@/lib/otc-index";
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

// --- Prescription sides ("rx:<generic name>") --------------------------------

export type RxFacts = {
  generic: string;
  listings: number;
  /** "0.05% cream", ... distinct strength + form, most common first. */
  forms: string[];
  /** Steroid strength classes found (1 strongest, 7 mildest). */
  potency: number[];
};

export const rxFacts = ttlCache((generic: string): RxFacts | null => {
  const rows = listRxProducts().filter((r) => !r.canonicalId && !r.informationalOnly && r.genericName === generic);
  if (rows.length === 0) return null;
  const counts = new Map<string, number>();
  for (const r of rows) {
    const strength = (r.strengthText ?? "").replace(new RegExp(`^${generic}\\s*`, "i"), "").trim();
    const form = (r.dosageForm ?? "").toLowerCase().replace(/^aerosol, /, "");
    const key = [strength, form].filter(Boolean).join(" ");
    if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const potency = [...new Set(rows.map((r) => r.steroidPotencyClass).filter((c): c is number => typeof c === "number"))].sort();
  return {
    generic,
    listings: rows.length,
    forms: [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k),
    potency,
  };
});

/** "rx:tretinoin" -> {rx: "tretinoin"}, "ing:adapalene" -> {ing: "adapalene"}. */
export function parseSide(side: string): { rx: string } | { ing: string } {
  return side.startsWith("rx:") ? { rx: side.slice(3) } : { ing: side.replace(/^ing:/, "") };
}

// --- Store-brand sides -------------------------------------------------------

export type StoreFacts = {
  groupSlug: string;
  groupTitle: string;
  stores: string[];
  storeCount: number;
  total: number;
  /** For each contact allergen the name brand lists: how many store versions leave it out. */
  without: { allergen: string; count: number; of: number }[];
};

export const storeFacts = ttlCache((productId: string, groupSlug: string): StoreFacts | null => {
  const group = getEquivalenceGroup(groupSlug);
  const brand = getProduct(productId);
  if (!group || !brand) return null;
  const stores = group.members.filter((m) => m.storeBrand);
  if (stores.length === 0) return null;
  const storeProducts = stores.map((m) => getProduct(m.id)).filter((p) => !!p && p.allergenHits);
  const without = (brand.allergenHits ?? []).map((id) => ({
    allergen: getAllergen(id)?.name ?? id,
    count: storeProducts.filter((p) => !p!.allergenHits!.includes(id)).length,
    of: storeProducts.length,
  }));
  return {
    groupSlug,
    groupTitle: group.title,
    stores: [...new Set(stores.map((m) => m.storeBrand!))],
    storeCount: stores.length,
    total: group.members.length,
    without,
  };
});

// --- Combinations --------------------------------------------------------------

/** How many listed (non-Rx, canonical) products contain both ingredients. */
export const productsWithBoth = ttlCache((a: string, b: string): number => {
  const r = db.get<{ n: number }>(sql`
    SELECT COUNT(DISTINCT p.id) AS n
    FROM product_ingredients x
    JOIN product_ingredients y ON y.product_id = x.product_id AND y.ingredient_id = ${b}
    JOIN products p ON p.id = x.product_id
    WHERE x.ingredient_id = ${a} AND p.is_rx = 0 AND p.canonical_id IS NULL
  `);
  return r?.n ?? 0;
});

function sideResolves(side: string): boolean {
  const s = parseSide(side);
  return "rx" in s ? FEATURES.RX_CATALOG && !!rxFacts(s.rx) : !!getIngredient(s.ing);
}

/** Both sides exist in the live catalog (a reseed could drop a product or an ingredient). */
export function versusPairResolves(p: VersusPair): boolean {
  switch (p.kind) {
    case "ingredient":
      return !!getIngredient(p.a) && !!getIngredient(p.b);
    case "product":
      return !!getProduct(p.a) && !!getProduct(p.b);
    case "rx":
      return sideResolves(p.a) && sideResolves(p.b);
    case "store":
      return !!storeFacts(p.a, p.b);
  }
}

/** Both ingredients of a "Can I use X with Y?" pair exist in the live catalog. */
export function comboPairResolves(p: ComboPair): boolean {
  return !!getIngredient(p.a) && !!getIngredient(p.b);
}
