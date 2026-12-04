#!/usr/bin/env python3
"""Post an approved reel to the Actively Instagram account and Facebook Page.

Uses Meta's official Graph API with a system-user token. Standard library only.

    tools/meta_post.py check
    tools/meta_post.py post VIDEO.mp4 --caption-file caption.txt            # dry run, posts nothing
    tools/meta_post.py post VIDEO.mp4 --caption-file caption.txt --publish  # actually posts
    tools/meta_post.py stats [--limit 5] [--json] [--ig-url URL] [--fb-video ID]  # read-only reel stats

Rules this tool keeps:
- Nothing is posted without --publish, and --publish is only for a reel and caption
  Michael approved in writing. The dry run prints exactly what would go out.
- The AI label is on unless --no-ai-label is passed.
- The token is read from META_SOCIAL_TOKEN or from ~/.config/actively-meta/env
  (mode 600, outside any repo). It is sent only in Authorization headers and never
  printed; error text is scrubbed of it before display.

`stats` only reads (needs instagram_manage_insights and read_insights on the token).

Config file format (one per line): META_SOCIAL_TOKEN=..., META_PAGE_ID=..., META_IG_USER_ID=...
"""
from __future__ import annotations

import argparse
import json
import os
import stat
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

GRAPH_VERSION = os.environ.get("META_GRAPH_VERSION", "v26.0")
GRAPH = f"https://graph.facebook.com/{GRAPH_VERSION}"
IG_RUPLOAD = f"https://rupload.facebook.com/ig-api-upload/{GRAPH_VERSION}"
CONFIG_PATH = Path(os.environ.get("META_CONFIG", "~/.config/actively-meta/env")).expanduser()

FB_MAX_SECONDS = 90
IG_POLL_SECONDS = 10
IG_POLL_LIMIT = 60  # 10 minutes


class MetaError(RuntimeError):
    pass


def load_config() -> dict[str, str]:
    cfg: dict[str, str] = {}
    if CONFIG_PATH.exists():
        mode = CONFIG_PATH.stat().st_mode
        if mode & (stat.S_IRWXG | stat.S_IRWXO):
            raise MetaError(f"{CONFIG_PATH} must be readable only by you (chmod 600)")
        for line in CONFIG_PATH.read_text().splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            cfg[k.strip()] = v.strip().strip('"').strip("'")
    for k in ("META_SOCIAL_TOKEN", "META_PAGE_ID", "META_IG_USER_ID"):
        if os.environ.get(k):
            cfg[k] = os.environ[k]
    if not cfg.get("META_SOCIAL_TOKEN"):
        raise MetaError(f"No token: set META_SOCIAL_TOKEN or put it in {CONFIG_PATH}")
    return cfg


class Graph:
    def __init__(self, token: str):
        self._token = token
        self._secrets = [token]

    def _scrub(self, text: str) -> str:
        for s in self._secrets:
            if s:
                text = text.replace(s, "[token]")
        return text

    def remember_secret(self, value: str) -> None:
        self._secrets.append(value)

    def request(self, method: str, url: str, *, params: dict | None = None,
                data: bytes | None = None, headers: dict | None = None,
                token: str | None = None) -> dict:
        tok = token or self._token
        if params:
            enc = urllib.parse.urlencode({k: v for k, v in params.items() if v is not None})
            if method == "GET":
                url = f"{url}?{enc}"
            elif data is None:
                data = enc.encode()
                headers = {**(headers or {}), "Content-Type": "application/x-www-form-urlencoded"}
        h = {"Authorization": f"OAuth {tok}", **(headers or {})}
        req = urllib.request.Request(url, data=data, method=method, headers=h)
        try:
            with urllib.request.urlopen(req, timeout=300) as resp:
                body = resp.read().decode() or "{}"
        except urllib.error.HTTPError as e:
            body = e.read().decode(errors="replace")
            try:
                err = json.loads(body).get("error", {})
                msg = f"{err.get('type', 'Error')} {err.get('code', e.code)}: {err.get('message', body)}"
                if err.get("error_user_msg"):
                    msg += f" ({err['error_user_msg']})"
            except ValueError:
                msg = f"HTTP {e.code}: {body[:500]}"
            raise MetaError(self._scrub(msg)) from None
        except urllib.error.URLError as e:
            raise MetaError(self._scrub(f"Network error: {e.reason}")) from None
        return json.loads(body)

    def get(self, path: str, **params) -> dict:
        return self.request("GET", f"{GRAPH}/{path}", params=params)

    def post(self, path: str, token: str | None = None, **params) -> dict:
        return self.request("POST", f"{GRAPH}/{path}", params=params, token=token)


def probe_video(path: Path) -> dict:
    """Duration and stream facts via ffprobe, or {} if ffprobe is missing."""
    import shutil
    import subprocess
    if not shutil.which("ffprobe"):
        return {}
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-print_format", "json", "-show_format", "-show_streams", str(path)],
        capture_output=True, text=True, check=False)
    if out.returncode:
        return {}
    info = json.loads(out.stdout)
    v = next((s for s in info.get("streams", []) if s.get("codec_type") == "video"), {})
    a = next((s for s in info.get("streams", []) if s.get("codec_type") == "audio"), {})
    return {
        "duration": float(info.get("format", {}).get("duration", 0) or 0),
        "width": v.get("width"), "height": v.get("height"), "vcodec": v.get("codec_name"),
        "acodec": a.get("codec_name"), "has_audio": bool(a),
    }


def check_faststart(path: Path) -> bool:
    """True if the moov atom comes before mdat (what Meta asks for)."""
    with path.open("rb") as f:
        head = f.read(1 << 20)
    m, d = head.find(b"moov"), head.find(b"mdat")
    return m != -1 and (d == -1 or m < d)


# ---------------------------------------------------------------- Instagram

def post_instagram(g: Graph, ig_id: str, video: Path, caption: str, ai_label: bool,
                   trial: bool, share_to_feed: bool, cover_offset_ms: int | None) -> str:
    params = {
        "media_type": "REELS",
        "upload_type": "resumable",
        "caption": caption,
        "share_to_feed": "true" if share_to_feed else "false",
        "is_ai_generated": "true" if ai_label else None,
        "thumb_offset": cover_offset_ms,
    }
    if trial:
        params["trial_params"] = json.dumps({"graduation_strategy": "MANUAL"})
    container = g.post(f"{ig_id}/media", **params)
    cid = container["id"]
    print(f"  Instagram container {cid} created; uploading {video.stat().st_size:,} bytes")
    size = video.stat().st_size
    g.request("POST", f"{IG_RUPLOAD}/{cid}", data=video.read_bytes(),
              headers={"offset": "0", "file_size": str(size)})
    for _ in range(IG_POLL_LIMIT):
        st = g.get(cid, fields="status_code,status")
        code = st.get("status_code")
        if code == "FINISHED":
            break
        if code in ("ERROR", "EXPIRED"):
            raise MetaError(f"Instagram rejected the video: {st.get('status')}")
        time.sleep(IG_POLL_SECONDS)
    else:
        raise MetaError("Instagram still processing after 10 minutes; container left unpublished")
    pub = g.post(f"{ig_id}/media_publish", creation_id=cid)
    media = g.get(pub["id"], fields="permalink")
    return media.get("permalink") or pub["id"]


# ----------------------------------------------------------------- Facebook

def page_token(g: Graph, page_id: str) -> str:
    tok = g.get(page_id, fields="access_token").get("access_token")
    if not tok:
        raise MetaError("Could not get a Page token: the system user needs the Page with 'create content'")
    g.remember_secret(tok)
    return tok


def post_facebook(g: Graph, page_id: str, video: Path, caption: str, ai_label: bool,
                  draft: bool) -> str:
    ptok = page_token(g, page_id)
    start = g.post(f"{page_id}/video_reels", token=ptok, upload_phase="start")
    vid = start["video_id"]
    upload_url = start.get("upload_url") or f"https://rupload.facebook.com/video-upload/{GRAPH_VERSION}/{vid}"
    size = video.stat().st_size
    print(f"  Facebook reel {vid} started; uploading {size:,} bytes")
    g.request("POST", upload_url, data=video.read_bytes(), token=ptok,
              headers={"offset": "0", "file_size": str(size)})
    g.post(f"{page_id}/video_reels", token=ptok, upload_phase="finish", video_id=vid,
           video_state="DRAFT" if draft else "PUBLISHED", description=caption,
           is_ai_generated="true" if ai_label else None)
    return f"https://www.facebook.com/reel/{vid}" + (" (draft)" if draft else "")


# ------------------------------------------------------------------ commands

def cmd_check(cfg: dict) -> int:
    g = Graph(cfg["META_SOCIAL_TOKEN"])
    me = g.get("me", fields="id,name")
    print(f"Token works for: {me.get('name')} ({me.get('id')})")
    perms = g.get("me/permissions").get("data", [])
    granted = sorted(p["permission"] for p in perms if p.get("status") == "granted")
    print("Granted permissions:", ", ".join(granted) or "(none listed)")
    if cfg.get("META_PAGE_ID"):
        page = g.get(cfg["META_PAGE_ID"], fields="name,instagram_business_account{id,username}")
        print(f"Page: {page.get('name')} ({cfg['META_PAGE_ID']})")
        iga = page.get("instagram_business_account") or {}
        if iga:
            print(f"Linked Instagram: @{iga.get('username')} ({iga.get('id')})")
    if cfg.get("META_IG_USER_ID"):
        lim = g.get(f"{cfg['META_IG_USER_ID']}/content_publishing_limit", fields="quota_usage,config")
        print("Instagram publishing quota:", json.dumps(lim.get("data", lim)))
    return 0


def cmd_post(cfg: dict, a: argparse.Namespace) -> int:
    video = Path(a.video)
    if not video.is_file():
        raise MetaError(f"No such video: {video}")
    caption = Path(a.caption_file).read_text().strip() if a.caption_file else (a.caption or "")
    if len(caption) > 2200:
        raise MetaError(f"Caption is {len(caption)} characters; Instagram allows 2,200")
    if caption.count("#") > 30:
        raise MetaError("More than 30 hashtags; Instagram allows 30")
    targets = [t for t in ("instagram", "facebook") if getattr(a, t)] or ["instagram", "facebook"]

    info = probe_video(video)
    problems = []
    if info:
        if info["duration"] < 3:
            problems.append("shorter than 3 s")
        if "facebook" in targets and info["duration"] > FB_MAX_SECONDS:
            problems.append(f"longer than {FB_MAX_SECONDS} s (Facebook API limit)")
        if info["vcodec"] not in ("h264", "hevc"):
            problems.append(f"video codec {info['vcodec']} (need H.264/HEVC)")
        if info["has_audio"] and info["acodec"] != "aac":
            problems.append(f"audio codec {info['acodec']} (need AAC)")
    if not check_faststart(video):
        problems.append("moov atom not at the front (re-mux with: ffmpeg -i in.mp4 -c copy -movflags +faststart out.mp4)")

    print("Reel:", video)
    if info:
        print(f"  {info['width']}x{info['height']} {info['vcodec']}/{info['acodec']} {info['duration']:.1f}s")
    print("Targets:", ", ".join(targets))
    print("AI label:", "on" if a.ai_label else "OFF")
    if "instagram" in targets:
        print("Instagram mode:", "Trial Reel (non-followers first)" if a.trial else "normal reel",
              "| share to feed:", "yes" if a.share_to_feed else "no")
    if "facebook" in targets:
        print("Facebook mode:", "draft (not visible)" if a.fb_draft else "published")
    print("Caption:\n" + "\n".join("  | " + line for line in caption.splitlines()))
    if problems:
        print("Problems:\n  - " + "\n  - ".join(problems))
        return 2
    if not a.publish:
        print("\nDry run only. Nothing was posted. Add --publish to post.")
        return 0

    g = Graph(cfg["META_SOCIAL_TOKEN"])
    results = {}
    if "instagram" in targets:
        if not cfg.get("META_IG_USER_ID"):
            raise MetaError("META_IG_USER_ID is not set")
        results["instagram"] = post_instagram(g, cfg["META_IG_USER_ID"], video, caption,
                                              a.ai_label, a.trial, a.share_to_feed, a.cover_offset_ms)
        print("  Instagram:", results["instagram"])
    if "facebook" in targets:
        if not cfg.get("META_PAGE_ID"):
            raise MetaError("META_PAGE_ID is not set")
        results["facebook"] = post_facebook(g, cfg["META_PAGE_ID"], video, caption, a.ai_label, a.fb_draft)
        print("  Facebook:", results["facebook"])
    print(json.dumps(results))
    return 0


# --------------------------------------------------------------------- stats

IG_REEL_METRICS = ["views", "reach", "likes", "comments", "shares", "saved", "total_interactions",
                   "ig_reels_avg_watch_time", "ig_reels_video_view_total_time"]
FB_REEL_METRICS = ["blue_reels_play_count", "fb_reels_total_plays", "fb_reels_replay_count",
                   "post_impressions_unique", "post_video_avg_time_watched", "post_video_view_time",
                   "post_video_followers", "post_video_likes_by_reaction_type", "post_video_social_actions"]


def _insight_values(data: list) -> dict:
    out = {}
    for m in data:
        vals = m.get("values") or []
        v = m.get("total_value", {}).get("value") if "total_value" in m else (vals[0].get("value") if vals else None)
        out[m.get("name")] = v
    return out


def ig_insights(g: Graph, media_id: str) -> dict:
    """Reel insights; if Meta rejects the batch, fall back to one metric at a time."""
    try:
        return _insight_values(g.get(f"{media_id}/insights", metric=",".join(IG_REEL_METRICS)).get("data", []))
    except MetaError:
        out = {}
        for m in IG_REEL_METRICS:
            try:
                out.update(_insight_values(g.get(f"{media_id}/insights", metric=m).get("data", [])))
            except MetaError as e:
                out.setdefault("_errors", {})[m] = str(e)[:160]
        return out


def ig_reels(g: Graph, ig_id: str, limit: int, want_codes: set[str]) -> list[dict]:
    """The latest `limit` reels plus any reels named by shortcode (searched up to 500 posts back)."""
    fields = "id,caption,media_product_type,permalink,shortcode,timestamp,like_count,comments_count"
    found, recent, after = [], 0, None
    for _ in range(10):
        page = g.get(f"{ig_id}/media", fields=fields, limit=50, after=after)
        for m in page.get("data", []):
            is_reel = m.get("media_product_type") == "REELS"
            if is_reel and recent < limit:
                recent += 1
                found.append(m)
            elif m.get("shortcode") in want_codes:
                found.append(m)
            want_codes.discard(m.get("shortcode"))
        after = page.get("paging", {}).get("cursors", {}).get("after")
        if not page.get("paging", {}).get("next") or (recent >= limit and not want_codes):
            break
    rows = []
    for m in found:
        ins = ig_insights(g, m["id"])
        if ins.get("likes") is None:  # basic counts still work without the insights permission
            ins["likes"] = m.get("like_count")
        if ins.get("comments") is None:
            ins["comments"] = m.get("comments_count")
        rows.append({
            "platform": "instagram", "id": m["id"], "url": m.get("permalink"),
            "posted": m.get("timestamp"), "title": (m.get("caption") or "").split("\n")[0][:60],
            "metrics": ins,
        })
    if want_codes:
        rows.append({"platform": "instagram", "missing": sorted(want_codes)})
    return rows


def fb_reels(g: Graph, page_id: str, limit: int, want_ids: set[str]) -> list[dict]:
    ptok = page_token(g, page_id)
    vids = []
    if limit:
        page = g.request("GET", f"{GRAPH}/{page_id}/video_reels", token=ptok,
                         params={"fields": "id,description,created_time,permalink_url", "limit": limit})
        vids = page.get("data", [])[:limit]
    have = {v["id"] for v in vids}
    for vid in sorted(want_ids - have):
        vids.append(g.request("GET", f"{GRAPH}/{vid}", token=ptok,
                              params={"fields": "id,description,created_time,permalink_url"}))
    rows = []
    for v in vids:
        try:
            data = g.request("GET", f"{GRAPH}/{v['id']}/video_insights", token=ptok,
                             params={"metric": ",".join(FB_REEL_METRICS)}).get("data", [])
            ins = _insight_values(data)
        except MetaError:
            data = g.request("GET", f"{GRAPH}/{v['id']}/video_insights", token=ptok).get("data", [])
            ins = {k: val for k, val in _insight_values(data).items() if k in FB_REEL_METRICS}
        link = v.get("permalink_url") or ""
        rows.append({
            "platform": "facebook", "id": v["id"],
            "url": ("https://www.facebook.com" + link) if link.startswith("/") else (link or f"https://www.facebook.com/reel/{v['id']}"),
            "posted": v.get("created_time"), "title": (v.get("description") or "").split("\n")[0][:60],
            "metrics": ins,
        })
    return rows


def _num(v) -> str:
    if v is None:
        return "-"
    if isinstance(v, dict):
        return str(sum(x for x in v.values() if isinstance(x, (int, float))))
    if isinstance(v, float):
        return f"{v:,.1f}"
    return f"{v:,}" if isinstance(v, int) else str(v)


def _secs(ms) -> str:
    return "-" if ms is None else f"{ms / 1000:,.1f}s"


def print_stats_table(rows: list[dict]) -> None:
    ig = [r for r in rows if r.get("platform") == "instagram" and "metrics" in r]
    fb = [r for r in rows if r.get("platform") == "facebook"]
    if ig:
        print("Instagram reels")
        print(f"  {'posted':10} {'views':>7} {'reach':>7} {'likes':>5} {'cmts':>4} {'shares':>6} {'saves':>5} "
              f"{'inter':>5} {'avg watch':>9} {'total watch':>11}  title")
        for r in ig:
            m = r["metrics"]
            print(f"  {(r['posted'] or '')[:10]:10} {_num(m.get('views')):>7} {_num(m.get('reach')):>7} "
                  f"{_num(m.get('likes')):>5} {_num(m.get('comments')):>4} {_num(m.get('shares')):>6} "
                  f"{_num(m.get('saved')):>5} {_num(m.get('total_interactions')):>5} "
                  f"{_secs(m.get('ig_reels_avg_watch_time')):>9} "
                  f"{_secs(m.get('ig_reels_video_view_total_time')):>11}  {r['title']}")
    if fb:
        print("Facebook Page reels")
        print(f"  {'posted':10} {'plays':>7} {'w/replay':>8} {'reactions':>9} {'avg watch':>9} {'total watch':>11}  title")
        for r in fb:
            m = r["metrics"]
            print(f"  {(r['posted'] or '')[:10]:10} {_num(m.get('blue_reels_play_count')):>7} "
                  f"{_num(m.get('fb_reels_total_plays')):>8} {_num(m.get('post_video_likes_by_reaction_type')):>9} "
                  f"{_secs(m.get('post_video_avg_time_watched')):>9} {_secs(m.get('post_video_view_time')):>11}  {r['title']}")
    blocked = 0
    for r in rows:
        if r.get("missing"):
            print("Not found among recent Instagram media:", ", ".join(r["missing"]))
        errs = r.get("metrics", {}).get("_errors") or {}
        if errs and all("(#10)" in e for e in errs.values()):
            blocked += 1
        elif errs:
            print(f"  note: {r['url']}: unavailable metrics {', '.join(errs)}")
    if blocked:
        print(f"  note: Instagram refused insights for {blocked} reel(s) (#10). The system user needs the"
              " 'Insights' task on the Instagram account in Business settings, not just 'Content'.")
    if fb and not any(r["metrics"] for r in fb):
        print("  note: Facebook returned no reel insights. The system user needs the 'Insights' task"
              " on the Page in Business settings, not just 'Content'.")


def cmd_stats(cfg: dict, a: argparse.Namespace) -> int:
    g = Graph(cfg["META_SOCIAL_TOKEN"])
    codes = set()
    for u in a.ig_url or []:
        parts = [x for x in urllib.parse.urlparse(u).path.split("/") if x]
        codes.add(parts[-1] if parts else u)
    rows: list[dict] = []
    if not a.facebook_only:
        if not cfg.get("META_IG_USER_ID"):
            raise MetaError("META_IG_USER_ID is not set")
        rows += ig_reels(g, cfg["META_IG_USER_ID"], a.limit, codes)
    if not a.instagram_only:
        if not cfg.get("META_PAGE_ID"):
            raise MetaError("META_PAGE_ID is not set")
        rows += fb_reels(g, cfg["META_PAGE_ID"], a.limit, set(a.fb_video or []))
    if a.json:
        print(json.dumps(rows, indent=2))
    else:
        print_stats_table(rows)
    return 0


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="cmd", required=True)
    sub.add_parser("check", help="verify the token, permissions, Page and Instagram link")
    pp = sub.add_parser("post", help="post a reel (dry run unless --publish)")
    pp.add_argument("video")
    cap = pp.add_mutually_exclusive_group(required=True)
    cap.add_argument("--caption-file")
    cap.add_argument("--caption")
    pp.add_argument("--instagram", action="store_true", help="only Instagram (default: both)")
    pp.add_argument("--facebook", action="store_true", help="only Facebook (default: both)")
    pp.add_argument("--no-ai-label", dest="ai_label", action="store_false")
    pp.add_argument("--trial", action="store_true", help="Instagram Trial Reel")
    pp.add_argument("--no-share-to-feed", dest="share_to_feed", action="store_false")
    pp.add_argument("--cover-offset-ms", type=int)
    pp.add_argument("--fb-draft", action="store_true", help="upload to Facebook as an unpublished draft")
    pp.add_argument("--publish", action="store_true", help="actually post (only for an approved reel)")
    sp = sub.add_parser("stats", help="read-only insights for recent reels (Instagram and Facebook Page)")
    sp.add_argument("--limit", type=int, default=5, help="recent reels per platform (default 5)")
    sp.add_argument("--json", action="store_true", help="print JSON instead of a table")
    sp.add_argument("--ig-url", action="append", help="also include this Instagram reel (permalink or shortcode)")
    sp.add_argument("--fb-video", action="append", help="also include this Facebook reel/video id")
    plat = sp.add_mutually_exclusive_group()
    plat.add_argument("--instagram-only", action="store_true")
    plat.add_argument("--facebook-only", action="store_true")
    a = p.parse_args(argv)
    try:
        if a.cmd == "stats":
            return cmd_stats(load_config(), a)
        cfg = load_config() if (a.cmd == "check" or a.publish) else {}
        return cmd_check(cfg) if a.cmd == "check" else cmd_post(cfg, a)
    except MetaError as e:
        print("Error:", e, file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
