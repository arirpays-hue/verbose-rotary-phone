#!/usr/bin/env python3
"""
OmniBeat Multi-Catalog Importer (v4.0 — Split external_catalog.json + Unlimited + Antivirus Scanner)
Writes ALL external streamed games ONLY into `external_catalog.json` so your local `catalog.json`
is NEVER overwritten when updating built-in games!
Built-in Antivirus Filter rejects malicious droppers (.apk/.exe/.sh), cryptominers, non-HTTPS,
raw IPs, Punycode phishing, and XSS payloads BEFORE they ever reach your site.
"""

import argparse
import json
import os
import re
import time
import urllib.request
import xml.etree.ElementTree as ET
from urllib.parse import urljoin, urlparse

POPULAR_PRESETS = {
    "gamemonetize": "https://gamemonetize.com/feed.php?format=0&num=100&type=html5&page=1",
    "htmlgames": "https://www.htmlgames.com/rss/games.php",
    "gamepix": "https://feeds.gamepix.com/v2/json?sid=1&pagination=96&page=1",
    "gamedistribution": "https://catalog.api.gamedistribution.com/api/v2.0/rss/All/?collection=all&categories=All&tags=All&subType=all&type=all&mobile=1&rewarded=all&amount=100&page=1&format=json",
}

DANGEROUS_EXTS = (
    ".apk", ".xapk", ".apks", ".aab", ".dex", ".odex", ".so", ".elf",
    ".exe", ".msi", ".bat", ".cmd", ".sh", ".vbs", ".ps1", ".scr",
    ".jar", ".dmg", ".pkg", ".crx", ".dll", ".pif", ".hta", ".reg",
)
MALICIOUS_HOST_SIGS = (
    "coinhive", "coin-hive", "cryptoloot", "minero.cc", "jsecoin",
    "webminepool", "authedmine", "deepminer", "ppoi.org", "cryptonight",
    "wasm-miner", "monerominer", "xmr-miner", "ad-maven", "admaven",
    "popads.net", "popcash.net", "propellerads", "adsterra", "exoclick",
    "highperformanceformat", "trafficjunky", "juicyads", "clickadu",
)
XSS_PATTERNS = (
    "<script", "javascript:", "vbscript:", "onerror=", "onload=",
    "document.cookie", "eval(", "fromcharcode(", "vnd.android.package-archive",
)
IPV4_RE = re.compile(r"^\d{1,3}(\.\d{1,3}){3}$")


def antivirus_scan_game(game: dict):
    play = (game.get("playUrl") or "").strip()
    cover = (game.get("coverUrl") or "").strip()
    play_low = play.lower()
    cover_low = cover.lower()

    if not play_low.startswith("https://"):
        return False, "Non-HTTPS external playUrl rejected"
    if "../" in play_low or "..\\" in play_low or "%2e%2e" in play_low:
        return False, "Path traversal detected"
    clean_path = play_low.split("#")[0].split("?")[0]
    if any(clean_path.endswith(ext) for ext in DANGEROUS_EXTS):
        return False, "Executable/dropper file extension in playUrl"
    q_part = play_low.split("?", 1)[1] if "?" in play_low else ""
    if q_part and any((ext + "&") in q_part or q_part.endswith(ext) for ext in DANGEROUS_EXTS):
        return False, "Executable/dropper parameter in query"

    parsed = urlparse(play)
    host = (parsed.hostname or "").lower()
    if parsed.username or parsed.password:
        return False, "Credential phishing URL"
    if not host or IPV4_RE.match(host) or "xn--" in host:
        return False, f"Unverified/homograph host ({host})"
    if any(sig in host or sig in play_low for sig in MALICIOUS_HOST_SIGS):
        return False, f"Known malware/miner host ({host})"

    if cover_low:
        if not cover_low.startswith("https://"):
            game["coverUrl"] = ""
        elif any(cover_low.split("?")[0].endswith(ext) for ext in DANGEROUS_EXTS):
            return False, "Executable payload in coverUrl"

    meta_blob = f"{game.get('title','')} {game.get('titleEn','')} {game.get('description','')}".lower()
    if "__xss_blocked__" in meta_blob or any(pat in meta_blob for pat in XSS_PATTERNS):
        return False, "XSS/script injection in metadata"

    return True, "OK"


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


def has_raw_xss(raw_text: str) -> bool:
    low = (raw_text or "").lower()
    return any(pat in low for pat in XSS_PATTERNS)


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
    if src.startswith(("http://", "https://")):
        req = urllib.request.Request(
            src,
            headers={
                "User-Agent": "Mozilla/5.0 (compatible; OmniBeatCatalogSync/4.0)",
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
    if u.startswith(("http://", "https://")):
        return u
    if base_src.startswith(("http://", "https://")):
        return urljoin(base_src, u)
    return u


def convert_feed_to_games(data, base_src: str, limit: int, mobile_only: bool):
    out = []
    unlimited = (limit is None or limit <= 0)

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
            out.append({
                "id": gid,
                "title": str(g.get("title") or gid),
                "titleEn": str(g.get("titleEn") or g.get("title") or gid),
                "description": "__XSS_BLOCKED__" if has_raw_xss(str(g.get("description") or "")) or has_raw_xss(str(g.get("title") or "")) else clean_desc(str(g.get("description") or "")),
                "descriptionEn": clean_desc(str(g.get("descriptionEn") or g.get("description") or "")),
                "category": str(g.get("category") or "ארקייד"),
                "version": str(g.get("version") or "1.0.0"),
                "sizeMb": 0.0,
                "orientation": str(g.get("orientation") or "portrait"),
                "coverUrl": cover_url,
                "playUrl": play_url,
                "offlineZipUrl": "",
                "featured": False,
                "externalFeed": True,
            })
        return out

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
            raw_desc = str(it.get("description") or "")
            if has_raw_xss(raw_desc) or has_raw_xss(title):
                continue
            desc = clean_desc(raw_desc)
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
                it.get("coverUrl") or it.get("thumb6") or it.get("thumb5") or it.get("thumb8")
                or it.get("thumb3") or it.get("thumb2") or it.get("thumb1") or it.get("thumb")
                or it.get("Thumb") or it.get("image") or ""
            ).strip()
            if not cover and isinstance(assets, list) and assets:
                cover = str(assets[0]).strip()
            cats = it.get("Category")
            cat_raw = cats[0] if isinstance(cats, list) and cats else str(it.get("category") or it.get("Category") or "")
            w = int(it.get("Width") or it.get("width") or 0)
            h = int(it.get("Height") or it.get("height") or 0)
            orient = "landscape" if (w > h and w > 0) else ("portrait" if (h > w and h > 0) else "auto")
            raw_desc = str(it.get("Description") or it.get("description") or "")
            if has_raw_xss(raw_desc) or has_raw_xss(title):
                continue
            desc = clean_desc(raw_desc)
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
    av_blocked = 0
    cur_url = start_url
    page_num = 1

    start_mono = time.monotonic()
    while cur_url:
        if not unlimited_pages and page_num > max_pages:
            break
        if not unlimited_items and len(added) >= limit:
            break
        if unlimited_pages and (time.monotonic() - start_mono) > 75.0:
            print(f"  [{label}] reached 75s per-source time budget at page {page_num}; kept {len(added)} games")
            break
        if len(added) >= 6000:
            print(f"  [{label}] reached safe 6000-game per-source file budget; kept {len(added)} games")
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
            safe, _ = antivirus_scan_game(g)
            if not safe:
                av_blocked += 1
                continue
            seen_ids.add(g["id"])
            added.append(g)
            page_added += 1
            if not unlimited_items and len(added) >= limit:
                break

        if page_added == 0:
            break
        if isinstance(data, dict) and isinstance(data.get("games"), list):
            break

        page_num += 1
        cur_url = compute_next_page_url(cur_url, json_next, page_num)

    print(f"  [{label}] imported {len(added)} clean games ({av_blocked} blocked by Antivirus, {page_num - 1 if page_num > 1 else 1} page(s))")
    return added, av_blocked


def main():
    ap = argparse.ArgumentParser(description="Sync unlimited external HTML5 games into external_catalog.json (with Antivirus filter)")
    ap.add_argument("--catalog", default="catalog.json")
    ap.add_argument("--out", default="external_catalog.json")
    ap.add_argument("--preset", default="")
    ap.add_argument("--feed", action="append", default=[])
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--max-pages", type=int, default=0)
    ap.add_argument("--replace-external", action="store_true")
    ap.add_argument("--clean-main-catalog", action="store_true")
    ap.add_argument("--allow-desktop", action="store_true")
    args = ap.parse_args()

    sources = []
    p = (args.preset or "").strip().lower()
    if p in ("all", "all_popular"):
        sources.extend(POPULAR_PRESETS.items())
    elif p in POPULAR_PRESETS:
        sources.append((p, POPULAR_PRESETS[p]))
    elif p and p != "custom":
        raise SystemExit(f"Unknown --preset '{p}'")

    for u in args.feed:
        if u and u.strip():
            sources.append(("custom", u.strip()))
    if not sources:
        raise SystemExit("Error: pass --preset all_popular or --feed <URL>")

    local_ids = set()
    if os.path.exists(args.catalog):
        with open(args.catalog, "r", encoding="utf-8") as f:
            main_cat = json.load(f)
        main_games = list(main_cat.get("games", []))
        local_only = [g for g in main_games if not g.get("externalFeed")]
        local_ids = {g.get("id") for g in local_only if g.get("id")}
        if args.clean_main_catalog and len(local_only) != len(main_games):
            main_cat["games"] = local_only
            main_cat["updatedAt"] = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
            with open(args.catalog, "w", encoding="utf-8") as f:
                json.dump(main_cat, f, ensure_ascii=False, indent=2)
                f.write("\n")

    if not args.replace_external and os.path.exists(args.out):
        with open(args.out, "r", encoding="utf-8") as f:
            ext_cat = json.load(f)
        existing_ext = list(ext_cat.get("games", []))
    else:
        ext_cat = {"portalName": "OmniBeat External Games", "updatedAt": "", "games": []}
        existing_ext = []

    seen_ids = set(local_ids) | {g.get("id") for g in existing_ext if g.get("id")}
    total_added, total_av_blocked = 0, 0
    for label, feed_src in sources:
        new_games, av_blk = fetch_source_all_pages(label, feed_src, args.limit, args.max_pages, not args.allow_desktop, seen_ids)
        existing_ext.extend(new_games)
        total_added += len(new_games)
        total_av_blocked += av_blk

    ext_cat["games"] = existing_ext
    ext_cat["updatedAt"] = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    with open(args.out, "w", encoding="utf-8") as f:
        if len(existing_ext) > 400:
            json.dump(ext_cat, f, ensure_ascii=False, separators=(",", ":"))
        else:
            json.dump(ext_cat, f, ensure_ascii=False, indent=2)
        f.write("\n")

    print(f"OK: Added {total_added} clean external games into {args.out} ({total_av_blocked} blocked by Antivirus). Total external: {len(existing_ext)}.")


if __name__ == "__main__":
    main()
