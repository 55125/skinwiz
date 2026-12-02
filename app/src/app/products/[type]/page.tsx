import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { JsonLd } from "@/components/json-ld";
import { CatalogListing, parseKind, parsePage } from "@/components/catalog-listing";
import { OTHER_TYPE, getProductType, type ProductTypeId } from "@/lib/product-types";
import { breadcrumbLd, variantRobots } from "@/lib/seo";
import { siteUrl } from "@/lib/site-url";

export const dynamic = "force-dynamic";

type Params = { type: string };
type Search = { kind?: string; page?: string };

function typeFor(id: string) {
  return id === OTHER_TYPE.id ? OTHER_TYPE : getProductType(id);
}

export async function generateMetadata({ params, searchParams }: { params: Promise<Params>; searchParams: Promise<Search> }): Promise<Metadata> {
  const t = typeFor((await params).type);
  if (!t) return {};
  return {
    title: `${t.label}: compare ingredients and allergens`,
    description: `${t.label} (${t.hint.toLowerCase()}) with full ingredient lists, contact allergens and drug vs cosmetic labels, so you can check each one against your avoid list.`,
    alternates: { canonical: `/products/${t.id}` },
    robots: variantRobots(await searchParams),
  };
}

export default async function ProductTypePage({ params, searchParams }: { params: Promise<Params>; searchParams: Promise<Search> }) {
  const { type } = await params;
  const t = typeFor(type);
  if (!t) notFound();
  const s = await searchParams;
  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10">
      <JsonLd data={breadcrumbLd(siteUrl(), [["Home", "/"], ["Products", "/products"], [t.label, `/products/${t.id}`]])} />
      <PageHeader eyebrow="Products" title={t.label} description={t.hint}>
        <p className="text-sm">
          <Link href="/products" className="font-medium text-brand hover:underline">
            ← Every product type
          </Link>
        </p>
      </PageHeader>
      <CatalogListing filter={{ type: t.id as ProductTypeId, kind: parseKind(s.kind) }} page={parsePage(s.page)} basePath={`/products/${t.id}`} />
    </div>
  );
}
