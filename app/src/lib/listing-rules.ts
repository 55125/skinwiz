// Clinical ordering and exclusions for the concern pages (/concern/[slug]).
// Pure rules here; listing-rules-index.ts applies them to the catalog. These
// are ranking calls, not product judgments: an excluded or lower-ranked
// product keeps its own page and still shows up in search and /browse.
//
//  - Dry skin & eczema leaves out topical antihistamines, antifungals and
//    "-caine" anesthetics (benzocaine is a common contact allergen).
//    Topical diphenhydramine is a common cause of allergic contact
//    dermatitis and isn't recommended for eczema; antifungals treat a
//    different problem. (AAD, "Eczema: self-care"; AAD atopic dermatitis
//    guidelines, 2023.)
//  - Diaper-area products rank below general eczema care and are labeled.
//  - Sun protection ranks dedicated broad-spectrum SPF 30+ sunscreens
//    first, as the AAD recommends; makeup with SPF and anything under
//    SPF 30 go below. (AAD, "How to select a sunscreen".)
//  - A stated strength above the OTC monograph maximum (e.g. salicylic acid
//    2.88% for acne) is kept off concern listings: it's usually a labeling
//    error, and the product page says so.
//  - A product whose own name says it treats a different problem (a fungal
//    nail patch, a cold sore or hemorrhoid cream, a wart remover, a pet
//    product) or is the wrong kind of product (shampoo, deodorant, makeup or
//    toothpaste on Dry skin & eczema) stays off that concern's listing. See
//    OFF_TOPIC_SIGNALS below for why this is needed.
import { ACTIVE_DEFINITIONS, ANYWHERE_LISTED_ACTIVE_IDS, CONCERN_DEFINITIONS } from "@/db/actives";
import { monographStatus, type MonographContext } from "@/db/monograph-ranges";
import { classifyProductType, DRY_SKIN_TYPES, type ProductTypeId } from "@/lib/product-types";

export const ECZEMA_CONCERN = "dry-skin-eczema";
export const SUN_CONCERN = "sun-protection";

// Active ids (db/actives.ts) left out of the eczema listing.
export const ECZEMA_EXCLUDED_ACTIVES = [
  "diphenhydramine",
  "clotrimazole",
  "miconazole-nitrate",
  "tolnaftate",
  "terbinafine",
  "butenafine",
  "undecylenic-acid",
  "ketoconazole",
  // "-caine" anesthetics: benzocaine is a common contact allergen (it's on
  // the standard patch-test series) and neither treats eczema. Pramoxine,
  // a non-caine anti-itch anesthetic, stays.
  "lidocaine",
  "benzocaine",
];
// The same, by name, for listings whose active wasn't recognized.
export const ECZEMA_EXCLUDED_TEXT = /\b(diphenhydramine|clotrimazole|miconazole|tolnaftate|terbinafine|butenafine|undecylenic|ketoconazole|lidocaine|benzocaine|tetracaine|dibucaine)\b/i;

export const DIAPER_RE = /\b(diaper|nappy|nappies)\b/i;

export const MAKEUP_RE =
  /\b(foundation|lipstick|lip ?gloss|lip ?balm|lip ?colou?r|concealer|[bc]c ?cream|primer|bronzer|blush|cushion|make-?up|mascara|eye ?shadow|powder|compact)\b/i;

export type RankInput = {
  concernId: string;
  brandName: string;
  activeIds: string[];
  activeIngredientText?: string | null;
  dosageForm?: string | null;
  strengths?: Record<string, number> | null;
  /** From the FDA label: carries the broad-spectrum SPF 15+ directions / the sunburn-only alert. */
  label?: { broadSpectrum15: boolean; sunburnOnly: boolean } | null;
  /** products.data_source: "openfda" / "dailymed" rows are FDA-listed OTC drugs. */
  dataSource?: string;
};

// ---- off-topic products ----------------------------------------------------
// Products are filed under a concern by their labeled active: any FDA drug
// label whose active is a skin protectant (glycerin, petrolatum, allantoin,
// zinc oxide...) is also listed under Dry skin & eczema (db/labeled-actives.ts
// productNiches). Some labelers file odd products that way: a "Fungal Nail
// Patch" or an "Antifungal cream" whose only declared active is 1-10%
// glycerin, a wart remover, a cold sore balm, a hemorrhoid cream. Open Beauty
// Facts cosmetics land on a concern by an ingredient in their list, so a
// shampoo or deodorant with glycerin or niacinamide lands on Dry skin or
// Brightening. These name and type checks keep each listing on topic; the
// product keeps its page, search and /browse.
export const OFF_TOPIC_SIGNALS = {
  fungal: /anti-?fung|\bfung(al|us|i|icide)\b|athlete'?s foot|jock ?itch|ringworm|\btinea\b|onycho|nail fungus/i,
  hemorrhoid: /ha?emorrh|\bpiles\b|perianal|\brectal\b/i,
  wart: /\bwarts?\b|verruca|corn (remover|pads?|plasters?)|callus remover/i,
  coldSore: /cold ?sores?|fever blisters?|herpe(s|cin)/i,
  acne: /\bacne\b|\bpimples?\b|\bblemish|\bbreakouts?\b|\bzits?\b/i,
  bite: /insect|mosquito|\bbug ?(bite|away|guard)|after-?bug|\bstings?\b|\bbites?\b/i,
  woundCare: /\bscars?\b|\bwounds?\b|\bulcers?\b|bed ?sores?|\bburns?\b/i,
  anesthetic: /lidocaine|benzocaine|tetracaine|dibucaine|numbing|\bpain\b|analgesic|\bmuscles?\b|arthritis|tiger balm|\b(neck|shoulder|back|muscle|chest) (and shoulder )?rub\b/i,
  intimate: /vagina|feminine|\bintimate\b|\b[vy]-?zone\b|yeast infection/i,
  sweat: /\bsweat|antiperspir|deodor|\bodou?r\b/i,
  dandruff: /dandruff|seborrh|kepek/i,
  // Not a bare "tooth": "Sawtooth" is a scent.
  oral: /\btooth ?(paste|brush|gel|powder)|\bteeth\b|mouth ?(wash|rinse)|\bdental\b|dentifric|\bdentist/i,
  sanitizer: /sanitiz|disinfect|antiseptic|antibacterial|antimicrobial/i,
  lashBrow: /mascara|eyelash|\blash(es)?\b|\bbrows?\b/i,
  nail: /\bnails?\b|cuticle/i,
  // Not "cat" or "kitten": those are shade and brand names ("Namaste Kitten").
  pet: /\b(pets?|dogs?|puppy|puppies|canine|feline|equine|horses?|veterinary)\b/i,
} as const;
export type OffTopicSignal = keyof typeof OFF_TOPIC_SIGNALS;

// Which signals keep a product off each concern's listing. Dry skin & eczema
// takes none of them: a moisturizer for eczema-prone skin doesn't name another
// condition. The drug concerns allow the neighbors their actives really treat
// (itch relief covers bites, cold sores, hemorrhoids and feminine itch).
const ALL_SIGNALS = Object.keys(OFF_TOPIC_SIGNALS) as OffTopicSignal[];
export const BLOCKED_SIGNALS: Record<string, OffTopicSignal[]> = {
  // A hand-and-nail cream is fine for dry skin; a fungal nail product isn't (fungal).
  "dry-skin-eczema": ALL_SIGNALS.filter((s) => s !== "lashBrow" && s !== "nail"),
  "brightening-texture": ["fungal", "hemorrhoid", "wart", "coldSore", "intimate", "sweat", "dandruff", "oral", "anesthetic", "nail", "pet"],
  "itch-relief": ["fungal", "acne", "wart", "sweat", "oral", "pet"],
  antifungal: ["acne", "hemorrhoid", "coldSore", "wart", "oral", "pet"],
  acne: ["fungal", "hemorrhoid", "coldSore", "wart", "intimate", "oral", "pet"],
  "dandruff-seb-derm": ["acne", "hemorrhoid", "intimate", "oral", "pet"],
  "hair-care": ["oral", "lashBrow", "pet"],
  "hair-loss": ["oral", "pet"],
  "oral-care": ["fungal", "hemorrhoid", "intimate", "pet"],
  "excessive-sweating": ["oral", "pet"],
  "sun-protection": ["pet"],
};

// Product types (lib/product-types.ts, read from the name and dosage form)
// that don't belong on a concern even when an ingredient put them there.
export const BLOCKED_TYPES: Record<string, ProductTypeId[]> = {
  "dry-skin-eczema": ["makeup", "deodorant", "hair-care", "oral-care"],
  "brightening-texture": ["makeup", "deodorant", "hair-care", "oral-care"],
  "hair-care": ["oral-care"],
};

// A name that says the product is for this concern outranks its type: an
// eczema wash filed with the SHAMPOO dosage form stays on Dry skin & eczema.
const ON_TOPIC_NAME: Record<string, RegExp> = {
  "dry-skin-eczema": /eczema|atopic|dermatitis|dry skin|xerosis/i,
};

// FDA-listed OTC drugs on a drug concern need an active that treats it: an
// "ANTIFUNGAL Cream" with only centella, or CPAP mask wipes, isn't an
// antifungal. (Cosmetics have no drug active, and Dry skin / Brightening
// list cosmetics by design, so those two are left out.)
const DRUG_CONCERNS = new Set(["acne", "antifungal", "itch-relief", "dandruff-seb-derm", "excessive-sweating", "hair-loss"]);
const ACTIVE_NICHES = new Map(ACTIVE_DEFINITIONS.map((a) => [a.id, a.categories as string[]]));
const CONCERN_NICHES = new Map(CONCERN_DEFINITIONS.map((c) => [c.id, [c.niche as string]]));
// Skin protectants also relieve itch (sodium bicarbonate for bites,
// calamine, colloidal oatmeal: 21 CFR 347), so they count on Itch relief.
CONCERN_NICHES.set("itch-relief", ["anti-itch", "skin-protectant"]);
const FDA_SOURCES = new Set(["openfda", "dailymed"]);

/** Why a product is off topic for a concern, or null when it fits. */
export function offTopicReason(p: Pick<RankInput, "concernId" | "brandName" | "activeIds" | "dosageForm" | "dataSource">): string | null {
  for (const s of BLOCKED_SIGNALS[p.concernId] ?? []) if (OFF_TOPIC_SIGNALS[s].test(p.brandName)) return `name:${s}`;
  const blockedTypes = BLOCKED_TYPES[p.concernId];
  if (blockedTypes && !ON_TOPIC_NAME[p.concernId]?.test(p.brandName)) {
    const type = classifyProductType({ brandName: p.brandName, dosageForm: p.dosageForm ?? null, concernIds: [] });
    if (blockedTypes.includes(type)) return `type:${type}`;
  }
  if (DRUG_CONCERNS.has(p.concernId) && p.dataSource && FDA_SOURCES.has(p.dataSource) && p.activeIds.length > 0) {
    const niches = CONCERN_NICHES.get(p.concernId) ?? [];
    if (!p.activeIds.some((id) => ACTIVE_NICHES.get(id)?.some((n) => niches.includes(n)))) return "no-matching-active";
  }
  return null;
}

export function isDiaperProduct(name: string): boolean {
  return DIAPER_RE.test(name);
}

export function spfInName(name: string): number | null {
  const values = [...name.matchAll(/\bspf\s*-?\s*(\d{1,3})\b/gi)].map((m) => parseInt(m[1], 10));
  return values.length ? Math.max(...values) : null;
}

/**
 * An active stated above every OTC monograph range that fits the product
 * (by concern, form and other actives -- e.g. 3% salicylic acid is fine in
 * a dandruff shampoo but above the 2% acne maximum). Without product
 * details, above all of the active's ranges.
 */
export function aboveMonograph(strengths: Record<string, number> | null | undefined, product: MonographContext = {}): boolean {
  if (!strengths) return false;
  return Object.entries(strengths).some(([id, pct]) => typeof pct === "number" && monographStatus(id, pct, product)?.status === "above");
}

/**
 * The concerns a product is listed under, after the name checks (used by the
 * seed, db/seed.ts): extra concerns it's off topic for are dropped, so its
 * page doesn't say "also in Dry skin & eczema", and a few are added where the
 * name says what the label's active is for: a bite or sting reliever filed
 * as a skin protectant is itch relief, a diaper cream is dry-skin care. The
 * product's own concern always stays.
 */
export function refileConcerns(p: Omit<RankInput, "concernId"> & { concernId: string; concernIds: string[] }): string[] {
  const keep = p.concernIds.filter((c) => c === p.concernId || !offTopicReason({ ...p, concernId: c }));
  const add = (c: string) => {
    if (!keep.includes(c) && !offTopicReason({ ...p, concernId: c })) keep.push(c);
  };
  if (OFF_TOPIC_SIGNALS.bite.test(p.brandName) && keep.includes(ECZEMA_CONCERN)) add("itch-relief");
  if (isDiaperProduct(p.brandName) && p.concernId !== "oral-care" && p.concernId !== "rx") add(ECZEMA_CONCERN);
  return keep;
}

/** Left off this concern's listing altogether. */
export function excludedFromConcern(p: RankInput): boolean {
  if (aboveMonograph(p.strengths, p)) return true;
  if (offTopicReason(p)) return true;
  if (p.concernId === ECZEMA_CONCERN) {
    // A cosmetic with no tracked active files here by default; makeup,
    // perfume or a deodorant isn't dry-skin care (product-types.ts).
    if (p.activeIds.length === 0 && !DRY_SKIN_TYPES.has(classifyProductType({ brandName: p.brandName, dosageForm: p.dosageForm ?? null, concernIds: [] }))) return true;
    if (p.activeIds.some((id) => ECZEMA_EXCLUDED_ACTIVES.includes(id))) return true;
    if (p.activeIngredientText && ECZEMA_EXCLUDED_TEXT.test(p.activeIngredientText.slice(0, 300))) return true;
  }
  return false;
}

/** 0 ranks first. Only the eczema and sun pages have tiers; everything else is 0. */
// Sunscreen filters: on the eczema page, a product that has them is a lip
// balm or a day cream with SPF, not eczema care.
export const SUNSCREEN_ACTIVES = ANYWHERE_LISTED_ACTIVE_IDS;

export function concernTier(p: RankInput): 0 | 1 | 2 {
  if (p.concernId === ECZEMA_CONCERN) {
    // A plain lotion with no tracked active lists, after the ones with a
    // skin-protectant or barrier active.
    // An SPF in the name counts even when the filter is zinc oxide, which is
    // also a skin protectant.
    const offTopic =
      /\blip\b|chapstick/i.test(p.brandName) || p.activeIds.some((id) => SUNSCREEN_ACTIVES.has(id)) || spfInName(p.brandName) !== null || p.activeIds.length === 0;
    return isDiaperProduct(p.brandName) || offTopic ? 1 : 0;
  }
  if (p.concernId !== SUN_CONCERN) return 0;
  const spf = spfInName(p.brandName);
  const makeup = MAKEUP_RE.test(p.brandName) || p.dosageForm?.toUpperCase() === "LIPSTICK";
  if (makeup || (spf !== null && spf < 30) || p.label?.sunburnOnly) return 2;
  const broad = p.label?.broadSpectrum15 || /broad[\s-]*spectrum/i.test(p.brandName);
  return spf !== null && spf >= 30 && broad ? 0 : 1;
}

// ---- titles and duplicates ------------------------------------------------
// Community listings (Open Beauty Facts) sometimes carry a URL, a label
// fragment or a non-English title. Those rank below everything else in
// listings; they keep their pages and stay searchable.
const JUNK_TITLE = /(www\.|https?:|\.com\b|ingredients?:|_\d*ea\b|&quot;)/i;
const NON_ENGLISH =
  /[ğşıİ]|\b(için|cilt|losyon|losyonu|yüz|kremi|voor|huid|tegen|vlekjes|gezicht|für|mit|und|gesicht|haut|avec|pour|peau|visage|corps|crema|viso|corpo|para|piel|rostro|saç|köpüğü)\b/i;

export function poorTitle(name: string, dataSource: string): boolean {
  if (JUNK_TITLE.test(name)) return true;
  return dataSource === "open_beauty_facts" && NON_ENGLISH.test(name);
}

/** Same product listed more than once (sizes, re-filings, sources): same name and maker, ignoring case and punctuation. */
export function duplicateKey(name: string, manufacturer: string | null): string {
  const fold = (s: string) =>
    s
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
  return `${fold(name)}|${fold(manufacturer ?? "")}`;
}

type DupCandidate = { id: string; dataSource: string; hasImage: boolean; hasIngredients: boolean; order: number };
const SOURCE_RANK: Record<string, number> = { brand_direct: 0, openfda: 1, dailymed: 2 };

/** The listing to keep from a duplicate group: a picture, then a full ingredient list, then the source tier, then the oldest row. */
export function pickListing(group: DupCandidate[]): DupCandidate {
  return [...group].sort(
    (a, b) =>
      Number(b.hasImage) - Number(a.hasImage) ||
      Number(b.hasIngredients) - Number(a.hasIngredients) ||
      (SOURCE_RANK[a.dataSource] ?? 3) - (SOURCE_RANK[b.dataSource] ?? 3) ||
      a.order - b.order,
  )[0];
}
