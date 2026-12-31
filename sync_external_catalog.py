#!/usr/bin/env python3
"""
OmniBeat Multi-Catalog & Popular External Feeds Importer (v3.0 — Unlimited + Auto-Pagination)
Pulls ALL available games from the top public HTML5 catalogs with zero artificial cap:
  - gamemonetize     (GameMonetize HTML5 mobile feed — auto-paginated)
  - htmlgames        (HTMLGames XML catalog — full library in one fetch)
  - gamepix          (GamePix v2 JSON feed — follows next_url / page=N)
  - gamedistribution (GameDistribution v2 mobile JSON feed — auto-paginated)
  - all_popular      (Merges all 4 popular sources!)

Pass --limit 0 (default) for UNLIMITED games, or a positive number to cap per source.
Pass --max-pages 0 (default) for UNLIMITED pages (stops automatically when a source ends).
Never overwrites your own custom games in catalog.json!
"""

import argparse
import json
import os
import re
import time
import urllib.request
import xml.etree.ElementTree as ET
from urllib.parse import urljoin

POPULAR_PRESETS = {
    "gamemonetize": "https://gamemonetize.com/feed.php?format=0&num=100&type=html5&page=1",
    "htmlgames": "https://www.htmlgames.com/rss/games.php",
    "gamepix": "https://feeds.gamepix.com/v2/json?sid=1&pagination=96&page=1",
    "gamedistribution": "https://catalog.api.gamedistribution.com/api/v2.0/rss/All/?collection=all&categories=All&tags=All&subType=all&type=all&mobile=1&rewarded=all&amount=100&page=1&format=json",
}


def map_category_he(raw: str) -> str:
    c = (raw or "").strip().lower()
    if not c:
        return "ארקייד"
    if any(k in c for k in ("sport", "soccer", "football", "basketball", "tennis", "billiard", "bowling", "golf", "hockey", "pool")):
        return "ספורט"
    if any(k in c for k in ("rac", "car", "driv", "bike", "moto", "drift", "truck")):
        return "מירוץ"
    if any(k in c for k in ("puzzl", "brain", "logic", "sudoku", "maze", "match", "memory", "word", "math", "mahjong", "solitaire", "bubble", "hidden")):
        return "חשיבה"
    if any(k in c for k in ("board", "chess", "card", "table", "checkers", "reversi", "domino", "backgammon")):
        return "לוח 3D"
    if any(k in c for k in ("action", "shoot", "fight", "combat", "arcade", "stickman", "zombie", "tower")):
        return "אקשן"
    if any(k in c for k in ("adventure", "platform", "run", "jump", "rpg", "escape")):
        return "הרפתקאות"
    return raw.strip()[:18]


def slug_id(prefix: str, raw: str, idx: int) -> str:
    clean = re.sub(r"[^a-z0-9]+", "-", (raw or "").lower()).strip("-")[:36]
    return f"{prefix}_{clean}" if clean else f"{prefix}_game_{idx}"


def clean_desc(text: str, max_len: int = 165) -> str:
    s = re.sub(r"<[^>]+>", " ", text or "")
    s = re.sub(r"\s+", " ", s).strip()
    if len(s) > max_len:
        s = s[: max_len - 1].rstrip() + "…"
    return s


def parse_xml_feed(raw_xml: str):
    root = ET.fromstring(raw_xml)
    items = []
    for node in root.findall(".//game"):
        entry = {}
        for child in node:
            tag = child.tag.split("}")[-1].lower()
            entry[tag] = (child.text or "").strip()
        if entry.get("url"):
            items.append(entry)
    return items


def fetch_raw_source(src: str):
    if src.startswith("http://") or src.startswith("https://"):
        req = urllib.request.Request(
            src,
            headers={
                "User-Agent": "Mozilla/5.0 (compatible; OmniBeatCatalogSync/3.0)",
                "Accept": "application/json, application/xml, text/xml, text/plain, */*",
            },
        )
        with urllib.request.urlopen(req, timeout=25) as resp:
            raw = resp.read().decode("utf-8", errors="replace").lstrip("\ufeff").strip()
    else:
        with open(src, "r", encoding="utf-8") as f:
            raw = f.read().lstrip("\ufeff").strip()
    if raw.startswith("<"):
        return parse_xml_feed(raw), None
    parsed = json.loads(raw)
    next_url = None
    if isinstance(parsed, dict):
        nu = str(parsed.get("next_url") or "").strip()
        if nu.startswith(("http://", "https://")):
            next_url = nu
    return parsed, next_url


def compute_next_page_url(current_url: str, json_next_url, next_page_num: int):
    if not current_url.startswith(("http://", "https://")):
        return None
    if json_next_url and json_next_url != current_url:
        return json_next_url
    if re.search(r"([?&]page=)\d+", current_url, flags=re.IGNORECASE):
        return re.sub(r"([?&]page=)\d+", rf"\g<1>{next_page_num}", current_url, flags=re.IGNORECASE)
    return None


def resolve_rel_url(base_src: str, maybe_rel: str) -> str:
    u = (maybe_rel or "").strip()
    if not u:
        return ""
    if u.startswith("http://") or u.startswith("https://"):
        return u
    if base_src.startswith("http://") or base_src.startswith("https://"):
        return urljoin(base_src, u)
    return u


def convert_feed_to_games(data, base_src: str, limit: int, mobile_only: bool):
    out = []
    unlimited = (limit is None or limit <= 0)

    # 1. Standard OmniBeat catalog.json -> { "games": [...] }
    if isinstance(data, dict) and isinstance(data.get("games"), list):
        seq = data["games"] if unlimited else data["games"][:limit]
        for i, g in enumerate(seq):
            if not isinstance(g, dict):
                continue
            gid = str(g.get("id") or slug_id("ext", str(g.get("title", "")), i)).strip()
            play_url = resolve_rel_url(base_src, str(g.get("playUrl") or ""))
            if not play_url:
                continue
            cover_url = resolve_rel_url(base_src, str(g.get("coverUrl") or ""))
            zip_url = resolve_rel_url(base_src, str(g.get("offlineZipUrl") or ""))
            out.append({
                "id": gid,
                "title": str(g.get("title") or gid),
                "titleEn": str(g.get("titleEn") or g.get("title") or gid),
                "description": clean_desc(str(g.get("description") or "")),
                "descriptionEn": clean_desc(str(g.get("descriptionEn") or g.get("description") or "")),
                "category": str(g.get("category") or "ארקייד"),
                "version": str(g.get("version") or "1.0.0"),
                "sizeMb": float(g.get("sizeMb") or 0.0),
                "orientation": str(g.get("orientation") or "portrait"),
                "coverUrl": cover_url,
                "playUrl": play_url,
                "offlineZipUrl": zip_url,
                "featured": bool(g.get("featured", False)),
                "externalFeed": True,
            })
        return out

    # 2. GamePix JSON Feed -> { "items": [...] } or { "data": [...] }
    if isinstance(data, dict) and isinstance(data.get("items") or data.get("data"), list):
        items = data.get("items") or data.get("data")
        for i, it in enumerate(items):
            if not unlimited and len(out) >= limit:
                break
            if not isinstance(it, dict):
                continue
            play_url = str(it.get("url") or it.get("playUrl") or "").strip()
            if not play_url.startswith(("http://", "https://")):
                continue
            title = str(it.get("title") or f"Game #{i + 1}").strip()
            raw_id = str(it.get("namespace") or it.get("id") or title)
            gid = slug_id("gpx", raw_id, i)
            orient_raw = str(it.get("orientation") or "all").lower()
            orient = "landscape" if "land" in orient_raw else ("portrait" if "port" in orient_raw else "auto")
            desc = clean_desc(str(it.get("description") or ""))
            cover = str(it.get("banner_image") or it.get("image") or "").strip()
            out.append({
                "id": gid,
                "title": title,
                "titleEn": title,
                "description": desc,
                "descriptionEn": desc,
                "category": map_category_he(str(it.get("category") or "")),
                "version": "1.0.0",
                "sizeMb": 0.0,
                "orientation": orient,
                "coverUrl": cover,
                "playUrl": play_url,
                "offlineZipUrl": "",
                "featured": False,
                "externalFeed": True,
            })
        return out

    # 3. Array Feeds: GameMonetize, HTMLGames (parsed XML), GameDistribution
    if isinstance(data, list):
        for i, it in enumerate(data):
            if not unlimited and len(out) >= limit:
                break
            if not isinstance(it, dict):
                continue
            if mobile_only and str(it.get("MobileReady", "true")).lower() in ("false", "0", "no"):
                continue
            play_url = str(it.get("Url") or it.get("url") or it.get("embed") or "").strip()
            if not play_url.startswith(("http://", "https://")):
                continue
            title = str(it.get("Title") or it.get("title") or it.get("name") or f"Game #{i + 1}").strip()

            if "Md5" in it or "Asset" in it:
                prefix = "gd"
            elif "thumb2" in it or "thumb6" in it or "name" in it:
                prefix = "hg"
            else:
                prefix = "gm"

            raw_id = str(it.get("Md5") or it.get("id") or title)
            gid = slug_id(prefix, raw_id, i)

            assets = it.get("Asset")
            cover = str(
                it.get("coverUrl")
                or it.get("thumb6")
                or it.get("thumb5")
                or it.get("thumb8")
                or it.get("thumb3")
                or it.get("thumb2")
                or it.get("thumb1")
                or it.get("thumb")
                or it.get("Thumb")
                or it.get("image")
                or ""
            ).strip()
            if not cover and isinstance(assets, list) and assets:
                cover = str(assets[0]).strip()

            cats = it.get("Category")
            cat_raw = cats[0] if isinstance(cats, list) and cats else str(it.get("category") or it.get("Category") or "")
            w = int(it.get("Width") or it.get("width") or 0)
            h = int(it.get("Height") or it.get("height") or 0)
            orient = "landscape" if (w > h and w > 0) else ("portrait" if (h > w and h > 0) else "auto")
            desc = clean_desc(str(it.get("Description") or it.get("description") or ""))
            out.append({
                "id": gid,
                "title": title,
                "titleEn": title,
                "description": desc,
                "descriptionEn": desc,
                "category": map_category_he(str(cat_raw)),
                "version": "1.0.0",
                "sizeMb": 0.0,
                "orientation": orient,
                "coverUrl": cover,
                "playUrl": play_url,
                "offlineZipUrl": "",
                "featured": False,
                "externalFeed": True,
            })
        return out

    return out


def fetch_source_all_pages(label: str, start_url: str, limit: int, max_pages: int, mobile_only: bool, seen_ids: set):
    unlimited_items = (limit is None or limit <= 0)
    unlimited_pages = (max_pages is None or max_pages <= 0)
    added = []
    cur_url = start_url
    page_num = 1

    while cur_url:
        if not unlimited_pages and page_num > max_pages:
            break
        if not unlimited_items and len(added) >= limit:
            break
        try:
            data, json_next = fetch_raw_source(cur_url)
        except Exception as e:
            if page_num == 1:
                print(f"  [{label}] skipped (fetch error: {e})")
            else:
                print(f"  [{label}] stopped at page {page_num} ({e}); kept {len(added)} games")
            break

        remaining = 0 if unlimited_items else (limit - len(added))
        converted = convert_feed_to_games(data, cur_url, limit=remaining, mobile_only=mobile_only)
        page_added = 0
        for g in converted:
            if g["id"] in seen_ids:
                continue
            seen_ids.add(g["id"])
            added.append(g)
            page_added += 1
            if not unlimited_items and len(added) >= limit:
                break

        if page_added == 0:
            break

        # Stop pagination for single-file catalog.json or non-paginated feeds
        if isinstance(data, dict) and isinstance(data.get("games"), list):
            break

        page_num += 1
        cur_url = compute_next_page_url(cur_url, json_next, page_num)

    print(f"  [{label}] imported {len(added)} games ({page_num - 1 if page_num > 1 else 1} page(s))")
    return added


def main():
    ap = argparse.ArgumentParser(description="Merge popular HTML5 game catalogs into OmniBeat catalog.json (Unlimited)")
    ap.add_argument("--catalog", default="catalog.json", help="Path to main catalog.json")
    ap.add_argument("--preset", default="", help="Popular source preset: all_popular | gamemonetize | htmlgames | gamepix | gamedistribution")
    ap.add_argument("--feed", action="append", default=[], help="Custom external feed URL or local JSON/XML file (repeatable)")
    ap.add_argument("--limit", type=int, default=0, help="Max games to import per source (0 = Unlimited, default: 0)")
    ap.add_argument("--max-pages", type=int, default=0, help="Max pages per paginated source (0 = Unlimited, default: 0)")
    ap.add_argument("--replace-external", action="store_true", help="Replace previously imported external games while keeping all your own games")
    ap.add_argument("--allow-desktop", action="store_true", help="Include desktop-only games too")
    args = ap.parse_args()

    sources = []
    p = (args.preset or "").strip().lower()
    if p in ("all", "all_popular"):
        sources.extend(POPULAR_PRESETS.items())
    elif p in POPULAR_PRESETS:
        sources.append((p, POPULAR_PRESETS[p]))
    elif p and p != "custom":
        raise SystemExit(f"Unknown --preset '{p}'. Use: all_popular, gamemonetize, htmlgames, gamepix, gamedistribution")

    for u in args.feed:
        if u and u.strip():
            sources.append(("custom", u.strip()))

    if not sources:
        raise SystemExit("Error: pass --preset all_popular (or gamemonetize/htmlgames/gamepix/gamedistribution) or --feed <URL>")

    if os.path.exists(args.catalog):
        with open(args.catalog, "r", encoding="utf-8") as f:
            catalog = json.load(f)
    else:
        catalog = {"portalName": "OmniBeat Games Cloud", "updatedAt": "", "games": []}

    existing = list(catalog.get("games", []))
    if args.replace_external:
        existing = [g for g in existing if not g.get("externalFeed")]

    seen_ids = {g.get("id") for g in existing if g.get("id")}
    total_added = 0

    for label, feed_src in sources:
        new_games = fetch_source_all_pages(
            label=label,
            start_url=feed_src,
            limit=args.limit,
            max_pages=args.max_pages,
            mobile_only=not args.allow_desktop,
            seen_ids=seen_ids,
        )
        existing.extend(new_games)
        total_added += len(new_games)

    catalog["games"] = existing
    catalog["updatedAt"] = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())

    with open(args.catalog, "w", encoding="utf-8") as f:
        if len(existing) > 400:
            json.dump(catalog, f, ensure_ascii=False, separators=(",", ":"))
        else:
            json.dump(catalog, f, ensure_ascii=False, indent=2)
        f.write("\n")

    print(f"OK: Added {total_added} external games. Total in {args.catalog}: {len(existing)} games.")


if __name__ == "__main__":
    main()
