import type { MetadataRoute } from "next";
import { ne } from "drizzle-orm";
import { db } from "@/db/client";
import { RX_CONCERN_ID } from "@/db/rx";
import { concerns, indexnowUrls } from "@/db/schema";
import { siteUrl } from "@/lib/site-url";
import { canonicalProductIds } from "@/lib/queries";
import { getIndexableIngredientIds } from "@/lib/ingredient-index";
import { getTopRoutines } from "@/lib/routines";
import { FREE_FROM_CHECKS } from "@/db/ingredient-flags";
import { ALLERGEN_GROUPS, CONTACT_ALLERGENS } from "@/db/contact-allergens";
import { getEquivalenceGroups } from "@/lib/otc-index";
import { FEATURES } from "@/lib/feature-flags";
import { ttlCache } from "@/lib/ttl-cache";
import { PRODUCT_TYPES } from "@/lib/product-types";
import { listBrands } from "@/lib/catalog-index";
import { listRxProducts } from "@/lib/rx-catalog";
import { VERSUS_PAIRS } from "@/lib/versus";
import { COMBO_PAIRS } from "@/lib/combos";
import { comboPairResolves, versusPairResolves } from "@/lib/versus-facts";

const STATIC_PAGES = ["/browse", "/products", "/brands", "/ingredients", "/allergens", "/same", "/vs", "/can-i-use", "/guide/hsa-fsa-eligible", "/routines", "/check", "/reactions", "/about", "/connect", "/for-clinicians", "/clinic-tools", "/contact", "/privacy", "/terms", "/accessibility"];

// The sitemap is split by page type (app/sitemap.xml is the index, each part
// is app/sitemaps/sitemap.ts), so Search Console reports indexing per type.
// Parts are built per request from the DB, not at build time: the catalog
// grows independently of deploys (re-running the pipeline + db:seed doesn't
// rebuild the app), and the build container's database may be empty.
export const SITEMAP_PARTS = ["pages", "ingredients", "products", "routines"] as const;
export type SitemapPart = (typeof SITEMAP_PARTS)[number];

// Crawlers fetch these repeatedly, so each part is built at most every 10 minutes.
// <lastmod> is the date lib/indexnow.ts saw the page change; pages with no
// known change since tracking began have none (a guessed date is worse than
// none: search engines stop trusting a site's lastmod values).
export const sitemapPart = ttlCache((part: SitemapPart): MetadataRoute.Sitemap => {
  const dates = lastModifiedByUrl();
  return buildSitemapPart(part).map((e) => {
    const d = dates.get(e.url);
    return d ? { ...e, lastModified: d } : e;
  });
});

/** Known change dates by URL (empty until the IndexNow job has run). */
export function lastModifiedByUrl(): Map<string, Date> {
  const out = new Map<string, Date>();
  try {
    for (const r of db.select({ url: indexnowUrls.url, changedAt: indexnowUrls.changedAt }).from(indexnowUrls).all()) {
      if (r.changedAt) out.set(r.url, new Date(r.changedAt));
    }
  } catch {
    // table not there yet (migration pending): no dates, as before
  }
  return out;
}

/** One sitemap part's URLs, uncached and without dates (also lib/indexnow.ts's list of pages). */
export function buildSitemapPart(part: SitemapPart): MetadataRoute.Sitemap {
  switch (part) {
    case "pages":
      return pagesPart();
    case "ingredients":
      return getIndexableIngredientIds().map((id) => ({
        url: `${siteUrl()}/ingredient/${encodeURIComponent(id)}`,
        changeFrequency: "weekly" as const,
        priority: 0.5,
      }));
    case "products":
      // Duplicate FDA listings (same product, several pack-size codes) are
      // left out: each page's canonical points at the one listed here.
      return canonicalProductIds().map((id) => ({
        url: `${siteUrl()}/product/${encodeURIComponent(id)}`,
        changeFrequency: "weekly" as const,
        priority: 0.6,
      }));
    case "routines":
      // Net-downvoted community routines aren't worth pointing crawlers at.
      return getTopRoutines(5000)
        .filter((r) => r.score >= 0)
        .map((r) => ({ url: `${siteUrl()}/routines/${r.id}`, changeFrequency: "weekly" as const, priority: 0.4 }));
  }
}

function pagesPart(): MetadataRoute.Sitemap {
  // Never the hidden prescription concern; no /clinicians or /h URLs
  // (handouts are private). The /rx pages are listed once FEATURE_RX_CATALOG
  // is on (Michael, 2026-12-02: indexable, not hidden from Google).
  const concernRows = db.select({ id: concerns.id }).from(concerns).where(ne(concerns.id, RX_CONCERN_ID)).all();
  const SITE_URL = siteUrl();

  return [
    { url: SITE_URL, changeFrequency: "weekly", priority: 1 },
    ...STATIC_PAGES.map((path) => ({ url: `${SITE_URL}${path}`, changeFrequency: "weekly" as const, priority: 0.7 })),
    // Gated clinical content: listed only once it's switched on.
    ...(FEATURES.PREGNANCY_MODE ? [{ url: `${SITE_URL}/guide/pregnancy-breastfeeding`, changeFrequency: "monthly" as const, priority: 0.7 }] : []),
    ...PRODUCT_TYPES.map((t) => ({ url: `${SITE_URL}/products/${t.id}`, changeFrequency: "weekly" as const, priority: 0.8 })),
    ...listBrands().map((b) => ({ url: `${SITE_URL}/brand/${b.slug}`, changeFrequency: "weekly" as const, priority: 0.6 })),
    ...(FEATURES.RX_CATALOG
      ? [
          { url: `${SITE_URL}/rx`, changeFrequency: "weekly" as const, priority: 0.7 },
          { url: `${SITE_URL}/rx/catalog`, changeFrequency: "weekly" as const, priority: 0.6 },
          ...listRxProducts()
            .filter((r) => !r.canonicalId)
            .map((r) => ({ url: `${SITE_URL}/rx/${encodeURIComponent(r.id)}`, changeFrequency: "monthly" as const, priority: 0.4 })),
        ]
      : []),
    ...concernRows.map((c) => ({
      url: `${SITE_URL}/concern/${c.id}`,
      changeFrequency: "daily" as const,
      priority: 0.9,
    })),
    ...FREE_FROM_CHECKS.map((c) => ({
      url: `${SITE_URL}/guide/${c.id}`,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    // Only groups with 2+ labelers exist at all (lib/equivalence.ts).
    ...getEquivalenceGroups().map((g) => ({
      url: `${SITE_URL}/same/${g.slug}`,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
    // Hand-picked comparisons (lib/versus.ts); a pair whose product or
    // ingredient left the catalog is noindex, so it's left out here too.
    ...VERSUS_PAIRS.filter(versusPairResolves).map((p) => ({
      url: `${SITE_URL}/vs/${p.slug}`,
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
    ...COMBO_PAIRS.filter(comboPairResolves).map((p) => ({
      url: `${SITE_URL}/can-i-use/${p.slug}`,
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
    ...[...ALLERGEN_GROUPS, ...CONTACT_ALLERGENS].map((a) => ({
      url: `${SITE_URL}/allergens/${a.id}`,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
  ];
}
