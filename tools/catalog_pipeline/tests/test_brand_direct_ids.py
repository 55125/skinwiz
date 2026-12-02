"""One row per product id in the brand-direct catalog (the seed shows only
the first row with an id). Run from tools/catalog_pipeline:

    python3 -m unittest discover -s tests
"""
from __future__ import annotations

import csv
import os
import sys
import unittest
from collections import Counter

HERE = os.path.join(os.path.dirname(__file__), "..")
sys.path.insert(0, HERE)

from build_brand_direct_catalog import dedupe_by_id


def row(pid: str, url: str, name: str = "x") -> dict:
    return {"product_ndc": pid, "source_url": url, "brand_name": name}


class DedupeById(unittest.TestCase):
    def test_keeps_the_real_listing_over_a_gift_copy_or_amazon_one(self):
        rows = [
            row("1", "https://www.cosrx.com/products/60-free-gift-ac-collection-acne-patch"),
            row("1", "https://www.cosrx.com/products/ac-collection-acne-patch"),
            row("2", "https://www.skin1004.com/products/centella-cream-copy"),
            row("2", "https://www.skin1004.com/products/skin1004-madagascar-centella-cream"),
            row("3", "https://torriden.us/products/amazon-dive-in-soothingcream"),
            row("3", "https://torriden.us/products/dive-in-serum"),
        ]
        self.assertEqual([r["source_url"].rsplit("/", 1)[-1] for r in dedupe_by_id(rows)],
                         ["ac-collection-acne-patch", "skin1004-madagascar-centella-cream", "dive-in-serum"])

    def test_prefers_full_size_then_first_seen(self):
        rows = [
            row("4", "https://x.com/products/ultra-repair-cream-travel-size", "Ultra Repair Cream Travel Size"),
            row("4", "https://x.com/products/ultra-repair-cream-1", "Ultra Repair Cream 2oz"),
            row("5", "https://x.com/products/pads-compostable"),
            row("5", "https://x.com/products/pads-60-count"),
        ]
        self.assertEqual([r["source_url"] for r in dedupe_by_id(rows)],
                         ["https://x.com/products/ultra-repair-cream-1", "https://x.com/products/pads-compostable"])

    def test_committed_catalog_has_one_row_per_id(self):
        with open(os.path.join(HERE, "output", "brand_direct_catalog.csv"), newline="") as f:
            counts = Counter(r["product_ndc"] for r in csv.DictReader(f))
        self.assertEqual([pid for pid, n in counts.items() if n > 1], [])


if __name__ == "__main__":
    unittest.main()
