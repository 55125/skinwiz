"""Offline tests for the browser-capture rows (build_brand_direct_catalog.capture_rows)."""
import csv
import importlib.util
import os
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("bdc", os.path.join(HERE, "..", "build_brand_direct_catalog.py"))
bdc = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bdc)

FIELDS = ["product_id", "brand", "name", "sku", "price_usd", "ingredients", "image_url", "source_url", "captured_on"]


def _write(rows):
    fd, path = tempfile.mkstemp(suffix=".csv")
    with os.fdopen(fd, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=FIELDS)
        w.writeheader()
        for r in rows:
            w.writerow({k: r.get(k, "") for k in FIELDS})
    return path


class CaptureRowsTest(unittest.TestCase):
    def test_row_with_an_active_is_built(self):
        path = _write([{"product_id": "brand-1", "brand": "Brand", "name": "Serum", "ingredients": "Water, Glycerin, Niacinamide, Phenoxyethanol", "source_url": "https://example.com/p/1"}])
        rows, skipped = bdc.capture_rows([path])
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]["product_ndc"], "brand-1")
        self.assertEqual(rows[0]["manufacturer_name"], "Brand")
        self.assertIn("niacinamide", rows[0]["active_ingredients_structured"])
        self.assertEqual(rows[0]["image_url"], "")
        self.assertEqual(skipped, [])

    def test_row_without_an_active_still_lists_under_dry_skin(self):
        path = _write([{"product_id": "brand-2", "brand": "Brand", "name": "Deodorant", "ingredients": "Caprylic/Capric Triglyceride, Tapioca Starch, Fragrance", "source_url": "https://example.com/p/2"}])
        rows, skipped = bdc.capture_rows([path])
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]["active_ingredients_structured"], "")
        self.assertEqual(rows[0]["niche"], "skin-protectant")
        self.assertEqual(skipped, [])

    def test_markup_or_overlong_text_is_skipped(self):
        path = _write([
            {"product_id": "b-3", "brand": "B", "name": "X", "ingredients": "Water, <b>Niacinamide</b>, Glycerin"},
            {"product_id": "b-4", "brand": "B", "name": "Y", "ingredients": "Niacinamide, " * 400},
        ])
        rows, skipped = bdc.capture_rows([path])
        self.assertEqual(rows, [])
        self.assertEqual(len(skipped), 2)

    def test_committed_capture_file_parses(self):
        path = os.path.join(bdc.CAPTURE_DIR, "2026-12-02.csv")
        with open(path, newline="") as f:
            caps = list(csv.DictReader(f))
        self.assertTrue(caps)
        self.assertEqual(len({c["product_id"] for c in caps}), len(caps))
        for c in caps:
            self.assertTrue(c["source_url"].startswith("https://"))


if __name__ == "__main__":
    unittest.main()
