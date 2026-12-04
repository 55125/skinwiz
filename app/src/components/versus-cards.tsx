import Link from "next/link";
import { AlertTriangle, ArrowRight, Check, ChevronDown, ExternalLink } from "lucide-react";
import type { Loaded } from "@/components/product-comparison";
import { ACTIVE_DEFINITIONS } from "@/db/actives";
import { getAllergen } from "@/db/contact-allergens";
import { formatRange, MONOGRAPH_RANGES } from "@/db/monograph-ranges";
import { formatPct } from "@/db/strength";
import { formatPerUnit } from "@/lib/prices/unit";
import type { VersusSource } from "@/lib/versus";
import type { IngredientFacts, RxFacts, StoreFacts } from "@/lib/versus-facts";

// The building blocks of the /vs and /can-i-use pages: one short card per
// side, a plain list of what differs, and one closed "More detail and
// sources" panel for everything else.

// One line per fact, a check for "good to know", a warning for a flag.
export function Fact({ ok, children }: { ok: boolean; children: React.ReactNode }) {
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

export function IngredientCard({ name, f }: { name: string; f: IngredientFacts }) {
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

export function ProductCard({ name, x, perUnit }: { name: string; x: Loaded; perUnit?: Parameters<typeof formatPerUnit>[0] }) {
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
export function ProductDifferences({ aName, bName, A, B }: { aName: string; bName: string; A: Loaded; B: Loaded }) {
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
          <span className="font-medium">{aName}:</span> {onlyA.length ? onlyA.join(", ") : "none"}
        </li>
        <li>
          <span className="font-medium">{bName}:</span> {onlyB.length ? onlyB.join(", ") : "none"}
        </li>
      </ul>
      {both.length > 0 && <p className="text-muted-foreground">Both contain: {both.join(", ")}.</p>}
    </div>
  );
}

export function IngredientTable({ aName, bName, a, b }: { aName: string; bName: string; a: IngredientFacts; b: IngredientFacts }) {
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
                <span className="font-medium">{aName}:</span> {r.a}
              </p>
              <p>
                <span className="font-medium">{bName}:</span> {r.b}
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
                <Link href={`/ingredient/${encodeURIComponent(a.id)}`} className="hover:underline">
                  {aName}
                </Link>
              </th>
              <th className="px-3 py-2 font-semibold">
                <Link href={`/ingredient/${encodeURIComponent(b.id)}`} className="hover:underline">
                  {bName}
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
        <Link href={`/ingredient/${encodeURIComponent(a.id)}`} className="text-brand hover:underline">
          {a.name}
        </Link>{" "}
        ·{" "}
        <Link href={`/ingredient/${encodeURIComponent(b.id)}`} className="text-brand hover:underline">
          {b.name}
        </Link>
      </p>
    </section>
  );
}


export function RxCard({ name, f }: { name: string; f: RxFacts }) {
  const forms = f.forms.slice(0, 4);
  const potency = f.potency.length ? (f.potency.length === 1 ? `class ${f.potency[0]}` : `classes ${f.potency[0]} to ${f.potency[f.potency.length - 1]}`) : null;
  return (
    <div className="flex flex-col gap-3 rounded-2xl border bg-card p-5">
      <h3 className="text-lg font-semibold">{name}</h3>
      <ul className="space-y-1.5 text-sm">
        <Fact ok={false}>Prescription only in the US</Fact>
        {forms.length > 0 && (
          <Fact ok>
            Comes as: {forms.join(", ")}
            {f.forms.length > forms.length ? ` and ${f.forms.length - forms.length} more` : ""}
          </Fact>
        )}
        {potency && <Fact ok>Steroid strength: {potency} (1 is strongest, 7 mildest)</Fact>}
      </ul>
      <Link href={`/rx/catalog?q=${encodeURIComponent(f.generic)}`} className="mt-auto inline-flex items-center gap-1 pt-1 text-sm font-medium text-brand hover:underline">
        See {f.listings.toLocaleString()} prescription listings
        <ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  );
}

export function StoreCard({ name, f }: { name: string; f: StoreFacts }) {
  const shown = f.stores.slice(0, 6);
  return (
    <div className="flex flex-col gap-3 rounded-2xl border bg-card p-5">
      <h3 className="text-lg font-semibold">{name}</h3>
      <ul className="space-y-1.5 text-sm">
        <Fact ok>Same active ingredient, strength and form</Fact>
        <Fact ok>
          {f.storeCount.toLocaleString()} store versions, from {shown.join(", ")}
          {f.stores.length > shown.length ? " and more" : ""}
        </Fact>
      </ul>
      <Link href={`/same/${f.groupSlug}`} className="mt-auto inline-flex items-center gap-1 pt-1 text-sm font-medium text-brand hover:underline">
        Compare all {f.total.toLocaleString()} versions
        <ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  );
}

// For each contact allergen the name brand lists, how many store versions
// leave it out: the one difference that can matter.
export function StoreDifferences({ brand, f }: { brand: string; f: StoreFacts }) {
  if (f.without.length === 0) {
    return <p className="rounded-xl bg-muted/50 p-4 text-sm">{brand} lists none of the contact allergens we track, so a store version can&rsquo;t do better on that front.</p>;
  }
  return (
    <div className="space-y-2 rounded-xl bg-muted/50 p-4 text-sm">
      <p className="font-medium">Contact allergens in {brand}, and how many store versions leave them out</p>
      <ul className="space-y-1">
        {f.without.map((w) => (
          <li key={w.allergen}>
            {w.allergen}: <span className="font-medium">{w.count} of {w.of}</span> store versions don&rsquo;t list it
          </li>
        ))}
      </ul>
    </div>
  );
}

function formatDate(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
}

export function DetailPanel({
  hint,
  method,
  checked,
  sources,
  siteName,
  children,
}: {
  hint: string;
  method: string;
  checked: string;
  sources: VersusSource[];
  siteName: string;
  children?: React.ReactNode;
}) {
  return (
    <details className="group rounded-2xl border bg-card">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-5 font-medium sm:px-6 [&::-webkit-details-marker]:hidden">
        <span>
          More detail and sources
          <span className="block text-sm font-normal text-muted-foreground">{hint}</span>
        </span>
        <ChevronDown className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-6 border-t p-5 sm:p-6">
        {children}
        <div className="space-y-3 text-sm">
          <h3 className="font-semibold">How we checked</h3>
          <p className="leading-relaxed text-muted-foreground">
            Prepared by the {siteName} team. Checked {formatDate(checked)}. {method} We haven&rsquo;t tested these products ourselves, and this
            page hasn&rsquo;t yet been reviewed by a dermatologist. It isn&rsquo;t medical advice.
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
  );
}
