"""Build the Fieldbook's read-only market reports using Gameta's public boards."""
import argparse
import json
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path
from threading import Event, Lock
from time import monotonic, sleep
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

SITE = "https://gameta.gg/petit-planet"
USER_AGENT = "StarseaFieldbook/1.0"
SERVERS = ("us", "eu", "asia", "cht")
CROPS = (30215, 30220, 120138)
SHOP_DETAIL_LIMIT = 12
RACK_DETAIL_LIMIT = 12
DETAIL_INTERVAL = 3600
CATALOG_INTERVAL = 24 * 3600
MINICORNER_INTERVAL = 15 * 60
MINICORNER_KINDS = ("all", "blueprint", "outfit")
MINICORNER_DEPTH = 6
MINICORNER_FIELDS = ("id", "kind", "likes", "num", "parts", "pic", "saves", "time", "uid")
PRICE_LIMIT = 1_000_000_000


def read_json(url):
    for attempt in range(2):
        try:
            request = Request(url, headers={"User-Agent": USER_AGENT})
            with urlopen(request, timeout=12) as response:
                return json.load(response)
        except HTTPError as error:
            if attempt or error.code not in (429, 500, 502, 503, 504):
                raise
            print(f"Retrying {url}: {error}")
            sleep(5 if error.code == 429 else 1.5)
        except (URLError, TimeoutError, ValueError) as error:
            if attempt:
                raise
            print(f"Retrying {url}: {error}")
            sleep(1.5)


def market_item_catalog():
    catalog = read_json(f"{SITE}/data/planets/en.json")
    items = {item: data for item, data in catalog["items"].items()
             if isinstance(data, list) and len(data) >= 3 and isinstance(data[0], str) and data[0]}
    kinds = catalog["kinds"]
    return {
        "itemNames": {item: data[0] for item, data in items.items()},
        "itemCategories": {item: [data[1], kinds.get(data[2], [""])[0]] for item, data in items.items()},
    }


def load_board(kind, server, item=None):
    query = f"server={server}" + (f"&id={item}" if item is not None else "")
    payload = read_json(f"{SITE}/api/{kind}?{query}")
    if payload.get("server", server) != server or (item is not None and payload.get("id") != item):
        raise ValueError(f"{kind} returned a different server or item for {server}")
    return payload


def price(value):
    return type(value) is int and 0 <= value <= PRICE_LIMIT


def stock(payload):
    return {
        str(item["id"]): [item["price"], item["n"]]
        for item in payload["items"]
        if type(item.get("id")) is int and price(item.get("price"))
        and type(item.get("n")) is int and item["n"] > 0
    }


def crop_offers(payload, now):
    offers = {item: {} for item in CROPS}
    for planet in payload["planets"]:
        market = planet.get("greenmarket")
        code = planet.get("code")
        reset = (planet.get("resets") or {}).get("prices")
        if not (planet.get("current") and market and market.get("open") and code
                and type(reset) is int and reset > now):
            continue
        prices = {
            crop["item_id"]: [crop["coin"], crop.get("pct")]
            for crop in market.get("crops", [])
            if crop.get("item_id") in offers and price(crop.get("coin"))
        }
        for item, (coin, _) in prices.items():
            offers[item][code] = [code, coin, reset, prices]
    return {str(item): sorted(rows.values(), key=lambda row: (-row[1], row[0]))[:48]
            for item, rows in offers.items()}


def code_rows(payload, field, quantity):
    rows = ([item["code"], item["price"], item.get(quantity)] for item in payload[field]
            if isinstance(item.get("code"), str) and item["code"] and price(item.get("price")))
    return sorted(rows, key=lambda row: (row[1], row[0]))[:8]


def trading_requests(payload, server):
    return [
        {"want": row["want"], "give": row["give"], "uid": row.get("uid"), "at": row.get("at")}
        for row in payload["requests"][:100]
        if row.get("server") == server and isinstance(row.get("want"), list)
        and isinstance(row.get("give"), dict)
    ]


def minicorner_feed(server, kind, page=1):
    endpoint = f"{SITE}/api/minicorner"
    payload = read_json(f"{endpoint}/feed?kind={kind}&page={page}&server={server}")
    posts = [post for post in payload["posts"] if post.get("server") == server]
    players = ",".join(sorted({post["uid"] for post in posts if post.get("uid", "").isdigit()}))
    names = {}
    if players and page == 1:
        try:
            names = read_json(f"{endpoint}/text?server={server}&players={players}").get("players", {})
        except (URLError, TimeoutError, ValueError):
            pass
    return ([{**{field: post[field] for field in MINICORNER_FIELDS if field in post},
              "author": names.get(post.get("uid"), "")} for post in posts],
            min(MINICORNER_DEPTH, payload["pages"]))


def refresh_minicorner(server, kind, now, directory):
    posts, pages = minicorner_feed(server, kind)
    if directory is not None:
        board = directory / "minicorner" / server / kind
        board.mkdir(parents=True, exist_ok=True)
        older = [minicorner_feed(server, kind, page)[0] for page in range(2, pages + 1)]
        for page, page_posts in enumerate(older, 2):
            output = board / f"{page}.json"
            output.write_text(json.dumps({"posts": page_posts}, ensure_ascii=True, separators=(",", ":")) + "\n",
                              encoding="utf-8")
    return {"updated": int(now), "posts": posts, "pages": max(1, pages) if directory is not None else 1}


def try_details(kind, server, item, throttled, request_lock, next_request):
    field, quantity = ("sellers", "stock") if kind == "planets/glenn" else ("racks", "n")
    with request_lock:
        if throttled.is_set():
            return item, None
        sleep(max(0, next_request[0] - monotonic()))
        if throttled.is_set():
            return item, None
        next_request[0] = monotonic() + 0.5
    try:
        return item, code_rows(load_board(kind + "/item", server, int(item)), field, quantity)
    except (URLError, TimeoutError, ValueError, KeyError) as error:
        if isinstance(error, HTTPError) and error.code == 429:
            throttled.set()
        print(f"Skipped {kind} item {item} on {server}: {error}")
        return item, None


def refresh_snapshot(previous, now, directory=None):
    # Older snapshots queried the catalog and sampled codes on every refresh.
    prior_update = datetime.fromisoformat(previous["updated"]).timestamp() if previous.get("updated") else 0
    last_sample = previous.get("lastCodeSample", int(prior_update))
    sample_racks = now - last_sample >= DETAIL_INTERVAL
    last_catalog = previous.get("lastCatalogRefresh", int(prior_update) if previous.get("itemCategories") else 0)
    refresh_catalog = now - last_catalog >= CATALOG_INTERVAL
    kinds = ("planets/glenn", "planets/market", "trading/offers", "trading/requests")
    snapshot = {"glenn": {}, "market": {}, "trade": {},
                "lastCodeSample": last_sample, "lastCatalogRefresh": last_catalog}
    snapshot["minicorner"] = previous.get("minicorner", {})
    details = []
    throttled = Event()
    request_lock = Lock()
    next_request = [0]
    with ThreadPoolExecutor(max_workers=3) as pool:
        jobs = {(kind, server): pool.submit(load_board, kind, server)
                for kind in kinds for server in SERVERS}
        # Finish the board reads before scheduling optional, slower lookups.
        boards = {key: job.result() for key, job in jobs.items()}
        for server in SERVERS:
            shops, market, trade, requests = (boards[kind, server] for kind in kinds)
            shop_items, trade_items = stock(shops), stock(trade)

            old_shops = previous.get("glenn", {}).get(server, {})
            same_restock = old_shops.get("restock") == shops["restock"]
            old_codes = old_shops.get("codes", {}) if same_restock else {}
            shop_codes = {item: rows for item, rows in old_codes.items()
                          if item in shop_items and item in old_shops["items"]
                          and old_shops["items"][item][0] == shop_items[item][0]
                          and (old_shops["items"][item][1] == shop_items[item][1]
                               or (rows and old_shops["items"][item][1] < shop_items[item][1]))}
            cursor = old_shops.get("codeCursor", 0) if same_restock else 0
            if shops["restock"] <= now:
                shop_codes.clear()
            else:
                # Resume after the last batch so a failed item cannot block later stock.
                pending = sorted(shop_items.keys() - shop_codes.keys(),
                                 key=lambda item: (int(item) <= cursor, int(item)))
                for item in pending[:SHOP_DETAIL_LIMIT]:
                    details.append((shop_codes, pool.submit(try_details, "planets/glenn", server, item,
                                                           throttled, request_lock, next_request)))
                if pending:
                    cursor = int(pending[min(len(pending), SHOP_DETAIL_LIMIT) - 1])

            old_trade = previous.get("trade", {}).get(server, {})
            rack_codes = {item: rows for item, rows in old_trade.get("codes", {}).items()
                          if item in trade_items and old_trade["items"].get(item) == trade_items[item]}
            if sample_racks:
                trade_ids = list(trade_items)
                priority, tail = trade_ids[:3], trade_ids[3:]
                if tail:
                    offset = int(now // DETAIL_INTERVAL) % len(tail)
                    tail = tail[offset:] + tail[:offset]
                for item in (priority + tail)[:RACK_DETAIL_LIMIT]:
                    details.append((rack_codes, pool.submit(try_details, "trading/offers", server, item,
                                                           throttled, request_lock, next_request)))

            snapshot["glenn"][server] = {"restock": shops["restock"], "items": shop_items,
                                         "codes": shop_codes, "codeCursor": cursor}
            snapshot["market"][server] = crop_offers(market, now)
            snapshot["trade"][server] = {"items": trade_items, "codes": rack_codes,
                                         "requests": trading_requests(requests, server)}
        catalog_job = pool.submit(market_item_catalog) if refresh_catalog else None
        for target, job in details:
            item, rows = job.result()
            if rows is not None:
                target[item] = rows
        if sample_racks:
            snapshot["lastCodeSample"] = int(now)
        snapshot.update({key:previous.get(key, {}) for key in ("itemNames", "itemCategories")})
        if catalog_job:
            try:
                snapshot.update(catalog_job.result())
                snapshot["lastCatalogRefresh"] = int(now)
            except (URLError, TimeoutError, ValueError, KeyError) as error:
                if not snapshot["itemNames"] or not snapshot["itemCategories"]:
                    raise
                print(f"Using previous item catalog: {error}")
        feeds = {
            (server, kind): pool.submit(refresh_minicorner, server, kind, now, directory)
            for server in ("us", "eu", "asia")
            for kind in MINICORNER_KINDS
            if not snapshot["minicorner"].get(server, {}).get(kind, {}).get("pages")
            or now - snapshot["minicorner"][server][kind]["updated"] >= MINICORNER_INTERVAL
        }
        for (server, kind), job in feeds.items():
            try:
                feed = job.result()
            except (URLError, TimeoutError, ValueError, KeyError) as error:
                print(f"Using previous MiniCorner feed for {server}/{kind}: {error}")
            else:
                snapshot["minicorner"].setdefault(server, {})[kind] = feed
    print(f"Fetched {len(jobs)} board feeds; queued {len(details)} item code lookups.")
    for server, shops in snapshot["glenn"].items():
        usable = sum(bool(rows) for rows in shops["codes"].values())
        print(f"Glenn {server}: {usable}/{len(shops['items'])} items have Star Codes")
    return snapshot


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    output = parser.parse_args().output
    previous = json.loads(output.read_text(encoding="utf-8")) if output.exists() else {}
    date = datetime.now(timezone.utc)
    snapshot = refresh_snapshot(previous, date.timestamp(), output.parent)
    snapshot["updated"] = date.isoformat(timespec="seconds")
    temporary = output.with_suffix(output.suffix + ".tmp")
    temporary.write_text(json.dumps(snapshot, ensure_ascii=True, separators=(",", ":")) + "\n",
                         encoding="utf-8")
    temporary.replace(output)


if __name__ == "__main__":
    main()
