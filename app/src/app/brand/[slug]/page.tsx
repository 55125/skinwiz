import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { JsonLd } from "@/components/json-ld";
import { CatalogListing, parseKind, parsePage } from "@/components/catalog-listing";
import { getBrand } from "@/lib/catalog-index";
import { OTHER_TYPE, PRODUCT_TYPES, type ProductTypeId } from "@/lib/product-types";
import { breadcrumbLd, variantRobots } from "@/lib/seo";
import { siteUrl } from "@/lib/site-url";

export const dynamic = "force-dynamic";

type Params = { slug: string };
type Search = { kind?: string; type?: string; page?: string };

export async function generateMetadata({ params, searchParams }: { params: Promise<Params>; searchParams: Promise<Search> }): Promise<Metadata> {
  const b = getBrand((await params).slug);
  if (!b) return {};
  return {
    title: `${b.name} products: ingredients and allergens`,
    description: `Every ${b.name} product we list (${b.count}), with full ingredient lists, contact allergens and whether each is an OTC drug or a cosmetic.`,
    alternates: { canonical: `/brand/${b.slug}` },
    robots: variantRobots(await searchParams),
  };
}

export default async function BrandPage({ params, searchParams }: { params: Promise<Params>; searchParams: Promise<Search> }) {
  const b = getBrand((await params).slug);
  if (!b) notFound();
  const s = await searchParams;
  const type = [...PRODUCT_TYPES, OTHER_TYPE].some((t) => t.id === s.type) ? (s.type as ProductTypeId) : undefined;
  const mix =
    b.drugs && b.cosmetics
      ? `${b.drugs.toLocaleString()} OTC drug${b.drugs === 1 ? "" : "s"} and ${b.cosmetics.toLocaleString()} cosmetic${b.cosmetics === 1 ? "" : "s"}`
      : b.drugs
        ? "All OTC drugs, each with an FDA Drug Facts label"
        : "All cosmetics, each with its full ingredient list";
  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10">
      <JsonLd data={breadcrumbLd(siteUrl(), [["Home", "/"], ["Brands", "/brands"], [b.name, `/brand/${b.slug}`]])} />
      <PageHeader eyebrow="Brand" title={b.name} description={`${b.count.toLocaleString()} products. ${mix}.`}>
        <p className="text-sm">
          <Link href="/brands" className="font-medium text-brand hover:underline">
            ← All brands A to Z
          </Link>
        </p>
      </PageHeader>
      <CatalogListing filter={{ brand: b.slug, type, kind: parseKind(s.kind) }} page={parsePage(s.page)} basePath={`/brand/${b.slug}`} showTypeChips />
    </div>
  );
}
