import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { JsonLd } from "@/components/json-ld";
import { breadcrumbLd } from "@/lib/seo";
import { siteUrl } from "@/lib/site-url";
import { VERSUS_PAIRS, versusTitle, type VersusPair } from "@/lib/versus";
import { versusPairResolves } from "@/lib/versus-facts";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Skincare comparisons: which should you choose?",
  description:
    "Side-by-side comparisons of skincare ingredients and products, like benzoyl peroxide vs salicylic acid Nizoral vs Head & Shoulders, prescription vs over-the-counter and name brand vs store brand. A plain answer first, then the label facts.",
  alternates: { canonical: "/vs" },
};

function Group({ title, pairs }: { title: string; pairs: VersusPair[] }) {
  if (pairs.length === 0) return null;
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold">{title}</h2>
      <ul className="grid gap-3 sm:grid-cols-2">
        {pairs.map((p) => (
          <li key={p.slug}>
            <Link href={`/vs/${p.slug}`} className="block h-full rounded-xl border bg-card p-4 transition-colors hover:bg-muted/50">
              <p className="font-medium">{versusTitle(p)}</p>
              <p className="mt-1 text-sm text-muted-foreground">{p.decision}</p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function VersusIndexPage() {
  const live = VERSUS_PAIRS.filter(versusPairResolves);
  const of = (kind: VersusPair["kind"]) => live.filter((p) => p.kind === kind);
  return (
    <div className="mx-auto max-w-5xl space-y-10 px-4 py-8 sm:py-10">
      <JsonLd
        data={breadcrumbLd(siteUrl(), [
          ["Home", "/"],
          ["Comparisons", "/vs"],
        ])}
      />
      <PageHeader
        eyebrow="Comparisons"
        title="Which should you choose?"
        description="Common skincare choices side by side. Each page starts with a plain answer, then shows the label facts from our catalog and the sources we checked."
      />
      <Group title="Ingredients" pairs={of("ingredient")} />
      <Group title="Products" pairs={of("product")} />
      <Group title="Prescription vs over the counter" pairs={of("rx")} />
      <Group title="Name brand vs store brand" pairs={of("store")} />
      <p className="text-sm text-muted-foreground">
        Wondering whether two ingredients go together?{" "}
        <Link href="/can-i-use" className="font-medium text-brand hover:underline">
          See the pairing answers
        </Link>
        .
      </p>
      <p className="text-sm text-muted-foreground">
        Want to compare two other products?{" "}
        <Link href="/compare" className="font-medium text-brand hover:underline">
          Use the compare tool
        </Link>
        .
      </p>
    </div>
  );
}
