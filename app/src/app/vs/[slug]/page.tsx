import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ExternalLink, Scale } from "lucide-react";
import { JsonLd } from "@/components/json-ld";
import { ProductComparison, loadComparable } from "@/components/product-comparison";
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
  const related = VERSUS_PAIRS.filter(
    (p) => p.slug !== pair.slug && p.kind === pair.kind && [p.a, p.b].some((x) => x === pair.a || x === pair.b),
  ).concat(VERSUS_PAIRS.filter((p) => p.slug !== pair.slug && p.decision === pair.decision && p.a !== pair.a && p.b !== pair.b));
  const relatedUnique = [...new Map(related.map((p) => [p.slug, p])).values()].slice(0, 6);

  let body: React.ReactNode;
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
    const pa = live.get(A.product.id);
    const pb = live.get(B.product.id);
    body = (
      <section className="space-y-4">
        <h2 className="text-xl font-semibold">Side by side</h2>
        {pa?.perUnit && pb?.perUnit && (
          <p className="text-sm">
            <span className="font-medium">Price per unit today:</span> {A.product.brandName} {formatPerUnit(pa.perUnit)}; {B.product.brandName}{" "}
            {formatPerUnit(pb.perUnit)}.
          </p>
        )}
        <ProductComparison A={A} B={B} />
      </section>
    );
  } else {
    const fa = ingredientFacts(pair.a);
    const fb = ingredientFacts(pair.b);
    if (!fa || !fb) notFound();
    body = <IngredientTable pair={pair} a={fa} b={fb} />;
  }

  const sources = [...pair.sources, ...labelSources];

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:py-10">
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

      <section className="space-y-2">
        <h2 className="text-xl font-semibold">The same job, with each</h2>
        <p className="max-w-3xl leading-relaxed">{pair.sameJob}</p>
      </section>

      {body}

      <section className="space-y-3 rounded-2xl border bg-card p-5 text-sm sm:p-6">
        <h2 className="text-base font-semibold">How we checked</h2>
        <p className="leading-relaxed text-muted-foreground">
          Prepared by the {SITE_NAME} team. Verdict and sources checked {formatDate(pair.checked)}. The table comes from our live catalog:{" "}
          {pair.kind === "product"
            ? "each product's FDA-listed label, including its full inactive ingredient list."
            : "every product label we hold that lists the ingredient, plus the FDA OTC monograph limits and our contact allergen and regulatory lists."}{" "}
          We haven&rsquo;t tested these products ourselves, and this page hasn&rsquo;t yet been reviewed by a dermatologist. It isn&rsquo;t medical
          advice.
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
      </section>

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
      <h2 className="text-xl font-semibold">Side by side</h2>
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
