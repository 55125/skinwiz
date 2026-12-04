// Hand-picked "X vs Y" pages (/vs/<slug>): the comparisons people search for,
// each with a short, honest verdict up front and our catalog's facts under it.
//
// Why a curated list and not every pair: thousands of generated pair pages
// would be thin, near-duplicate content (the problem the Oct 2026 SEO work
// cleaned up). Each pair here is one a real shopper is deciding between, and
// its verdict is written by hand.
//
// Writing rules (same as db/active-uses.ts and the active summaries):
// - Lead with the decision: "Choose A if ...", "Choose B if ...". Say when
//   neither is clearly better. A side doesn't have to win.
// - Drug actives: only what their FDA monograph or approved label says.
//   Cosmetic ingredients: "the look of ...", no treat/cure/prevent claims.
// - Every claim that isn't shown from our own catalog data on the page has a
//   source in `sources`. If a difference can't be sourced, leave it out.
// - `checked` is the date the verdict and sources were last checked. When a
//   label, monograph or study changes, re-check the affected pair and update
//   the date; don't bump the date without re-checking.
// Not yet reviewed by a dermatologist, like the ingredient summaries.

export type VersusSource = { label: string; url: string };

export type VersusPair = {
  slug: string;
  /**
   * "ingredient": both sides are ingredient ids. "product": both are product ids.
   * "rx": each side is "rx:<generic name>" (prescription catalog) or "ing:<ingredient id>".
   * "store": a is the name-brand product id, b the equivalence group slug (/same/<slug>)
   * holding its store-brand twins.
   */
  kind: "ingredient" | "product" | "rx" | "store";
  a: string;
  b: string;
  /** Display names, as a shopper would type them. */
  aName: string;
  bName: string;
  /** The buying decision this page answers. */
  decision: string;
  chooseA: string;
  chooseB: string;
  /** When either works, using both, or when switching isn't worth it. */
  either?: string;
  /** The same job done with each, in plain steps. */
  sameJob: string;
  sources: VersusSource[];
  /** ISO date the verdict and sources were checked. */
  checked: string;
};

const CHECKED = "2026-12-03";

export const S = {
  acneMonograph: { label: "21 CFR 333 subpart D: OTC topical acne drug products (eCFR)", url: "https://www.ecfr.gov/current/title-21/chapter-I/subchapter-D/part-333/subpart-D" },
  antifungalMonograph: { label: "21 CFR 333 subpart C: OTC topical antifungal drug products (eCFR)", url: "https://www.ecfr.gov/current/title-21/chapter-I/subchapter-D/part-333/subpart-C" },
  dandruffMonograph: { label: "21 CFR 358 subpart H: OTC dandruff, seborrheic dermatitis and psoriasis drug products (eCFR)", url: "https://www.ecfr.gov/current/title-21/chapter-I/subchapter-D/part-358/subpart-H" },
  antiperspirantMonograph: { label: "21 CFR 350: OTC antiperspirant drug products (eCFR)", url: "https://www.ecfr.gov/current/title-21/chapter-I/subchapter-D/part-350" },
  zirconiumAerosol: { label: "FDA: Prohibited and restricted ingredients in cosmetics (zirconium in aerosols, 21 CFR 700.16)", url: "https://www.fda.gov/cosmetics/cosmetics-laws-regulations/prohibited-restricted-ingredients-cosmetics" },
  skinProtectantMonograph: { label: "21 CFR 347: OTC skin protectant drug products (eCFR)", url: "https://www.ecfr.gov/current/title-21/chapter-I/subchapter-D/part-347" },
  fdaAha: { label: "FDA: Alpha hydroxy acids in cosmetics", url: "https://www.fda.gov/cosmetics/cosmetic-ingredients/alpha-hydroxy-acids" },
  fdaAhaGuidance: { label: "FDA guidance: Labeling for cosmetics containing alpha hydroxy acids (Sunburn Alert)", url: "https://www.fda.gov/regulatory-information/search-fda-guidance-documents/guidance-industry-labeling-cosmetics-containing-alpha-hydroxy-acids" },
  fdaBha: { label: "FDA: Beta hydroxy acids in cosmetics", url: "https://www.fda.gov/cosmetics/cosmetic-ingredients/beta-hydroxy-acids" },
  sunscreenRule2019: { label: "FDA proposed rule on OTC sunscreens, 84 FR 6204 (Feb 26, 2019)", url: "https://www.federalregister.gov/documents/2019/02/26/2019-03019/sunscreen-drug-products-for-over-the-counter-human-use" },
  matta2020: { label: "Matta MK et al. Sunscreen application and plasma concentrations of active ingredients. JAMA 2020;323(3):256-267", url: "https://jamanetwork.com/journals/jama/fullarticle/2759002" },
  bakuchiolRct: { label: "Dhaliwal S et al. Bakuchiol vs retinol for facial photoageing, randomized double-blind trial. Br J Dermatol 2019;180(2):289-296", url: "https://pubmed.ncbi.nlm.nih.gov/29947134/" },
  aadDandruff: { label: "American Academy of Dermatology: How to treat dandruff", url: "https://www.aad.org/public/everyday-care/hair-scalp-care/scalp/treat-dandruff" },
  lamisilLabel: { label: "Lamisil AT cream Drug Facts (DailyMed)", url: "https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=a9f8dfc5-8891-43bd-8fd9-9c61d78f2e64" },
  euHydroquinone: { label: "EU Cosmetics Regulation 1223/2009, Annex II (consolidated)", url: "https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:02009R1223-20260518" },
  aadAcne2024: { label: "Reynolds RV et al. Guidelines of care for the management of acne vulgaris. J Am Acad Dermatol 2024;90(5):1006.e1-30 (AAD)", url: "https://pubmed.ncbi.nlm.nih.gov/38300170/" },
  tazorac: { label: "Tazorac (tazarotene) gel prescribing information (DailyMed)", url: "https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=4e4e4b81-420e-4492-8a74-80b692a80057" },
  cares505g: { label: "FDA: Over-the-counter monograph reform under the CARES Act (section 505G)", url: "https://www.fda.gov/drugs/over-counter-otc-nonprescription-drugs/over-counter-monograph-reform-cares-act" },
} satisfies Record<string, VersusSource>;

// Store-brand pages share one honest template: the drug is the same by FDA
// rule, so the choice comes down to the inactive ingredients and price.
function storePair(slug: string, productId: string, groupSlug: string, brand: string, what: string): VersusPair[] {
  return [
    {
      slug,
      kind: "store",
      a: productId,
      b: groupSlug,
      aName: brand,
      bName: `Store-brand ${what}`,
      decision: `Is a store-brand ${what} the same?`,
      chooseA: "you prefer how it feels, or a store version lists an ingredient you react to. Check the allergen notes below.",
      chooseB: "it costs less where you shop. Store versions listed here have the same active ingredient at the same strength, in the same form.",
      either: "The active ingredient is held to the same FDA standard either way. Only the inactive ingredients differ, and those matter mainly if you react to one of them.",
      sameJob: "Use either exactly as its Drug Facts label says. The directions are the same, because the drug is the same.",
      sources: [],
      checked: CHECKED,
    },
  ];
}

export const VERSUS_PAIRS: VersusPair[] = [
  // --- Acne ------------------------------------------------------------------
  {
    slug: "benzoyl-peroxide-vs-salicylic-acid",
    kind: "ingredient",
    a: "benzoyl-peroxide",
    b: "salicylic-acid",
    aName: "Benzoyl peroxide",
    bName: "Salicylic acid",
    decision: "Picking an over-the-counter acne treatment",
    chooseA: "your breakouts are mostly red, inflamed pimples. It reduces acne-causing bacteria, which salicylic acid doesn't target. It bleaches towels, pillowcases and clothes, so plan for that.",
    chooseB: "your breakouts are mostly blackheads, whiteheads and clogged pores, or benzoyl peroxide has been too drying. Salicylic acid is oil-soluble and works inside pores.",
    either: "They're often used together, such as one in a cleanser and the other left on. Using both at once can be drying, so start with one.",
    sameJob: "Both are FDA monograph acne actives sold as cleansers, gels and spot treatments. Benzoyl peroxide is permitted at 2.5% to 10%, salicylic acid at 0.5% to 2%.",
    sources: [S.acneMonograph, S.fdaBha],
    checked: CHECKED,
  },
  {
    slug: "adapalene-vs-retinol",
    kind: "ingredient",
    a: "adapalene",
    b: "retinol-cosmetic",
    aName: "Adapalene (Differin)",
    bName: "Retinol",
    decision: "Choosing a retinoid you can buy without a prescription",
    chooseA: "acne is the main goal. Adapalene 0.1% is an FDA-approved OTC acne drug, the only retinoid you can buy for acne without a prescription.",
    chooseB: "you want a cosmetic for the look of fine lines, texture and uneven tone, in a serum or moisturizer. Retinol is a cosmetic ingredient, so it makes no acne-treatment claims and strengths vary by brand.",
    either: "Both can cause dryness and peeling in the first weeks, and neither is usually layered with the other. If you're pregnant or trying to be, check the pregnancy notes on each ingredient page first.",
    sameJob: "Adapalene comes in one OTC strength (0.1% gel) used once a day on the whole area prone to acne. Retinol is sold at many strengths, often without the percentage on the label.",
    sources: [S.acneMonograph],
    checked: CHECKED,
  },
  {
    slug: "retinol-vs-retinal",
    kind: "ingredient",
    a: "retinol-cosmetic",
    b: "retinal",
    aName: "Retinol",
    bName: "Retinal (retinaldehyde)",
    decision: "Choosing a cosmetic vitamin A serum",
    chooseA: "you're new to retinoids or want the most choice. Far more products use retinol, at a wide range of strengths and prices.",
    chooseB: "you already tolerate retinol and want a stronger cosmetic option. Retinal is one conversion step closer to retinoic acid, the form skin actually uses.",
    either: "Both are cosmetic ingredients with no OTC drug status, and both can irritate at first. Start slowly with either one.",
    sameJob: "Both are used at night in serums and creams, a few times a week at first. Our catalog counts below show how much more choice there is with retinol.",
    sources: [],
    checked: CHECKED,
  },
  {
    slug: "retinol-vs-bakuchiol",
    kind: "ingredient",
    a: "retinol-cosmetic",
    b: "bakuchiol",
    aName: "Retinol",
    bName: "Bakuchiol",
    decision: "Choosing between retinol and a plant-based alternative",
    chooseA: "you want the ingredient with the longer track record for the look of fine lines and uneven tone, and your skin handles it.",
    chooseB: "retinol has made your skin sting or peel, or you'd rather not use a retinoid. Bakuchiol is plant-derived and isn't a retinoid.",
    either: "The best head-to-head study is small: 44 people for 12 weeks. Bakuchiol twice a day and retinol 0.5% once a day gave similar results, and retinol caused more scaling and stinging. Larger studies haven't confirmed it yet.",
    sameJob: "In that trial, both were 0.5% creams. Bakuchiol was applied morning and night, and retinol at night only.",
    sources: [S.bakuchiolRct],
    checked: CHECKED,
  },
  {
    slug: "azelaic-acid-vs-niacinamide",
    kind: "ingredient",
    a: "azelaic-acid",
    b: "niacinamide",
    aName: "Azelaic acid",
    bName: "Niacinamide",
    decision: "Choosing a gentle ingredient for redness and marks",
    chooseA: "acne bumps, acne marks or redness are the main concern. In cosmetic products it targets the look of redness, dark marks and uneven tone. Prescription strengths (15% to 20%) treat acne and rosacea.",
    chooseB: "you want an easygoing all-rounder for oiliness, the look of pores and uneven tone. It's in far more products and rarely stings.",
    either: "They're often used together, and some products combine them.",
    sameJob: "Over-the-counter azelaic acid products are cosmetics, usually 10% or less. Niacinamide is commonly 2% to 10% in serums and moisturizers.",
    sources: [],
    checked: CHECKED,
  },
  // --- Exfoliating acids -----------------------------------------------------
  {
    slug: "glycolic-acid-vs-salicylic-acid",
    kind: "ingredient",
    a: "glycolic-acid",
    b: "salicylic-acid",
    aName: "Glycolic acid (AHA)",
    bName: "Salicylic acid (BHA)",
    decision: "Choosing between an AHA and a BHA exfoliant",
    chooseA: "dullness, rough texture or sun spots are the goal. Glycolic acid is water-soluble and works on the skin's surface.",
    chooseB: "oily skin, blackheads or clogged pores are the goal. Salicylic acid is oil-soluble and works inside pores, and it's also an OTC acne drug.",
    either: "Both can make skin more sensitive to the sun, so FDA recommends a sunburn alert on AHA cosmetics and daily sunscreen while using either.",
    sameJob: "Both come as toners, serums, pads and cleansers. Salicylic acid sold for acne is limited to 0.5% to 2%. Glycolic acid strength in cosmetics isn't standardized.",
    sources: [S.fdaAha, S.fdaAhaGuidance, S.fdaBha, S.acneMonograph],
    checked: CHECKED,
  },
  {
    slug: "glycolic-acid-vs-lactic-acid",
    kind: "ingredient",
    a: "glycolic-acid",
    b: "lactic-acid",
    aName: "Glycolic acid",
    bName: "Lactic acid",
    decision: "Choosing an AHA exfoliant",
    chooseA: "your skin tolerates acids well and you want the stronger effect on texture. Glycolic is the smallest AHA, so it gets in faster and tends to sting more.",
    chooseB: "your skin is dry or sensitive. Lactic acid is a larger molecule that also draws in water, so it's usually gentler, and it's common in body lotions for very dry skin.",
    either: "Both are AHAs, so FDA's sunburn alert applies to both: wear sunscreen while using them and for a week after.",
    sameJob: "Both are sold as toners, serums, peels and lotions, at strengths that aren't standardized.",
    sources: [S.fdaAha, S.fdaAhaGuidance],
    checked: CHECKED,
  },
  {
    slug: "mandelic-acid-vs-glycolic-acid",
    kind: "ingredient",
    a: "mandelic-acid",
    b: "glycolic-acid",
    aName: "Mandelic acid",
    bName: "Glycolic acid",
    decision: "Choosing a gentler or stronger AHA",
    chooseA: "glycolic acid has been too irritating, or you want a gentler start. Mandelic acid is a much larger molecule, so it gets into skin more slowly.",
    chooseB: "you want the most-studied AHA and your skin handles it. Glycolic acid is in many more products.",
    either: "Both are AHAs, so wear sunscreen while using either.",
    sameJob: "Both are sold as serums, toners and peels. Neither has a standardized cosmetic strength.",
    sources: [S.fdaAha],
    checked: CHECKED,
  },
  {
    slug: "urea-vs-lactic-acid",
    kind: "ingredient",
    a: "urea",
    b: "lactic-acid",
    aName: "Urea",
    bName: "Lactic acid",
    decision: "Choosing a lotion for very dry, rough or bumpy skin",
    chooseA: "you're dealing with thick, rough or cracked skin, such as heels, elbows or calluses. Higher-strength urea creams (20% and up) are made for that.",
    chooseB: "you want a body lotion for dryness and rough, bumpy patches that also exfoliates gently.",
    either: "Both draw water into the skin and loosen dead skin, and both can sting on cracked or broken skin. Either is a reasonable pick for rough, bumpy patches; choose by which one your skin tolerates.",
    sameJob: "Both are used once or twice a day in creams and lotions. Urea is often 10% for everyday dryness and 20% to 40% for thickened skin.",
    sources: [],
    checked: CHECKED,
  },
  // --- Brightening ---------------------------------------------------------
  {
    slug: "niacinamide-vs-vitamin-c",
    kind: "ingredient",
    a: "niacinamide",
    b: "vitamin-c",
    aName: "Niacinamide",
    bName: "Vitamin C",
    decision: "Choosing one serum for tone and texture",
    chooseA: "your skin is sensitive or oily, or redness and the look of pores bother you most. Niacinamide is stable and rarely stings.",
    chooseB: "dark spots and dullness are the goal and you want an antioxidant to wear in the morning under sunscreen. Pure vitamin C (ascorbic acid) breaks down with air and light, so packaging matters, and low-pH formulas can sting.",
    either: "You don't have to choose. The old advice not to combine them doesn't hold up for normal skincare use.",
    sameJob: "Niacinamide serums are usually 2% to 10%. Vitamin C serums are often 10% to 20% ascorbic acid or one of its gentler derivatives.",
    sources: [],
    checked: CHECKED,
  },
  {
    slug: "tranexamic-acid-vs-hydroquinone",
    kind: "ingredient",
    a: "tranexamic-acid",
    b: "hydroquinone",
    aName: "Tranexamic acid",
    bName: "Hydroquinone",
    decision: "Choosing a treatment for stubborn dark patches",
    chooseA: "you want something you can buy over the counter. Topical tranexamic acid is a cosmetic ingredient used for the look of dark patches and uneven tone.",
    chooseB: "a dermatologist prescribes it. Since the 2020 CARES Act reform, hydroquinone is prescription-only in the US, and the EU bans it in cosmetics.",
    either: "Hydroquinone products still sold over the counter in the US are older labels or imports that can't legally be sold. For melasma, a dermatologist is the right starting point.",
    sameJob: "Prescription hydroquinone is typically 4%. Tranexamic acid serums are usually 2% to 5%.",
    sources: [S.cares505g, S.euHydroquinone],
    checked: CHECKED,
  },
  // --- Sunscreen -------------------------------------------------------------
  {
    slug: "zinc-oxide-vs-titanium-dioxide",
    kind: "ingredient",
    a: "zinc-oxide",
    b: "titanium-dioxide",
    aName: "Zinc oxide",
    bName: "Titanium dioxide",
    decision: "Choosing a mineral sunscreen",
    chooseA: "you want one mineral filter that covers both UVB and the long UVA rays. Zinc oxide covers long UVA better than titanium dioxide does.",
    chooseB: "you're comparing combined formulas. Titanium dioxide is strong against UVB and shorter UVA, so it's usually paired with zinc oxide rather than used alone.",
    either: "These are the only two filters FDA proposed in 2019 as generally recognized as safe and effective. Either is fine; the full formula and SPF matter more than which mineral it uses.",
    sameJob: "Both are FDA monograph sunscreen filters, allowed up to 25% each, and are often combined in one product.",
    sources: [S.sunscreenRule2019],
    checked: CHECKED,
  },
  {
    slug: "zinc-oxide-vs-avobenzone",
    kind: "ingredient",
    a: "zinc-oxide",
    b: "avobenzone",
    aName: "Zinc oxide (mineral)",
    bName: "Avobenzone (chemical)",
    decision: "Choosing between mineral and chemical sunscreen",
    chooseA: "you have sensitive skin, you're buying for kids, or you want a filter FDA has proposed as safe and effective. Zinc oxide can leave a white cast, especially on deeper skin tones.",
    chooseB: "you want a sheer, lightweight finish with no white cast. Avobenzone is the main long-UVA filter in US chemical sunscreens. It breaks down in sunlight unless the formula stabilizes it, and it's on our contact allergen list.",
    either: "In 2019 FDA asked for more safety data on avobenzone and other chemical filters, and a 2020 study found they're absorbed into the blood. That doesn't mean they're harmful. The best sunscreen is the one you'll wear every day.",
    sameJob: "Both are FDA monograph sunscreen filters. Zinc oxide is allowed up to 25%, avobenzone up to 3%, and avobenzone is always combined with other filters.",
    sources: [S.sunscreenRule2019, S.matta2020],
    checked: CHECKED,
  },
  // --- Scalp and fungal -------------------------------------------------------
  {
    slug: "ketoconazole-vs-pyrithione-zinc",
    kind: "ingredient",
    a: "ketoconazole",
    b: "pyrithione-zinc",
    aName: "Ketoconazole",
    bName: "Pyrithione zinc",
    decision: "Choosing a dandruff shampoo",
    chooseA: "an everyday dandruff shampoo hasn't been enough. Ketoconazole 1% is an antifungal aimed at the scalp yeast behind dandruff, usually used a couple of times a week.",
    chooseB: "you want an easy, widely sold shampoo for regular use. Pyrithione zinc is in far more shampoos, conditioners and soaps.",
    either: "The American Academy of Dermatology suggests alternating shampoos with different actives if one isn't working, and leaving them on the scalp for a few minutes before rinsing.",
    sameJob: "Both are lathered into the scalp and left on briefly. Ketoconazole 1% is sold under its own approved label. Pyrithione zinc is a monograph dandruff active at 0.3% to 2% in rinse-off products.",
    sources: [S.aadDandruff, S.dandruffMonograph],
    checked: CHECKED,
  },
  {
    slug: "ketoconazole-vs-selenium-sulfide",
    kind: "ingredient",
    a: "ketoconazole",
    b: "selenium-sulfide",
    aName: "Ketoconazole",
    bName: "Selenium sulfide",
    decision: "Choosing a stronger dandruff shampoo",
    chooseA: "you want an antifungal shampoo you use a couple of times a week. Check the full ingredient lists, since formulas differ more than the actives.",
    chooseB: "ketoconazole hasn't helped or you want to rotate actives. Selenium sulfide 1% is a monograph dandruff active that also slows flaking.",
    either: "Both target the scalp yeast linked to dandruff. The AAD suggests alternating actives if one stops working. Neither is clearly better for everyone.",
    sameJob: "Both are left on the scalp for a few minutes, then rinsed. OTC strengths are 1% for each.",
    sources: [S.aadDandruff, S.dandruffMonograph],
    checked: CHECKED,
  },
  {
    slug: "terbinafine-vs-clotrimazole",
    kind: "ingredient",
    a: "terbinafine",
    b: "clotrimazole",
    aName: "Terbinafine (Lamisil)",
    bName: "Clotrimazole (Lotrimin)",
    decision: "Choosing an athlete's foot cream",
    chooseA: "you want a shorter course. For athlete's foot between the toes, the Lamisil AT label says twice a day for 1 week; the bottom or sides of the foot take 2 weeks.",
    chooseB: "you'd rather have the more widely sold option, including store brands. Clotrimazole 1% treats athlete's foot, jock itch and ringworm, but athlete's foot takes 4 weeks.",
    either: "Neither cream treats nail or scalp fungus. See a doctor for those, or if the rash isn't better within the time on the label.",
    sameJob: "Both are 1% creams applied twice a day to clean, dry skin. The difference is how long the label tells you to keep going.",
    sources: [S.lamisilLabel, S.antifungalMonograph],
    checked: CHECKED,
  },
  {
    slug: "clotrimazole-vs-miconazole",
    kind: "ingredient",
    a: "clotrimazole",
    b: "miconazole-nitrate",
    aName: "Clotrimazole",
    bName: "Miconazole",
    decision: "Choosing an antifungal for athlete's foot, jock itch or ringworm",
    chooseA: "you want a cream. Clotrimazole 1% is mostly sold as creams.",
    chooseB: "you want a powder or spray for feet, shoes or skin folds. Miconazole 2% comes in more of those forms.",
    either: "This is a near-tie. Both are azole antifungals with the same monograph uses and the same label durations: 4 weeks for athlete's foot and ringworm, 2 weeks for jock itch. Pick by form and price.",
    sameJob: "Both are applied twice a day to clean, dry skin. Clotrimazole is 1% and miconazole 2%, which are each one's only monograph strength.",
    sources: [S.antifungalMonograph],
    checked: CHECKED,
  },
  // --- Itch -------------------------------------------------------------------
  {
    slug: "hydrocortisone-vs-diphenhydramine",
    kind: "ingredient",
    a: "hydrocortisone",
    b: "diphenhydramine",
    aName: "Hydrocortisone cream",
    bName: "Diphenhydramine cream (Benadryl)",
    decision: "Choosing an anti-itch cream",
    chooseA: "the itch comes with a red, inflamed rash, such as eczema, a reaction to jewelry or a bug bite that's swollen. Hydrocortisone calms inflammation as well as itch.",
    chooseB: "you want brief relief for a small, itchy bite or sting. Diphenhydramine is a topical antihistamine, and the itch relief is temporary.",
    either: "Diphenhydramine on the skin can itself cause an allergic rash, which is why it's on our contact allergen list. Its label says not to use it on large areas, on chickenpox or measles, or with other diphenhydramine products, including pills.",
    sameJob: "Both are external analgesics used up to 3 or 4 times a day. The monograph allows hydrocortisone at 0.25% to 1% and diphenhydramine at 1% to 2%.",
    sources: [],
    checked: CHECKED,
  },
  // --- Sweat ------------------------------------------------------------------
  {
    slug: "aluminum-zirconium-vs-aluminum-chlorohydrate",
    kind: "ingredient",
    a: "aluminum-zirconium-complex",
    b: "aluminum-chlorohydrate",
    aName: "Aluminum zirconium",
    bName: "Aluminum chlorohydrate",
    decision: "Choosing an antiperspirant",
    chooseA: "you want a solid, gel or roll-on and sweat more than average. Aluminum zirconium compounds are common in solids and gels, including some \"clinical strength\" sticks.",
    chooseB: "you want a spray. Zirconium isn't allowed in aerosols, so every antiperspirant spray uses aluminum chlorohydrate or a similar salt.",
    either: "For heavy sweating that these don't control, aluminum chloride products (such as Certain Dri) or a dermatologist visit are the next step.",
    sameJob: "Both are applied to dry underarms, best at night. The monograph allows aluminum chlorohydrate up to 25% and aluminum zirconium up to 20%.",
    sources: [S.antiperspirantMonograph, S.zirconiumAerosol],
    checked: CHECKED,
  },
  // --- Dry skin -----------------------------------------------------------------
  {
    slug: "petrolatum-vs-lanolin",
    kind: "ingredient",
    a: "petrolatum",
    b: "lanolin",
    aName: "Petrolatum (petroleum jelly)",
    bName: "Lanolin",
    decision: "Choosing an ointment for dry, chapped skin and lips",
    chooseA: "you have sensitive or allergy-prone skin. Plain petrolatum almost never causes allergic reactions and seals in moisture well.",
    chooseB: "you prefer a softer, wool-derived balm and you know lanolin doesn't bother you. Lanolin is a known contact allergen for some people, especially with eczema.",
    either: "Both are FDA skin protectants. Some products, such as Aquaphor, contain both.",
    sameJob: "Both are applied as a thin layer on chapped skin, lips or cracked heels. The skin protectant monograph allows petrolatum at 30% to 100% and lanolin at 12.5% to 50%.",
    sources: [S.skinProtectantMonograph],
    checked: CHECKED,
  },

  // --- Products ---------------------------------------------------------------
  {
    slug: "aquaphor-vs-cerave-healing-ointment",
    kind: "product",
    a: "10356-101",
    b: "49967-500",
    aName: "Aquaphor Healing Ointment",
    bName: "CeraVe Healing Ointment",
    decision: "Choosing a healing ointment for dry, cracked skin",
    chooseA: "you want the classic. It's 41% petrolatum with mineral oil, panthenol and glycerin. It contains lanolin alcohol, so skip it if lanolin bothers you.",
    chooseB: "you react to lanolin. CeraVe's is 46.5% petrolatum with ceramides and hyaluronic acid and no lanolin. It uses phenoxyethanol as a preservative.",
    either: "Both are fragrance-free skin protectants that do the same basic job. Pick by the allergen rows below.",
    sameJob: "Both go on as a thin layer over chapped or cracked skin, lips, or minor cuts and scrapes.",
    sources: [S.skinProtectantMonograph],
    checked: CHECKED,
  },
  {
    slug: "differin-vs-neutrogena-adapalene",
    kind: "product",
    a: "0299-4910",
    b: "69968-0945",
    aName: "Differin Gel",
    bName: "Neutrogena Evenly Clear Adapalene Gel",
    decision: "Choosing an adapalene gel",
    chooseA: "it costs less where you shop, or you prefer the original brand.",
    chooseB: "it costs less where you shop. Compare the price per ounce, since tube sizes differ.",
    either: "Switching probably isn't worth worrying about. Both are 0.1% adapalene gel with nearly identical inactive ingredients, the same methylparaben preservative included.",
    sameJob: "Both are applied once a day as a thin layer over the whole area prone to acne, not just on spots.",
    sources: [],
    checked: CHECKED,
  },
  {
    slug: "nizoral-vs-head-and-shoulders",
    kind: "product",
    a: "55505-196",
    b: "84126-219",
    aName: "Nizoral Anti-Dandruff Shampoo",
    bName: "Head & Shoulders (Hydrating Coconut 2-in-1)",
    decision: "Choosing a dandruff shampoo",
    chooseA: "regular dandruff shampoo hasn't been enough, or fragrance bothers your scalp. Nizoral is 1% ketoconazole and fragrance-free.",
    chooseB: "you want an everyday 2-in-1 shampoo and conditioner. It's 1% pyrithione zinc. It has fragrance and the MCI/MI preservative, a common contact allergen.",
    either: "The AAD suggests alternating dandruff shampoos with different actives if one stops working, so many people keep both.",
    sameJob: "Both are lathered into the scalp and left for a few minutes before rinsing. Nizoral is usually used a couple of times a week.",
    sources: [S.aadDandruff],
    checked: CHECKED,
  },
  {
    slug: "nizoral-vs-selsun-blue",
    kind: "product",
    a: "55505-196",
    b: "41167-1651",
    aName: "Nizoral Anti-Dandruff Shampoo",
    bName: "Selsun Blue 2-in-1",
    decision: "Choosing a stronger dandruff shampoo",
    chooseA: "you want a fragrance-free formula. Nizoral is 1% ketoconazole.",
    chooseB: "you want to rotate to a different active. Selsun Blue 2-in-1 is 1% selenium sulfide. It has fragrance and DMDM hydantoin, a formaldehyde-releasing preservative.",
    either: "Both are 1% antifungal shampoos. The main differences are in the inactive ingredients below.",
    sameJob: "Both are left on the scalp for a few minutes and then rinsed.",
    sources: [S.aadDandruff, S.dandruffMonograph],
    checked: CHECKED,
  },
  {
    slug: "lamisil-vs-lotrimin",
    kind: "product",
    a: "61047-120",
    b: "11523-1125",
    aName: "Lamisil AT Cream",
    bName: "Lotrimin AF Cream (clotrimazole)",
    decision: "Choosing an athlete's foot cream",
    chooseA: "you want the shorter course: 1 week between the toes, per its label.",
    chooseB: "you don't mind a 4-week course for athlete's foot. Lotrimin AF cream is 1% clotrimazole, and generic clotrimazole creams are easy to find.",
    either: "Both creams are fragrance-free with short, similar inactive lists. Neither treats nail fungus.",
    sameJob: "Both are applied twice a day to clean, dry skin. Only the length of the course differs.",
    sources: [S.lamisilLabel, S.antifungalMonograph],
    checked: CHECKED,
  },

  // --- Prescription vs over the counter ------------------------------------
  // General facts only: never advice to start, stop or change a prescription.
  {
    slug: "tretinoin-vs-adapalene",
    kind: "rx",
    a: "rx:tretinoin",
    b: "ing:adapalene",
    aName: "Tretinoin (Retin-A)",
    bName: "Adapalene (Differin)",
    decision: "Prescription or over-the-counter retinoid",
    chooseA: "a prescriber recommends it. Tretinoin is prescription-only in the US and comes in many strengths and forms, from 0.01% to 0.1% in creams, gels and lotions.",
    chooseB: "you want to start without a prescription. Adapalene 0.1% gel is the one retinoid sold over the counter for acne.",
    either: "Both are retinoids, so they aren't used together. Both cause dryness and peeling at first, and both call for daily sunscreen. If you have a prescription, your prescriber's directions come first.",
    sameJob: "Both are applied once a day, usually at night, as a thin layer over the whole area prone to acne.",
    sources: [S.aadAcne2024, S.acneMonograph],
    checked: CHECKED,
  },
  {
    slug: "tretinoin-vs-retinol",
    kind: "rx",
    a: "rx:tretinoin",
    b: "ing:retinol-cosmetic",
    aName: "Tretinoin",
    bName: "Retinol",
    decision: "Prescription retinoid or a cosmetic one",
    chooseA: "a prescriber recommends it. Tretinoin is retinoic acid itself, the form skin uses, and it's an approved prescription drug.",
    chooseB: "you want a cosmetic for the look of fine lines and uneven tone without a prescription. Skin has to convert retinol before it acts, and cosmetics make no drug claims.",
    either: "Using both at once doubles the irritation without adding a plan. If you're pregnant or trying to be, ask your doctor before using either.",
    sameJob: "Both are used at night, a thin layer at a time, starting a few nights a week.",
    sources: [S.aadAcne2024],
    checked: CHECKED,
  },
  {
    slug: "tretinoin-vs-tazarotene",
    kind: "rx",
    a: "rx:tretinoin",
    b: "rx:tazarotene",
    aName: "Tretinoin",
    bName: "Tazarotene (Tazorac)",
    decision: "Two prescription retinoids",
    chooseA: "your prescriber wants the most widely used retinoid, with the most strengths, forms and generics.",
    chooseB: "your prescriber chooses it. Tazarotene is approved for acne and also for plaque psoriasis. Its label says it may harm an unborn baby and must not be used during pregnancy.",
    either: "This is your prescriber's decision, not a shopping choice. The facts below show what each comes in.",
    sameJob: "Both are applied as a thin layer once a day, usually at night.",
    sources: [S.tazorac, S.aadAcne2024],
    checked: CHECKED,
  },
  {
    slug: "clindamycin-vs-benzoyl-peroxide",
    kind: "rx",
    a: "rx:clindamycin phosphate",
    b: "ing:benzoyl-peroxide",
    aName: "Clindamycin",
    bName: "Benzoyl peroxide",
    decision: "Prescription antibiotic or over-the-counter acne wash",
    chooseA: "a prescriber recommends it. Clindamycin is a prescription antibiotic for acne, and acne guidelines advise against using it alone.",
    chooseB: "you want an over-the-counter option. Benzoyl peroxide reduces acne bacteria without the risk of antibiotic resistance.",
    either: "They're often prescribed together, sometimes in one gel, because benzoyl peroxide helps keep bacteria from becoming resistant to the antibiotic.",
    sameJob: "Clindamycin comes as a 1% gel, lotion, solution, foam or swab. Benzoyl peroxide comes as washes, gels and creams at 2.5% to 10%.",
    sources: [S.aadAcne2024, S.acneMonograph],
    checked: CHECKED,
  },
  {
    slug: "triamcinolone-vs-hydrocortisone",
    kind: "rx",
    a: "rx:triamcinolone acetonide",
    b: "ing:hydrocortisone",
    aName: "Triamcinolone",
    bName: "Hydrocortisone",
    decision: "Prescription steroid cream or over-the-counter",
    chooseA: "a prescriber recommends it. Triamcinolone is a prescription steroid that's several strength classes stronger than over-the-counter hydrocortisone.",
    chooseB: "you want something over the counter for mild itch and rashes. Hydrocortisone up to 1% is the mildest steroid class.",
    either: "Steroid strength runs from class 1 (strongest) to class 7 (mildest). Follow the label or your prescriber on where to use a stronger steroid and for how long.",
    sameJob: "Both are applied thinly to the rash, usually once or twice a day.",
    sources: [],
    checked: CHECKED,
  },
  {
    slug: "ketoconazole-2-percent-vs-1-percent",
    kind: "rx",
    a: "rx:ketoconazole",
    b: "ing:ketoconazole",
    aName: "Ketoconazole 2% (prescription)",
    bName: "Ketoconazole 1% (Nizoral, OTC)",
    decision: "Prescription or over-the-counter ketoconazole",
    chooseA: "a prescriber recommends it. The 2% shampoo, cream and foam are prescription products for conditions such as seborrheic dermatitis and fungal skin infections.",
    chooseB: "you're treating everyday dandruff. The 1% shampoo is sold over the counter.",
    either: "Same drug, different strength and uses. If the 1% shampoo isn't enough, that's a reason to see a dermatologist.",
    sameJob: "The shampoos are both lathered in and left on the scalp for a few minutes before rinsing.",
    sources: [S.aadDandruff],
    checked: CHECKED,
  },

  // --- Store brand vs name brand -------------------------------------------
  // b is the /same group: same active, same strength, same form.
  ...storePair("differin-vs-store-brand-adapalene", "0299-4910", "adapalene-0-1-percent-gel", "Differin Gel", "adapalene 0.1% gel"),
  ...storePair("lamisil-vs-store-brand-terbinafine", "61047-120", "terbinafine-1-percent-cream", "Lamisil AT Cream", "terbinafine 1% cream"),
  ...storePair("lotrimin-vs-store-brand-clotrimazole", "11523-1125", "clotrimazole-1-percent-cream", "Lotrimin AF Cream", "clotrimazole 1% cream"),
  ...storePair("lotrimin-ultra-vs-store-brand-butenafine", "11523-0082", "butenafine-1-percent-cream", "Lotrimin Ultra", "butenafine 1% cream"),
  ...storePair("cortizone-10-vs-store-brand-hydrocortisone", "41167-0035", "hydrocortisone-1-percent-cream", "Cortizone-10 Cream", "hydrocortisone 1% cream"),
  ...storePair("benadryl-cream-vs-store-brand", "69968-0223", "diphenhydramine-2-percent-and-zinc-acetate-0-1-percent-cream", "Benadryl Extra Strength Itch Cream", "diphenhydramine 2% cream"),
  ...storePair("aquaphor-vs-store-brand-healing-ointment", "10356-101", "petrolatum-41-percent-ointment", "Aquaphor Healing Ointment", "41% petrolatum healing ointment"),
  ...storePair("aveeno-eczema-vs-store-brand-oatmeal-cream", "69968-1006", "colloidal-oatmeal-1-percent-cream", "Aveeno Eczema Therapy Cream", "1% colloidal oatmeal cream"),
  ...storePair("desitin-vs-store-brand-diaper-cream", "69968-0061", "zinc-oxide-40-percent-paste", "Desitin Maximum Strength", "40% zinc oxide diaper paste"),
  ...storePair("caladryl-clear-vs-store-brand", "0187-5466", "pramoxine-1-percent-and-zinc-acetate-0-1-percent-lotion", "Caladryl Clear", "pramoxine anti-itch lotion"),
];

const BY_SLUG = new Map(VERSUS_PAIRS.map((p) => [p.slug, p]));

export function getVersusPair(slug: string): VersusPair | undefined {
  return BY_SLUG.get(slug);
}

/** Pairs that include this ingredient or product id, for "Compared with" links. */
export function versusPairsFor(kind: VersusPair["kind"], id: string): VersusPair[] {
  return VERSUS_PAIRS.filter((p) => p.kind === kind && (p.a === id || p.b === id));
}

export function versusTitle(p: VersusPair): string {
  return `${p.aName} vs ${p.bName}`;
}
