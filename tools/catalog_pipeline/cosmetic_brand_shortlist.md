# Cosmetic brand shortlist (2026-12-02)

Which brands to crawl next so the new Products menu (#96) isn't thin, thinnest product types first,
with each brand's robots.txt **and** written terms of use checked. Nothing here has been loaded: no
crawler entries, no rows, no photos. Loading a brand stays a separate, approved step.

## How thin each type is

Cosmetics per product type, from `lib/product-types.ts` on a fresh local seed of main (2026-12-02;
3,540 cosmetics, 16,436 OTC drugs):

| Type | Cosmetics | OTC drugs | Note |
|---|---|---|---|
| Oral care | 7 | 1,359 | Drug category (fluoride, antigingivitis); cosmetic toothpaste is out of scope for now |
| Medicated treatments | 15 | 2,226 | Drug by definition |
| Deodorant | **59** | 1,374 | Aluminum-free deodorants are cosmetics; thinnest real gap |
| Lip | **81** | 565 | Most lip rows are SPF balms (drugs) |
| Eye | **82** | 3 | Almost all cosmetic |
| Toners & essences | **116** | 80 | |
| Sunscreen | 132 | 7,148 | A US sunscreen is a drug; these are OBF imports or mislabeled, not a gap to fill |
| Makeup | 153 | 1,978 | Tinted SPF products are the drugs; not a priority |
| Masks | 162 | 39 | |
| Cleansers | 260 | 346 | |
| Body & hands | 266 | 240 | |
| Serums & treatments | 270 | 113 | |
| Moisturizers | 523 | 761 | |
| Hair & scalp | 888 | 107 | |
| Other | 526 | 97 | Classifier misses, not a type |

So the order to fill is deodorant, lip, eye, toners, then masks.

## How terms were checked

For each brand's US site:
1. **robots.txt**: product pages and `/products.json` allowed for our crawler's user agent
   (`activelyskin-catalog-pipeline/0.1`). Also noted: named blocks on AI crawlers (ClaudeBot, GPTBot).
   They don't apply to our crawler, but they show what the brand wants.
2. **Terms of use / terms of service**: read the whole page, looking for clauses on scraping,
   crawling, spiders, robots, data mining or automated tools. A brand is **red** when its terms forbid
   it, even when robots.txt allows it. The common Shopify template line "to spam, phish, pharm, pretext,
   spider, crawl, or scrape" counts as forbidding it.
3. **A published full ingredient list**, spot-checked on one product page in a browser. Nothing was
   saved.

Green means robots.txt allows it, the terms say nothing against it, and (where checked) the page prints a full list.

## Shortlist (green)

| Brand | Site | Fills | Terms | Full INCI on page | Platform |
|---|---|---|---|---|---|
| Native | nativecos.com | Deodorant (also body wash) | Clean (Shopify ToS without the scraping line) | Yes (Deodorant Stick) | Shopify |
| Schmidt's | schmidts.com | Deodorant | Clean (Unilever US terms; only bars scripted voting) | Not found in page text; may be an image or tab, check before loading | Custom (no products.json) |
| Lume | lumedeodorant.com | Deodorant, body | Clean | Not yet confirmed | Shopify |
| Glossier | glossier.com | Lip (Balm Dotcom), toners, skin care | Clean | Yes (Balm Dotcom) | Shopify (products.json answered) |
| Summer Fridays | summerfridays.com | Lip (Lip Butter Balm), eye (Jet Lag patches), masks | Clean; robots.txt blocks ClaudeBot/anthropic-ai/GPTBot by name | Yes (Jet Lag Eye Patches) | Shopify |
| Kosas | kosas.com | Lip, skin care, makeup | Clean | Yes (Plump + Juicy serum) | Shopify (products.json answered) |
| Tower 28 | tower28beauty.com | Lip, makeup, SOS spray | Clean | Not yet confirmed | Shopify |
| eos | evolutionofsmooth.com (the shortlist first checked eos.com, a different company) | Lip, body, shave | No scraping clause; personal-use and no-reuse clause on site materials | Yes ("Full Ingredient List" accordion) | Shopify |
| Peter Thomas Roth | peterthomasroth.com | Eye (patches, eye creams), masks | Clean | Yes (Un-Wrinkle Eye) | Shopify |
| Patchology | patchology.com | Eye gels, masks | Clean | Not yet confirmed. It answers 403 to our crawler (a browser gets through), so it would need permission or a slow browser read | Shopify |
| Drunk Elephant | drunkelephant.com | Eye, serums, masks | Clean | Not yet confirmed | Salesforce (custom) |
| Biossance | biossance.com | Serums, cleansers, lip | Clean | Not yet confirmed | Custom |

**Toners have no green candidate yet.** Every toner-led brand checked is red or amber (below). Next
candidates to check: Glossier (Solution), Dear Klairs (its site answered 500 all day), Paula's Choice
(skipped before because it renders client-side), Neutrogena and Olay toners (already in the catalog
partly through openFDA/OBF).

## Amber

| Brand | Why |
|---|---|
| Pixi (pixibeauty.com) | Terms don't forbid crawling, but make anyone using robots or crawlers liable for an "unreasonable burden or load". A slow crawl is probably fine; this is a legal call |
| Megababe (megababe.com) | Site failed TLS all day, so nothing could be checked |

## Red: terms forbid scraping (don't crawl without written permission)

| Brand | Type it would have filled | Clause |
|---|---|---|
| Hume Supernatural | Deodorant | "use any data mining, bots, spiders, automated tools..." |
| Salt & Stone | Deodorant | Shopify template "spider, crawl, or scrape" |
| Burt's Bees (Clorox terms) | Lip | Spiders allowed for public search engines only |
| Glow Recipe | Eye, toners, masks | Shopify template |
| Thayers | Toners | "harvest or scrape any content... crawl or spider any page" |
| Mario Badescu | Toners, masks | Forbids collecting "product listings or descriptions" and robots |
| Byoma | Toners, cleansers | Shopify template |
| Freeman | Masks | Forbids collecting product listings and robots |
| Herbivore | Masks, toners | Shopify template |
| Versed | Masks, serums | "use software robots, spiders, crawlers..." |
| KraveBeauty | Cleansers | Shopify template |
| Necessaire | Body | Shopify template |
| Tree Hut | Body | Shopify template |
| Bubble | Cleansers | Shopify template (its separate T&C page doesn't have it) |

Blocked outright (Cloudflare challenge or 403 to our crawler, terms unreadable): Kiehl's, Youth To The
People. Skip them.

## Brands we already crawl: terms on the same check

The crawler (`build_brand_direct_catalog.py`) and the curated rows only ever checked robots.txt. On the
same terms check:

| Brand | Terms |
|---|---|
| The Ordinary | **Forbids** "software robots, spiders, crawlers" |
| Naturium | **Forbids** "scrape, crawl, mine, or use automated tools to extract data" (its own agents.md documents `/products.json` for agents, so the two contradict each other) |
| Round Lab | **Forbids** "scrape ... any portion of the Site" |
| SKIN1004 | **Forbids** (Shopify template) |
| Tatcha | **Forbids** collecting product listings and "robots, scrapers" |
| Torriden | **Forbids** (Shopify template) |
| COSRX, First Aid Beauty, Skinfix, Innisfree, Laneige, Rhode, Beauty of Joseon, Olay, Anua | Clean |
| Medicube | Only bars automated account creation and comment scripts; clean for product pages |
| Vanicream, L'Oréal Paris USA | Terms page not found at the usual paths; not yet checked |
| CeraVe, Cetaphil, Aquaphor, Curél, ISDIN, Aveda | Not checked in this pass |

That's a decision for Michael (and maybe the lawyer): keep, re-source (Open Beauty Facts or the third-party
tier) or remove the rows from the six brands whose terms forbid scraping, and whether the weekly brand
rotation should skip them.

## Why loading would stall anyway

From this machine, most Shopify stores answer HTTP 429 to the first `/products.json` request (Native,
Summer Fridays, Tower 28, Peter Thomas Roth, Glow Recipe, Pixi and more, 15 of the 21 Shopify stores checked; 2 more answered 403). That
is the same failure as the weekly COSRX / First Aid Beauty / Skinfix rotation, three weeks running, so it
looks like Shopify rate-limiting this machine or this user agent across stores rather than each brand
being busy. Options when loading is approved: a much slower crawl, asking the brands for a feed (several
publish one for retailers), running from another network, or reading pages in a browser one at a time as
was done for Rhode and Beauty of Joseon. Changing the user agent to look like a browser is not an option.

## Follow-up, 2026-12-02 (Michael: re-source the six, slow crawl, test)

**The six brands are no longer crawled.** `build_brand_direct_catalog.BRANDS` marks The Ordinary,
Naturium, Round Lab, SKIN1004, Tatcha and Torriden with `terms_forbid_scraping`. The builder skips them,
and `sync_sources.py` reports "skipped, its terms of use forbid scraping" instead of crawling. Their 355
existing rows are unchanged.

**Re-sourcing from Open Beauty Facts covers almost nothing.** Only The Ordinary (25 rows) and Torriden
(48) are keyed by a barcode; Naturium, Round Lab, SKIN1004 and Tatcha rows are keyed by the brand's SKU,
so there's nothing to look up. Of the barcodes OBF knows, only 2 products have an ingredient list, and
both are already in `cosmetic_catalog.csv` (The Ordinary Multi-Peptide + Copper Peptides 1%, Torriden
Dive-In Serum), from non-US packs. So nothing was swapped. The rows stay as they are until a decision:
keep them frozen (no refresh), list them from two agreeing ingredient databases (the `third_party` tier,
one product at a time, and those databases have their own terms), or remove them.

Also found: 7 product ids appeared on more than one row in `brand_direct_catalog.csv` (19 rows). Each
duplicate was another store listing of a product we already have (COSRX free-gift and `-copy` pages,
First Aid Beauty sizes, a SKIN1004 copy, six Torriden Amazon pages reusing one barcode), so nothing was
missing from the site. #99 drops the 12 extra rows and makes the builder keep the canonical listing.

**Slow mode** (`--slow` on either script, or `set_slow_mode()`): at most one request every 15 s, and a 429
waits for a numeric Retry-After, otherwise 60 s, 120 s, 240 s ... capped at 15 min, with 6 tries instead
of 3. It doesn't change the user agent. Note that the crawler's user agent is
`Mozilla/5.0 (activelyskin-catalog-pipeline/0.1)`. The `Mozilla/5.0` prefix predates this work; plain
`activelyskin-catalog-pipeline/0.1` would be more upfront if you want that changed.

**Live test (2026-12-02, report only, nothing loaded).** With Michael's go-ahead, Native was added to
`BRANDS` (`parser: native`, bundles skipped) and run with
`sync_sources.py --sources brands --brands native --slow`. Native answered HTTP 429 to the very first
request (`/products.json`) and to all five retries over ~30 min (60 s ... 15 min apart), so the store listed
no products and no product page was fetched. Since even one request after a long quiet spell is refused,
this is a block on this machine (IP or user agent), not a rate we exceeded; slowing down further won't fix
it. The Native extractor is therefore tested on synthetic HTML only (`tests/test_native_extractor.py`).

The same day Native's product pages read fine in a real browser (below), so the block is on the crawler's
requests, not on reading the site. A one-off retry is scheduled on persepolis for 2026-12-09.

Second finding: the crawler kept a product only if its list held a tracked skincare active
(`COSMETIC_ACTIVES`). Most cosmetics (deodorant, lip balm, makeup) hold none. Following Michael's call on
captured rows (PR #100), a brand marked `keep_without_actives` now keeps such products too, filed under
Dry Skin & Eczema like captured ones; for other brands crawls print how many were left out.

## Browser pass (2026-12-02)

Michael's call: read product pages in a real browser, one page at a time at a person's pace, for the
green brands only. Each site's robots.txt was read first in the same browser, a batch stopped on any
captcha, challenge or 403/429, and only name, brand, ingredients, price, photo URL and page URL were kept.
No site showed a captcha, challenge or block.

| Brand | Pages read | Loaded | Notes |
|---|---|---|---|
| Native | 9 | 3 | 6 deodorants/washes have no catalog active (see below) |
| Glossier | 16 | 11 | Balm Dotcom, Priming Moisturizer Rich and Crème de You: no full list in the page text; Milky Jelly Cleansing Balm has no catalog active |
| Kosas | 8 | 7 | Lip Booster: no full list found |
| Tower 28 | 10 | 2 | 6 have no catalog active; 2 ShineOn jellies had no list in the page text |
| Peter Thomas Roth | 11 | 7 | Prism Cream (sunscreen filters, a drug) and Cucumber eye patches (no full list) skipped; 2 have no catalog active |
| Patchology | 10 | 7 | On Ice eye gels: list cut off on the page |
| Lume | 8 | 5 | 3 Sweat Control products are antiperspirants (OTC drugs), left out |
| Drunk Elephant | 11 | 10 | Photos on the page were banners, so these rows have no photo yet |
| Skipped | | | Summer Fridays (robots.txt blocks ClaudeBot and anthropic-ai by name), Biossance (robots.txt disallows `mozilla/5`, i.e. browsers), Schmidt's (store answers 402 "Store unavailable") |
| eos (evolutionofsmooth.com, second pass) | 15 | 4 | robots.txt allows product pages; terms have no scraping clause but limit site materials to personal use and bar reuse on other sites, so no photos were taken. 10 lip balms and lip shines have no catalog active; one 2-pack has no full list on its page. Prices in `browser_capture/2026-12-02-eos.csv` |

The captured rows are in `browser_capture/2026-12-02.csv` (69 products, with price). They load through
`build_brand_direct_catalog.py`: `--from-capture` merges them into `output/brand_direct_catalog.csv`
without crawling, and every full run folds them back in. They go through the same guards and the same
active-ingredient match as crawled rows, so 17 products with no catalog active (most deodorants, lip
balms and hypochlorous sprays) are kept in the capture file but not loaded, the same rule the seed
applies to every row. Price stays in the capture file because this catalog has no price column.
