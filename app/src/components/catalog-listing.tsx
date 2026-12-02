import { FilterChip } from "@/components/filter-chip";
import { Pagination } from "@/components/pagination";
import { ProductGrid } from "@/components/product-grid";
import { catalogPage, type CatalogFilter } from "@/lib/catalog-index";
import { PRODUCT_TYPES, OTHER_TYPE, type RegulatoryKind } from "@/lib/product-types";

// The grid under a product type or a brand: a Drug / Cosmetic switch, type
// chips on brand pages, then one page of products.
export async function CatalogListing({
  filter,
  page,
  basePath,
  showTypeChips = false,
}: {
  filter: CatalogFilter;
  page: number;
  basePath: string;
  showTypeChips?: boolean;
}) {
  const { rows, total, pageSize, kindCounts, typeCounts } = catalogPage(filter, page);
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const href = (o: { kind?: RegulatoryKind | null; type?: string | null; page?: number }) => {
    const qs = new URLSearchParams();
    const kind = o.kind === undefined ? filter.kind : o.kind;
    const type = o.type === undefined ? (showTypeChips ? filter.type : undefined) : o.type;
    if (type) qs.set("type", type);
    if (kind) qs.set("kind", kind);
    if (o.page && o.page > 1) qs.set("page", String(o.page));
    const q = qs.toString();
    return `${basePath}${q ? `?${q}` : ""}`;
  };
  const types = [...PRODUCT_TYPES, OTHER_TYPE].filter((t) => (typeCounts.get(t.id) ?? 0) > 0 || filter.type === t.id);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <FilterChip href={href({ kind: null, page: 1 })} selected={!filter.kind}>
          All {(kindCounts.drugs + kindCounts.cosmetics).toLocaleString()}
        </FilterChip>
        <FilterChip href={href({ kind: "otc-drug", page: 1 })} selected={filter.kind === "otc-drug"}>
          OTC drugs {kindCounts.drugs.toLocaleString()}
        </FilterChip>
        <FilterChip href={href({ kind: "cosmetic", page: 1 })} selected={filter.kind === "cosmetic"}>
          Cosmetics {kindCounts.cosmetics.toLocaleString()}
        </FilterChip>
      </div>
      {showTypeChips && types.length > 1 && (
        <div className="flex flex-wrap gap-2 text-sm">
          <FilterChip href={href({ type: null, page: 1 })} selected={!filter.type}>
            Every type
          </FilterChip>
          {types.map((t) => (
            <FilterChip key={t.id} href={href({ type: t.id, page: 1 })} selected={filter.type === t.id}>
              {t.label} {(typeCounts.get(t.id) ?? 0).toLocaleString()}
            </FilterChip>
          ))}
        </div>
      )}
      <p className="text-sm text-muted-foreground">
        <span className="font-semibold text-foreground tabular-nums">{total.toLocaleString()}</span> product{total === 1 ? "" : "s"}
      </p>
      <h2 className="sr-only">Products</h2>
      {rows.length > 0 ? (
        <ProductGrid products={rows} columns="sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" />
      ) : (
        <p className="text-sm text-muted-foreground">Nothing here yet with these filters.</p>
      )}
      <Pagination page={page} totalPages={totalPages} hrefFor={(p) => href({ page: p })} />
    </div>
  );
}

export function parseKind(v: string | undefined): RegulatoryKind | undefined {
  return v === "otc-drug" || v === "cosmetic" ? v : undefined;
}

export function parsePage(v: string | undefined): number {
  return Math.max(1, parseInt(v ?? "1", 10) || 1);
}
