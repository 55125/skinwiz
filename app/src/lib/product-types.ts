// Product type ("what is it?") for the Products menu: cleansers, serums,
// moisturizers and so on. The catalog has no type column, so this reads the
// product's own name (the catalog is multilingual: Open Beauty Facts rows are
// often French, German, Turkish, Italian or Spanish), its FDA dosage form and
// the concerns it's listed under. Rules run in order and the first match
// wins, so the specific types (toothpaste, mascara, shampoo, sunscreen) come
// before the broad ones (cream, lotion). Anything unmatched is "other": it is
// still on its brand page, in search and in /browse.
//
// Pure, no database: lib/catalog-index.ts applies it to the whole catalog.

export type ProductTypeId =
  | "cleansers"
  | "toners"
  | "serums"
  | "treatments"
  | "moisturizers"
  | "sunscreen"
  | "masks"
  | "eye-care"
  | "lip-care"
  | "body-care"
  | "hair-care"
  | "makeup"
  | "deodorant"
  | "oral-care"
  | "other";

export type ProductType = { id: ProductTypeId; label: string; hint: string };

// Menu order: a face routine first (cleanse, tone, treat, moisturize,
// protect), then the rest of the bathroom shelf.
export const PRODUCT_TYPES: ProductType[] = [
  { id: "cleansers", label: "Cleansers", hint: "Face washes, cleansing oils, micellar water, makeup removers" },
  { id: "toners", label: "Toners & essences", hint: "Toners, essences, mists and pads" },
  { id: "serums", label: "Serums & treatments", hint: "Serums, ampoules, exfoliants, spot treatments" },
  { id: "treatments", label: "Medicated treatments", hint: "OTC acne, antifungal, itch and scar products" },
  { id: "moisturizers", label: "Moisturizers", hint: "Face creams, gels, lotions and balms" },
  { id: "sunscreen", label: "Sunscreen", hint: "SPF for face and body" },
  { id: "masks", label: "Masks", hint: "Sheet, wash-off and overnight masks" },
  { id: "eye-care", label: "Eye care", hint: "Eye creams and gels" },
  { id: "lip-care", label: "Lip care", hint: "Lip balms and treatments" },
  { id: "body-care", label: "Body & hands", hint: "Body wash, lotion, hand and foot care" },
  { id: "hair-care", label: "Hair & scalp", hint: "Shampoo, conditioner, styling, scalp care" },
  { id: "makeup", label: "Makeup", hint: "Foundation, concealer, mascara, lipstick" },
  { id: "deodorant", label: "Deodorant", hint: "Deodorants and antiperspirants" },
  { id: "oral-care", label: "Oral care", hint: "Toothpaste and mouthwash" },
];

export const OTHER_TYPE: ProductType = { id: "other", label: "Other", hint: "Everything else" };

export function getProductType(id: string): ProductType | undefined {
  return PRODUCT_TYPES.find((t) => t.id === id);
}

type Rule = { type: ProductTypeId; name?: RegExp; form?: RegExp; concern?: string };

// \b doesn't see accented letters as word characters, so the non-English
// words are matched as plain substrings where that's safe.
const RULES: Rule[] = [
  // RINSE alone isn't enough: acne face washes are filed as RINSE too. A
  // mouth rinse is placed by its name or the oral-care concern below.
  { type: "oral-care", form: /DENTIFRICE|MOUTHWASH/ },
  { type: "oral-care", name: /tooth ?paste|mouth ?wash|dentifric|zahnpasta|di[sş] macunu|dentífric|dentifrice|mondwater|gum care/i },
  { type: "oral-care", concern: "oral-care" },
  { type: "lip-care", name: /lip ?balm|lip ?butter|lip (care|therapy|treatment|mask|oil|repair)|chapstick|carmex|dudak bakım|baume à lèvres|lippenpflege/i },
  { type: "makeup", name: /\b(foundation|concealer|mascara|eyeliner|eye ?liner|eyeshadow|eye shadow|blush|bronzer|highlighter|primer|bb ?cream|cc ?cream|cushion|lip ?gloss|gloss|lipstick|lip ?liner|lip ?tint|setting (spray|powder)|face powder|tinted moisturi[sz]er|skin tint|brow)\b|fondotinta|fond de teint|rouge à lèvres|ruj|maquillaje/i },
  { type: "makeup", form: /LIPSTICK/ },
  { type: "deodorant", name: /deodorant|antiperspirant|anti-?transpirant|déodorant|déo\b|deo\b|deo-|terleme/i },
  { type: "deodorant", concern: "excessive-sweating" },
  { type: "hair-care", name: /shampoo|shampooing|conditioner|hair|scalp|cheveux|haar|saç|capelli|cabello|apr[eè]s-shampo|balsamo|dry shampoo|sea salt (spray|texture)|texture spray|leave-?in|curl|keratin|beard|moustache|mustache/i },
  { type: "hair-care", concern: "hair-care" },
  { type: "hair-care", concern: "hair-loss" },
  { type: "hair-care", concern: "dandruff-seb-derm" },
  { type: "sunscreen", name: /\bspf\b|sunscreen|sun ?block|sun (cream|lotion|spray|fluid|stick|protect|care|milk|gel)|güne[sş]|solaire|sonnen|solare|protector solar|zonnebrand|\bfactor \d|uv (fluid|defen[cs]e|shield|essence|aqua)/i },
  { type: "sunscreen", concern: "sun-protection" },
  { type: "eye-care", name: /\beyes?\b(?! ?makeup)|under[- ]eye|contour des yeux|augen|göz/i },
  { type: "lip-care", name: /\blips?\b|dudak|lèvres|lippen|labbra|labios|chapstick|lip balm|carmex/i },
  { type: "masks", name: /\bmasks?\b|masque|maske|maschera|mascarilla|sleeping pack|wash-?off pack|\bpeel-?off\b/i },
  // Body wash and hand soap before face cleansers: "Body Wash" is body care.
  { type: "body-care", name: /\bbody\b|hand ?(cream|wash|soap|lotion|sanitizer)|\bhands?\b|\bfoot\b|\bfeet\b|shower|duş|douche|doccia|ducha|duschgel|bath|vücut|corps|körper|corpo|cuerpo|handzeep|crème mains|el kremi|baby (wash|lotion|oil)/i },
  { type: "cleansers", name: /cleanser|cleansing|face ?wash|facial wash|micellar|micellaire|make-?up remover|makeup remov|demaquill|démaquill|nettoyant|reinigung|temizle|detergente|limpiador|limpiadora|foaming (wash|gel)|\bsoap\b|savon|seife|sabun|\bwash\b/i },
  { type: "cleansers", form: /^SOAP|BAR/ },
  // After the name rules: an acne body wash or an SPF lotion filed with the
  // SHAMPOO dosage form isn't hair care.
  { type: "hair-care", form: /SHAMPOO/ },
  { type: "toners", name: /\btoner\b|\btonic\b|tonique|tónico|tonico|gesichtswasser|\bessence\b|\bmist\b|\bpads?\b|tonik/i },
  { type: "serums", name: /\bserum\b|sérum|siero|serumu|ampoule|ampule|booster|concentrate|\bdrops\b|exfoliant|exfoliat|\bpeel\b|\bbha\b|\baha\b|retinol|niacinamide \d|\bscrub\b|pore minimi[sz]er/i },
  // Medicated OTC products the name alone doesn't place (Adapalene gel,
  // miconazole powder, pimple patches) go by the concern they're listed for.
  { type: "treatments", name: /pimple|acne|blemish|fung(us|al)|miconazole|clotrimazole|terbinafine|tolnaftate|\bscar\b|wart|hydrocortisone|itch|bite|calamine|pramoxine|skin protectant|zinc oxide|chafing|diphenhydramine/i },
  { type: "treatments", concern: "acne" },
  { type: "treatments", concern: "antifungal" },
  { type: "treatments", concern: "itch-relief" },
  { type: "moisturizers", name: /petroleum|petrolatum|\bjelly\b|diaper/i },
  { type: "moisturizers", name: /moisturi[sz]|\bcream\b|crème|creme|krem|crema|\blotion\b|\bbalm\b|baume|\bgel\b|emulsion|nemlendirici|feuchtigkeit|hydratant|idratante|hidratante|day care|night care|ointment|salve|\bbutter\b/i },
  { type: "moisturizers", form: /CREAM|LOTION|OINTMENT|EMULSION|BALM|SALVE/ },
];

// Product types a Dry Skin & Eczema listing fits even with no tracked active
// (a plain moisturizer, a lip balm). A cosmetic with no tracked active of any
// other type (makeup, perfume, a deodorant) has its page but stays off that
// concern's listing (listing-rules.ts) and leads with its type instead.
export const DRY_SKIN_TYPES: ReadonlySet<string> = new Set(["moisturizers", "body-care", "lip-care", "eye-care"]);

export function classifyProductType(p: { brandName: string; dosageForm: string | null; concernIds: string[] }): ProductTypeId {
  const form = (p.dosageForm ?? "").toUpperCase();
  for (const r of RULES) {
    if (r.name && r.name.test(p.brandName)) return r.type;
    if (r.form && form && r.form.test(form)) return r.type;
    if (r.concern && p.concernIds.includes(r.concern)) return r.type;
  }
  return "other";
}

// Drug or cosmetic, as the label tells it: an FDA-listed OTC product carries
// a Drug Facts panel and has to meet its monograph; everything else here is a
// cosmetic (ingredient list only, no claim to treat). Rx rows never reach a
// consumer listing (lib/queries.ts OTC_ONLY) but are named for completeness.
export type RegulatoryKind = "rx" | "otc-drug" | "cosmetic";

export function regulatoryKind(p: { isRx?: boolean; dataSource: string }): RegulatoryKind {
  if (p.isRx) return "rx";
  return p.dataSource === "openfda" || p.dataSource === "dailymed" ? "otc-drug" : "cosmetic";
}

export const REGULATORY_KIND_LABEL: Record<RegulatoryKind, { label: string; title: string }> = {
  rx: { label: "Prescription", title: "Prescription only: a dermatologist or other prescriber decides if it suits you." },
  "otc-drug": { label: "OTC drug", title: "Sold over the counter as a drug: it has a Drug Facts label and must meet FDA rules for its active ingredient." },
  cosmetic: { label: "Cosmetic", title: "A cosmetic: it lists its ingredients but makes no claim to treat a condition, and the FDA doesn't review it before sale." },
};
