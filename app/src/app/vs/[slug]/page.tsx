import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ArrowRight, Check, ChevronDown, ChevronLeft, ExternalLink, Scale } from "lucide-react";
import { JsonLd } from "@/components/json-ld";
import { ProductComparison, loadComparable, type Loaded } from "@/components/product-comparison";
import { ACTIVE_DEFINITIONS } from "@/db/actives";
import { getAllergen } from "@/db/contact-allergens";
import { formatRange, MONOGRAPH_RANGES } from "@/db/monograph-ranges";
import { formatPct } from "@/db/strength";
import { breadcrumbLd } from "@/lib/seo";
import { siteUrl } from "@/lib/site-url";
import { SITE_NAME } from "@/lib/brand";
import { VERSUS_PAIRS, getVersusPair, versusTitle, type VersusPair, type VersusSource } from "@/lib/versus";
import { ingredientFacts, versusPairResolves, type IngredientFacts } from "@/lib/versus-facts";
import { getLivePrices } from "@/lib/queries";
import { formatPerUnit } from "@/lib/prices/unit";

// Built from the live catalog on each request, like /same: the catalog
// changes on reseed, not on deploy.
export const dynamic = "force-dynamic";

type Params = Promise<{ slug: string }>;

function shortVerdict(p: VersusPair): string {
  return `Choose ${p.aName} if ${p.chooseA.split(". ")[0].replace(/\.$/, "")}. Choose ${p.bName} if ${p.chooseB.split(". ")[0].replace(/\.$/, "")}.`;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const pair = getVersusPair((await params).slug);
  if (!pair) return {};
  return {
    title: `${versusTitle(pair)}: which should you choose?`,
    description: shortVerdict(pair).slice(0, 300),
    alternates: { canonical: `/vs/${pair.slug}` },
    // A pair whose product or ingredient left the catalog would render a half-empty page.
    robots: versusPairResolves(pair) ? undefined : { index: false, follow: true },
  };
}

function formatDate(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
}

export default async function VersusPage({ params }: { params: Params }) {
  const pair = getVersusPair((await params).slug);
  if (!pair) notFound();

  const base = siteUrl();
  const path = `/vs/${pair.slug}`;
  const title = versusTitle(pair);
  const related = [
    ...VERSUS_PAIRS.filter((p) => p.slug !== pair.slug && p.kind === pair.kind && [p.a, p.b].some((x) => x === pair.a || x === pair.b)),
    ...VERSUS_PAIRS.filter((p) => p.slug !== pair.slug && p.decision === pair.decision),
  ];
  const relatedUnique = [...new Map(related.map((p) => [p.slug, p])).values()].slice(0, 6);

  // Above the fold: the verdict, then one short card per side. Everything
  // else (the full fact table or ingredient comparison, sources) sits in one
  // closed "More detail" panel: still on the page for search engines and AI
  // assistants, out of the way for a shopper.
  let glance: React.ReactNode;
  let differences: React.ReactNode = null;
  let detail: React.ReactNode;
  let labelSources: VersusSource[] = [];
  if (pair.kind === "product") {
    const A = loadComparable(pair.a);
    const B = loadComparable(pair.b);
    if (!A || !B) notFound();
    labelSources = [A, B]
      .filter((x) => x.product.splSetId)
      .map((x) => ({
        label: `${x.product.brandName} label (DailyMed)`,
        url: `https://dailymed.nlm.nih.gov/dailymed/lookup.cfm?setid=${x.product.splSetId}`,
      }));
    const live = getLivePrices(new Map([A, B].map((x) => [x.product.id, [x.product.id]])));
    glance = (
      <div className="grid gap-4 sm:grid-cols-2">
        <ProductCard name={pair.aName} x={A} perUnit={live.get(A.product.id)?.perUnit} />
        <ProductCard name={pair.bName} x={B} perUnit={live.get(B.product.id)?.perUnit} />
      </div>
    );
    differences = <ProductDifferences pair={pair} A={A} B={B} />;
    detail = <ProductComparison A={A} B={B} hideHeader />;
  } else {
    const fa = ingredientFacts(pair.a);
    const fb = ingredientFacts(pair.b);
    if (!fa || !fb) notFound();
    glance = (
      <div className="grid gap-4 sm:grid-cols-2">
        <IngredientCard name={pair.aName} f={fa} />
        <IngredientCard name={pair.bName} f={fb} />
      </div>
    );
    detail = <IngredientTable pair={pair} a={fa} b={fb} />;
  }

  const sources = [...pair.sources, ...labelSources];

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-8 sm:py-10">
      <JsonLd
        data={breadcrumbLd(base, [
          ["Home", "/"],
          ["Comparisons", "/vs"],
          [title, path],
        ])}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Article",
          headline: `${title}: which should you choose?`,
          description: shortVerdict(pair),
          dateModified: pair.checked,
          author: { "@type": "Organization", name: SITE_NAME, url: base },
          publisher: { "@type": "Organization", name: SITE_NAME, url: base },
          mainEntityOfPage: `${base}${path}`,
        }}
      />
      <Link href="/vs" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="h-4 w-4" />
        All comparisons
      </Link>

      <header className="space-y-2">
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand">
          <Scale className="h-3.5 w-3.5" />
          {pair.decision}
        </p>
        <h1 className="text-3xl font-semibold [overflow-wrap:anywhere] sm:text-4xl">{title}</h1>
      </header>

      <section aria-labelledby="verdict" className="space-y-3 rounded-2xl border-2 border-brand/40 bg-brand-soft/30 p-5 sm:p-6">
        <h2 id="verdict" className="text-lg font-semibold">
          Which should I choose?
        </h2>
        <ul className="space-y-2.5 leading-relaxed">
          <li>
            <span className="font-semibold">Choose {pair.aName} if</span> {pair.chooseA}
          </li>
          <li>
            <span className="font-semibold">Choose {pair.bName} if</span> {pair.chooseB}
          </li>
        </ul>
        {pair.either && <p className="leading-relaxed text-muted-foreground">{pair.either}</p>}
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">At a glance</h2>
        {glance}
        {differences}
        <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
          <span className="font-medium text-foreground">How you use them:</span> {pair.sameJob}
        </p>
      </section>

      <details className="group rounded-2xl border bg-card">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-5 font-medium sm:px-6 [&::-webkit-details-marker]:hidden">
          <span>
            More detail and sources
            <span className="block text-sm font-normal text-muted-foreground">
              {pair.kind === "product" ? "Full ingredient lists side by side" : "Strength limits, regulators and what each one is"}, plus how we checked
            </span>
          </span>
          <ChevronDown className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
        </summary>
        <div className="space-y-6 border-t p-5 sm:p-6">
          {detail}
          <div className="space-y-3 text-sm">
            <h3 className="font-semibold">How we checked</h3>
            <p className="leading-relaxed text-muted-foreground">
              Prepared by the {SITE_NAME} team. Verdict and sources checked {formatDate(pair.checked)}. The facts come from our live catalog:{" "}
              {pair.kind === "product"
                ? "each product's FDA-listed label, including its full inactive ingredient list."
                : "every product label we hold that lists the ingredient, plus the FDA OTC monograph limits and our contact allergen and regulatory lists."}{" "}
              We haven&rsquo;t tested these products ourselves, and this page hasn&rsquo;t yet been reviewed by a dermatologist. It isn&rsquo;t
              medical advice.
            </p>
            {sources.length > 0 && (
              <ul className="space-y-1.5">
                {sources.map((s) => (
                  <li key={s.url}>
                    <a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-start gap-1 text-brand hover:underline">
                      {s.label}
                      <ExternalLink className="mt-0.5 h-3 w-3 shrink-0" />
                      <span className="sr-only"> (opens in new tab)</span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </details>

      {relatedUnique.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Related comparisons</h2>
          <ul className="flex flex-wrap gap-2 text-sm">
            {relatedUnique.map((p) => (
              <li key={p.slug}>
                <Link href={`/vs/${p.slug}`} className="inline-block rounded-full border px-3 py-1 hover:bg-muted">
                  {versusTitle(p)}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

// One line per fact, a check for "good to know", a warning for a flag.
function Fact({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <li className="flex gap-2">
      {ok ? (
        <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden />
      ) : (
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden />
      )}
      <span>{children}</span>
    </li>
  );
}

function IngredientCard({ name, f }: { name: string; f: IngredientFacts }) {
  const range = MONOGRAPH_RANGES[f.id]?.[0];
  return (
    <div className="flex flex-col gap-3 rounded-2xl border bg-card p-5">
      <h3 className="text-lg font-semibold">{name}</h3>
      {f.use && <p className="text-sm leading-relaxed text-muted-foreground">{f.use}</p>}
      <ul className="space-y-1.5 text-sm">
        {range && (
          <Fact ok>
            OTC drug strength: {formatRange(range)}
          </Fact>
        )}
        {f.allergens.length > 0 ? (
          <Fact ok={false}>Known contact allergen</Fact>
        ) : (
          <Fact ok>Not a common contact allergen</Fact>
        )}
        {f.bannedBy.length > 0 ? (
          <Fact ok={false}>Banned in some products by: {f.bannedBy.join(", ")}</Fact>
        ) : f.reviewedBy.length > 0 ? (
          <Fact ok={false}>Under review or limited by: {f.reviewedBy.join(", ")}</Fact>
        ) : null}
      </ul>
      <Link
        href={`/ingredient/${encodeURIComponent(f.id)}`}
        className="mt-auto inline-flex items-center gap-1 pt-1 text-sm font-medium text-brand hover:underline"
      >
        See {f.products.toLocaleString()} products with it
        <ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  );
}

function activeLine(x: Loaded): string {
  const strengths = x.product.strengths ?? {};
  const parts = Object.entries(strengths).map(([id, pct]) => `${ACTIVE_DEFINITIONS.find((d) => d.id === id)?.canonicalName ?? id} ${formatPct(pct)}`);
  return parts.length ? parts.join(", ") : (x.product.activeIngredientText ?? "Not listed");
}

function ProductCard({ name, x, perUnit }: { name: string; x: Loaded; perUnit?: Parameters<typeof formatPerUnit>[0] }) {
  const hits = x.product.allergenHits;
  const fragrance = hits?.includes("fragrance");
  return (
    <div className="flex flex-col gap-3 rounded-2xl border bg-card p-5">
      <div>
        <h3 className="text-lg font-semibold">{name}</h3>
        {x.product.manufacturer && <p className="text-sm text-muted-foreground">{x.product.manufacturer}</p>}
      </div>
      <ul className="space-y-1.5 text-sm">
        <Fact ok>Active: {activeLine(x)}</Fact>
        {hits && (fragrance ? <Fact ok={false}>Contains fragrance</Fact> : <Fact ok>Fragrance-free</Fact>)}
        {perUnit && <Fact ok>{formatPerUnit(perUnit)} today</Fact>}
      </ul>
      <Link
        href={`/product/${encodeURIComponent(x.product.id)}`}
        className="mt-auto inline-flex items-center gap-1 pt-1 text-sm font-medium text-brand hover:underline"
      >
        Product details
        <ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  );
}

// The contact allergens only one of the two lists, in words: the part of the
// full comparison that usually decides it.
function ProductDifferences({ pair, A, B }: { pair: VersusPair; A: Loaded; B: Loaded }) {
  const ha = A.product.allergenHits;
  const hb = B.product.allergenHits;
  if (!ha || !hb) return null;
  const names = (ids: string[]) => ids.map((id) => getAllergen(id)?.name ?? id);
  const onlyA = names(ha.filter((id) => !hb.includes(id)));
  const onlyB = names(hb.filter((id) => !ha.includes(id)));
  const both = names(ha.filter((id) => hb.includes(id)));
  if (onlyA.length + onlyB.length === 0) {
    return <p className="rounded-xl bg-muted/50 p-4 text-sm">Both list the same contact allergens{both.length ? `: ${both.join(", ")}` : " (none)"}.</p>;
  }
  return (
    <div className="space-y-2 rounded-xl bg-muted/50 p-4 text-sm">
      <p className="font-medium">Contact allergens only one of them lists</p>
      <ul className="space-y-1.5">
        <li>
          <span className="font-medium">{pair.aName}:</span> {onlyA.length ? onlyA.join(", ") : "none"}
        </li>
        <li>
          <span className="font-medium">{pair.bName}:</span> {onlyB.length ? onlyB.join(", ") : "none"}
        </li>
      </ul>
      {both.length > 0 && <p className="text-muted-foreground">Both contain: {both.join(", ")}.</p>}
    </div>
  );
}

function IngredientTable({ pair, a, b }: { pair: VersusPair; a: IngredientFacts; b: IngredientFacts }) {
  const list = (items: string[], none: string) => (items.length ? items.join("; ") : none);
  const rows: { label: string; a: React.ReactNode; b: React.ReactNode }[] = [
    { label: "Used for", a: a.use ?? "—", b: b.use ?? "—" },
    { label: "What it is", a: a.summary ?? "—", b: b.summary ?? "—" },
    { label: "FDA OTC monograph strength", a: list(a.monograph, "None: not a monograph active"), b: list(b.monograph, "None: not a monograph active") },
    { label: "Products in our catalog", a: `${a.products.toLocaleString()} from ${a.brands.toLocaleString()} brands`, b: `${b.products.toLocaleString()} from ${b.brands.toLocaleString()} brands` },
    {
      label: "Contact allergen",
      a: a.allergens.length ? a.allergens.map((x) => x.name).join(", ") : "Not on our contact allergen list",
      b: b.allergens.length ? b.allergens.map((x) => x.name).join(", ") : "Not on our contact allergen list",
    },
    { label: "Fails these free-from checks", a: list(a.failedChecks, "None"), b: list(b.failedChecks, "None") },
    { label: "Regulators", a: list(a.regulatory, "No bans or reviews on our list"), b: list(b.regulatory, "No bans or reviews on our list") },
  ];
  if (a.pregnancy || b.pregnancy) {
    rows.push({ label: "Pregnancy", a: a.pregnancy?.note ?? "—", b: b.pregnancy?.note ?? "—" });
  }
  return (
    <section className="space-y-3">
      {/* Phones: one card per question, both answers stacked. */}
      <dl className="space-y-3 sm:hidden">
        {rows.map((r) => (
          <div key={r.label} className="rounded-xl border bg-card p-3.5 text-sm">
            <dt className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{r.label}</dt>
            <dd className="mt-2 space-y-2">
              <p>
                <span className="font-medium">{pair.aName}:</span> {r.a}
              </p>
              <p>
                <span className="font-medium">{pair.bName}:</span> {r.b}
              </p>
            </dd>
          </div>
        ))}
      </dl>
      <div className="hidden overflow-x-auto rounded-xl border sm:block">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left text-xs uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="w-44 px-3 py-2 font-semibold"> </th>
              <th className="px-3 py-2 font-semibold">
                <Link href={`/ingredient/${encodeURIComponent(pair.a)}`} className="hover:underline">
                  {pair.aName}
                </Link>
              </th>
              <th className="px-3 py-2 font-semibold">
                <Link href={`/ingredient/${encodeURIComponent(pair.b)}`} className="hover:underline">
                  {pair.bName}
                </Link>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.label} className="border-t align-top">
                <th scope="row" className="px-3 py-2.5 text-left font-medium">
                  {r.label}
                </th>
                <td className="px-3 py-2.5 leading-relaxed">{r.a}</td>
                <td className="px-3 py-2.5 leading-relaxed">{r.b}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">
        Every product with either ingredient:{" "}
        <Link href={`/ingredient/${encodeURIComponent(pair.a)}`} className="text-brand hover:underline">
          {a.name}
        </Link>{" "}
        ·{" "}
        <Link href={`/ingredient/${encodeURIComponent(pair.b)}`} className="text-brand hover:underline">
          {b.name}
        </Link>
      </p>
    </section>
  );
}
