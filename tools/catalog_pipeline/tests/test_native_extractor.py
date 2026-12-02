"""Native's ingredient reader, on HTML shaped like its product pages."""
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import build_brand_direct_catalog as b  # noqa: E402

LIST = "Caprylic/Capric Triglyceride, Stearyl Behenate, Magnesium Oxide, Tapioca Starch, Niacinamide, Fragrance"
PRODUCT = {"handle": "deodorant-stick", "title": "Deodorant", "variants": [{"sku": "NAT-1"}], "images": [{"src": "https://x/i.jpg"}], "body_html": "<p>Aluminum free.</p>"}


class NativeExtractor(unittest.TestCase):
    def test_reads_the_list_under_the_ingredients_heading(self):
        html = f"<div><button>Ingredients</button></div><div><p>{LIST}</p></div>"
        row = b.extract_product_native(html, "https://www.nativecos.com/products/deodorant-stick", PRODUCT)
        self.assertEqual(row["active_ingredient_text"], LIST)
        self.assertEqual(row["product_ndc"], "NAT-1")

    def test_ignores_a_related_products_list(self):
        html = f"<h2>You may also like</h2><div><button>Ingredients</button></div><p>{LIST}</p>"
        self.assertIsNone(b.extract_product_native(html, "u", PRODUCT))

    def test_counts_a_list_with_no_tracked_active(self):
        before = b.no_active_skips
        html = "<p>Ingredients:</p><p>Caprylic/Capric Triglyceride, Stearyl Behenate, Magnesium Oxide, Tapioca Starch, Fragrance</p>"
        self.assertIsNone(b.extract_product_native(html, "u", PRODUCT))
        self.assertEqual(b.no_active_skips, before + 1)

    def test_a_keep_without_actives_brand_lists_a_plain_deodorant(self):
        html = "<p>Ingredients:</p><p>Caprylic/Capric Triglyceride, Stearyl Behenate, Magnesium Oxide, Tapioca Starch, Fragrance</p>"
        b.keep_without_actives = True
        try:
            row = b.extract_product_native(html, "u", PRODUCT)
        finally:
            b.keep_without_actives = False
        self.assertEqual(row["active_ingredients_structured"], "")
        self.assertEqual(row["niche"], "skin-protectant")

    def test_only_native_is_marked_keep_without_actives(self):
        self.assertEqual([k for k, v in b.BRANDS.items() if v.get("keep_without_actives")], ["native"])


if __name__ == "__main__":
    unittest.main()
