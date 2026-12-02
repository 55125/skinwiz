import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { KindBadge } from "@/components/kind-badge";
import { kindCounts, productTypeCounts, topBrands } from "@/lib/catalog-index";
import { PRODUCT_TYPES, type ProductTypeId } from "@/lib/product-types";
import { FEATURES } from "@/lib/feature-flags";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Shop by product type",
  description: "Cleansers, serums, moisturizers, sunscreen, hair care, makeup and more, each with its full ingredient list and a clear OTC drug or cosmetic label.",
  alternates: { canonical: "/products" },
};

const GROUPS: { title: string; ids: ProductTypeId[] }[] = [
  { title: "Face routine", ids: ["cleansers", "toners", "serums", "moisturizers", "sunscreen", "masks", "eye-care", "lip-care"] },
  { title: "Medicated", ids: ["treatments"] },
  { title: "Body, hair and more", ids: ["body-care", "hair-care", "deodorant", "oral-care", "makeup"] },
];

// The Products hub: the catalog by what a product is, rather than by the
// concern it treats. Every cosmetic gets a home here, not only the ones a
// concern page happens to list.
export default function ProductsHubPage() {
  const counts = productTypeCounts();
  const kinds = kindCounts();
  const brands = topBrands(18, "cosmetic");
  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-10">
      <PageHeader
        eyebrow="Products"
        title="Shop by product type"
        description={`${(kinds.drugs + kinds.cosmetics).toLocaleString()} products, each with its full ingredient list, checked against your avoid list.`}
      />

      {GROUPS.map((g) => (
        <section key={g.title} className="space-y-3" aria-labelledby={`g-${g.title}`}>
          <h2 id={`g-${g.title}`} className="text-lg font-semibold">
            {g.title}
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {g.ids.map((id) => {
              const t = PRODUCT_TYPES.find((x) => x.id === id)!;
              const c = counts[id];
              if (!c) return null;
              return (
                <li key={id}>
                  <Link
                    href={`/products/${id}`}
                    className="flex h-full flex-col gap-1 rounded-2xl border bg-card p-4 transition-all hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-lg hover:shadow-brand/5"
                  >
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="font-semibold">{t.label}</span>
                      <span className="text-sm tabular-nums text-muted-foreground">{c.total.toLocaleString()}</span>
                    </span>
                    <span className="text-xs text-muted-foreground">{t.hint}</span>
                    <span className="mt-auto pt-2 text-[11px] text-muted-foreground">
                      {c.drugs > 0 && `${c.drugs.toLocaleString()} OTC drug${c.drugs === 1 ? "" : "s"}`}
                      {c.drugs > 0 && c.cosmetics > 0 && " · "}
                      {c.cosmetics > 0 && `${c.cosmetics.toLocaleString()} cosmetic${c.cosmetics === 1 ? "" : "s"}`}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      <section className="space-y-3" aria-labelledby="brands">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="brands" className="text-lg font-semibold">
            Popular brands
          </h2>
          <Link href="/brands" className="text-sm font-medium text-brand hover:underline">
            All brands A to Z →
          </Link>
        </div>
        <ul className="flex flex-wrap gap-2">
          {brands.map((b) => (
            <li key={b.slug}>
              <Link href={`/brand/${b.slug}`} className="inline-flex items-center gap-1.5 rounded-full border bg-card px-3 py-1.5 text-sm hover:bg-muted">
                {b.name} <span className="text-xs tabular-nums text-muted-foreground">{b.count}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section id="drug-or-cosmetic" className="scroll-mt-24 grid gap-4 rounded-2xl border bg-muted/40 p-5 md:grid-cols-3" aria-labelledby="doc">
        <div className="space-y-1 md:col-span-3">
          <h2 id="doc" className="text-lg font-semibold">
            Drug or cosmetic?
          </h2>
          <p className="text-sm text-muted-foreground">Every product carries one of these labels. Neither is better: they follow different rules.</p>
        </div>
        <div className="space-y-2">
          <KindBadge kind="otc-drug" />
          <p className="text-sm">
            Treats or prevents something (acne, sunburn, dandruff, itch). It has a Drug Facts label, and its active ingredient and strength must meet FDA rules.{" "}
            <span className="text-muted-foreground">{kinds.drugs.toLocaleString()} listed.</span>
          </p>
        </div>
        <div className="space-y-2">
          <KindBadge kind="cosmetic" />
          <p className="text-sm">
            Cleans, moisturizes or changes how skin looks. It lists its ingredients but can&apos;t claim to treat a condition, and isn&apos;t reviewed before sale.{" "}
            <span className="text-muted-foreground">{kinds.cosmetics.toLocaleString()} listed.</span>
          </p>
        </div>
        <div className="space-y-2">
          <KindBadge kind="rx" />
          <p className="text-sm">
            Needs a prescriber. Stronger strengths and medicines with no OTC version.{" "}
            {FEATURES.RX_CATALOG ? (
              <Link href="/rx" className="font-medium text-brand hover:underline">
                What your dermatologist might prescribe →
              </Link>
            ) : (
              <span className="text-muted-foreground">Not sold here.</span>
            )}
          </p>
        </div>
      </section>
    </div>
  );
}
