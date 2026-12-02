#!/usr/bin/env python3
"""
Build a cosmetic-ingredient product catalog from Open Beauty Facts (OBF) —
the layer project.md's original data plan called for ("Top 200-500 cosmetic
INCI lists... Open Beauty Facts... weak US coverage") to cover actives like
niacinamide that have no FDA drug-monograph status and are therefore
invisible to build_acne_sun_catalog.py (that pipeline only sees products
with a Drug Facts panel).

This is a DIFFERENT trust tier than the openFDA/DailyMed catalog, by
design, not oversight: OBF is crowd-sourced (anyone can submit/edit), and
spot-checking before writing this found real junk in it (a "TESTBRAND" /
"TEST Regression Cream" entry came back in a plain niacinamide search) and
thin coverage (The Ordinary has 40+ real SKUs; OBF has 14, some of which
are junk like a product literally named "www.THEORDINARY.COM"). Every row
this script produces is written with source="open_beauty_facts" and
verified=False so the app can render an unmistakable "community-sourced,
unverified" badge — see app/src/db/schema.ts's products.dataSource/verified
comment. Contrast with the openFDA/DailyMed rows, which get verified=True
because they're derived from what the manufacturer legally filed with the
FDA, not what a random contributor typed in.

Product identity: keyed by OBF's own barcode (`code`), same principle as
using product_ndc for the drug catalog -- one row per distinct barcode, so
a repackaged/reformulated relaunch (which almost always gets a new
barcode) becomes a new row rather than overwriting the old one. A brand
silently changing its formula without a new barcode won't be caught; that
was a deliberate accepted gap, not an oversight -- see the project
conversation log for the reasoning (packaging-appearance change is the
practical proxy for "different product," and formula changes without any
packaging change are rare).
"""
from __future__ import annotations

import csv
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

OBF_BASE = "https://world.openbeautyfacts.org/api/v2/search"
PAGE_SIZE = 100
SLEEP = 0.3

# (OBF ingredients_tag, canonical active id, substring(s) to confirm match
# in ingredients_text -- OBF's tag search is occasionally over-broad, so
# every candidate is re-checked against the actual ingredient text.)
COSMETIC_ACTIVES = {
    "niacinamide": ("niacinamide", ["niacinamide"]),
    "azelaic-acid": ("azelaic-acid", ["azelaic acid"]),
    "ascorbic-acid": ("vitamin-c", ["ascorbic acid"]),
    "hyaluronic-acid": ("hyaluronic-acid", ["hyaluronic acid", "sodium hyaluronate"]),
    "sodium-hyaluronate": ("hyaluronic-acid", ["hyaluronic acid", "sodium hyaluronate"]),
    "retinol": ("retinol-cosmetic", ["retinol"]),
    "ceramide-np": ("ceramides", ["ceramide"]),
    # Added 2026-09-27 closing the same class of gap niacinamide/vitamin C
    # closed originally -- real, heavily-searched cosmetic actives with no
    # FDA drug-monograph status. Every tag below was confirmed against a
    # live OBF count before being added (no guessed/dead tags).
    "palmitoyl-pentapeptide-4": ("peptides", ["palmitoyl pentapeptide", "palmitoyl tripeptide", "palmitoyl hexapeptide"]),
    "copper-tripeptide-1": ("peptides", ["copper tripeptide", "copper peptide"]),
    "acetyl-hexapeptide-8": ("peptides", ["acetyl hexapeptide"]),
    "bakuchiol": ("bakuchiol", ["bakuchiol"]),
    "tranexamic-acid": ("tranexamic-acid", ["tranexamic acid"]),
    "centella-asiatica": ("centella-asiatica", ["centella asiatica"]),
    "centella-asiatica-extract": ("centella-asiatica", ["centella asiatica"]),
    "panthenol": ("panthenol", ["panthenol", "dexpanthenol"]),
    "dexpanthenol": ("panthenol", ["panthenol", "dexpanthenol"]),
    "kojic-acid": ("kojic-acid", ["kojic acid"]),
    "mandelic-acid": ("mandelic-acid", ["mandelic acid"]),
    "lactic-acid": ("lactic-acid", ["lactic acid"]),
    # Added 2026-09-29 while adding Aquaphor (a petrolatum-first brand) --
    # reuses the existing FDA skin-protectant "petrolatum" active id rather
    # than creating a duplicate, so cosmetic-sourced rows join the same
    # evidence note and filter chip an FDA-sourced one would.
    "petrolatum": ("petrolatum", ["petrolatum", "petroleum jelly", "white petrolatum"]),
}

# Added 2026-10-08 alongside the same additions in
# build_brand_direct_catalog.py. Matched in every fetched product's
# ingredient text but not fetched by tag: COSMETIC_ACTIVES only holds tags
# checked against a live OBF count, and these weren't (no network where they
# were added). UV filters aren't listed: seed.ts adds any actives.ts filter
# it finds in the INCI list (countsAnywhereListed).
MATCH_ONLY_ACTIVES = {
    # in actives.ts and the brand-direct matcher already, missing here
    "alpha-arbutin": ["alpha arbutin", "alpha-arbutin"],
    "glycolic-acid": ["glycolic acid"],
    "squalane": ["squalane"],
    "retinal": ["retinal", "retinaldehyde"],
    "hydroxypinacolone-retinoate": ["hydroxypinacolone retinoate"],
    "retinyl-retinoate": ["retinyl retinoate"],
    "retinyl-palmitate": ["retinyl palmitate"],
    "retinyl-acetate": ["retinyl acetate"],
    "retinyl-propionate": ["retinyl propionate"],
    "retinyl-linoleate": ["retinyl linoleate"],
    "gluconolactone": ["gluconolactone"],
    "lactobionic-acid": ["lactobionic acid"],
    "capryloyl-salicylic-acid": ["capryloyl salicylic acid"],
    "betaine-salicylate": ["betaine salicylate"],
    "malic-acid": ["malic acid"],
    "ascorbyl-glucoside": ["ascorbyl glucoside"],
    "3-o-ethyl-ascorbic-acid": ["3-o-ethyl ascorbic acid", "ethyl ascorbic acid", "ethylascorbic acid"],
    "magnesium-ascorbyl-phosphate": ["magnesium ascorbyl phosphate"],
    "sodium-ascorbyl-phosphate": ["sodium ascorbyl phosphate"],
    "tetrahexyldecyl-ascorbate": ["tetrahexyldecyl ascorbate", "ascorbyl tetraisopalmitate"],
    "arbutin": ["beta-arbutin", "beta arbutin", "arbutin"],
    "adenosine": ["adenosine"],
    "urea": ["urea"],
    "tea-tree-oil": ["tea tree oil", "melaleuca alternifolia leaf oil", "melaleuca alternifolia oil", "tea tree leaf oil"],
}

JUNK_PATTERN = re.compile(r"\btest\b", re.IGNORECASE)


def _get(url: str, retries: int = 3) -> dict:
    """Raises after the last retry (like build_acne_sun_catalog._get): a
    swallowed failure here used to end a tag's pagination early and
    silently write a shorter catalog."""
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "activelyskin-catalog-pipeline/0.1"})
            with urllib.request.urlopen(req, timeout=20) as resp:
                return json.loads(resp.read())
        except Exception as exc:
            if attempt == retries - 1:
                raise RuntimeError(f"Open Beauty Facts request failed after {retries} attempts: {url}") from exc
            time.sleep(1.5 * (attempt + 1))
    raise AssertionError("unreachable")


ENGLISH_MARKETS = {"en:united-states", "en:canada", "en:united-kingdom", "en:ireland", "en:australia", "en:new-zealand"}

# OBF serves at most 10 pages of 100 to an anonymous client (page 11 is a
# 401), so a search with more than 1,000 products is fetched in English
# slices instead: products with English text, plus each English-speaking
# market. Products outside every slice are ones a US site has little use for.
MAX_RESULTS = 1000
ENGLISH_SLICES = [{"languages_tags": "en:english"}] + [{"countries_tags": c} for c in sorted(ENGLISH_MARKETS)]


def fetch_pages(filters: dict, fields: str) -> tuple[list[dict], int]:
    products: list[dict] = []
    page = 1
    count = 0
    while True:
        params = {**filters, "page": page, "page_size": PAGE_SIZE, "fields": fields}
        data = _get(f"{OBF_BASE}?{urllib.parse.urlencode(params)}")
        count = data.get("count", 0)
        batch = data.get("products", [])
        if not batch:
            break
        products.extend(batch)
        if page * PAGE_SIZE >= min(count, MAX_RESULTS):
            break
        page += 1
        time.sleep(SLEEP)
    return products, count


def fetch_sliced(filters: dict, fields: str) -> list[dict]:
    """Every product matching `filters`, in English slices past MAX_RESULTS."""
    products, count = fetch_pages(filters, fields)
    if count <= MAX_RESULTS:
        return products
    by_code = {p.get("code"): p for p in products}
    for extra in ENGLISH_SLICES:
        print(f"  {filters}: {count} > {MAX_RESULTS}, slice {extra}", file=sys.stderr)
        sliced, sliced_count = fetch_pages({**filters, **extra}, fields)
        if sliced_count > MAX_RESULTS:
            print(f"  warning: slice {extra} has {sliced_count}, only {MAX_RESULTS} fetched", file=sys.stderr)
        for p in sliced:
            by_code.setdefault(p.get("code"), p)
    return list(by_code.values())


def fetch_tag(tag: str) -> list[dict]:
    return fetch_sliced({"ingredients_tags": tag}, "code,product_name,brands,ingredients_text,completeness,image_front_url")


def is_junk(product: dict) -> bool:
    name = product.get("product_name") or ""
    brand = product.get("brands") or ""
    ingredients = product.get("ingredients_text") or ""
    if JUNK_PATTERN.search(name) or JUNK_PATTERN.search(brand):
        return True
    if not name.strip() or not brand.strip():
        return True
    if len(ingredients) < 15:
        return True
    try:
        completeness = float(product.get("completeness") or 0)
    except (TypeError, ValueError):
        completeness = 0
    if completeness < 0.2:
        return True
    return False


# Polish-market products (Michael, 2026-11-08: keep them out). OBF has many
# with an INCI list, which reads as English, so the English filters keep them.
# 590 is Poland's GS1 barcode prefix; a product can also have a Polish name or
# a list that opens in Polish ("Skladniki", "Pielegnacyjna") with another
# country's barcode.
POLISH_TEXT = re.compile(r"[ąęłńśźżĄĘŁŃŚŹŻ]|\bszampon\b", re.I)


def is_polish(product: dict) -> bool:
    if re.fullmatch(r"0?590\d{10}", product.get("code") or ""):
        return True
    if (product.get("countries_tags") or []) == ["en:poland"]:
        return True
    return bool(POLISH_TEXT.search(product.get("product_name") or "") or POLISH_TEXT.search((product.get("ingredients_text") or "")[:80]))


# Vitamins and other supplements you swallow (Michael, 2026-11-11: keep them
# out). OBF files gummies and tablets beside skincare, and their "Vitamin C" or
# "Biotin" reads as a skincare active. Told apart by the pack ("tablets",
# "gummies", "multi-vitamin") or a per-dose label ("each tablet contains",
# "per capsule"); "Capsule Cream" and "Capsule Serum" skincare don't match.
SUPPLEMENT_NAME = re.compile(r"\b(?:tablets?|gummies|softgels?|multi-?vitamins?|effervescent)\b", re.I)
SUPPLEMENT_TEXT = re.compile(
    r"\b(?:each|per)\s+(?:\w+\s+){0,2}?(?:tablet|caplet|capsule|pastille|gumm(?:y|ie)|softgel|serving|sachet)\b|\bacidi?t?y regulator\b",
    re.I,
)


def is_supplement(product: dict) -> bool:
    return bool(SUPPLEMENT_NAME.search(product.get("product_name") or "") or SUPPLEMENT_TEXT.search(product.get("ingredients_text") or ""))


# Which real-world concern a tracked cosmetic active is the better fit for.
# Every cosmetic active defaulted to Brightening & Texture as a launch-day
# catch-all, but that's wrong for barrier/hydration ingredients -- ceramides,
# squalane, panthenol, centella asiatica, and hyaluronic acid are moisturizing
# and barrier-repair ingredients first, brightening only incidentally, and a
# CeraVe-style ceramide moisturizer showing up under "Brightening & Texture"
# instead of "Dry Skin & Eczema" is a real mistagging, not a rounding error.
NICHE_LEANS_SKIN_PROTECTANT = {"ceramides", "squalane", "panthenol", "centella-asiatica", "hyaluronic-acid", "petrolatum"}


def pick_niche(active_ids: list[str]) -> str:
    """A product's niche is decided by which of its matched actives are the
    majority -- e.g. a niacinamide+ceramide combo (a common real formulation)
    still reads as brightening if niacinamide-family actives dominate, but
    dry-skin/eczema if the barrier/hydration actives above dominate. Ties
    default to Brightening & Texture, the original catch-all niche."""
    protectant_votes = sum(1 for a in active_ids if a in NICHE_LEANS_SKIN_PROTECTANT)
    return "skin-protectant" if protectant_votes > len(active_ids) - protectant_votes else "brightening-texture"


# Ingredient names that contain a tracked needle without being that
# ingredient: two formaldehyde-releasing preservatives end in "urea".
DECOYS = ["imidazolidinyl urea", "diazolidinyl urea"]


def _longest_first(actives: dict[str, list[str]]) -> list[tuple[str, str]]:
    return sorted(((n, aid) for aid, needles in actives.items() for n in needles), key=lambda p: -len(p[0]))


def match_longest_first(ingredients_text: str, pairs: list[tuple[str, str]]) -> list[str]:
    """Like app/src/db/actives.ts matchActiveIds: longest needle first, each
    match blanked out before shorter ones are tried, so "alpha arbutin" isn't
    also arbutin and "3-o-ethyl ascorbic acid" isn't also vitamin C."""
    lowered = ingredients_text.lower()
    for decoy in DECOYS:
        lowered = lowered.replace(decoy, " ")
    matched: list[str] = []
    for needle, aid in pairs:
        if needle in lowered:
            if aid not in matched:
                matched.append(aid)
            lowered = lowered.replace(needle, " ")
    return matched


# Needles grouped by id, in COSMETIC_ACTIVES order then MATCH_ONLY_ACTIVES.
_NEEDLES: dict[str, list[str]] = {}
for _aid, _needles in COSMETIC_ACTIVES.values():
    _NEEDLES.setdefault(_aid, [])
    _NEEDLES[_aid] += [n for n in _needles if n not in _NEEDLES[_aid]]
_NEEDLES.update(MATCH_ONLY_ACTIVES)
_PAIRS = _longest_first(_NEEDLES)


def matched_active_ids(ingredients_text: str) -> list[str]:
    found = set(match_longest_first(ingredients_text, _PAIRS))
    return [aid for aid in _NEEDLES if aid in found]


def main() -> None:
    by_barcode: dict[str, dict] = {}

    for tag in COSMETIC_ACTIVES:
        print(f"Fetching OBF products tagged '{tag}'...", file=sys.stderr)
        products = fetch_tag(tag)
        print(f"  {len(products)} raw results", file=sys.stderr)
        for p in products:
            code = p.get("code")
            if not code or code in by_barcode:
                continue
            if is_junk(p) or is_polish(p) or is_supplement(p):
                continue
            active_ids = matched_active_ids(p.get("ingredients_text") or "")
            if not active_ids:
                continue
            by_barcode[code] = {
                "product_ndc": code,  # same column name as the drug catalog for seed.ts compatibility
                "niche": pick_niche(active_ids),
                "brand_name": p["product_name"].strip(),
                "manufacturer_name": p["brands"].strip(),
                # Un-truncated as of 2026-09-28 -- this used to cut at 500
                # chars for display, but the app now also runs the
                # free-from-flags check (app/src/db/ingredient-flags.ts)
                # against this same field, and a truncated list can produce
                # a false "fragrance-free" claim if the real mention just
                # happened to fall past the cutoff. Truncate at display time
                # instead (product-card.tsx already does via CSS line-clamp),
                # never at storage time, now that the text feeds a real
                # ingredient-presence check, not just a card blurb.
                "active_ingredient_text": p.get("ingredients_text", ""),
                "active_ingredients_structured": ";".join(active_ids),
                "dosage_form": "",
                "route": "",
                "marketing_category": "",
                "product_type": "",
                "finished": "",
                "listing_expiration_date": "",
                "package_ndcs": "",
                "purpose_text": "",
                "indications_and_usage": "",
                "inactive_ingredient_text": "",
                "spl_set_id": "",
                "effective_time": "",
                "source": "open_beauty_facts",
                "verified": "false",
                "image_url": p.get("image_front_url") or "",
            }

    rows = list(by_barcode.values())
    fieldnames = [
        "product_ndc", "niche", "brand_name", "manufacturer_name", "substance_name",
        "active_ingredient_text", "active_ingredients_structured", "dosage_form", "route",
        "marketing_category", "product_type", "finished", "listing_expiration_date",
        "package_ndcs", "purpose_text", "indications_and_usage", "inactive_ingredient_text",
        "spl_set_id", "effective_time", "source", "verified", "image_url",
    ]
    with open("output/cosmetic_catalog.csv", "w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        for row in rows:
            row.setdefault("substance_name", "")
            writer.writerow(row)

    by_active: dict[str, int] = {}
    for row in rows:
        for aid in row["active_ingredients_structured"].split(";"):
            by_active[aid] = by_active.get(aid, 0) + 1

    print(f"\n{len(rows)} distinct products (by barcode) after junk filtering")
    print(f"by active: {json.dumps(by_active, indent=2)}")
    print("output/cosmetic_catalog.csv written")


# ---- whole-catalog mode (--from-dump) ------------------------------------
# Michael, 2026-12-02: list every usable Open Beauty Facts cosmetic, not
# only those with a tracked active. Read from OBF's official nightly JSONL
# export (https://world.openbeautyfacts.org/data), downloaded once, instead
# of paging the search API (which caps an anonymous client at 1,000 results
# a query). OBF data is ODbL: rows keep source=open_beauty_facts and
# verified=false (the app's "Community-sourced" badge and its OBF credit).
DUMP_URL = "https://static.openbeautyfacts.org/data/openbeautyfacts-products.jsonl.gz"
DUMP_PATH = "cache/obf/openbeautyfacts-products.jsonl.gz"
FULL_CATALOG_CSV = "output/obf_full_catalog.csv"
MAX_INGREDIENT_TEXT_LEN = 4000

# Out of scope for a skincare catalog, or a drug the FDA pipeline covers:
# oral care (fluoride is a drug), sun protection and antiperspirants (OTC
# drugs), medicines, food and pet products OBF also files.
OUT_OF_SCOPE_CATEGORIES = re.compile(
    r"toothpaste|mouthwash|dental|oral-care|tooth|sunscreen|sun-protection|anti-perspirant|antiperspirant|"
    r"medicine|medication|dietary-supplement|food|beverage|pet-|pets\b|condom|lubricant",
    re.I,
)
OUT_OF_SCOPE_NAME = re.compile(
    r"\b(?:tooth\w*|\w*mouth|gums|toothpaste|tooth\s*paste|mouth\s*wash|mouthwash|dentifrice|floss|lozenges?|spf\s*\d+|sunscreen|sun\s*block|antiperspirant|anti-perspirant)\b",
    re.I,
)
# A Drug Facts panel or a label/marketing blurb typed in place of the list.
NOT_AN_INCI_LIST = re.compile(r"active ingredients?\s*:|drug facts|\bwww\.|https?://|\bhelps? (?:prevent|protect)\b", re.I)
# Food and supplement ingredients: a gummy vitamin typed in as "cosmetic".
FOOD_TEXT = re.compile(
    r"\b(?:cane sugar|tapioca syrup|glucose syrup|gelatin, pectin|corn syrup|fish oil|wheat flour|cocoa mass|peanuts|flavouring|flavoring|salt, sugar|sugar, salt|"
    # toothpaste: an abrasive silica with a fluoride or a sweetener
    r"sodium fluoride|sodium monofluorophosphate|stannous fluoride)\b",
    re.I,
)
TOOTHPASTE_TEXT = re.compile(r"hydrated silica", re.I)
SWEETENER_TEXT = re.compile(r"\b(?:sorbitol|sodium saccharin|xylitol)\b", re.I)
# The same non-English title words app/src/lib/listing-rules.ts ranks last,
# plus a few more seen in the dump. Those products are left out here.
NON_ENGLISH_NAME = re.compile(
    r"(?-i:[ğşıİ])|\b(?:için|cilt|losyon|losyonu|yüz|kremi|voor|huid|tegen|vlekjes|gezicht|für|mit|und|gesicht|haut|avec|pour|peau|visage|corps|crema|viso|corpo|para|piel|rostro|saç|köpüğü|"
    r"gel douche|douche|lait|crème|soin|nourrissant|nettoyant|démaquillant|cheveux|très|haute|bambino|latte|jabón|champú|duschgel|pflege|creme)\b",
    re.I,
)
SUN_NAME = re.compile(r"\bspf\b|\bsunscreen|\bsun\s*(?:cream|lotion|spray|milk|screen|block)|\bprotection\s*\d{2}|\bsolaire\b|\bsonnen", re.I)


def looks_like_inci(text: str) -> bool:
    """A comma-separated list in Latin script, not a paragraph or OCR scraps."""
    letters = [c for c in text if c.isalpha()]
    if not letters or sum(1 for c in letters if c.isascii()) / len(letters) < 0.9:
        return False
    if text.count(",") < 2:
        return False
    return text.count("\n") <= text.count(",")


HAIR_CATEGORIES = re.compile(r"shampoo|conditioner|hair", re.I)
HAIR_NAME = re.compile(r"\b(?:shampoo|conditioner|hair|scalp|curl|dry shampoo)\b", re.I)


def dump_image_url(p: dict) -> str:
    """The front photo, built from OBF's image path scheme."""
    images = p.get("images") or {}
    lang = p.get("lang") or "en"
    key = next((k for k in (f"front_{lang}", "front_en", "front") if k in images and isinstance(images[k], dict) and images[k].get("rev")), None)
    if not key:
        key = next((k for k, v in images.items() if k.startswith("front_") and isinstance(v, dict) and v.get("rev")), None)
    if not key:
        return ""
    code = p.get("code") or ""
    if len(code) > 8:
        padded = code.zfill(13)
        folder = f"{padded[0:3]}/{padded[3:6]}/{padded[6:9]}/{padded[9:]}"
    else:
        folder = code
    return f"https://images.openbeautyfacts.org/images/products/{folder}/{key}.{images[key]['rev']}.400.jpg"


def is_english(p: dict) -> bool:
    return p.get("lang") == "en" or bool(p.get("ingredients_text_en")) or bool(set(p.get("countries_tags") or []) & ENGLISH_MARKETS)


def dump_row(p: dict) -> tuple[dict | None, str]:
    """A catalog row from one dump product, or None and the reason it's left out."""
    code = (p.get("code") or "").strip()
    text = (p.get("ingredients_text_en") or p.get("ingredients_text") or "").strip()
    name = (p.get("product_name_en") or p.get("product_name") or "").strip()
    brand = (p.get("brands") or "").split(",")[0].strip()
    if not code.isdigit() or not text:
        return None, "no barcode or ingredient list"
    product = {"code": code, "product_name": name, "brands": brand, "ingredients_text": text, "completeness": p.get("completeness"), "countries_tags": p.get("countries_tags")}
    if is_junk(product):
        return None, "junk (test entry, no name or brand, short list, low completeness)"
    if is_polish(product) or is_supplement(product):
        return None, "Polish market or a supplement"
    if not is_english(p):
        return None, "not English"
    categories = " ".join(p.get("categories_tags") or [])
    if NON_ENGLISH_NAME.search(name):
        return None, "not English"
    if OUT_OF_SCOPE_CATEGORIES.search(categories) or OUT_OF_SCOPE_NAME.search(name) or SUN_NAME.search(name) or FOOD_TEXT.search(text) or (TOOTHPASTE_TEXT.search(text) and SWEETENER_TEXT.search(text)):
        return None, "out of scope (oral care, sun, antiperspirant, medicine, food)"
    if len(text) > MAX_INGREDIENT_TEXT_LEN or NOT_AN_INCI_LIST.search(text) or "<" in text or not looks_like_inci(text):
        return None, "not a plain ingredient list"
    text = re.sub(r"\s+", " ", text)
    active_ids = matched_active_ids(text)
    hair = bool(HAIR_CATEGORIES.search(categories) or HAIR_NAME.search(name))
    niche = "hair-care" if hair else pick_niche(active_ids) if active_ids else "skin-protectant"
    return {
        "product_ndc": code, "niche": niche, "brand_name": name, "manufacturer_name": brand, "substance_name": "",
        "active_ingredient_text": text, "active_ingredients_structured": ";".join(active_ids),
        "dosage_form": "", "route": "", "marketing_category": "", "product_type": "", "finished": "",
        "listing_expiration_date": "", "package_ndcs": "", "purpose_text": "", "indications_and_usage": "",
        "inactive_ingredient_text": "", "spl_set_id": "", "effective_time": "",
        "source": "open_beauty_facts", "verified": "false", "image_url": dump_image_url(p),
    }, ""


def build_from_dump(path: str = DUMP_PATH, out: str = FULL_CATALOG_CSV) -> None:
    import gzip
    if not os.path.exists(path):
        os.makedirs(os.path.dirname(path), exist_ok=True)
        print(f"Downloading {DUMP_URL} (one file, about 110 MB)...", file=sys.stderr)
        req = urllib.request.Request(DUMP_URL, headers={"User-Agent": "activelyskin-catalog-pipeline/0.1"})
        with urllib.request.urlopen(req, timeout=120) as resp, open(path, "wb") as f:
            while chunk := resp.read(1 << 20):
                f.write(chunk)
    rows: dict[str, dict] = {}
    left_out: dict[str, int] = {}
    with gzip.open(path, "rt", encoding="utf-8") as f:
        for line in f:
            p = json.loads(line)
            row, why = dump_row(p)
            if row is None:
                left_out[why] = left_out.get(why, 0) + 1
            elif row["product_ndc"] not in rows:
                rows[row["product_ndc"]] = row
    fieldnames = list(next(iter(rows.values())).keys()) if rows else []
    with open(out, "w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows.values())
    with_active = sum(1 for r in rows.values() if r["active_ingredients_structured"])
    print(f"{len(rows)} products written to {out} ({with_active} with a tracked active)")
    for why, n in sorted(left_out.items(), key=lambda kv: -kv[1]):
        print(f"  left out {n}: {why}")


if __name__ == "__main__":
    if "--from-dump" in sys.argv:
        build_from_dump()
    else:
        main()
