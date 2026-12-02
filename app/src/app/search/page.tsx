import Link from "next/link";
import { redirect } from "next/navigation";
import { SearchBar } from "@/components/search-bar";
import { ProductGrid } from "@/components/product-grid";
import { FilteredListing, ListingFilters } from "@/components/listing-filters";
import { parseOrigin } from "@/lib/origin-shared";
import { PageHeader } from "@/components/page-header";
import {
  lookupProductsByCode,
  searchOriginCounts,
  searchProducts,
  searchShelfCounts,
  searchActives,
  getConcerns,
  getIngredient,
} from "@/lib/queries";
import { ingredientHref } from "@/components/ingredient-link";
import { TRUST_TIERS } from "@/lib/trust-tiers";
import type { Metadata } from "next";
import { parseFreeParam } from "@/lib/avoid-shared";
import { AvoidSwitch } from "@/components/avoid-switch";
import { SearchHints } from "@/components/search-hints";
import { AllergenSearchHint } from "@/components/allergen-search-hint";
import { allergensInQuery, isPastedIngredientList } from "@/lib/allergen-search";
import { parseSearch } from "@/lib/search-terms";
import { SearchBeacon } from "@/components/analytics-beacon";
import { canViewRxPage } from "@/lib/clinicians";
import { lookupRxByCode, rxDisplayName, searchRxPublic, type RxProduct } from "@/lib/rx-catalog";
import { rxGroupLabel } from "@/db/rx";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}): Promise<Metadata> {
  const q = (await searchParams).q?.trim();
  return {
    title: q ? `“${q.slice(0, 60)}” — Search` : "Search",
    robots: { index: false },
  };
}

const SECTION_LIMIT = 12;

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; concern?: string; tier?: string; free?: string; from?: string }>;
}) {
  const { q, concern, tier, free, from: fromParam } = await searchParams;
  const query = (q ?? "").trim();
  // A barcode, NDC or other product identifier goes straight to its product;
  // a code several listings share lists just those (lib/product-codes.ts).
  const codeMatches = query ? lookupProductsByCode(query) : null;
  if (codeMatches?.length === 1) redirect(`/product/${encodeURIComponent(codeMatches[0].id)}`);
  // Prescription medicines are reachable by search and barcode only (never
  // browse listings) while FEATURE_RX_CATALOG is on: a scanned prescription
  // box goes straight to its reference page.
  const rxOn = canViewRxPage();
  const rxCodeMatches = rxOn && codeMatches ? lookupRxByCode(query) : [];
  if (codeMatches?.length === 0 && rxCodeMatches.length === 1) redirect(`/rx/${encodeURIComponent(rxCodeMatches[0].id)}`);
  const freeFromIds = parseFreeParam(free);
  const selectedTier = TRUST_TIERS.find((t) => t.label === tier);
  const concerns = getConcerns();

  const origin = parseOrigin(fromParam);
  const searchFilters = { concernId: concern, dataSources: selectedTier?.dataSources, freeFromIds, origin };
  const keyword = codeMatches ? "" : query;
  const rxResults = rxOn ? (keyword ? searchRxPublic(keyword) : rxCodeMatches) : [];
  const activeResults = keyword ? searchActives(keyword) : [];
  // Sold in the US first; imported brands and likely-discontinued products
  // in their own sections below (lib/availability-rules.ts), each fetched
  // only when it has results.
  const shelfCounts = keyword ? searchShelfCounts(keyword, searchFilters) : { main: 0, import: 0, discontinued: 0 };
  const productResults = shelfCounts.main ? searchProducts(keyword, { ...searchFilters, shelf: "main" }) : [];
  const importResults = shelfCounts.import ? searchProducts(keyword, { ...searchFilters, shelf: "import" }, SECTION_LIMIT) : [];
  const discontinuedResults = shelfCounts.discontinued
    ? searchProducts(keyword, { ...searchFilters, shelf: "discontinued" }, SECTION_LIMIT)
    : [];
  const productTotal = shelfCounts.main + shelfCounts.import + shelfCounts.discontinued;
  // An ingredient list pasted into search finds nothing (every word has to
  // match one product); the checker reads it and finds similar formulas.
  if (keyword && productTotal === 0 && isPastedIngredientList(keyword)) redirect(`/check?list=${encodeURIComponent(keyword)}`);
  const originCounts = keyword ? searchOriginCounts(keyword, searchFilters) : new Map();
  const hints = keyword ? parseSearch(keyword).hints : [];
  // Patch-test results searched as if they were products: point to the
  // allergen pages when the search is only allergen names or finds nothing.
  const named = keyword ? allergensInQuery(keyword) : { allergens: [], allNamed: false };
  const queryAllergens = named.allNamed || productTotal === 0 ? named.allergens : [];

  function hrefWith(overrides: Record<string, string | undefined>) {
    const params = new URLSearchParams();
    const merged = { q, concern, tier, free, from: origin, ...overrides };
    for (const [k, v] of Object.entries(merged)) if (v) params.set(k, v);
    return `/search?${params.toString()}`;
  }

  const filters = (
    <ListingFilters
      hrefWith={hrefWith}
      concern={{ selected: concern, options: concerns }}
      origin={{ selected: origin, counts: originCounts }}
      freeFrom={{ basePath: "/search", searchParams: { q, concern, tier, free, from: origin }, selected: freeFromIds }}
      source={{ selected: tier }}
    />
  );
  const filterCount = [concern, selectedTier, origin].filter(Boolean).length + freeFromIds.length;
  const grid = keyword ? "sm:grid-cols-2 xl:grid-cols-3" : undefined;

  const results = (
    <>
      <SearchHints hints={hints} />
      <AllergenSearchHint allergens={queryAllergens} />

      {codeMatches && codeMatches.length === 0 && rxResults.length === 0 && (
        <div className="space-y-1 rounded-2xl border border-dashed p-10 text-center text-muted-foreground">
          <p>No product in our catalog has the code &quot;{query}&quot;.</p>
          <p className="text-sm">
            We don&apos;t have the barcode on file for every product yet. Try searching by the product&apos;s name or brand.
          </p>
        </div>
      )}

      {codeMatches && codeMatches.length > 1 && (
        <div className="space-y-4">
          <h2 className="text-xl font-semibold">
            Products with this code{" "}
            <span className="text-base font-normal tabular-nums text-muted-foreground">{codeMatches.length}</span>
          </h2>
          <ProductGrid products={codeMatches} />
        </div>
      )}

      {rxResults.length > 0 && <RxResults rows={rxResults} />}

      {keyword && activeResults.length === 0 && productTotal === 0 && rxResults.length === 0 && hints.length === 0 && queryAllergens.length === 0 && (
        <div className="rounded-2xl border border-dashed p-10 text-center text-muted-foreground">
          No results for &quot;{query}&quot;.
        </div>
      )}

      {activeResults.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-xl font-semibold">Ingredients</h2>
          <div className="flex flex-wrap gap-2">
            {activeResults.map((a) => (
              <Link
                key={a.id}
                href={getIngredient(a.id) ? ingredientHref(a.id) : `/browse?active=${encodeURIComponent(a.id)}`}
                className="inline-flex h-8 items-center rounded-full border bg-card px-3 text-sm transition-colors hover:border-brand/40 hover:bg-brand-soft"
              >
                {a.canonicalName}
              </Link>
            ))}
          </div>
        </div>
      )}

      {productResults.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-xl font-semibold">
            Products{" "}
            <span className="text-base font-normal tabular-nums text-muted-foreground">
              {shelfCounts.main.toLocaleString()}
            </span>
          </h2>
          {shelfCounts.main > productResults.length && (
            <p className="text-xs text-muted-foreground">
              Showing the first {productResults.length} — narrow with a filter or refine your search to see
              others.
            </p>
          )}
          <ProductGrid products={productResults} columns={grid} />
        </div>
      )}

      {importResults.length > 0 && (
        <section aria-labelledby="search-imports" className="space-y-4">
          <div className="space-y-1">
            <h2 id="search-imports" className="text-xl font-semibold">
              Imported brands{" "}
              <span className="text-base font-normal tabular-nums text-muted-foreground">
                {shelfCounts.import.toLocaleString()}
              </span>
            </h2>
            <p className="text-sm text-muted-foreground">
              Brands from abroad that we haven&apos;t found at a US store. They&apos;re usually bought online from import
              sellers, so shipping takes longer and labels may not be in English.
              {shelfCounts.import > importResults.length && <> Pick a region under &ldquo;Brand from&rdquo; in the filters to see them all.</>}
            </p>
          </div>
          <ProductGrid products={importResults} columns={grid} />
        </section>
      )}

      {discontinuedResults.length > 0 && (
        <details className="group space-y-4 rounded-2xl border border-dashed p-4">
          <summary className="cursor-pointer list-none text-base font-semibold [&::-webkit-details-marker]:hidden">
            <span className="mr-1 inline-block transition-transform group-open:rotate-90" aria-hidden>
              ›
            </span>
            Likely discontinued{" "}
            <span className="font-normal tabular-nums text-muted-foreground">{shelfCounts.discontinued.toLocaleString()}</span>
          </summary>
          <p className="text-sm text-muted-foreground">
            Products that stores no longer seem to carry, kept here for reference: their ingredient lists still help if you
            have one at home.
            {shelfCounts.discontinued > discontinuedResults.length && <> Showing the first {discontinuedResults.length}.</>}
          </p>
          <ProductGrid products={discontinuedResults} columns={grid} />
        </details>
      )}
    </>
  );

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10">
      {query && <SearchBeacon term={query} results={codeMatches ? codeMatches.length : activeResults.length + productTotal} />}
      <div className="space-y-5">
        <PageHeader
          eyebrow="Search"
          title={query ? `Results for “${query}”` : "Search the catalog"}
          description={query ? undefined : "Search by product name, brand, active ingredient, or a barcode or NDC."}
        />
        <div className="max-w-2xl">
          <SearchBar defaultValue={query} large />
        </div>
      </div>

      {keyword ? (
        <FilteredListing filters={filters} filterCount={filterCount}>
          <AvoidSwitch basePath="/search" searchParams={{ q, concern, tier, from: origin }} selected={freeFromIds} />
          {results}
        </FilteredListing>
      ) : (
        results
      )}
      <p className="text-xs text-muted-foreground">
        Looking for a full catalog browse instead?{" "}
        <Link href="/browse" className="underline">
          Browse all products
        </Link>
        .
      </p>
    </div>
  );
}

// Prescription matches, apart from the product results: reference pages only,
// no buy links, no filters.
function RxResults({ rows }: { rows: RxProduct[] }) {
  return (
    <section aria-labelledby="search-rx" className="space-y-3">
      <div className="space-y-1">
        <h2 id="search-rx" className="text-xl font-semibold">
          Prescription medicines{" "}
          <span className="text-base font-normal tabular-nums text-muted-foreground">{rows.length}</span>
        </h2>
        <p className="text-sm text-muted-foreground">
          What the FDA label says. These need a prescription: ask your dermatologist.{" "}
          <Link href="/rx/catalog" className="font-medium text-brand hover:underline">Browse all prescription medicines →</Link>
        </p>
      </div>
      <ul className="grid gap-2 sm:grid-cols-2">
        {rows.map((r) => (
          <li key={r.id}>
            <Link href={`/rx/${encodeURIComponent(r.id)}`} className="block rounded-xl border bg-card p-3 hover:border-brand/50">
              <span className="block font-medium">{rxDisplayName(r)}</span>
              <span className="block text-xs text-muted-foreground">
                {r.brandName} · {rxGroupLabel(r.rxGroup)} · Prescription only
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
