import Link from "next/link";
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { AlertTriangle, ChevronLeft, ExternalLink, FlaskConical } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { ProductGrid } from "@/components/product-grid";
import { Pagination } from "@/components/pagination";
import { RedFlagBanner } from "@/components/red-flag-banner";
import {
  getActive,
  getActiveChemData,
  getActiveStrengthStats,
  getEvidenceNotesForActive,
  getIngredient,
  getIngredientConcernCounts,
  getIngredientEwgSummary,
  getIngredientStats,
  getIngredientTopBrands,
  getProductsForIngredient,
} from "@/lib/queries";
import { ttlCache } from "@/lib/ttl-cache";

// Catalog-wide aggregates over every product that lists the ingredient: ~150ms
// together for common ones (water, glycerin), unchanged until the next reseed.
const statsCached = ttlCache(getIngredientStats);
const concernCountsCached = ttlCache(getIngredientConcernCounts);
const productsCached = ttlCache(getProductsForIngredient);
const topBrandsCached = ttlCache(getIngredientTopBrands);
const ewgCached = ttlCache(getIngredientEwgSummary);
import { checksFailedByIngredient } from "@/db/ingredient-flags";
import { allergenLabel, allergenMembers, allergensInIngredient, getAllergen, groupsContaining, type ContactAllergen } from "@/db/contact-allergens";
import { MONOGRAPH_RANGES, formatRange } from "@/db/monograph-ranges";
import { RETINOIDS } from "@/lib/retinoids";
import { activeUse } from "@/db/active-uses";
import { formatPct } from "@/db/strength";
import { readAvoidIds } from "@/lib/avoid";
import { readProfile } from "@/lib/profile";
import { IngredientPreference } from "@/components/ingredient-preference";
import { IngredientAvoidButton } from "@/components/ingredient-avoid-button";
import { avoidedIngredientName, ingredientAvoidId } from "@/lib/avoid-shared";
import { pubchemLinkText } from "@/lib/pubchem";
import { canonicalSlug } from "@/db/ingredient-parse";
import { ewgHazardBadge } from "@/lib/ewg";
import { cn } from "@/lib/utils";
import { variantRobots, breadcrumbLd } from "@/lib/seo";
import { isIndexableIngredient } from "@/lib/ingredient-index";
import { JsonLd } from "@/components/json-ld";
import { VersusLinks } from "@/components/versus-links";
import { siteUrl } from "@/lib/site-url";
import { SITE_NAME } from "@/lib/brand";
import { ingredientSummary } from "@/lib/answer-summary";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: Promise<{ concern?: string; page?: string }>;
}): Promise<Metadata> {
  const ingredient = getIngredient(decodeURIComponent((await params).slug));
  if (!ingredient) return {};
  const n = ingredient.productCount;
  return {
    title: `${ingredient.name}: what it is and products that contain it`,
    description: `${ingredient.name} appears in ${n.toLocaleString()} product${n === 1 ? "" : "s"} in the ${SITE_NAME} catalog. See every product that contains it, how it is used, and what we know about it.`,
    // one-off entries are mostly label typos, and a bare product list with
    // little else on it is thin (lib/ingredient-index.ts): reachable, not indexed
    robots: !isIndexableIngredient(ingredient, !!getActive(ingredient.id)) ? { index: false, follow: true } : variantRobots(await searchParams),
    alternates: { canonical: `/ingredient/${encodeURIComponent(ingredient.id)}` },
  };
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-xl border bg-card px-4 py-3">
      <dd className="text-2xl font-semibold tabular-nums">{value}</dd>
      <dt className="mt-0.5 text-xs text-muted-foreground">{label}</dt>
    </div>
  );
}

export default async function IngredientPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: Promise<{ concern?: string; page?: string }>;
}) {
  const id = decodeURIComponent((await params).slug);
  const ingredient = getIngredient(id);
  if (!ingredient) {
    const canonical = canonicalSlug(id);
    if (canonical !== id) permanentRedirect(`/ingredient/${encodeURIComponent(canonical)}`);
    notFound();
  }
  const { concern, page: pageParam } = await searchParams;
  const page = Math.max(1, parseInt(pageParam ?? "1", 10) || 1);

  const active = getActive(id);
  const chem = active ? getActiveChemData(id) : undefined;
  const notes = active ? getEvidenceNotesForActive(id) : [];
  const monograph = MONOGRAPH_RANGES[id];
  const strength = active ? getActiveStrengthStats(id) : null;

  const stats = statsCached(id);
  const concernCounts = concernCountsCached(id);
  const selectedConcern = concernCounts.find((c) => c.concernId === concern);
  const { rows, total, pageSize } = productsCached(id, page, selectedConcern?.concernId);
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const allTotal = selectedConcern ? productsCached(id, 1, undefined).total : total;
  const brands = topBrandsCached(id);
  const ewg = ewgCached(id);

  const failedChecks = checksFailedByIngredient([ingredient.name, ...ingredient.aliases]);
  const avoidIds = await readAvoidIds();
  const onAvoidList = failedChecks.filter((c) => avoidIds.includes(c.id));
  const allergens = [...new Set([ingredient.name, ...ingredient.aliases].flatMap(allergensInIngredient))]
    .map(getAllergen)
    .filter((a): a is ContactAllergen => !!a);
  const avoidedAllergens = new Set(avoidIds.flatMap(allergenMembers));
  const allergensAvoided = allergens.filter((a) => avoidedAllergens.has(a.id));
  // What "Add to avoid list" puts on the list: the ingredient's own contact
  // allergen when it is one, else the free-from check it breaks, else the
  // ingredient itself ("ing:iron-oxides", lib/avoid-shared.ts).
  const avoidAllergen = allergens.find((a) => a.id === id) ?? allergens[0];
  const avoidTarget = avoidAllergen?.id ?? failedChecks[0]?.id ?? ingredientAvoidId(ingredient.id);
  const avoidAdds = avoidAllergen
    ? avoidAllergen.id !== id ? avoidAllergen.name : undefined
    : failedChecks[0] && avoidedIngredientName(failedChecks[0].id);
  // Already covered by another entry (an allergen family, or a check), which
  // the button can't take off by itself.
  const coveringIds = avoidIds.filter(
    (a) => a !== avoidTarget && (allergenMembers(a).some((m) => allergens.some((x) => x.id === m)) || onAvoidList.some((c) => c.id === a)),
  );
  const coveredBy = coveringIds.length > 0 ? coveringIds.map((a) => allergenLabel(a) ?? avoidedIngredientName(a)).join(" and ") : undefined;
  const profile = await readProfile();
  const preference = profile.likes.includes(id) ? "like" : profile.dislikes.includes(id) ? "dislike" : null;

  const avgPos = stats.inciLists >= 10 && stats.avgPosition ? Math.round(stats.avgPosition) : null;

  function hrefWith(overrides: { concern?: string; page?: number }) {
    const params = new URLSearchParams();
    const c = "concern" in overrides ? overrides.concern : selectedConcern?.concernId;
    if (c) params.set("concern", c);
    if (overrides.page && overrides.page > 1) params.set("page", String(overrides.page));
    const qs = params.toString();
    return `/ingredient/${encodeURIComponent(id)}${qs ? `?${qs}` : ""}`;
  }

  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-8 sm:py-10">
      <JsonLd
        data={breadcrumbLd(siteUrl(), [
          ["Home", "/"],
          ["Ingredients", "/ingredients"],
          [ingredient.name, `/ingredient/${encodeURIComponent(ingredient.id)}`],
        ])}
      />
      <Link href="/ingredients" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="h-4 w-4" />
        All ingredients
      </Link>

      {/* Phones stack the avoid button under the name, full width; from md up it sits top right. */}
      <header className="grid gap-x-8 gap-y-3 md:grid-cols-[minmax(0,1fr)_auto]">
        <div className="space-y-3">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand">
            <FlaskConical className="h-3.5 w-3.5" />
            {active ? "Tracked active ingredient" : "Ingredient"}
          </p>
          <h1 className="break-words text-3xl font-semibold leading-tight sm:text-5xl">{ingredient.name}</h1>
        </div>
        {avoidTarget && (
          <div className="md:row-span-2 md:pt-6">
            <IngredientAvoidButton id={avoidTarget} avoidIds={avoidIds} adds={avoidAdds} coveredBy={coveredBy} />
          </div>
        )}
        <div className="space-y-3">
          {ingredient.aliases.length > 0 && (
            <p className="max-w-3xl text-muted-foreground">
              <span className="font-medium text-foreground">Also listed as:</span> {ingredient.aliases.join(" · ")}
            </p>
          )}
          <IngredientPreference id={id} initial={preference} />
        </div>
      </header>

      <p className="max-w-3xl leading-relaxed">
        {ingredientSummary({
          name: ingredient.name,
          products: stats.products,
          brands: stats.brands,
          asActive: stats.asActive,
          use: active ? activeUse(active.id) : undefined,
          allergens: allergens.map((a) => a.name),
          failedChecks: failedChecks.map((c) => c.label),
          avgPosition: avgPos,
        }).join(" ")}
      </p>

      <dl className="grid grid-cols-3 gap-3">
        <Stat value={stats.products.toLocaleString()} label={stats.products === 1 ? "product contains it" : "products contain it"} />
        <Stat value={stats.brands.toLocaleString()} label={stats.brands === 1 ? "brand" : "brands"} />
        {stats.asActive > 0 ? (
          <Stat value={stats.asActive.toLocaleString()} label="list it as an active" />
        ) : (
          <Stat value="—" label="list it as an active" />
        )}
      </dl>

      <VersusLinks ingredientIds={[id]} />

      {allergensAvoided.length > 0 && onAvoidList.length === 0 && (
        <Alert className="border-red-300 bg-red-50 dark:border-red-900 dark:bg-red-950/40">
          <AlertTriangle className="h-4 w-4 text-red-600" />
          <AlertTitle>On your avoid list</AlertTitle>
          <AlertDescription>
            {ingredient.name} is a label name for {allergensAvoided.map((a) => a.name).join(" and ")}.{" "}
            <Link href="/avoid" className="underline">
              Edit your list
            </Link>
            .
          </AlertDescription>
        </Alert>
      )}

      {onAvoidList.length > 0 && (
        <Alert className="border-red-300 bg-red-50 dark:border-red-900 dark:bg-red-950/40">
          <AlertTriangle className="h-4 w-4 text-red-600" />
          <AlertTitle>On your avoid list</AlertTitle>
          <AlertDescription>
            Products containing {ingredient.name} count as not {onAvoidList.map((c) => c.label.toLowerCase()).join(" or ")}.{" "}
            <Link href="/avoid" className="underline">
              Edit your list
            </Link>
            .
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <div className="space-y-6">
          {active ? (
            <section className="space-y-4 rounded-2xl border bg-card p-5 sm:p-6">
              <h2 className="text-lg font-semibold">What we know about {active.canonicalName}</h2>
              {activeUse(active.id) && (
                <p className="text-sm leading-relaxed">
                  <span className="font-medium">Used for:</span> {activeUse(active.id)}
                </p>
              )}
              {RETINOIDS.includes(active.id) && (
                <p className="rounded-xl border bg-muted/40 p-3 text-sm">
                  Also using a prescription retinoid such as tretinoin?{" "}
                  <Link href="/guide/prescription-retinoids" className="font-medium text-brand hover:underline">
                    What usually pairs well with one, and what to space out
                  </Link>
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                {active.categories.map((cat) => {
                  const match = notes.find((n) => n.concernId.includes(cat) || n.concernName.toLowerCase().includes(cat.split("-")[0]));
                  return match ? (
                    <Link key={cat} href={`/concern/${match.concernId}`}>
                      <Badge variant="secondary">{match.concernName}</Badge>
                    </Link>
                  ) : (
                    <Badge key={cat} variant="secondary">
                      {cat}
                    </Badge>
                  );
                })}
              </div>
              {notes.length > 0 && (
                <div className="space-y-4">
                  {[...new Map(notes.map((n) => [n.summary, n])).values()].map((note) => (
                    <div key={note.summary} className="space-y-1.5">
                      <p className="text-sm leading-relaxed">{note.summary}</p>
                      {note.typicalConcentrationText && (
                        <p className="text-xs text-muted-foreground">{note.typicalConcentrationText}</p>
                      )}
                      {note.needsClinicianReview && (
                        <p className="text-xs italic text-amber-700 dark:text-amber-400">
                          Clinical evidence grade: pending board-certified dermatologist review.
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
              {monograph && (
                <p className="rounded-xl bg-muted/60 px-3.5 py-2.5 text-sm">
                  <span className="font-medium">FDA OTC monograph {monograph.length > 1 ? "ranges" : "range"}:</span>{" "}
                  {monograph.map((r, i) => (
                    <span key={i}>
                      {i > 0 && "; "}
                      {formatRange(r)} <span className="text-muted-foreground">({r.use ? `${r.use}, ` : ""}{r.cite})</span>
                    </span>
                  ))}{" "}
                  <span className="text-muted-foreground">— what the FDA permits, not a rating.</span>
                </p>
              )}
              {strength && strength.n > 0 && strength.min !== null && strength.max !== null && (
                <p className="text-sm">
                  <span className="font-medium">Strengths on FDA labels in our catalog:</span>{" "}
                  {strength.min === strength.max ? formatPct(strength.min) : `${formatPct(strength.min)} to ${formatPct(strength.max)}`}{" "}
                  <span className="text-muted-foreground">across {strength.n.toLocaleString()} products.</span>
                </p>
              )}
              {active.synonyms.length > 0 && (
                <p className="text-sm text-muted-foreground">
                  <span className="font-medium text-foreground">Names we match:</span> {active.synonyms.join(", ")}
                </p>
              )}
              {chem && (
                <p className="text-xs">
                  <a
                    href={`https://pubchem.ncbi.nlm.nih.gov/compound/${chem.pubchemCid}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-brand hover:underline"
                  >
                    {pubchemLinkText(id, chem.molecularFormula)}
                    <ExternalLink className="h-3 w-3" />
                    <span className="sr-only"> (opens in new tab)</span>
                  </a>
                </p>
              )}
            </section>
          ) : (
            <section className="rounded-2xl border border-dashed p-5 text-sm text-muted-foreground sm:p-6">
              {SITE_NAME} doesn&apos;t track {ingredient.name} as an active, so there&apos;s no evidence summary for it here —
              this page shows exactly where it appears in the catalog. Names are grouped from the published
              ingredient lists, so a misspelling on one label can appear as its own entry.
            </section>
          )}

          {allergens.length > 0 && (
            <section className="rounded-2xl border bg-card p-5 sm:p-6">
              <h2 className="mb-2 text-lg font-semibold">Known contact allergen</h2>
              <ul className="space-y-2 text-sm">
                {allergens.map((a) => {
                  const families = groupsContaining(a.id);
                  return (
                    <li key={a.id}>
                      <Link href={`/allergens/${a.id}`} className="font-medium text-brand hover:underline">
                        {a.name}
                      </Link>
                      {a.note && <span className="text-muted-foreground"> — {a.note}</span>}
                      {families.length > 0 && (
                        <span className="block text-xs text-muted-foreground">
                          Part of {families.map((g) => g.name).join(", ")}.
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
              <p className="mt-3 text-sm">
                Allergic to it?{" "}
                <Link href={`/browse?free=${allergens[0].id}`} className="font-medium text-brand hover:underline">
                  Browse products without it
                </Link>{" "}
                or add it to{" "}
                <Link href="/avoid" className="font-medium text-brand hover:underline">
                  your avoid list
                </Link>
                .
              </p>
            </section>
          )}

          {failedChecks.length > 0 && (
            <section className="rounded-2xl border bg-card p-5 sm:p-6">
              <h2 className="mb-2 text-lg font-semibold">Ingredient-based filters it affects</h2>
              <div className="flex flex-wrap gap-1.5">
                {failedChecks.map((c) => (
                  <Badge key={c.id} variant="outline" className="border-amber-300 text-amber-700 dark:border-amber-900 dark:text-amber-400">
                    Not {c.label.toLowerCase()}
                  </Badge>
                ))}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                A product listing {ingredient.name} can&apos;t carry these badges. Computed from published ingredient
                lists, not a certification, and not exhaustive.
              </p>
              <p className="mt-3 text-sm">
                Avoiding it? Browse{" "}
                {failedChecks.map((c, i) => (
                  <span key={c.id}>
                    {i > 0 && (i === failedChecks.length - 1 ? " or " : ", ")}
                    <Link href={`/guide/${c.id}`} className="font-medium text-brand hover:underline">
                      {c.label.toLowerCase()}
                    </Link>
                  </span>
                ))}{" "}
                products.
              </p>
            </section>
          )}
        </div>

        <aside className="space-y-4">
          {ewg.n >= 3 && ewg.avg !== null && (
            <div className="rounded-2xl border bg-card p-4 text-sm">
              <h2 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                EWG Skin Deep, for products with it
              </h2>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className={cn(ewgHazardBadge(Math.round(ewg.avg)).className)}>
                  {ewg.avg.toFixed(1)} avg
                </Badge>
                <span className="text-muted-foreground">
                  {ewg.n} scored products, {ewg.min}–{ewg.max}
                </span>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                This is the average of EWG&apos;s scores for the products here that contain {ingredient.name}, not
                EWG&apos;s own score for the ingredient. EWG scores ingredients and whole products separately, and a
                product&apos;s score is not an average of its ingredients&apos; scores.
              </p>
            </div>
          )}
          {brands.length > 0 && (
            <div className="rounded-2xl border bg-card p-4">
              <h2 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Most-used by</h2>
              <ul className="space-y-1.5 text-sm">
                {brands.map((b) => (
                  <li key={b.brand} className="flex items-center justify-between gap-3">
                    <Link href={`/search?q=${encodeURIComponent(b.brand)}`} rel="nofollow" className="truncate hover:text-brand">
                      {b.brand}
                    </Link>
                    <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{b.count.toLocaleString()}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {avgPos !== null && (
            <p className="px-1 text-xs text-muted-foreground">
              Where listed in full cosmetic ingredient lists it averages position {avgPos}. Cosmetic lists run from
              highest to lowest concentration, though ingredients at 1% or less can follow in any order, so earlier
              usually means more. OTC drug labels list inactive ingredients alphabetically, so their order says
              nothing about amount; this average leaves out FDA drug listings.
            </p>
          )}
        </aside>
      </div>

      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-2xl font-semibold">
            Products containing {ingredient.name}
            <span className="ml-2 text-base font-normal tabular-nums text-muted-foreground">{total.toLocaleString()}</span>
          </h2>
        </div>

        {concernCounts.length > 1 && (
          <div className="flex flex-wrap gap-2 text-sm">
            <Link
              href={hrefWith({ concern: undefined })}
              aria-current={!selectedConcern ? "true" : undefined}
              className={cn(
                "rounded-full border px-3 py-1 transition-colors",
                !selectedConcern ? "border-brand bg-brand-soft font-medium text-brand-foreground" : "hover:border-brand/40",
              )}
            >
              All ({allTotal.toLocaleString()})
            </Link>
            {concernCounts.map((c) => (
              <Link
                key={c.concernId}
                href={hrefWith({ concern: c.concernId })}
                aria-current={selectedConcern?.concernId === c.concernId ? "true" : undefined}
                className={cn(
                  "rounded-full border px-3 py-1 transition-colors",
                  selectedConcern?.concernId === c.concernId
                    ? "border-brand bg-brand-soft font-medium text-brand-foreground"
                    : "hover:border-brand/40",
                )}
              >
                {c.name} ({c.count.toLocaleString()})
              </Link>
            ))}
          </div>
        )}

        <RedFlagBanner />
        <ProductGrid products={rows.map((r) => r.product)} />
        <Pagination page={page} totalPages={totalPages} hrefFor={(p) => hrefWith({ page: p })} />
      </section>
    </div>
  );
}
