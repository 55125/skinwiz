import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowRight, Info, Search, ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { listRxProducts } from "@/lib/rx-catalog";
import { browseMedicines } from "@/lib/rx-browse";
import { RX_GROUPS } from "@/db/rx";
import { canViewRxPage } from "@/lib/clinicians";

// Flag read per request (a static page would bake in the build-time value).
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "What your dermatologist might prescribe",
  description:
    "When over-the-counter skincare isn't enough: the prescription skin medicines a dermatologist might consider, from each FDA label. Reference only, nothing sold.",
  alternates: { canonical: "/rx" },
};

type Search = { q?: string; g?: string; f?: string; p?: string };

// The prescription landing page, open to everyone while FEATURE_RX_CATALOG is
// on (404 otherwise). Tools first, the full list one click behind: it answers
// "what might my dermatologist prescribe?" without reading like a shop. The
// catalog itself is /rx/catalog; old /rx?g=... filter links go there.
export default async function RxLandingPage({ searchParams }: { searchParams: Promise<Search> }) {
  if (!canViewRxPage()) notFound();
  const s = await searchParams;
  const qs = new URLSearchParams(Object.entries(s).filter(([, v]) => typeof v === "string" && v) as [string, string][]).toString();
  if (qs) redirect(`/rx/catalog?${qs}`);

  const meds = browseMedicines(listRxProducts().filter((r) => !r.canonicalId).map((r) => ({ ...r, allergenHits: null })), {});
  const counts = new Map<string, number>();
  const examples = new Map<string, string[]>();
  for (const m of [...meds].sort((a, b) => b.labelers - a.labelers)) {
    const g = m.rxGroup ?? "other";
    counts.set(g, (counts.get(g) ?? 0) + 1);
    // A few names per tile, from the catalog itself (most makers first).
    examples.set(g, [...(examples.get(g) ?? []), m.name]);
  }

  return (
    <div className="mx-auto max-w-5xl space-y-10 px-4 py-10">
      <PageHeader
        eyebrow="Prescriptions"
        title="What your dermatologist might prescribe"
        description="When over-the-counter products haven't worked, these are the prescription medicines a dermatologist might consider. Facts from each FDA label: nothing here is sold or recommended, and whether one suits you is your prescriber's call."
      />

      <section className="grid gap-4 md:grid-cols-2" aria-label="Tools">
        <ToolCard
          href="/reactions"
          icon={<Search className="h-5 w-5" aria-hidden />}
          title="Reaction Detective"
          body="Reacted to a product? List what you used and see which ingredient is the likely suspect, ready to show your dermatologist."
          cta="Find the culprit"
        />
        <ToolCard
          href="/clinic-tools/vehicle-finder"
          icon={<ShieldCheck className="h-5 w-5" aria-hidden />}
          title="Allergy-safe prescription finder"
          body="Allergic to something in a cream's base? See which prescription versions leave it out, maker by maker, from their FDA labels."
          cta="Check a prescription"
        />
      </section>

      <section className="space-y-3" aria-labelledby="by-group">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="by-group" className="text-lg font-semibold">
            Prescription medicines by type
          </h2>
          <Link href="/rx/catalog" className="text-sm font-medium text-brand hover:underline">
            Every prescription medicine ({meds.length}) →
          </Link>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {RX_GROUPS.filter((g) => counts.get(g.id)).map((g) => (
            <li key={g.id}>
              <Link
                href={`/rx/catalog?g=${g.id}`}
                className="flex h-full flex-col gap-1 rounded-2xl border bg-card p-4 transition-all hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-lg hover:shadow-brand/5"
              >
                <span className="flex items-baseline justify-between gap-2">
                  <span className="font-semibold">{g.label}</span>
                  <span className="text-sm tabular-nums text-muted-foreground">{counts.get(g.id)}</span>
                </span>
                <span className="text-xs text-muted-foreground">
                  {examples.get(g.id)!.slice(0, 3).join(", ")}
                  {examples.get(g.id)!.length > 3 && "…"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-2 rounded-2xl border bg-muted/40 p-5" aria-labelledby="otc-first">
        <h2 id="otc-first" className="text-lg font-semibold">
          Trying over the counter first?
        </h2>
        <p className="text-sm text-muted-foreground">
          Many of these have an OTC cousin at a lower strength: adapalene 0.1%, hydrocortisone 1%, ketoconazole 1%, benzoyl peroxide.
        </p>
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {[
            ["/concern/acne", "Acne"],
            ["/concern/dry-skin-eczema", "Dry skin & eczema"],
            ["/concern/itch-relief", "Itch relief"],
            ["/concern/antifungal", "Antifungal"],
            ["/concern/dandruff-seb-derm", "Dandruff"],
          ].map(([href, label]) => (
            <Link key={href} href={href} className="font-medium text-brand hover:underline">
              {label} →
            </Link>
          ))}
        </p>
      </section>

      <p className="flex gap-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <span>
          Reference information from FDA labels, not medical advice. Only a prescriber can decide whether a prescription medicine is right for you. Never start, stop or change one
          without them.
        </span>
      </p>
    </div>
  );
}

function ToolCard({ href, icon, title, body, cta }: { href: string; icon: React.ReactNode; title: string; body: string; cta: string }) {
  return (
    <Link
      href={href}
      className="group flex flex-col gap-3 rounded-2xl border bg-card p-5 transition-all hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-lg hover:shadow-brand/5"
    >
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft text-brand-foreground">{icon}</span>
      <span className="text-lg font-semibold">{title}</span>
      <span className="text-sm text-muted-foreground">{body}</span>
      <span className="mt-auto inline-flex items-center gap-1 text-sm font-medium text-brand">
        {cta} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
      </span>
    </Link>
  );
}
