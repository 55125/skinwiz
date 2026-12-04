import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Scale } from "lucide-react";
import { JsonLd } from "@/components/json-ld";
import { ProductComparison, loadComparable } from "@/components/product-comparison";
import {
  DetailPanel,
  IngredientCard,
  IngredientTable,
  ProductCard,
  ProductDifferences,
  RxCard,
  StoreCard,
  StoreDifferences,
} from "@/components/versus-cards";
import { breadcrumbLd } from "@/lib/seo";
import { siteUrl } from "@/lib/site-url";
import { SITE_NAME } from "@/lib/brand";
import { VERSUS_PAIRS, getVersusPair, versusTitle, type VersusPair, type VersusSource } from "@/lib/versus";
import { ingredientFacts, parseSide, rxFacts, storeFacts, versusPairResolves } from "@/lib/versus-facts";
import { getLivePrices } from "@/lib/queries";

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

const METHOD: Record<VersusPair["kind"], { hint: string; method: string }> = {
  ingredient: {
    hint: "Strength limits, regulators and what each one is, plus how we checked",
    method:
      "The facts come from every product label we hold that lists each ingredient, plus the FDA OTC monograph limits and our contact allergen and regulatory lists.",
  },
  product: {
    hint: "Full ingredient lists side by side, plus how we checked",
    method: "The facts come from each product's FDA-listed label, including its full inactive ingredient list.",
  },
  rx: {
    hint: "Sources, plus how we checked",
    method:
      "Prescription facts come from the FDA-listed prescription labels in our catalog; over-the-counter facts from every product label we hold. We never advise starting, stopping or changing a prescription.",
  },
  store: {
    hint: "Sources, plus how we checked",
    method:
      "Store versions are the FDA-listed over-the-counter drugs in our catalog with the same active ingredient at the same strength in the same form, sold under a store's own label.",
  },
};

export default async function VersusPage({ params }: { params: Params }) {
  const pair = getVersusPair((await params).slug);
  if (!pair || !versusPairResolves(pair)) notFound();

  const base = siteUrl();
  const path = `/vs/${pair.slug}`;
  const title = versusTitle(pair);
  const related = [
    ...VERSUS_PAIRS.filter((p) => p.slug !== pair.slug && [p.a, p.b].some((x) => x === pair.a || x === pair.b)),
    ...VERSUS_PAIRS.filter((p) => p.slug !== pair.slug && p.kind === pair.kind),
  ].filter(versusPairResolves);
  const relatedUnique = [...new Map(related.map((p) => [p.slug, p])).values()].slice(0, 6);

  // Above the fold: the verdict, then one short card per side and, where it
  // decides things, a plain line on what differs. Everything else sits in
  // one closed panel: on the page for search engines, out of a shopper's way.
  let glance: React.ReactNode;
  let differences: React.ReactNode = null;
  let detail: React.ReactNode = null;
  let labelSources: VersusSource[] = [];
  const dailymed = (name: string, setid: string | null) =>
    setid ? [{ label: `${name} label (DailyMed)`, url: `https://dailymed.nlm.nih.gov/dailymed/lookup.cfm?setid=${setid}` }] : [];

  if (pair.kind === "product") {
    const A = loadComparable(pair.a);
    const B = loadComparable(pair.b);
    if (!A || !B) notFound();
    labelSources = [...dailymed(A.product.brandName, A.product.splSetId), ...dailymed(B.product.brandName, B.product.splSetId)];
    const live = getLivePrices(new Map([A, B].map((x) => [x.product.id, [x.product.id]])));
    glance = (
      <>
        <ProductCard name={pair.aName} x={A} perUnit={live.get(A.product.id)?.perUnit} />
        <ProductCard name={pair.bName} x={B} perUnit={live.get(B.product.id)?.perUnit} />
      </>
    );
    differences = <ProductDifferences aName={pair.aName} bName={pair.bName} A={A} B={B} />;
    detail = <ProductComparison A={A} B={B} hideHeader />;
  } else if (pair.kind === "store") {
    const A = loadComparable(pair.a);
    const f = storeFacts(pair.a, pair.b);
    if (!A || !f) notFound();
    labelSources = dailymed(A.product.brandName, A.product.splSetId);
    glance = (
      <>
        <ProductCard name={pair.aName} x={A} />
        <StoreCard name={pair.bName} f={f} />
      </>
    );
    differences = <StoreDifferences brand={pair.aName} f={f} />;
  } else if (pair.kind === "rx") {
    const card = (side: string, name: string) => {
      const s = parseSide(side);
      if ("rx" in s) {
        const f = rxFacts(s.rx);
        return f ? <RxCard name={name} f={f} /> : null;
      }
      const f = ingredientFacts(s.ing);
      return f ? <IngredientCard name={name} f={f} /> : null;
    };
    glance = (
      <>
        {card(pair.a, pair.aName)}
        {card(pair.b, pair.bName)}
      </>
    );
  } else {
    const fa = ingredientFacts(pair.a);
    const fb = ingredientFacts(pair.b);
    if (!fa || !fb) notFound();
    glance = (
      <>
        <IngredientCard name={pair.aName} f={fa} />
        <IngredientCard name={pair.bName} f={fb} />
      </>
    );
    detail = <IngredientTable aName={pair.aName} bName={pair.bName} a={fa} b={fb} />;
  }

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
        <div className="grid gap-4 sm:grid-cols-2">{glance}</div>
        {differences}
        <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
          <span className="font-medium text-foreground">How you use them:</span> {pair.sameJob}
        </p>
      </section>

      <DetailPanel hint={METHOD[pair.kind].hint} method={METHOD[pair.kind].method} checked={pair.checked} sources={[...pair.sources, ...labelSources]} siteName={SITE_NAME}>
        {detail}
      </DetailPanel>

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
