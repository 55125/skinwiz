"""Offline tests for build_cosmetic_catalog's whole-catalog mode (--from-dump)."""
import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import build_cosmetic_catalog as b


def product(**over):
    p = {
        "code": "0123456789012", "lang": "en", "product_name": "Daily Lotion", "brands": "Brand, Parent Co",
        "ingredients_text": "Water, Glycerin, Cetearyl Alcohol, Dimethicone, Phenoxyethanol",
        "completeness": "0.6", "countries_tags": ["en:united-states"], "categories_tags": ["en:body-lotion"],
        "images": {"front_en": {"rev": "7"}},
    }
    p.update(over)
    return p


class DumpRowTest(unittest.TestCase):
    def test_plain_lotion_lists_without_an_active(self):
        row, why = b.dump_row(product())
        self.assertEqual(why, "")
        self.assertEqual(row["manufacturer_name"], "Brand")
        self.assertEqual(row["active_ingredients_structured"], "")
        self.assertEqual(row["niche"], "skin-protectant")
        self.assertEqual(row["source"], "open_beauty_facts")
        self.assertEqual(row["verified"], "false")
        self.assertEqual(row["image_url"], "https://images.openbeautyfacts.org/images/products/012/345/678/9012/front_en.7.400.jpg")

    def test_tracked_active_and_hair_niche(self):
        self.assertEqual(b.dump_row(product(ingredients_text="Water, Niacinamide, Glycerin, Phenoxyethanol"))[0]["active_ingredients_structured"], "niacinamide")
        self.assertEqual(b.dump_row(product(product_name="Repair Shampoo"))[0]["niche"], "hair-care")

    def test_out_of_scope_products_are_left_out(self):
        for over in [
            {"product_name": "Whitening Toothpaste"},
            {"product_name": "Kids Sun Lotion SPF 50"},
            {"categories_tags": ["en:anti-perspirants"]},
            {"ingredients_text": "Sorbitol, Aqua, Hydrated Silica, Sodium Lauryl Sulfate, Aroma"},
            {"ingredients_text": "Organic Cane Sugar, Organic Tapioca Syrup, Gelatin, Pectin, Citric Acid"},
        ]:
            self.assertIsNone(b.dump_row(product(**over))[0], over)

    def test_non_english_or_garbled_lists_are_left_out(self):
        for over in [
            {"lang": "fr", "countries_tags": ["en:france"], "ingredients_text_en": ""},
            {"product_name": "Gel douche nourrissant"},
            {"ingredients_text": "স্যান্ডালউড, এবং, মুলতানি মাটি"},
            {"ingredients_text": "Active ingredient: Zinc Pyrithione 1%, Water, Glycerin"},
            {"brands": ""},
        ]:
            self.assertIsNone(b.dump_row(product(**over))[0], over)


if __name__ == "__main__":
    unittest.main()
