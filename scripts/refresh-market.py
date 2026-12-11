"""Build the Fieldbook's read-only market reports using Gameta's public boards."""
import argparse
import json
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path
from urllib.error import URLError
from urllib.request import Request, urlopen

SITE = "https://gameta.gg/petit-planet"
USER_AGENT = "StarseaFieldbook/1.0"
SERVERS = ("us", "eu", "asia", "cht")
CROPS = (30215, 120027, 120082)
DETAIL_LIMIT = 6
DETAIL_INTERVAL = 3600
CATALOG_INTERVAL = 24 * 3600
PRICE_LIMIT = 1_000_000_000


def read_json(url):
    request = Request(url, headers={"User-Agent": USER_AGENT})
    with urlopen(request, timeout=16) as response:
        return json.load(response)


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
        for crop in market.get("crops", []):
            item, coin = crop.get("item_id"), crop.get("coin")
            if item in offers and price(coin):
                offers[item][code] = [code, coin, reset]
    return {str(item): sorted(rows.values(), key=lambda row: (-row[1], row[0]))[:25]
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


def detail_items(items, previous, now):
    # Rotate through items within a fixed budget. Alternate furniture and
    # clothing samples at Glenn's while still reserving slots for other stock.
    unlisted = [item for item in items if item not in previous]
    if not unlisted:
        return []
    groups = [
        [item for item in unlisted if 1000 <= int(item) < 10000],
        [item for item in unlisted if 60000 <= int(item) < 70000],
        [item for item in unlisted if not (1000 <= int(item) < 10000 or 60000 <= int(item) < 70000)],
    ]
    offset = int(now // 3600) % len(groups)
    groups = groups[offset:] + groups[:offset]
    selected = []
    for index in range(DETAIL_LIMIT):
        for group in groups:
            if index < len(group):
                selected.append(group[index])
                if len(selected) == DETAIL_LIMIT:
                    return selected
    return selected


def try_details(kind, server, item):
    field, quantity = ("sellers", "stock") if kind == "planets/glenn" else ("racks", "n")
    try:
        return item, code_rows(load_board(kind + "/item", server, int(item)), field, quantity)
    except (URLError, TimeoutError, ValueError, KeyError) as error:
        print(f"Skipped {kind} item {item} on {server}: {error}")
        return item, None


def refresh_snapshot(previous, now):
    # Older snapshots queried the catalog and sampled codes on every refresh.
    prior_update = datetime.fromisoformat(previous["updated"]).timestamp() if previous.get("updated") else 0
    last_sample = previous.get("lastCodeSample", int(prior_update))
    sample_codes = now - last_sample >= DETAIL_INTERVAL
    last_catalog = previous.get("lastCatalogRefresh", int(prior_update) if previous.get("itemCategories") else 0)
    refresh_catalog = now - last_catalog >= CATALOG_INTERVAL
    kinds = ("planets/glenn", "planets/market", "trading/offers", "trading/requests")
    snapshot = {"glenn": {}, "market": {}, "trade": {},
                "lastCodeSample": last_sample, "lastCatalogRefresh": last_catalog}
    details = []
    with ThreadPoolExecutor(max_workers=3) as pool:
        jobs = {(kind, server): pool.submit(load_board, kind, server)
                for kind in kinds for server in SERVERS}
        # Finish the board reads before scheduling optional, slower lookups.
        boards = {key: job.result() for key, job in jobs.items()}
        for server in SERVERS:
            shops, market, trade, requests = (boards[kind, server] for kind in kinds)
            shop_items, trade_items = stock(shops), stock(trade)

            old_shops = previous.get("glenn", {}).get(server, {})
            old_codes = old_shops.get("codes", {}) if old_shops.get("restock") == shops["restock"] else {}
            shop_codes = {item: rows for item, rows in old_codes.items()
                          if item in shop_items and old_shops["items"][item][0] == shop_items[item][0]}
            if shops["restock"] <= now:
                shop_codes.clear()
            elif sample_codes:
                for item in detail_items(shop_items, shop_codes, now):
                    details.append((shop_codes, pool.submit(try_details, "planets/glenn", server, item)))

            old_trade = previous.get("trade", {}).get(server, {})
            rack_codes = {}
            if sample_codes:
                trade_ids = list(trade_items)
                priority, tail = trade_ids[:3], trade_ids[3:]
                if tail:
                    offset = int(now // DETAIL_INTERVAL) % len(tail)
                    tail = tail[offset:] + tail[:offset]
                for item in (priority + tail)[:DETAIL_LIMIT]:
                    details.append((rack_codes, pool.submit(try_details, "trading/offers", server, item)))
            else:
                rack_codes = {item: rows for item, rows in old_trade.get("codes", {}).items()
                              if item in trade_items and old_trade["items"].get(item) == trade_items[item]}

            snapshot["glenn"][server] = {"restock": shops["restock"], "items": shop_items, "codes": shop_codes}
            snapshot["market"][server] = crop_offers(market, now)
            snapshot["trade"][server] = {"items": trade_items, "codes": rack_codes,
                                         "requests": trading_requests(requests, server)}
        catalog_job = pool.submit(market_item_catalog) if refresh_catalog else None
        for target, job in details:
            item, rows = job.result()
            if rows is not None:
                target[item] = rows
        if sample_codes:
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
    print(f"Fetched {len(jobs)} board feeds; sampled {len(details)} item code lists.")
    return snapshot


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    output = parser.parse_args().output
    previous = json.loads(output.read_text(encoding="utf-8")) if output.exists() else {}
    date = datetime.now(timezone.utc)
    snapshot = refresh_snapshot(previous, date.timestamp())
    snapshot["updated"] = date.isoformat(timespec="seconds")
    temporary = output.with_suffix(output.suffix + ".tmp")
    temporary.write_text(json.dumps(snapshot, ensure_ascii=True, separators=(",", ":")) + "\n",
                         encoding="utf-8")
    temporary.replace(output)


if __name__ == "__main__":
    main()
