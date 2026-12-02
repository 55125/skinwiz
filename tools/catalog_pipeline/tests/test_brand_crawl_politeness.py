"""Offline tests for the brand crawler's terms skip list and slow mode. No
network: urllib is replaced with a fake. Run from tools/catalog_pipeline:

    python3 -m unittest discover -s tests
"""
from __future__ import annotations

import email.message
import io
import os
import sys
import unittest
import urllib.error
from unittest import mock

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import build_brand_direct_catalog as b

FORBID = {"the_ordinary", "naturium", "round_lab", "skin1004", "tatcha", "torriden"}


def http_429(retry_after: str | None = None) -> urllib.error.HTTPError:
    headers = email.message.Message()
    if retry_after is not None:
        headers["Retry-After"] = retry_after
    return urllib.error.HTTPError("https://shop.example/products.json", 429, "Too Many Requests", headers, io.BytesIO())


class TermsSkipList(unittest.TestCase):
    def test_exactly_the_six_brands_whose_terms_forbid_scraping(self):
        self.assertEqual({k for k, v in b.BRANDS.items() if b.terms_forbid_scraping(v)}, FORBID)

    def test_main_never_fetches_a_forbidden_brand(self):
        fetched = []
        with mock.patch.object(b, "BRANDS", {k: b.BRANDS[k] for k in ("tatcha", "torriden")}), \
             mock.patch.object(b, "fetch_shopify_catalog", lambda d: fetched.append(d) or []), \
             mock.patch.object(b, "_get", lambda *a, **k: fetched.append(a) or None), \
             mock.patch("builtins.open", mock.mock_open()), mock.patch.object(sys, "argv", ["x"]):
            b.main()
        self.assertEqual(fetched, [])

    def test_sync_reports_a_forbidden_brand_instead_of_crawling_it(self):
        import sync_sources
        with mock.patch.object(b, "fetch_shopify_catalog", lambda d: self.fail("fetched")):
            got = list(sync_sources.crawl_new_brand_pages("/nonexistent", ["naturium"]))
        self.assertEqual(got, [("Naturium", sync_sources.TERMS_FORBID)])


class SlowMode(unittest.TestCase):
    def tearDown(self):
        b.set_slow_mode(False)

    def test_normal_mode_keeps_the_old_429_backoff(self):
        self.assertEqual(b._retry_wait(http_429(), 0), 20)
        self.assertEqual(b._retry_wait(http_429("45"), 0), 45)

    def test_slow_mode_backs_off_long_and_honours_retry_after(self):
        b.set_slow_mode()
        self.assertEqual(b._retry_wait(http_429(), 0), 60)
        self.assertEqual(b._retry_wait(http_429(), 2), 240)
        self.assertEqual(b._retry_wait(http_429(), 9), b.SLOW_BACKOFF_CAP)
        self.assertEqual(b._retry_wait(http_429("1200"), 0), 1200)

    def test_slow_mode_retries_through_429s_and_spaces_requests(self):
        b.set_slow_mode()
        calls, sleeps = [], []

        class Resp:
            def __enter__(self): return self
            def __exit__(self, *a): return False
            def read(self, *a): return b"ok"

        def fake_urlopen(req, timeout=20):
            calls.append(req.full_url)
            if len(calls) < 3:
                raise http_429()
            return Resp()

        with mock.patch.object(b.urllib.request, "urlopen", fake_urlopen), mock.patch.object(b.time, "sleep", sleeps.append):
            self.assertEqual(b._get("https://shop.example/products.json"), "ok")
        self.assertEqual(len(calls), 3)
        self.assertIn(60, sleeps)
        self.assertIn(120, sleeps)

    def test_slow_mode_does_not_change_the_user_agent(self):
        seen = []

        def fake_urlopen(req, timeout=20):
            seen.append(req.get_header("User-agent"))
            raise urllib.error.HTTPError(req.full_url, 404, "nf", email.message.Message(), io.BytesIO())

        with mock.patch.object(b.urllib.request, "urlopen", fake_urlopen), mock.patch.object(b.time, "sleep", lambda s: None):
            b._get("https://shop.example/a")
            b.set_slow_mode()
            b._get("https://shop.example/a")
        self.assertEqual(len(set(seen)), 1)


if __name__ == "__main__":
    unittest.main()
