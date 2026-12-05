// `npm test`: concern-page exclusions and ordering (lib/listing-rules.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
import * as rules from "./listing-rules";
import { aboveMonograph, concernTier, excludedFromConcern, type RankInput } from "./listing-rules";

const p = (over: Partial<RankInput>): RankInput => ({ concernId: "dry-skin-eczema", brandName: "Eczema Cream", activeIds: ["colloidal-oatmeal"], ...over });

test("eczema leaves out topical antihistamines and antifungals", () => {
  assert.equal(excludedFromConcern(p({ activeIds: ["diphenhydramine"] })), true);
  assert.equal(excludedFromConcern(p({ activeIds: ["colloidal-oatmeal"], activeIngredientText: "Tolnaftate 1%; Colloidal Oatmeal 1.5%" })), true);
  assert.equal(excludedFromConcern(p({ activeIds: ["clotrimazole"] })), true);
  assert.equal(excludedFromConcern(p({ brandName: "Liprotek", activeIds: ["lidocaine", "petrolatum"] })), true);
  assert.equal(excludedFromConcern(p({ brandName: "Calamine Plus", activeIds: ["pramoxine", "zinc-acetate"] })), false);
  assert.equal(excludedFromConcern(p({})), false);
  // Only on the eczema page: diphenhydramine stays on itch relief.
  assert.equal(excludedFromConcern(p({ concernId: "itch-relief", activeIds: ["diphenhydramine"] })), false);
});

test("diaper products rank after general eczema care", () => {
  assert.equal(concernTier(p({ brandName: "Baby Diaper Rash Cream" })), 1);
  assert.equal(concernTier(p({ brandName: "Eczema Therapy Moisturizing Cream" })), 0);
  assert.equal(concernTier(p({ brandName: "Chapstick Moisturizer", activeIds: ["avobenzone", "petrolatum"] })), 1);
});

test("sunscreens: dedicated broad-spectrum SPF 30+ first, makeup and under SPF 30 last", () => {
  const sun = (brandName: string, label: RankInput["label"] = null) => concernTier({ concernId: "sun-protection", brandName, activeIds: ["zinc-oxide"], label });
  assert.equal(sun("Mineral Sunscreen Broad Spectrum SPF 50"), 0);
  assert.equal(sun("Sport Sunscreen SPF 50", { broadSpectrum15: true, sunburnOnly: false }), 0);
  assert.equal(sun("Sport Sunscreen SPF 50"), 1);
  assert.equal(sun("Daily Lotion"), 1);
  assert.equal(sun("Forever Skin Glow Foundation Broad Spectrum SPF 15"), 2);
  assert.equal(sun("Tinted Moisturizer Broad Spectrum SPF 50 Foundation"), 2);
  assert.equal(sun("Daily Moisturizer Broad Spectrum SPF 15"), 2);
});

test("a strength above the monograph maximum keeps a product off concern lists", () => {
  assert.equal(aboveMonograph({ "salicylic-acid": 2.88 }, { concernId: "acne" }), true);
  assert.equal(aboveMonograph({ "salicylic-acid": 2 }, { concernId: "acne" }), false);
  assert.equal(excludedFromConcern(p({ concernId: "acne", strengths: { "salicylic-acid": 2.88 } })), true);
  // 3% is within the dandruff range, so a dandruff shampoo stays listed.
  assert.equal(aboveMonograph({ "salicylic-acid": 3 }), false);
  assert.equal(excludedFromConcern(p({ concernId: "dandruff-seb-derm", brandName: "Scalp Shampoo", strengths: { "salicylic-acid": 3 } })), false);
  // A 40% zinc oxide diaper ointment is within the skin protectant monograph.
  assert.equal(excludedFromConcern(p({ brandName: "Diaper Rash Ointment", activeIds: ["zinc-oxide"], strengths: { "zinc-oxide": 40 } })), false);
  // A leave-on pyrithione zinc product at 1% is over the 0.25% leave-on limit.
  assert.equal(excludedFromConcern(p({ concernId: "dandruff-seb-derm", brandName: "Scalp Cream", activeIds: ["pyrithione-zinc"], strengths: { "pyrithione-zinc": 1 } })), true);
});

test("junk and non-English community titles are flagged; brand names in French aren't", () => {
  const { poorTitle } = rules;
  assert.equal(poorTitle("www.THEORDINARY.COM", "open_beauty_facts"), true);
  assert.equal(poorTitle("COSRX The Peptide Collagen Hydrogel Mask_1ea", "brand_direct"), true);
  assert.equal(poorTitle("Vaseline Vücut Losyonu Aloe Vera Ferahlığı Kuru Ciltler İçin", "open_beauty_facts"), true);
  assert.equal(poorTitle("CeraVe Retinol Serum Tegen Post-Acne Vlekjes", "open_beauty_facts"), true);
  assert.equal(poorTitle("cle de peau BEAUTE UV PROTECTIVE N", "openfda"), false);
  assert.equal(poorTitle("Retinol Serum", "open_beauty_facts"), false);
});

test("duplicates: same name and maker; keep the one with a picture and an ingredient list", () => {
  const { duplicateKey, pickListing } = rules;
  assert.equal(duplicateKey("Skin renewing retinol serum", "Cerave"), duplicateKey("Skin Renewing Retinol Serum", "CeraVe"));
  assert.notEqual(duplicateKey("Acne Dots", "Brand A"), duplicateKey("Acne Dots", "Brand B"));
  const kept = pickListing([
    { id: "a", dataSource: "openfda", hasImage: false, hasIngredients: true, order: 1 },
    { id: "b", dataSource: "dailymed", hasImage: true, hasIngredients: true, order: 2 },
    { id: "c", dataSource: "openfda", hasImage: true, hasIngredients: false, order: 3 },
  ]);
  assert.equal(kept.id, "b");
});

test("eczema keeps a plain moisturizer or lip balm with no tracked active, not makeup or a deodorant", () => {
  assert.equal(excludedFromConcern(p({ brandName: "Daily Moisture Lotion", activeIds: [] })), false);
  assert.equal(excludedFromConcern(p({ brandName: "Strawberry Sorbet Lip Balm", activeIds: [] })), false);
  assert.equal(excludedFromConcern(p({ brandName: "Deodorant Stick", activeIds: [] })), true);
  assert.equal(excludedFromConcern(p({ brandName: "Fever Eau de Parfum", activeIds: [] })), true);
});

test("eczema ranks a no-active moisturizer after products with an active", () => {
  assert.equal(concernTier(p({ brandName: "Daily Moisture Lotion", activeIds: [] })), 1);
  assert.equal(concernTier(p({})), 0);
});

// Real listings that reached Dry skin & eczema (Dec 2026) because their FDA
// label or ingredient list carries a skin protectant, though the product is
// for something else. Keep these: a reseed must not bring them back.
test("dry skin & eczema leaves out products named for another problem", () => {
  const { offTopicReason } = rules;
  const ecz = (brandName: string, activeIds: string[] = ["glycerin"], dosageForm: string | null = null, dataSource = "openfda") =>
    offTopicReason({ concernId: "dry-skin-eczema", brandName, activeIds, dosageForm, dataSource });
  assert.equal(ecz("Sefudun Fungal Nail Patches", ["glycerin"], "PATCH"), "name:fungal");
  assert.equal(ecz("Antifungal cream", ["glycerin"], "CREAM"), "name:fungal");
  assert.equal(ecz("Orajel Cold Sore Moisturelock", ["benzocaine", "allantoin"]), "name:coldSore");
  assert.equal(ecz("Dr. Butler Hemorrhoid and Perineal", ["mineral-oil"]), "name:hemorrhoid");
  assert.equal(ecz("One-Step Wart Remover Strips", ["petrolatum"]), "name:wart");
  assert.equal(ecz("Insect sting relief pad 01", ["sodium-bicarbonate"]), "name:bite");
  assert.equal(ecz("Unit Dose Liprotek Lidocaine", ["petrolatum"]), "name:anesthetic");
  assert.equal(ecz("Tiger Balm Neck and Shoulder Rub", []), "name:anesthetic");
  assert.equal(ecz("DCH Scar", ["allantoin"]), "name:woundCare");
  assert.equal(ecz("terrasil Diabetics Ulcer and Bed Sore Relief", ["allantoin"]), "name:woundCare");
  assert.equal(ecz("Purell Advanced Hand Sanitizer", [], null, "open_beauty_facts"), "name:sanitizer");
  assert.equal(ecz("Body Mineral Toothpaste", [], null, "open_beauty_facts"), "name:oral");
  assert.equal(ecz("Pet Toothpaste", ["vitamin-c"], null, "open_beauty_facts"), "name:oral");
  // Wrong kind of product: an ingredient put it here.
  assert.equal(ecz("Pantene Pro-v Shampoo Daily Moisture Renewal 375mL", ["panthenol"], null, "open_beauty_facts"), "type:hair-care");
  assert.equal(ecz("Gem Sport-loving Deodorant Midnight Oud", ["glycerin"], null, "open_beauty_facts"), "name:sweat");
  assert.equal(ecz("Sheer Defense Tinted Moisturizer SPF 15 Merle Norman", ["octinoxate", "titanium-dioxide"]), "type:makeup");
  // Real eczema care stays, including an eczema wash filed as SHAMPOO and
  // brand names that look like other signals.
  assert.equal(ecz("Skinfix Eczema Hand Relief", ["colloidal-oatmeal"], "CREAM"), null);
  assert.equal(ecz("Eczema Itch Relief Wash and Shampo", ["colloidal-oatmeal"], "SHAMPOO"), null);
  assert.equal(ecz("First Aid Beauty FAB Ultra Repair Skin Protectant", ["colloidal-oatmeal"]), null);
  assert.equal(ecz("Aveeno Baby Eczema Therapy Nighttime Balm", ["colloidal-oatmeal"]), null);
  assert.equal(ecz("Desitin Maximum Strength Zinc Oxide Diaper Rash", ["zinc-oxide"]), null);
  assert.equal(ecz("Hand & Nail Repair Cream", [], null, "open_beauty_facts"), null);
  // Off the listing altogether, not just ranked lower.
  assert.equal(excludedFromConcern(p({ brandName: "Sefudun Fungal Nail Patches", activeIds: ["glycerin"], dosageForm: "PATCH" })), true);
});

test("drug concerns need an active that treats them, and their own neighbors stay", () => {
  const { offTopicReason } = rules;
  const on = (concernId: string, brandName: string, activeIds: string[], dataSource = "openfda") => offTopicReason({ concernId, brandName, activeIds, dataSource });
  // Antifungal: no antifungal active.
  assert.equal(on("antifungal", "ANTIFUNGAL Cream", ["asiatic-acid"]), "no-matching-active");
  assert.equal(on("antifungal", "Sefudun Fungal Nail Patches", ["glycerin"]), "no-matching-active");
  assert.equal(on("antifungal", "Lotrimin AF", ["clotrimazole"]), null);
  assert.equal(on("antifungal", "Lotrimin AF Deodorant", ["miconazole-nitrate"]), null);
  // Itch relief: a hydrocortisone + miconazole "ringworm cream" is an antifungal.
  assert.equal(on("itch-relief", "Gembooxt RINGWORM Cream", ["miconazole-nitrate", "hydrocortisone"]), "name:fungal");
  assert.equal(on("itch-relief", "After Bite Kids", ["sodium-bicarbonate"]), null);
  assert.equal(on("itch-relief", "Cortizone 10 Feminine Itch Relief", ["hydrocortisone"]), null);
  // Cosmetics are judged by name and type only.
  assert.equal(on("acne", "Mighty Patch Original", [], "brand_direct"), null);
  // Scents and shades aren't signals.
  assert.equal(on("excessive-sweating", "Trench Warfare Antiperspirant Deodorant Sawtooth", ["aluminum-zirconium-complex"]), null);
  assert.equal(on("sun-protection", "Stay All Day Skin Veil Broad-Spectrum SPF 30 Kitten Illuminating", ["zinc-oxide"]), null);
});

test("brightening and hair care keep to their kind of product", () => {
  const { offTopicReason } = rules;
  const on = (concernId: string, brandName: string) => offTopicReason({ concernId, brandName, activeIds: ["niacinamide"], dataSource: "open_beauty_facts" });
  assert.equal(on("brightening-texture", "Shampoo Power Effect Coffein"), "type:hair-care");
  assert.equal(on("brightening-texture", "Dove Women Whole Body Deodorant Stick"), "name:sweat");
  assert.equal(on("brightening-texture", "Maybelline Face Lifter 112 Foundation 30mL"), "type:makeup");
  assert.equal(on("brightening-texture", "Toothpaste complete care"), "name:oral");
  assert.equal(on("brightening-texture", "Intimate Wash Emulsion Sensitive"), "name:intimate");
  assert.equal(on("brightening-texture", "Glow Recipe Niacinamide Dew Drops"), null);
  assert.equal(on("hair-care", "Flormar Hero Volume & Curl Mascara"), "name:lashBrow");
  assert.equal(on("hair-care", "K18 Leave-In Molecular Repair Hair Mask"), null);
});

test("SPF in the name ranks after eczema care even when the filter is zinc oxide", () => {
  assert.equal(concernTier(p({ brandName: "Active Argan 365 SPF 30 Broad Spectrum", activeIds: ["zinc-oxide"] })), 1);
});
