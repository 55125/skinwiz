import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Layers } from "lucide-react";
import { JsonLd } from "@/components/json-ld";
import { DetailPanel, IngredientCard } from "@/components/versus-cards";
import { breadcrumbLd } from "@/lib/seo";
import { siteUrl } from "@/lib/site-url";
import { SITE_NAME } from "@/lib/brand";
import { ANSWER_LABEL, COMBO_PAIRS, comboTitle, getComboPair, type ComboPair } from "@/lib/combos";
import { comboPairResolves, ingredientFacts, productsWithBoth } from "@/lib/versus-facts";
import { versusPairsFor, versusTitle } from "@/lib/versus";

// Built from the live catalog on each request, like /vs.
export const dynamic = "force-dynamic";

type Params = Promise<{ slug: string }>;

function answerLine(p: ComboPair): string {
  return `${ANSWER_LABEL[p.answer]}. ${p.why}`;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const pair = getComboPair((await params).slug);
  if (!pair) return {};
  return {
    title: comboTitle(pair),
    description: answerLine(pair).slice(0, 300),
    alternates: { canonical: `/can-i-use/${pair.slug}` },
    robots: comboPairResolves(pair) ? undefined : { index: false, follow: true },
  };
}

const ANSWER_STYLE: Record<ComboPair["answer"], string> = {
  yes: "bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-100",
  separate: "bg-sky-100 text-sky-900 dark:bg-sky-900/40 dark:text-sky-100",
  careful: "bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-100",
};

export default async function ComboPage({ params }: { params: Params }) {
  const pair = getComboPair((await params).slug);
  if (!pair || !comboPairResolves(pair)) notFound();
  const fa = ingredientFacts(pair.a);
  const fb = ingredientFacts(pair.b);
  if (!fa || !fb) notFound();

  const base = siteUrl();
  const path = `/can-i-use/${pair.slug}`;
  const title = comboTitle(pair);
  const both = productsWithBoth(pair.a, pair.b);

  const related = COMBO_PAIRS.filter((p) => p.slug !== pair.slug && [p.a, p.b].some((x) => x === pair.a || x === pair.b)).filter(comboPairResolves).slice(0, 6);
  const versus = [...versusPairsFor("ingredient", pair.a), ...versusPairsFor("ingredient", pair.b)];
  const versusUnique = [...new Map(versus.map((p) => [p.slug, p])).values()].slice(0, 4);

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-8 sm:py-10">
      <JsonLd
        data={breadcrumbLd(base, [
          ["Home", "/"],
          ["Can I use it with...?", "/can-i-use"],
          [title, path],
        ])}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: [
            {
              "@type": "Question",
              name: title,
              acceptedAnswer: { "@type": "Answer", text: `${answerLine(pair)} ${pair.how.join(" ")}` },
            },
          ],
        }}
      />
      <Link href="/can-i-use" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="h-4 w-4" />
        All pairings
      </Link>

      <header className="space-y-2">
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand">
          <Layers className="h-3.5 w-3.5" />
          Using them together
        </p>
        <h1 className="text-3xl font-semibold [overflow-wrap:anywhere] sm:text-4xl">{title}</h1>
      </header>

      <section aria-labelledby="answer" className="space-y-3 rounded-2xl border-2 border-brand/40 bg-brand-soft/30 p-5 sm:p-6">
        <h2 id="answer" className="sr-only">
          The answer
        </h2>
        <p>
          <span className={`inline-block rounded-full px-3 py-1 text-sm font-semibold ${ANSWER_STYLE[pair.answer]}`}>{ANSWER_LABEL[pair.answer]}</span>
        </p>
        <p className="leading-relaxed">{pair.why}</p>
        <h3 className="pt-1 font-semibold">How people fit both in</h3>
        <ul className="list-disc space-y-1.5 pl-5 leading-relaxed">
          {pair.how.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
        <p className="text-sm text-muted-foreground">
          Stop either one and ask a doctor or pharmacist if your skin burns, peels badly or swells.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">The two ingredients</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <IngredientCard name={pair.aName} f={fa} />
          <IngredientCard name={pair.bName} f={fb} />
        </div>
        {both > 0 && (
          <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
            <span className="font-medium text-foreground">Already combined:</span> {both.toLocaleString()} product
            {both === 1 ? "" : "s"} in our catalog list both on the label. That shows the pairing is common, not that it suits every skin.
          </p>
        )}
      </section>

      <DetailPanel
        hint="How we checked, plus sources"
        method="The answer reflects common routine advice and the sources below. The ingredient facts and the count of products with both come from the product labels in our catalog."
        checked={pair.checked}
        sources={pair.sources}
        siteName={SITE_NAME}
      />

      {(related.length > 0 || versusUnique.length > 0) && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Related questions</h2>
          <ul className="flex flex-wrap gap-2 text-sm">
            {related.map((p) => (
              <li key={p.slug}>
                <Link href={`/can-i-use/${p.slug}`} className="inline-block rounded-full border px-3 py-1 hover:bg-muted">
                  {comboTitle(p)}
                </Link>
              </li>
            ))}
            {versusUnique.map((p) => (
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
