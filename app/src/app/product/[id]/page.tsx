import Link from "next/link";
import { VersusLinks } from "@/components/versus-links";
import type { Metadata } from "next";
import { notFound, permanentRedirect, redirect } from "next/navigation";
import { renamedProductId } from "@/db/product-id-renames";
import { AlertTriangle, ChevronLeft, ExternalLink, Info, Music2, XCircle, Camera } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { DualScoreBadges } from "@/components/score-badge";
import { RedFlagBanner } from "@/components/red-flag-banner";
import {
  getProduct,
  getRxProduct,
  getCanonicalProductId,
  getEvidenceNotesForActives,
  getAffiliateLinksForProduct,
  getManualLinksForProduct,
  getLivePrices,
  getVideoLinksForProduct,
  getEwgScoreForProduct,
  getConcern,
  getIngredientsForProduct,
  getMergedDuplicates,
  getRetailBarcodes,
  bestProductImage,
  productImages,
} from "@/lib/queries";
import { DERM_PANEL_LAUNCHED, getScoresForProducts } from "@/lib/scoring";
import { getVideoSearchLinks } from "@/lib/video-links";
import { dataSourceBadge } from "@/lib/data-source";
import { KindBadge } from "@/components/kind-badge";
import { brandSlug, getBrand } from "@/lib/catalog-index";
import { rxLinkForActives } from "@/lib/rx-crosslinks";
import { classifyProductType, DRY_SKIN_TYPES, getProductType, regulatoryKind } from "@/lib/product-types";
import { offTopicReason } from "@/lib/listing-rules";
import { checkShownFor, FREE_FROM_CHECKS, ingredientFailsCheck, shownFreeFromFlags } from "@/db/ingredient-flags";
import { findSafeSwaps, findSimilarProductsCached } from "@/lib/similar";
import { findDupesCached } from "@/lib/dupes";
import { DupeEmpty, DupeExplainer, DupeRows } from "@/components/dupe-list";
import { ewgHazardBadge } from "@/lib/ewg";
import { readSessionId } from "@/lib/session";
import { getSessionOutcome } from "@/lib/outcomes";
import { readAvoidIds, avoidConflicts, avoidVerdict, avoidedIngredientName } from "@/lib/avoid";
import { avoidConflictNames } from "@/lib/avoid-shared";
import { FullIngredientList, WhatsInIt } from "@/components/whats-in-it";
import { activeName, describeStrengths, labelAmounts, labelQuantityCount } from "@/lib/strength-display";
import { activeUse } from "@/db/active-uses";
import { formatPct } from "@/db/strength";
import { monographStatus, formatRangeWithUse } from "@/db/monograph-ranges";
import { brandDirectStatus } from "@/db/labeled-actives";
import { OutcomeForm } from "@/components/outcome-form";
import { ProductGrid } from "@/components/product-grid";
import { IngredientList } from "@/components/ingredient-list";
import { IngredientLink } from "@/components/ingredient-link";
import { ActiveNotes } from "@/components/active-notes";
import { ShelfButton } from "@/components/shelf-button";
import { getShelfEntry } from "@/lib/shelf";
import { RegimenButton } from "@/components/regimen-button";
import { primaryOwnRegimenId } from "@/lib/regimens";
import { HowToUse } from "@/components/how-to-use";
import { getLabelSections, getRegimenSlot, guidanceForActives, guidanceForStep, stepTypeOf, suggestSlot } from "@/lib/regimen";
import { MatchBadge } from "@/components/match-badge";
import { avoidLabelsFor, getIngredientNames, hasProfile, matchProduct, readProfile } from "@/lib/profile";
import { displayManufacturer } from "@/lib/format";
import { productBrand } from "@/lib/product-brand";
import { productTitle, breadcrumbLd, productDescription, productLd, type DescribedProduct } from "@/lib/seo";
import { brandSiteBarcode, validGtin } from "@/lib/product-codes";
import { JsonLd } from "@/components/json-ld";
import { siteUrl } from "@/lib/site-url";
import { SITE_NAME } from "@/lib/brand";
import { getEquivalenceGroupForProduct, isHsaEligible } from "@/lib/otc-index";
import { HSA_GUIDE_PATH, HSA_STORE_AFFILIATE, isSunscreen } from "@/lib/hsa";
import { HsaBadge } from "@/components/hsa-badge";
import { retailerSearchLinks } from "@/lib/retailer-search";
import { EquivalenceExplainer, EquivalenceRows } from "@/components/equivalence-list";
import { FEATURES } from "@/lib/feature-flags";
import { productPregnancyFindings } from "@/lib/pregnancy";
import { PregnancyNotice, pregnancyAvoidTitle } from "@/components/pregnancy-notice";
import {
  DAILYMED_IMAGE_CAPTION,
  isKrogerImageUrl,
  isOpenBeautyFactsImageUrl,
  isDailymedImageUrl,
  KROGER_IMAGE_CAPTION,
  productImageAlt,
  thumbnailUrl,
} from "@/lib/image-urls";
import { recallsForProduct } from "@/lib/recalls";
import { RecallBanner } from "@/components/recall-banner";
import { DiscontinuedBanner } from "@/components/discontinued-banner";
import { availabilityOf } from "@/lib/availability";
import { regulatoryStatusFor } from "@/db/regulatory-status";
import { BannedIngredientsBox } from "@/components/regulatory-note";
import { canViewRxPage } from "@/lib/clinicians";
import { isAmazonLink, manualLinkHref, manualLinkLabel } from "@/lib/manual-links";
import { headers } from "next/headers";
import { gpcEnabled } from "@/lib/gpc";
import { livePricesEnabled } from "@/lib/prices/config";
import { getDisplayQuotes, getKrogerImages, recordProductView } from "@/lib/prices/store";
import { outboundLink } from "@/lib/prices/redirect";
import { formatPerUnit, sortByUnitPrice, storeBrandSavings, type LivePrice } from "@/lib/prices/unit";
import { PriceList, StoreBrandSavingsNote } from "@/components/price-list";
import { QuickBuyRow } from "@/components/quick-buy-row";
import { quickBuyLinks } from "@/lib/quick-buy";
import { ShareButton } from "@/components/share-button";

// Crawlers and tools don't count as a "recently viewed" signal for price refreshes.
const BOT_UA = /bot|crawl|spider|slurp|preview|fetch|curl|wget|python|headless|monitor/i;

// The product page's notes stay one line each; the method behind them
// (sources, matching, what a check can't see) is on the About page.
function HowWeCheck() {
  return (
    <Link href="/about#how-we-check" className="font-medium text-brand hover:underline">
      How we check
    </Link>
  );
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const product = getProduct(decodeURIComponent(id));
  if (!product) return {};
  const description = productDescription(describeForSearch(product), SITE_NAME);
  const title = productTitle(product, describeStrengths, displayManufacturer);
  const canonical = `/product/${encodeURIComponent(getCanonicalProductId(product))}`;
  // The product's own photo in link previews, instead of the site-wide card.
  const image = bestProductImage(product, getMergedDuplicates(product.id));
  return {
    title,
    description,
    alternates: { canonical },
    ...(image
      ? {
          openGraph: { type: "website", siteName: SITE_NAME, locale: "en_US", title, description, url: canonical, images: [{ url: image, alt: productImageAlt({ brandName: product.brandName, imageUrl: image }) }] },
          twitter: { card: "summary", images: [image] },
        }
      : {}),
  };
}

// What the search snippet and the Product structured data say about it.
function describeForSearch(product: NonNullable<ReturnType<typeof getProduct>>): DescribedProduct {
  const passed = new Set(shownFreeFromFlags(product.freeFromFlags ?? [], product.concernId));
  return {
    name: product.brandName,
    brand: productBrand(product).brand,
    isDrugLabel: product.dataSource === "openfda" || product.dataSource === "dailymed",
    activeIngredientText: product.activeIngredientText,
    activeNames: (product.activeIds as string[]).map((id) => activeName(id)),
    concernName: getConcern(product.concernId)?.name ?? null,
    freeFrom: FREE_FROM_CHECKS.filter((c) => passed.has(c.id)).map((c) => c.label),
  };
}

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const product = getProduct(decodeURIComponent(id));
  if (!product) {
    // An old id (db/product-id-renames.ts) moves to the product's address now.
    const renamed = renamedProductId(decodeURIComponent(id));
    if (renamed) permanentRedirect(`/product/${encodeURIComponent(renamed)}`);
    // Prescription rows have no consumer product page: they go to the Rx
    // reference page while prescription pages are on, else a 404.
    if (getRxProduct(decodeURIComponent(id)) && canViewRxPage()) redirect(`/rx/${encodeURIComponent(decodeURIComponent(id))}`);
    notFound();
  }
  // A merged duplicate listing (lib/canonical.ts) is the same product as its
  // canonical: one URL per product, permanently.
  if (product.canonicalId) permanentRedirect(`/product/${encodeURIComponent(product.canonicalId)}`);

  // Its other listings: their barcodes/NDCs as aliases, and the best photo.
  const duplicates = getMergedDuplicates(product.id);
  const { photo: imageUrl, label: labelImageUrl } = productImages(product, duplicates, getKrogerImages([product.id]).get(product.id) ?? null);
  const aliasCodes = [...duplicates.map((d) => d.id), ...getRetailBarcodes([product.id, ...duplicates.map((d) => d.id)])]
    .filter((c, i, all) => c !== product.id && !c.startsWith("http") && all.indexOf(c) === i);

  const concern = getConcern(product.concernId);
  // A cosmetic that lists no active we track (a plain lip balm, an
  // aluminum-free deodorant) says so plainly. Those read from a brand page
  // file under Dry Skin & Eczema by default; when that doesn't fit what the
  // product is (a deodorant, a cleanser), its kind of product leads instead,
  // and there's no "did it help your dry skin" prompt.
  const noTrackedActive = !product.isRx && regulatoryKind(product) === "cosmetic" && (product.activeIds as string[]).length === 0;
  const noActiveType = noTrackedActive
    ? getProductType(classifyProductType({ brandName: product.brandName, dosageForm: product.dosageForm, concernIds: [] }))
    : undefined;
  const concernFits = !noTrackedActive || product.concernId !== "dry-skin-eczema" || DRY_SKIN_TYPES.has(noActiveType?.id ?? "");
  // Other concern pages it's listed on (an SPF moisturizer: sun protection and dry skin).
  // Not one whose listing leaves it out (lib/listing-rules.ts): a fungal nail
  // patch with a glycerin active isn't "also in Dry skin & eczema".
  const alsoIn = (product.concernIds as string[])
    .filter((id) => id !== product.concernId && !offTopicReason({ ...product, concernId: id, activeIds: product.activeIds as string[] }))
    .flatMap((id) => getConcern(id) ?? []);
  const evidenceNotes = getEvidenceNotesForActives(product.activeIds as string[], product.concernId);
  const affiliateLinks = getAffiliateLinksForProduct(product.id);
  const manualLinks = getManualLinksForProduct(product.id);
  const videoLinks = getVideoLinksForProduct(product.id);
  const videoSearchLinks = getVideoSearchLinks(product.brandName);
  const { derm: dermScore, audience: audienceScore } = getScoresForProducts([
    { productId: product.id, concernId: product.concernId },
  ]).get(product.id)!;
  const sourceBadge = dataSourceBadge(product.dataSource);
  const ewgScore = getEwgScoreForProduct(product.id);
  const avoidIds = await readAvoidIds();
  const avoid = avoidVerdict(product, avoidIds);
  const profile = await readProfile();
  const shelfSession = await readSessionId();
  const shelfEntry = shelfSession ? getShelfEntry(shelfSession, product.id) : undefined;
  const sessionId = await readSessionId();
  const regimenSlot = sessionId ? getRegimenSlot(primaryOwnRegimenId(sessionId, false), product.id) : null;
  const slotSuggestion = suggestSlot(product);
  const labelSection = getLabelSections(product.splSetId);
  const activeGuidance = guidanceForActives(product.activeIds ?? []);
  const formulationGuidance = guidanceForStep(stepTypeOf(product));
  const myOutcome = sessionId ? getSessionOutcome(product.id, product.concernId, sessionId) : null;
  // Curated "same active, same strength" group when the product is in one
  // (lib/equivalence.ts rules). Products outside a group (sunscreens,
  // antiperspirants) rely on the Dupes section, which already covers the same
  // actives at the same strengths, ranked by how close the formulas are.
  const equivalenceGroup = getEquivalenceGroupForProduct(product.id);
  // On a name brand's page the store brands are the news, so they lead; on a
  // store brand's page, the name brands do.
  const isStoreBrandPage = !!equivalenceGroup?.members.find((m) => m.ids.includes(product.id))?.storeBrand;
  const groupOthers = equivalenceGroup
    ? equivalenceGroup.members
        .filter((m) => !m.ids.includes(product.id))
        .sort((a, b) => Number(!!a.storeBrand === isStoreBrandPage) - Number(!!b.storeBrand === isStoreBrandPage))
    : [];
  // Live prices for the group (empty until a price source is configured, so
  // the rows, their order and the page stay as they were).
  const groupLive = equivalenceGroup ? getLivePrices(new Map(equivalenceGroup.members.map((m) => [m.id, m.ids]))) : new Map<string, LivePrice>();
  const groupPrices = new Map([...groupLive].map(([mid, p]) => [mid, { price: p.price, perUnit: formatPerUnit(p.perUnit) }]));
  const groupSavings = equivalenceGroup ? storeBrandSavings(equivalenceGroup.members, groupLive) : null;
  const groupRows = sortByUnitPrice(groupOthers, groupLive);
  const quotes = getDisplayQuotes(product.id);
  const gpc = await gpcEnabled();
  const retailerSearches = retailerSearchLinks(
    product.brandName,
    // Only these sources carry the brand in `manufacturer`; FDA rows carry the labeler.
    product.dataSource === "brand_direct" || product.dataSource === "open_beauty_facts" || product.dataSource === "third_party"
      ? product.manufacturer
      : null,
    process.env,
    gpc,
    product.packageDescription,
  );
  const brandLine = productBrand(product);
  const brandPage = brandLine.brand ? getBrand(brandSlug(brandLine.brand)) : undefined;
  const rxLink = FEATURES.RX_CATALOG ? rxLinkForActives(product.activeIds) : null;
  const brandLink = product.sourceUrl ? outboundLink(product.sourceUrl, { placement: "product", rel: "noopener noreferrer", gpc }) : null;
  const quickBuy = quickBuyLinks({
    quotes,
    manualLinks,
    affiliateLinks,
    brandLink,
    brandName: product.manufacturer ? displayManufacturer(product.manufacturer) : null,
    retailerSearches,
  });
  if (livePricesEnabled() && !BOT_UA.test((await headers()).get("user-agent") ?? "")) recordProductView(product.id);
  const hsaEligible = isHsaEligible(product.id);
  const needsSwap = avoid?.status === "conflicts" || avoid?.status === "possible";
  const ingredientRows = getIngredientsForProduct(product.id);
  const isDrugLabel = product.dataSource === "openfda" || product.dataSource === "dailymed";
  const labelActives = ingredientRows.filter((r) => r.position <= 0);
  const listedIngredients = ingredientRows.filter((r) => r.position > 0);
  // With an avoid list, only formulas whose full ingredient list is clear of
  // it, as on /check; otherwise a patch-tested patient is pointed at more of
  // what they react to.
  const similar = isDrugLabel
    ? []
    : avoidIds.length > 0
      ? findSimilarProductsCached(listedIngredients.map((r) => r.ingredientId), { excludeId: product.id, limit: 40 })
          .filter((s) => {
            const c = avoidConflicts(s.product, avoidIds);
            return !!c && c.conflicts.length === 0 && c.possible.length === 0;
          })
          .slice(0, 4)
      : findSimilarProductsCached(listedIngredients.map((r) => r.ingredientId), { excludeId: product.id, limit: 4 });
  // Same actives, same form, closest inactives (lib/dupes.ts).
  const dupes = findDupesCached(product.id, 4);
  const safeSwaps = needsSwap
    ? findSafeSwaps(product, ingredientRows.filter((r) => r.position > 0).map((r) => r.ingredientId), avoidIds)
    : [];
  const match = matchProduct(
    product,
    ingredientRows.map((r) => ({ id: r.ingredientId, position: r.position, isActive: r.isActive })),
    profile,
    avoidLabelsFor(avoidIds),
  );
  const showPregnancy = FEATURES.PREGNANCY_MODE && (profile.pregnant || profile.breastfeeding);
  const pregnancyFound = showPregnancy ? productPregnancyFindings(product, ingredientRows) : [];
  const pregnancyTitle = showPregnancy ? pregnancyAvoidTitle(pregnancyFound, profile.pregnant, profile.breastfeeding) : null;
  const avoidNames = avoid?.status === "conflicts" ? avoidConflictNames(avoid.conflicts, product.allergenHits, avoidedIngredientName) : [];
  // Ingredients a regulator has banned (db/regulatory-status.ts).
  const stepType = stepTypeOf(product);
  const regulatory = regulatoryStatusFor(
    ingredientRows.map((r) => r.ingredientId),
    { rinseOff: stepType === "cleanser" || stepType === "scalp" || stepType === "oral", activeIngredientIds: labelActives.map((r) => r.ingredientId) },
  );
  const regulatoryNames = getIngredientNames(regulatory.flatMap((s) => s.ingredientIds));
  const shownFlags = shownFreeFromFlags(product.freeFromFlags ?? [], product.concernId);
  const flaggedSkin = product.freeFromFlags
    ? FREE_FROM_CHECKS.filter((c) => c.category === "skin" && checkShownFor(c.id, product.concernId) && !product.freeFromFlags!.includes(c.id)).map((c) => ({
        check: c,
        hits: listedIngredients.filter((r) => ingredientFailsCheck(c, r.rawName)),
      }))
    : [];
  const strengthRows = product.strengths
    ? product.activeIds
        .filter((id) => product.strengths && id in product.strengths)
        .map((id) => ({ id, pct: product.strengths![id], monograph: monographStatus(id, product.strengths![id], product) }))
    : [];

  // Label actives the strength rows don't cover, and whether the label's own
  // line still says something the rows don't (more amounts than rows, or a
  // kit's per-part lines).
  const strengthAmounts = isDrugLabel ? labelAmounts(product.activeIngredientText) : {};
  const uncoveredActives = isDrugLabel && strengthRows.length > 0 ? labelActives.filter((r) => !strengthRows.some((s) => s.id === r.ingredientId)) : [];
  const showLabelLine =
    isDrugLabel &&
    strengthRows.length > 0 &&
    (uncoveredActives.length > 0 || (product.activeIngredientText ?? "").includes("|") || labelQuantityCount(product.activeIngredientText) !== strengthRows.length);

  const brandStatus = product.dataSource === "brand_direct" ? brandDirectStatus(product) : null;
  const fullList = {
    items: isDrugLabel ? listedIngredients : ingredientRows,
    title: isDrugLabel
      ? "Inactive ingredients (from FDA label)"
      : `${ingredientRows.length > 0 ? `All ${ingredientRows.length} ingredients` : "Ingredients"} (${
          product.dataSource === "brand_direct" ? "from manufacturer" : product.dataSource === "third_party" ? "third-party listing" : "community-sourced"
        })`,
    fallbackText: isDrugLabel ? null : product.activeIngredientText,
    hint: isDrugLabel
      ? undefined
      : noTrackedActive
        ? "No active ingredient: it's a cosmetic, listed for its full ingredient list. Tap an ingredient for what it is and where else it's used."
        : "Tap an ingredient for what it is and where else it's used. Bold ones are actives we track.",
  };
  const hasFullList = fullList.items.length > 0 || !!fullList.fallbackText;
  const otherNotes = evidenceNotes.filter((n) => !strengthRows.some((r) => r.id === n.activeId));

  // Only with fresh prices (lib/seo.ts productLd says why).
  const productLdData = productLd({
    url: `${siteUrl()}/product/${encodeURIComponent(product.id)}`,
    name: productTitle(product, describeStrengths, displayManufacturer),
    brand: productBrand(product).brand,
    description: productDescription(describeForSearch(product), SITE_NAME),
    image: imageUrl ? (imageUrl.startsWith("/") ? `${siteUrl()}${imageUrl}` : imageUrl) : null,
    gtin: validGtin(product.id) ? product.id : brandSiteBarcode(product.id),
    prices: quotes.map((q) => q.price),
  });

  return (
    <div className="mx-auto max-w-5xl space-y-10 px-4 py-8 sm:py-10">
      {productLdData && <JsonLd data={productLdData} />}
      <JsonLd
        data={breadcrumbLd(siteUrl(), [
          ["Home", "/"],
          ...(!concernFits && noActiveType
            ? [[noActiveType.label, `/products/${noActiveType.id}`] as [string, string]]
            : concern
              ? [[concern.name, `/concern/${concern.id}`] as [string, string]]
              : []),
          [product.brandName, `/product/${encodeURIComponent(product.id)}`],
        ])}
      />
      {!concernFits && noActiveType ? (
        <Link href={`/products/${noActiveType.id}`} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ChevronLeft className="h-4 w-4" />
          {noActiveType.label}
        </Link>
      ) : concern && (
        <Link
          href={`/concern/${concern.id}`}
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ChevronLeft className="h-4 w-4" />
          {concern.name}
        </Link>
      )}
      {concern && concernFits && alsoIn.length > 0 && (
        <span className="ml-3 text-sm text-muted-foreground">
          Also in{" "}
          {alsoIn.map((c, i) => (
            <span key={c.id}>
              {i > 0 && ", "}
              <Link href={`/concern/${c.id}`} className="underline decoration-border underline-offset-4 hover:text-foreground">
                {c.name}
              </Link>
            </span>
          ))}
        </span>
      )}

      <div className={imageUrl ? "grid gap-8 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:items-start" : ""}>
        {imageUrl && (
          <div className="space-y-6">
          {/* Sticky only when nothing sits under it: a long ingredient list
              below would scroll under a sticky photo. */}
          <figure className={hasFullList ? "space-y-2" : "space-y-2 md:sticky md:top-24"}>
            <div className="flex aspect-[4/3] items-center justify-center overflow-hidden rounded-3xl border bg-white dark:bg-gradient-to-br dark:from-muted dark:to-secondary md:aspect-square">
              {/* eslint-disable-next-line @next/next/no-img-element -- mix of self-hosted (brand-direct, pre-rendered DailyMed WebP) and external OBF-hosted photos; not worth a next/image remotePatterns allowlist for the OBF case alone */}
              <img
                src={imageUrl}
                alt={productImageAlt({ brandName: product.brandName, imageUrl })}
                width={800}
                height={800}
                className="h-full w-full object-contain p-8"
                decoding="async"
              />
            </div>
            {isDailymedImageUrl(imageUrl) && (
              <figcaption className="text-center text-xs text-muted-foreground">{DAILYMED_IMAGE_CAPTION}</figcaption>
            )}
            {isKrogerImageUrl(imageUrl) && (
              <figcaption className="text-center text-xs text-muted-foreground">{KROGER_IMAGE_CAPTION}</figcaption>
            )}
            {isOpenBeautyFactsImageUrl(imageUrl) && (
              <figcaption className="text-center text-xs text-muted-foreground">
                Photo: Open Beauty Facts contributors,{" "}
                <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                  CC BY-SA 3.0
                </a>
              </figcaption>
            )}
            {/* The retail photo leads; the FDA label artwork, when there is one, comes second. */}
            {labelImageUrl && (
              <a
                href={labelImageUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mx-auto flex w-fit items-center gap-3 rounded-xl border bg-card p-2 pr-3 text-xs text-muted-foreground hover:text-foreground"
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- pre-rendered DailyMed WebP thumbnail */}
                <img
                  src={thumbnailUrl(labelImageUrl)}
                  alt={`${product.brandName} package label`}
                  width={64}
                  height={64}
                  className="h-16 w-16 rounded-lg bg-white object-contain p-1"
                  loading="lazy"
                  decoding="async"
                />
                {DAILYMED_IMAGE_CAPTION}
              </a>
            )}
          </figure>
          {/* Desktop: the full list fills the column under the photo; phones get the collapsed copy in What's in it. */}
          {hasFullList && (
            <div className="hidden space-y-1.5 rounded-xl border bg-card p-4 md:block">
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{fullList.title}</h2>
              <FullIngredientList items={fullList.items} fallbackText={fullList.fallbackText} listHint={fullList.hint} likes={profile.likes} dislikes={profile.dislikes} />
            </div>
          )}
          </div>
        )}

        <div className="space-y-6">
          <div className="space-y-3">
            {brandLine.brand && (
              <p className="text-xs font-semibold uppercase tracking-wider text-brand">
                {brandPage ? (
                  <Link href={`/brand/${brandPage.slug}`} className="hover:underline">
                    {brandLine.brand}
                  </Link>
                ) : (
                  brandLine.brand
                )}
              </p>
            )}
            <h1 className="text-3xl font-semibold leading-tight sm:text-4xl">{product.brandName}</h1>
            {brandLine.madeBy && <p className="text-xs text-muted-foreground">Made by {brandLine.madeBy} (as listed with the FDA)</p>}
            <div className="flex flex-wrap gap-2">
              <Link href={`/products?kind=${regulatoryKind(product)}#drug-or-cosmetic`} aria-label="Drug or cosmetic: what the difference means">
                <KindBadge kind={regulatoryKind(product)} />
              </Link>
              {noTrackedActive && <Badge variant="secondary">No active ingredient</Badge>}
              {product.dosageForm && <Badge variant="secondary">{product.dosageForm}</Badge>}
              {sourceBadge && (
                <Badge variant="outline" className={sourceBadge.className}>
                  {sourceBadge.label}
                </Badge>
              )}
              {hsaEligible && (
                <Link href={HSA_GUIDE_PATH} aria-label="Usually HSA/FSA eligible — how eligibility works">
                  <HsaBadge />
                </Link>
              )}
              {/* HSA/FSA store affiliate hook: renders nothing until
                  HSA_STORE_AFFILIATE is set in lib/hsa.ts. */}
              {hsaEligible && HSA_STORE_AFFILIATE && (
                <a href={HSA_STORE_AFFILIATE.url} target="_blank" rel="sponsored noopener noreferrer" className="text-xs text-brand underline">
                  Shop HSA/FSA at {HSA_STORE_AFFILIATE.name} (affiliate link)
                </a>
              )}
            </div>
            {rxLink && (
              <p className="text-sm text-muted-foreground">
                Tried this and it isn&apos;t enough? Your dermatologist might prescribe{" "}
                <Link href={rxLink.href} className="font-medium text-brand hover:underline">
                  {rxLink.label}
                </Link>
                .
              </p>
            )}
            {dupes.total > 0 && (
              <a href="#dupes" className="inline-block text-sm font-medium text-brand hover:underline">
                Find dupes: {dupes.total} {dupes.total === 1 ? "product" : "products"} with the same actives ↓
              </a>
            )}
          </div>

          <RecallBanner recalls={recallsForProduct(product.id)} />

          <DiscontinuedBanner
            reason={availabilityOf(product.id).discontinued}
            alternatives={
              dupes.total > 0
                ? { href: "#dupes", label: `See ${dupes.total} ${dupes.total === 1 ? "dupe" : "dupes"} with the same actives` }
                : concern
                  ? { href: `/concern/${concern.id}`, label: `Find an alternative among ${concern.name} products` }
                  : undefined
            }
          />

          {/* No score card until there is a score: "Not enough reports yet"
              on nearly every product was a row of nothing. The outcome form
              below says how the score is made. */}
          {(audienceScore.status === "scored" || (DERM_PANEL_LAUNCHED && dermScore.status === "scored")) && (
            <DualScoreBadges dermScore={dermScore} audienceScore={audienceScore} />
          )}

          {/* Add to regimen and the shelf pills share a row (wrapping on
              phones); once it's in the regimen, the regimen card takes the
              full width above the pills. */}
          <div className={regimenSlot === null ? "flex flex-wrap items-center gap-2" : "space-y-3"}>
            <RegimenButton
              productId={product.id}
              initialSlot={regimenSlot}
              suggestedSlot={slotSuggestion.slot}
              suggestedReason={slotSuggestion.reason}
            />

            <ShelfButton
              productId={product.id}
              initialStatus={shelfEntry?.status ?? null}
              initialOpened={shelfEntry?.opened ?? false}
              inRegimen={regimenSlot !== null}
            />

            <ShareButton
              path={`/product/${encodeURIComponent(getCanonicalProductId(product))}`}
              card="product"
              title={product.brandName}
              text={`${product.brandName} on ${SITE_NAME}: what's in it and who it suits`}
            />
          </div>

          {/* The store buttons up top; the full Where to buy section below
              keeps sizes, stock and per-store notes. */}
          <QuickBuyRow links={quickBuy} moreHref="#where-to-buy" />

          {/* One line each for what can't wait; the details are in What's in it. */}
          {/* With an avoid-list hit the verdict comes first, its reasons
              inside it, and the match card below is folded into it. */}
          {avoid?.status === "conflicts" && (
            <div className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm dark:border-red-900 dark:bg-red-950/40">
              <p className="flex items-center gap-2 font-semibold text-red-800 dark:text-red-200">
                <XCircle className="h-4 w-4 shrink-0 text-red-600" aria-hidden />
                Not a match for you
              </p>
              <ul className="mt-1.5 list-disc space-y-0.5 pl-9">
                {avoidNames.map((n) => (
                  <li key={n}>
                    Has <span className="font-semibold">{n}</span>, which you avoid
                  </li>
                ))}
                {match?.reasons
                  .filter((r) => !r.avoid)
                  .map((r, i) => (
                    <li key={i} className={r.tone === "good" ? "text-emerald-700 dark:text-emerald-400" : undefined}>
                      {r.text}
                    </li>
                  ))}
              </ul>
              <p className="mt-2 pl-6 text-[13px]">
                <a href="#whats-in-it" className="font-medium underline">
                  Details ↓
                </a>
                {safeSwaps.length > 0 && (
                  <>
                    {" · "}
                    <a href="#safe-swaps" className="font-medium underline">
                      See {safeSwaps.length} similar without {avoidNames.length === 1 ? "it" : "them"} ↓
                    </a>
                  </>
                )}
              </p>
            </div>
          )}
          {avoid?.status === "possible" && (
            <p className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-sm dark:border-amber-900 dark:bg-amber-950/40">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden />
              <span>
                Undisclosed fragrance: can&apos;t rule out {avoid.possible.length === 1 ? "an allergen" : `${avoid.possible.length} allergens`} you
                avoid.{" "}
                <a href="#whats-in-it" className="font-medium underline">
                  Details ↓
                </a>
              </span>
            </p>
          )}
          {pregnancyTitle && (
            <p className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50/70 px-3.5 py-2.5 text-sm dark:border-amber-900 dark:bg-amber-950/30">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden />
              <span>
                {pregnancyTitle}.{" "}
                <a href="#whats-in-it" className="font-medium underline">
                  Details ↓
                </a>
              </span>
            </p>
          )}

          {avoid?.status === "conflicts" ? null : match ? (
            <div className="space-y-2.5 rounded-xl border bg-card p-4">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Match for your skin</h2>
                <MatchBadge match={match} />
              </div>
              {match.reasons.length > 0 ? (
                <ul className="space-y-1 text-sm">
                  {match.reasons.map((r, i) => (
                    <li key={i} className={r.tone === "good" ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400"}>
                      {r.tone === "good" ? "+" : "−"} {r.text}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">Nothing in this ingredient list stands out for or against your profile.</p>
              )}
              <p className="text-xs text-muted-foreground">
                A rule-based estimate from the ingredient list and your{" "}
                <Link href="/profile" className="underline">
                  profile
                </Link>
                , not a prediction. <HowWeCheck />
              </p>
            </div>
          ) : (
            !hasProfile(profile) && (
              <Link href="/profile" className="block w-fit text-sm font-medium text-brand hover:underline">
                Add your skin type and concerns to see your match →
              </Link>
            )
          )}

          <BannedIngredientsBox statuses={regulatory} ingredientNames={regulatoryNames} isDrug={isDrugLabel} />

          {ewgScore && (
            <a
              href={ewgScore.ewgProductUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center gap-3 rounded-xl border bg-card px-3.5 py-3 text-sm transition-colors hover:border-brand/40"
            >
              <Badge variant="outline" className={ewgHazardBadge(ewgScore.ewgScore).className}>
                {ewgHazardBadge(ewgScore.ewgScore).label}
              </Badge>
              <span className="flex-1 text-muted-foreground">
                EWG Skin Deep hazard score{ewgScore.dataAvailability ? ` · ${ewgScore.dataAvailability} data` : ""}
              </span>
              <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="sr-only"> (opens in new tab)</span></a>
          )}

          {/* One card per active: name, strength (and the label's own amount),
              FDA range status and what it's for; the range explanation sits
              behind a disclosure. */}
          {strengthRows.length > 0 && (
            <div className="rounded-xl border bg-card p-4">
              <h2 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {strengthRows.length + uncoveredActives.length > 1 ? "Active ingredients" : "Active ingredient"} (from{" "}
                {isDrugLabel ? "FDA label" : "the label"})
              </h2>
              <ul className="space-y-2.5">
                {strengthRows.map((row) => {
                  const note = evidenceNotes.find((n) => n.activeId === row.id);
                  const use = activeUse(row.id) ?? note?.summary;
                  return (
                    <li key={row.id} className="space-y-0.5 text-sm">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="font-semibold tabular-nums">
                          <IngredientLink id={row.id}>{activeName(row.id)}</IngredientLink> {formatPct(row.pct)}
                          {strengthAmounts[row.id] && (
                            <span className="font-normal text-muted-foreground"> ({strengthAmounts[row.id]})</span>
                          )}
                        </span>
                        {row.monograph && (
                          <Badge
                            variant="outline"
                            title={`${row.monograph.range.cite}: ${formatRangeWithUse(row.monograph.range)}`}
                            className={
                              row.monograph.status === "within"
                                ? "border-emerald-300 text-emerald-700 dark:border-emerald-900 dark:text-emerald-400"
                                : "border-amber-300 text-amber-700 dark:border-amber-900 dark:text-amber-400"
                            }
                          >
                            {row.monograph.status === "within" ? "Within" : row.monograph.status === "above" ? "Above" : "Below"} the FDA range
                          </Badge>
                        )}
                      </div>
                      {use && <p className="leading-relaxed text-muted-foreground">{use}</p>}
                    </li>
                  );
                })}
              </ul>
              {strengthRows.some((r) => r.monograph?.status === "above") && (
                <p className="mt-2 rounded-lg border border-amber-300 bg-amber-50 p-2.5 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                  {strengthRows
                    .filter((r) => r.monograph?.status === "above")
                    .map((r) => `${activeName(r.id)} is listed at ${formatPct(r.pct)}, above the ${formatPct(r.monograph!.range.max)} OTC limit.`)
                    .join(" ")}{" "}
                  That&apos;s usually a filing error, so check the strength on the package. Until it&apos;s clear, we leave this product
                  off our concern lists.
                </p>
              )}
              {uncoveredActives.length > 0 && (
                <IngredientList items={uncoveredActives} className="mt-2" likes={profile.likes} dislikes={profile.dislikes} />
              )}
              {showLabelLine && (
                <p className="mt-2 text-xs text-muted-foreground">On the label: {product.activeIngredientText}</p>
              )}
              <ActiveNotes notes={otherNotes} className="mt-4 border-t pt-4" />
              {strengthRows.some((r) => r.monograph) && (
                <details className="group/fda mt-3 text-xs text-muted-foreground">
                  <summary className="w-fit cursor-pointer font-medium text-brand">What does this mean?</summary>
                  <ul className="mt-1.5 space-y-0.5">
                    {strengthRows
                      .filter((r) => r.monograph)
                      .map((r) => (
                        <li key={r.id}>
                          {activeName(r.id)}: the FDA OTC monograph range is {formatRangeWithUse(r.monograph!.range)} ({r.monograph!.range.cite}).
                        </li>
                      ))}
                  </ul>
                  <p className="mt-1.5">
                    The monograph range is the strength the FDA&apos;s OTC monograph allows for this active in products sold
                    without their own FDA approval — a regulatory fact, not a rating. A strength outside it usually means
                    the label states the active a different way (for example, as a coal tar solution rather than coal tar,
                    or an antiperspirant salt weighed with its water), the product is sold under its own FDA approval
                    instead of the monograph, or the listing data are wrong. Check the label on the package.
                  </p>
                </details>
              )}
            </div>
          )}

          {isDrugLabel && strengthRows.length === 0 && product.activeIngredientText && (
            <div className="rounded-xl border bg-card p-4">
              <h2 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Active ingredient (from FDA label)
              </h2>
              <p className="text-sm leading-relaxed">{product.activeIngredientText}</p>
              {labelActives.length > 0 && <IngredientList items={labelActives} className="mt-2" likes={profile.likes} dislikes={profile.dislikes} />}
              <ActiveNotes notes={otherNotes} className="mt-4 border-t pt-4" />
            </div>
          )}
          {/* Cosmetics have no strength card: what each tracked active is for
              gets its own small card, so What's in it stays about problems. */}
          {strengthRows.length === 0 && !(isDrugLabel && product.activeIngredientText) && otherNotes.length > 0 && (
            <div className="rounded-xl border bg-card p-4">
              <ActiveNotes notes={otherNotes} />
            </div>
          )}

          <WhatsInIt
            items={fullList.items}
            listTitle={fullList.title}
            fallbackText={fullList.fallbackText}
            listHint={fullList.hint}
            listBeside={!!imageUrl}
            listNoun={isDrugLabel ? "inactive ingredients" : "ingredients"}
            listAll={!isDrugLabel}
            avoid={avoid}
            safeSwapCount={safeSwaps.length}
            allergenHits={product.allergenHits}
            ingredients={ingredientRows}
            avoidIds={avoidIds}
            pregnancy={
              showPregnancy ? (
                <PregnancyNotice
                  findings={pregnancyFound}
                  pregnant={profile.pregnant}
                  breastfeeding={profile.breastfeeding}
                  fullList={product.freeFromFlags !== null}
                  quiet
                />
              ) : undefined
            }
            failedChecks={flaggedSkin}
            passedFlags={shownFlags}
            likes={profile.likes}
            dislikes={profile.dislikes}
          />

          {product.allergenHits !== null && (
            <p className="text-sm text-muted-foreground">
              Reacted to this?{" "}
              <Link href={`/reactions?r=${encodeURIComponent(product.id)}`} className="font-medium text-brand hover:underline" data-track="product:reaction-detective">
                Find out which ingredient it might be →
              </Link>
            </p>
          )}

          <HowToUse label={labelSection} activeGuidance={activeGuidance} formulation={formulationGuidance} />
        </div>
      </div>

      <div
        className={
          product.dataSource === "open_beauty_facts" || product.dataSource === "brand_direct" || product.dataSource === "third_party"
            ? "grid gap-3 md:grid-cols-2 md:items-start"
            : undefined
        }
      >
      {product.dataSource === "open_beauty_facts" && (
        <Alert className="border-dashed bg-transparent">
          <Info className="h-4 w-4 text-amber-600" />
          <AlertTitle>Community-sourced listing, not FDA-verified</AlertTitle>
          <AlertDescription className="text-[13px]">
            Anyone can edit this entry and it hasn&apos;t been verified, so names and amounts may be incomplete or
            wrong. Data from{" "}
            <a href="https://world.openbeautyfacts.org" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
              Open Beauty Facts
            </a>
            , available under the{" "}
            <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
              Open Database License
            </a>
            . <HowWeCheck />
          </AlertDescription>
        </Alert>
      )}

      {product.dataSource === "third_party" && (
        <Alert className="border-dashed bg-transparent">
          <Info className="h-4 w-4 text-amber-600" />
          <AlertTitle>Third-party listing, not from the manufacturer</AlertTitle>
          <AlertDescription className="text-[13px]">
            {product.manufacturer ? displayManufacturer(product.manufacturer) : "The brand"} doesn&apos;t publish this
            list; it&apos;s from independent databases that agree, not checked against the package, and older stock may
            differ. <HowWeCheck />
          </AlertDescription>
        </Alert>
      )}

      {product.dataSource === "brand_direct" && (
        <Alert className="bg-transparent">
          <Info className="h-4 w-4 text-sky-600" />
          <AlertTitle>Sourced directly from the manufacturer</AlertTitle>
          <AlertDescription className="text-[13px]">
            From {product.manufacturer ? displayManufacturer(product.manufacturer) : "the brand"}&apos;s own product page, not a
            crowd-edited database.{" "}
            {brandStatus?.kind === "drug"
              ? brandStatus.drugActiveIds.length > 0
                ? `It labels ${brandStatus.drugActiveIds.map((id) => activeName(id)).join(", ")} as the active${brandStatus.drugActiveIds.length > 1 ? "s" : ""}, so it's an OTC drug, but this isn't the FDA label: check the Drug Facts panel on the package.`
                : "It shows a Drug Facts panel, so it's an OTC drug, but this isn't the FDA label: check the Drug Facts panel on the package."
              : brandStatus?.kind === "drug-ingredient"
                ? "Not an FDA drug filing."
                : noTrackedActive
                  ? "Not an FDA drug filing: it lists no active ingredient, so it's a cosmetic."
                  : "Not an FDA drug filing (no tracked active has OTC monograph status)."}{" "}
            <HowWeCheck />
          </AlertDescription>
        </Alert>
      )}

      <RedFlagBanner />
      </div>

      {safeSwaps.length > 0 && (
        <section id="safe-swaps" className="scroll-mt-24 space-y-4 rounded-3xl border border-emerald-300/70 bg-emerald-50/40 p-5 sm:p-6 dark:border-emerald-900 dark:bg-emerald-950/20">
          <div className="space-y-1">
            <h2 className="text-xl font-semibold">Without what you avoid</h2>
            <p className="text-sm text-muted-foreground">
              Similar products whose full ingredient lists are clear of everything on your{" "}
              <Link href="/avoid" className="underline">
                avoid list
              </Link>
              , including fragrance allergens that could hide in an undisclosed fragrance.
            </p>
          </div>
          <ProductGrid products={safeSwaps} columns="sm:grid-cols-2 lg:grid-cols-4" />
        </section>
      )}

      {concernFits && (
        <OutcomeForm
          productId={product.id}
          concernName={concern?.name ?? "this concern"}
          initial={myOutcome}
          finished={shelfEntry?.status === "empty"}
        />
      )}

      <VersusLinks productId={product.id} ingredientIds={product.activeIds as string[]} />

      {equivalenceGroup && groupOthers.length > 0 && (
        <section className="space-y-4">
          <div className="space-y-1">
            <h2 className="text-xl font-semibold">Same active, same strength</h2>
            <EquivalenceExplainer group={equivalenceGroup} />
          </div>
          {groupSavings && <StoreBrandSavingsNote savings={groupSavings} live={groupLive} />}
          <EquivalenceRows members={groupRows.slice(0, 8)} compareWith={product.id} prices={groupPrices} />
          <Link href={`/same/${equivalenceGroup.slug}`} className="inline-block text-sm font-medium text-brand hover:underline">
            {groupOthers.length > 8 ? `See all ${equivalenceGroup.members.length}` : "All"} {equivalenceGroup.title} products
            {equivalenceGroup.members.some((m) => m.storeBrand) ? ", including store brands" : ""} →
          </Link>
        </section>
      )}

      {/* Dupes match on actives; with none, Similar formulas below does that job. */}
      {!noTrackedActive && (
        <section id="dupes" className="scroll-mt-24 space-y-4">
          <div className="space-y-1">
            <h2 className="text-xl font-semibold">Dupes</h2>
            {dupes.total > 0 ? <DupeExplainer result={dupes} sunscreen={isSunscreen(product)} /> : <DupeEmpty result={dupes} />}
          </div>
          {dupes.rows.length > 0 && <DupeRows rows={dupes.rows} compareWith={product.id} />}
          {(dupes.total > dupes.rows.length || dupes.sameBrandTotal > 0) && (
            <Link href={`/product/${encodeURIComponent(product.id)}/dupes`} className="inline-block text-sm font-medium text-brand hover:underline">
              {dupes.total > dupes.rows.length ? `See all ${dupes.total} dupes` : "See all dupes"}
              {dupes.sameBrandTotal > 0 ? `, and ${dupes.sameBrandTotal} from the same brand` : ""} →
            </Link>
          )}
        </section>
      )}

      {similar.length > 0 && (
        <section className="space-y-4">
          <div className="space-y-1">
            <h2 className="text-xl font-semibold">Similar formulas</h2>
            <p className="text-sm text-muted-foreground">
              Ingredient lists that overlap most with this one. Similar isn&apos;t identical: amounts, texture and price
              differ.{avoidIds.length > 0 ? " Only formulas clear of your avoid list are shown." : ""}
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {similar.map((s) => (
              <div key={s.product.id} className="flex min-w-0 items-center justify-between gap-3 rounded-xl border bg-card p-4">
                <div className="min-w-0">
                  <Link href={`/product/${encodeURIComponent(s.product.id)}`} className="block truncate font-medium hover:underline">
                    {s.product.brandName}
                  </Link>
                  <p className="truncate text-xs text-muted-foreground">
                    {Math.round(s.score * 100)}% match · {s.shared} shared ingredients
                    {s.product.manufacturer ? ` · ${displayManufacturer(s.product.manufacturer)}` : ""}
                  </p>
                </div>
                <Link
                  href={`/compare?a=${encodeURIComponent(product.id)}&b=${encodeURIComponent(s.product.id)}`}
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  Compare
                </Link>
              </div>
            ))}
          </div>
        </section>
      )}

      <section id="where-to-buy" className="scroll-mt-24 space-y-4">
        <h2 className="text-xl font-semibold">Where to buy</h2>
        {/* Live prices (lib/prices): only while configured, only quotes under 72h old. */}
        {quotes.length > 0 && <PriceList quotes={quotes} />}
        {/* Hand-made affiliate links (manual_links.csv): no price, just the store and size. */}
        {manualLinks.length > 0 && (
          <div className="space-y-2">
            {manualLinks.map((link) => (
              <div key={link.id} className="flex items-center justify-between gap-4 rounded-xl border bg-card p-4">
                <div>
                  <p className="font-medium">{manualLinkLabel(link)}</p>
                  <p className="text-xs text-muted-foreground">
                    {isAmazonLink(link.url)
                      ? "As an Amazon Associate I earn from qualifying purchases."
                      : "Affiliate link — we may earn a commission."}
                  </p>
                </div>
                <a
                  href={manualLinkHref(link.url)}
                  target="_blank"
                  rel="sponsored nofollow noopener"
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  Buy <ExternalLink className="ml-1 h-3.5 w-3.5" />
                <span className="sr-only"> (opens in new tab)</span></a>
              </div>
            ))}
          </div>
        )}
        {affiliateLinks.length > 0 && quotes.length === 0 ? (
          <div className="space-y-2">
            {affiliateLinks.map((link) => (
              <div key={link.id} className="flex items-center justify-between gap-4 rounded-xl border bg-card p-4">
                <div>
                  <p className="font-medium">
                    {link.price ? `$${link.price.toFixed(2)}` : "See retailer"}{" "}
                    <span className="text-xs text-muted-foreground">via {link.network}</span>
                  </p>
                  <p className="text-xs text-muted-foreground">Affiliate link — we may earn a commission.</p>
                </div>
                <a
                  href={link.buyUrl}
                  target="_blank"
                  rel="noopener noreferrer sponsored"
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  Buy <ExternalLink className="ml-1 h-3.5 w-3.5" />
                <span className="sr-only"> (opens in new tab)</span></a>
              </div>
            ))}
          </div>
        ) : brandLink ? (
          <div className="flex items-center justify-between gap-4 rounded-xl border bg-card p-4">
            <div>
              <p className="font-medium">Buy directly from {product.manufacturer || "the manufacturer"}</p>
              <p className="text-xs text-muted-foreground">
                {brandLink.wrapped ? (
                  <>
                    Affiliate link — we may earn a commission. This is the exact manufacturer page this
                    listing&apos;s ingredient data came from.
                  </>
                ) : (
                  <>
                    Not an affiliate link — we don&apos;t earn a commission on this one. This is the exact
                    manufacturer page this listing&apos;s ingredient data came from.
                  </>
                )}
              </p>
            </div>
            <a
              href={brandLink.href}
              target="_blank"
              rel={brandLink.rel}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Visit page <ExternalLink className="ml-1 h-3.5 w-3.5" />
            <span className="sr-only"> (opens in new tab)</span></a>
          </div>
        ) : null}
        {/* No price or store link yet: search the big drugstore retailers for it,
            so the page is never a dead end (lib/retailer-search). */}
        {quotes.length === 0 && manualLinks.length === 0 && affiliateLinks.length === 0 && (
          <div className="space-y-2 rounded-xl border bg-card p-4">
            <p className="font-medium">Check at a store</p>
            <div className="flex flex-wrap gap-2">
              {retailerSearches.map((r) => (
                <a
                  key={r.name}
                  href={r.href}
                  target="_blank"
                  rel={r.rel}
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  {r.name} <ExternalLink className="ml-1 h-3.5 w-3.5" />
                  <span className="sr-only"> (search, opens in new tab)</span>
                </a>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              {retailerSearches[0]?.wrapped
                ? "These open a search on each store's site; we may earn a commission. Results can include other sizes or similar products, so check the label."
                : "These open a search on each store's site. Not affiliate links: we don't earn a commission on them. Results can include other sizes or similar products, so check the label."}
            </p>
          </div>
        )}
      </section>

      {/* With nothing indexed, the review search links are one line rather than a whole section. */}
      {videoLinks.length > 0 ? (
        <section className="space-y-4">
          <h2 className="text-xl font-semibold">Video reviews</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            {videoLinks.map((v) => (
              <a
                key={v.id}
                href={`https://www.youtube.com/watch?v=${v.videoId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="block overflow-hidden rounded-xl border bg-card transition-shadow hover:shadow-md"
              >
                {v.thumbnailUrl && (
                  // eslint-disable-next-line @next/next/no-img-element -- external thumbnails, no fixed domain worth configuring for a rarely-populated field
                  <img src={v.thumbnailUrl} alt="" className="aspect-video w-full object-cover" />
                )}
                <div className="p-2">
                  <p className="line-clamp-2 text-xs font-medium">{v.title}</p>
                  <p className="text-xs text-muted-foreground">{v.channelTitle}</p>
                </div>
              <span className="sr-only"> (opens in new tab)</span></a>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href={videoSearchLinks.tiktok}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <Music2 className="h-3.5 w-3.5" /> TikTok
            <span className="sr-only"> (opens in new tab)</span></a>
            <a
              href={videoSearchLinks.instagram}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <Camera className="h-3.5 w-3.5" /> Instagram
            <span className="sr-only"> (opens in new tab)</span></a>
          </div>
          <p className="text-xs italic text-muted-foreground">
            These are search links, not vetted reviews — {SITE_NAME} doesn&apos;t screen or endorse social
            content.
          </p>
        </section>
      ) : (
        <p className="text-sm text-muted-foreground">
          Looking for reviews? Search{" "}
          {([
            ["YouTube", videoSearchLinks.youtube],
            ["TikTok", videoSearchLinks.tiktok],
            ["Instagram", videoSearchLinks.instagram],
          ] as const).map(([label, href], i) => (
            <span key={label}>
              {i === 2 ? " or " : i === 1 ? ", " : ""}
              <a href={href} target="_blank" rel="noopener noreferrer" className="font-medium text-brand hover:underline">
                {label}
                <span className="sr-only"> (opens in new tab)</span>
              </a>
            </span>
          ))}
          . These are search links; {SITE_NAME} doesn&apos;t screen or endorse social content.
        </p>
      )}

      {aliasCodes.length > 0 && (
        <p className="text-xs text-muted-foreground">
          Also listed under {aliasCodes.length === 1 ? "code" : "codes"} {aliasCodes.slice(0, 12).join(", ")}
          {aliasCodes.length > 12 ? ` and ${aliasCodes.length - 12} more` : ""} (other pack sizes or listings of this product).
        </p>
      )}

      {product.splSetId && (
        <p className="text-xs text-muted-foreground">
          <a
            className="underline"
            href={`https://dailymed.nlm.nih.gov/dailymed/lookup.cfm?setid=${product.splSetId}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            View full FDA label on DailyMed
          <span className="sr-only"> (opens in new tab)</span></a>
        </p>
      )}
    </div>
  );
}
