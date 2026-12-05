import { test } from "node:test";
import assert from "node:assert/strict";
import { classifyProductType, regulatoryKind } from "./product-types";

const t = (brandName: string, dosageForm: string | null = null, concernIds: string[] = []) => classifyProductType({ brandName, dosageForm, concernIds });

test("names place products, specific types first", () => {
  assert.equal(t("CeraVe Hydrating Facial Cleanser"), "cleansers");
  assert.equal(t("Thalia Salisilik Asit Yüz Temizleme Jeli"), "cleansers");
  assert.equal(t("Glow Lab Body Wash Man 900mL"), "body-care");
  assert.equal(t("Pantene Pro-V Classic Clean Shampoo 900mL"), "hair-care");
  assert.equal(t("Olay Ultra Firming Serum 30mL"), "serums");
  assert.equal(t("Soybean Nourishing Toner"), "toners");
  assert.equal(t("Revitalift Anti-Wrinkle + Firming Night Cream"), "moisturizers");
  assert.equal(t("Ginzing Refreshing eye cream"), "eye-care");
  assert.equal(t("PDRN Lip Sleeping Mask"), "lip-care");
  assert.equal(t("Jelly sleeping mask"), "masks");
  assert.equal(t("Dior Forever Skin Glow Foundation SPF 15", "EMULSION", ["sun-protection"]), "makeup");
  assert.equal(t("Per Sole Lip Balm Sunscreen SPF 30", "LIPSTICK", ["sun-protection"]), "lip-care");
  assert.equal(t("Clear Zinc Oxide Sunscreen SPF 50"), "sunscreen");
  assert.equal(t("Anti-Transpirant Coolfresh"), "deodorant");
});

test("FDA forms and concerns place what the name doesn't", () => {
  assert.equal(t("Crest Cavity Protection", "PASTE, DENTIFRICE"), "oral-care");
  assert.equal(t("Adapalene", "GEL", ["acne"]), "treatments");
  assert.equal(t("Miconazole Nitrate", "POWDER", ["antifungal"]), "treatments");
  assert.equal(t("Universal Original Petroleum", "JELLY", ["dry-skin-eczema"]), "moisturizers");
  assert.equal(t("Ultra Sheer", "LOTION", ["sun-protection"]), "sunscreen");
  assert.equal(t("Something Unnamed"), "other");
  // RINSE and SHAMPOO forms are also used for face and body washes and SPF
  // lotions: the name wins.
  assert.equal(t("Perfect Purity Oil Free Acne Wash", "RINSE", ["acne"]), "cleansers");
  assert.equal(t("PoreFect", "RINSE", ["acne"]), "treatments");
  assert.equal(t("Antiseptic Mouth Rinse", "RINSE", ["oral-care"]), "oral-care");
  assert.equal(t("ProBliva Antibacterial and Acne Body Wash", "SHAMPOO", ["acne"]), "body-care");
  assert.equal(t("Spf30 Everyday/year-round Sunscreen", "SHAMPOO", ["sun-protection"]), "sunscreen");
  assert.equal(t("Selsun Blue", "SHAMPOO", []), "hair-care");
  assert.equal(t("Classic Blend Moustache Wax"), "hair-care");
});

test("drug or cosmetic follows the data source", () => {
  assert.equal(regulatoryKind({ dataSource: "openfda" }), "otc-drug");
  assert.equal(regulatoryKind({ dataSource: "dailymed" }), "otc-drug");
  assert.equal(regulatoryKind({ dataSource: "open_beauty_facts" }), "cosmetic");
  assert.equal(regulatoryKind({ dataSource: "brand_direct" }), "cosmetic");
  assert.equal(regulatoryKind({ dataSource: "openfda", isRx: true }), "rx");
});
