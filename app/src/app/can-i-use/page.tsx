import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { JsonLd } from "@/components/json-ld";
import { breadcrumbLd } from "@/lib/seo";
import { siteUrl } from "@/lib/site-url";
import { ANSWER_LABEL, COMBO_PAIRS, comboTitle } from "@/lib/combos";
import { comboPairResolves } from "@/lib/versus-facts";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Can I use these skincare ingredients together?",
  description:
    "Plain answers to common layering questions, like retinol with vitamin C or adapalene with benzoyl peroxide, and how people fit both into a routine.",
  alternates: { canonical: "/can-i-use" },
};

export default function ComboIndexPage() {
  const pairs = COMBO_PAIRS.filter(comboPairResolves);
  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:py-10">
      <JsonLd
        data={breadcrumbLd(siteUrl(), [
          ["Home", "/"],
          ["Can I use it with...?", "/can-i-use"],
        ])}
      />
      <PageHeader
        eyebrow="Pairings"
        title="Can I use these together?"
        description="Common layering questions with a plain answer first, then how people fit both into a routine."
      />
      <ul className="grid gap-3 sm:grid-cols-2">
        {pairs.map((p) => (
          <li key={p.slug}>
            <Link href={`/can-i-use/${p.slug}`} className="block h-full rounded-xl border bg-card p-4 transition-colors hover:bg-muted/50">
              <p className="font-medium">{comboTitle(p)}</p>
              <p className="mt-1 text-sm text-muted-foreground">{ANSWER_LABEL[p.answer]}</p>
            </Link>
          </li>
        ))}
      </ul>
      <p className="text-sm text-muted-foreground">
        Choosing between two instead?{" "}
        <Link href="/vs" className="font-medium text-brand hover:underline">
          See the comparisons
        </Link>
        .
      </p>
    </div>
  );
}
