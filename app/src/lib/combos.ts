// Hand-picked "Can I use X with Y?" pages (/can-i-use/<slug>): the layering
// questions people search for, each answered in one line first.
//
// Same writing rules as lib/versus.ts: lead with the answer, cosmetic
// ingredients get "the look of" wording, every claim not shown from our own
// catalog has a source, and `checked` is when the answer was last checked.
// The page also shows how many products in our catalog already contain both,
// which is evidence the pair is commonly combined, not a safety rating.
// Consistent with the prescription retinoid guide (db/rx-retinoid-guide.ts).
// Not yet reviewed by a dermatologist.

import { S, type VersusSource } from "@/lib/versus";

export type ComboAnswer = "yes" | "separate" | "careful";

export const ANSWER_LABEL: Record<ComboAnswer, string> = {
  yes: "Yes",
  separate: "Yes, at different times",
  careful: "Yes, with care",
};

export type ComboPair = {
  slug: string;
  a: string;
  b: string;
  aName: string;
  bName: string;
  answer: ComboAnswer;
  /** One or two sentences under the answer: why. */
  why: string;
  /** How people usually fit both in, as short steps. */
  how: string[];
  sources: VersusSource[];
  checked: string;
};

const CHECKED = "2026-12-04";

export const COMBO_PAIRS: ComboPair[] = [
  {
    slug: "retinol-with-vitamin-c",
    a: "retinol-cosmetic",
    b: "vitamin-c",
    aName: "Retinol",
    bName: "Vitamin C",
    answer: "separate",
    why: "Both can sting or dry the skin at first, so most routines split them: vitamin C in the morning, retinol at night.",
    how: ["Morning: vitamin C serum, moisturizer, then sunscreen.", "Night: retinol, then moisturizer.", "Start one of them first and add the other once your skin is used to it."],
    sources: [],
    checked: CHECKED,
  },
  {
    slug: "retinol-with-niacinamide",
    a: "retinol-cosmetic",
    b: "niacinamide",
    aName: "Retinol",
    bName: "Niacinamide",
    answer: "yes",
    why: "Niacinamide is gentle and rarely stings, and many retinol products already contain it.",
    how: ["Use them together at night, or niacinamide in the morning and retinol at night.", "Moisturizer on top helps with retinol dryness."],
    sources: [],
    checked: CHECKED,
  },
  {
    slug: "retinol-with-glycolic-acid",
    a: "retinol-cosmetic",
    b: "glycolic-acid",
    aName: "Retinol",
    bName: "Glycolic acid",
    answer: "separate",
    why: "Together they add up to more dryness and irritation. Most people keep them to different nights.",
    how: ["Alternate nights: retinol one night, glycolic acid another.", "Skip the acid while you're getting used to retinol.", "Wear sunscreen daily: FDA recommends a sunburn alert on AHA products."],
    sources: [S.fdaAhaGuidance],
    checked: CHECKED,
  },
  {
    slug: "retinol-with-salicylic-acid",
    a: "retinol-cosmetic",
    b: "salicylic-acid",
    aName: "Retinol",
    bName: "Salicylic acid",
    answer: "separate",
    why: "Both are drying. A salicylic acid cleanser is usually fine, but leave-on salicylic acid and retinol are best on different nights.",
    how: ["Salicylic acid cleanser or toner in the morning, retinol at night.", "Or alternate nights if you use a leave-on salicylic acid product."],
    sources: [S.fdaBha],
    checked: CHECKED,
  },
  {
    slug: "adapalene-with-benzoyl-peroxide",
    a: "adapalene",
    b: "benzoyl-peroxide",
    aName: "Adapalene",
    bName: "Benzoyl peroxide",
    answer: "yes",
    why: "This is one of the most recommended acne pairings. The two are approved together in one product (Differin Epiduo, adapalene 0.1% with benzoyl peroxide 2.5%), and acne guidelines recommend combining a retinoid with benzoyl peroxide.",
    how: ["Use a combined product, or a benzoyl peroxide wash in the morning and adapalene at night.", "Expect dryness in the first weeks. A fragrance-free moisturizer helps.", "Benzoyl peroxide bleaches towels and pillowcases."],
    sources: [S.aadAcne2024],
    checked: CHECKED,
  },
  {
    slug: "niacinamide-with-vitamin-c",
    a: "niacinamide",
    b: "vitamin-c",
    aName: "Niacinamide",
    bName: "Vitamin C",
    answer: "yes",
    why: "Many serums combine them. If pure vitamin C stings, use them at different times of day.",
    how: ["Vitamin C serum, then niacinamide, then moisturizer and sunscreen in the morning.", "Or vitamin C in the morning and niacinamide at night."],
    sources: [],
    checked: CHECKED,
  },
  {
    slug: "vitamin-c-with-glycolic-acid",
    a: "vitamin-c",
    b: "glycolic-acid",
    aName: "Vitamin C",
    bName: "Glycolic acid",
    answer: "careful",
    why: "Both are acidic, and stacking them often stings. Most routines use vitamin C in the morning and the acid at night.",
    how: ["Morning: vitamin C, moisturizer, sunscreen.", "Night: glycolic acid a few times a week.", "Wear sunscreen daily while using an AHA."],
    sources: [S.fdaAhaGuidance],
    checked: CHECKED,
  },
  {
    slug: "niacinamide-with-salicylic-acid",
    a: "niacinamide",
    b: "salicylic-acid",
    aName: "Niacinamide",
    bName: "Salicylic acid",
    answer: "yes",
    why: "A common pairing for oily or blemish-prone skin. Niacinamide is gentle, and many acne products contain both.",
    how: ["Salicylic acid cleanser or toner first, then a niacinamide serum, then moisturizer."],
    sources: [S.fdaBha],
    checked: CHECKED,
  },
  {
    slug: "hyaluronic-acid-with-retinol",
    a: "hyaluronic-acid",
    b: "retinol-cosmetic",
    aName: "Hyaluronic acid",
    bName: "Retinol",
    answer: "yes",
    why: "Hyaluronic acid draws water into the skin and rarely irritates, so it pairs easily with retinol.",
    how: ["Night: retinol, then a hyaluronic acid serum or moisturizer.", "Many retinol creams already contain it."],
    sources: [],
    checked: CHECKED,
  },
  {
    slug: "benzoyl-peroxide-with-salicylic-acid",
    a: "benzoyl-peroxide",
    b: "salicylic-acid",
    aName: "Benzoyl peroxide",
    bName: "Salicylic acid",
    answer: "careful",
    why: "They work in different ways and are often used together, but both are drying. Start with one.",
    how: ["Use one in a cleanser and the other as a leave-on treatment.", "Or alternate days if your skin gets dry or flaky."],
    sources: [S.acneMonograph],
    checked: CHECKED,
  },
  {
    slug: "glycolic-acid-with-salicylic-acid",
    a: "glycolic-acid",
    b: "salicylic-acid",
    aName: "Glycolic acid",
    bName: "Salicylic acid",
    answer: "careful",
    why: "Some products combine an AHA and a BHA. Layering two separate acid products is a lot for most skin.",
    how: ["Pick one combined product, or alternate days.", "Wear sunscreen daily: both can make skin more sensitive to the sun."],
    sources: [S.fdaAha, S.fdaBha],
    checked: CHECKED,
  },
  {
    slug: "azelaic-acid-with-niacinamide",
    a: "azelaic-acid",
    b: "niacinamide",
    aName: "Azelaic acid",
    bName: "Niacinamide",
    answer: "yes",
    why: "Both are gentle options for the look of redness and marks, and some products combine them.",
    how: ["Apply azelaic acid, then niacinamide or a moisturizer that contains it."],
    sources: [],
    checked: CHECKED,
  },
  {
    slug: "vitamin-c-with-sunscreen",
    a: "vitamin-c",
    b: "zinc-oxide",
    aName: "Vitamin C",
    bName: "Sunscreen (zinc oxide)",
    answer: "yes",
    why: "This is the most common morning pairing. Vitamin C goes on first and sunscreen on top. Vitamin C doesn't replace sunscreen.",
    how: ["Vitamin C serum, moisturizer if you use one, then sunscreen last."],
    sources: [],
    checked: CHECKED,
  },
  {
    slug: "tranexamic-acid-with-niacinamide",
    a: "tranexamic-acid",
    b: "niacinamide",
    aName: "Tranexamic acid",
    bName: "Niacinamide",
    answer: "yes",
    why: "Both are gentle ingredients for the look of dark patches and uneven tone, and they're often combined in one serum.",
    how: ["Use a combined serum, or layer one after the other, then moisturizer and sunscreen."],
    sources: [],
    checked: CHECKED,
  },
];

const BY_SLUG = new Map(COMBO_PAIRS.map((p) => [p.slug, p]));

export function getComboPair(slug: string): ComboPair | undefined {
  return BY_SLUG.get(slug);
}

export function comboTitle(p: ComboPair): string {
  const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
  return `Can I use ${lower(p.aName)} with ${lower(p.bName)}?`;
}

export function comboPairsFor(id: string): ComboPair[] {
  return COMBO_PAIRS.filter((p) => p.a === id || p.b === id);
}
