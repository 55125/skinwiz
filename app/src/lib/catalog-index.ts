import { and, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import { products } from "@/db/schema";
import { LISTED_OTC } from "@/lib/queries";
import { productBrand } from "@/lib/product-brand";
import { brandKey } from "@/lib/product-brand-match";
import { classifyProductType, regulatoryKind, type ProductTypeId, type RegulatoryKind } from "@/lib/product-types";
import { ttlCache } from "@/lib/ttl-cache";

// The Products menu and brand pages: every listed OTC product (never Rx,
// never a merged duplicate) with its type (lib/product-types.ts), brand and
// drug/cosmetic kind, built once per process every 10 minutes. Listing pages
// filter this in memory and then load just one page of rows by id.

type Entry = { id: string; type: ProductTypeId; kind: RegulatoryKind; brandSlug: string | null; hasPhoto: boolean; name: string };
export type BrandSummary = { slug: string; name: string; count: number; drugs: number; cosmetics: number };

// Brand pages need a few products to be worth a page of their own.
export const MIN_BRAND_PRODUCTS = 3;

export function brandSlug(name: string): string {
  const key = brandKey(name);
  return key.length >= 2 ? key : "";
}

const index = ttlCache(() => {
  const rows = db
    .select({
      id: products.id,
      brandName: products.brandName,
      manufacturer: products.manufacturer,
      dataSource: products.dataSource,
      dosageForm: products.dosageForm,
      concernIds: products.concernIds,
      imageUrl: products.imageUrl,
    })
    .from(products)
    .where(LISTED_OTC)
    .all();
  const entries: Entry[] = [];
  const brandNames = new Map<string, Map<string, number>>();
  for (const r of rows) {
    const brand = productBrand(r).brand;
    const slug = brand ? brandSlug(brand) || null : null;
    if (slug && brand) {
      const names = brandNames.get(slug) ?? new Map<string, number>();
      names.set(brand, (names.get(brand) ?? 0) + 1);
      brandNames.set(slug, names);
    }
    entries.push({
      id: r.id,
      type: classifyProductType({ brandName: r.brandName, dosageForm: r.dosageForm, concernIds: r.concernIds }),
      kind: regulatoryKind(r),
      brandSlug: slug,
      hasPhoto: Boolean(r.imageUrl),
      name: r.brandName.toLowerCase(),
    });
  }
  // Photos first, then A to Z: a type page opens on products you can see.
  entries.sort((a, b) => Number(b.hasPhoto) - Number(a.hasPhoto) || a.name.localeCompare(b.name));
  const brands = new Map<string, BrandSummary>();
  for (const e of entries) {
    if (!e.brandSlug) continue;
    const b = brands.get(e.brandSlug) ?? { slug: e.brandSlug, name: "", count: 0, drugs: 0, cosmetics: 0 };
    b.count++;
    if (e.kind === "otc-drug") b.drugs++;
    else b.cosmetics++;
    brands.set(e.brandSlug, b);
  }
  for (const b of brands.values()) {
    // The spelling used most often ("CeraVe", not "CERAVE").
    b.name = [...brandNames.get(b.slug)!.entries()].sort((x, y) => y[1] - x[1])[0][0];
  }
  return { entries, brands };
});

export type TypeCounts = Record<ProductTypeId, { total: number; drugs: number; cosmetics: number }>;

export function productTypeCounts(): TypeCounts {
  const out = {} as TypeCounts;
  for (const e of index().entries) {
    const c = (out[e.type] ??= { total: 0, drugs: 0, cosmetics: 0 });
    c.total++;
    if (e.kind === "otc-drug") c.drugs++;
    else c.cosmetics++;
  }
  return out;
}

export function kindCounts(): { drugs: number; cosmetics: number } {
  let drugs = 0;
  let cosmetics = 0;
  for (const e of index().entries) {
    if (e.kind === "otc-drug") drugs++;
    else cosmetics++;
  }
  return { drugs, cosmetics };
}

// A labeler's legal name ("L'OREAL NORGE AS", "Acme Labs Inc") is a
// company, not a brand shoppers know: no brand page for those.
const COMPANY = /\b(inc|llc|ltd|co|corp|corporation|company|gmbh|s\.?a|a\.?s|ag|plc|limited|norge|labs?|laboratories|pharma(ceuticals?)?)\b\.?$/i;

export function listBrands(): BrandSummary[] {
  return [...index().brands.values()].filter((b) => b.count >= MIN_BRAND_PRODUCTS && !COMPANY.test(b.name)).sort((a, b) => a.name.localeCompare(b.name));
}

export function getBrand(slug: string): BrandSummary | undefined {
  const b = index().brands.get(slug);
  return b && b.count >= MIN_BRAND_PRODUCTS && !COMPANY.test(b.name) ? b : undefined;
}

export function topBrands(limit: number, kind?: RegulatoryKind): BrandSummary[] {
  return listBrands()
    .map((b) => ({ b, n: kind === "cosmetic" ? b.cosmetics : kind === "otc-drug" ? b.drugs : b.count }))
    .sort((x, y) => y.n - x.n)
    .slice(0, limit)
    .map((x) => x.b);
}

export const PAGE_SIZE = 24;

export type CatalogFilter = { type?: ProductTypeId; kind?: RegulatoryKind; brand?: string };

export function catalogPage(filter: CatalogFilter, page: number) {
  const matching = index().entries.filter(
    (e) => (!filter.type || e.type === filter.type) && (!filter.kind || e.kind === filter.kind) && (!filter.brand || e.brandSlug === filter.brand),
  );
  const ids = matching.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((e) => e.id);
  const order = new Map(ids.map((id, i) => [id, i]));
  const rows =
    ids.length === 0
      ? []
      : db
          .select()
          .from(products)
          .where(and(inArray(products.id, ids), LISTED_OTC))
          .all()
          .sort((a, b) => order.get(a.id)! - order.get(b.id)!);
  // Counts for the filter chips on the same page.
  const scope = index().entries.filter((e) => (!filter.type || e.type === filter.type) && (!filter.brand || e.brandSlug === filter.brand));
  const typeCounts = new Map<ProductTypeId, number>();
  for (const e of scope) if (!filter.kind || e.kind === filter.kind) typeCounts.set(e.type, (typeCounts.get(e.type) ?? 0) + 1);
  return {
    rows,
    total: matching.length,
    pageSize: PAGE_SIZE,
    kindCounts: { drugs: scope.filter((e) => e.kind === "otc-drug").length, cosmetics: scope.filter((e) => e.kind === "cosmetic").length },
    typeCounts,
  };
}
