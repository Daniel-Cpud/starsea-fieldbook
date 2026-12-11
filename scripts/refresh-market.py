"""Build the small market snapshot used by item links in the Fieldbook."""
import argparse
import json
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path
from urllib.request import Request, urlopen

API = "https://gameta.gg/petit-planet/api/planets"
SERVERS = ("us", "eu", "asia", "cht")
CROPS = (30215, 120027, 120082)
MAX_PRICE = 1_000_000_000


def load_board(kind, server):
    request = Request(f"{API}/{kind}?server={server}", headers={"User-Agent": "StarseaFieldbook/1.0"})
    with urlopen(request, timeout=20) as response:
        payload = json.load(response)
    if payload.get("server") != server:
        raise ValueError(f"{kind} returned a different server for {server}")
    return payload


def price(value):
    return type(value) is int and 0 <= value <= MAX_PRICE


def region_data(kind, server):
    payload = load_board(kind, server)
    if kind == "glenn":
        return {
            "restock": payload["restock"],
            "items": {
                str(item["id"]): [item["price"], item["n"]]
                for item in payload["items"]
                if type(item.get("id")) is int and price(item.get("price"))
                and type(item.get("n")) is int and item["n"] > 0
            },
        }

    offers = {item: {} for item in CROPS}
    for planet in payload["planets"]:
        market = planet.get("greenmarket")
        code = planet.get("code")
        reset = (planet.get("resets") or {}).get("prices")
        if not (planet.get("current") and market and market.get("open") and code and type(reset) is int):
            continue
        for crop in market.get("crops", []):
            item, coin = crop.get("item_id"), crop.get("coin")
            if item in offers and price(coin):
                offers[item][code] = [code, coin, reset]
    return {str(item): sorted(rows.values(), key=lambda row: (-row[1], row[0]))[:10]
            for item, rows in offers.items()}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    output = parser.parse_args().output
    jobs = [(kind, server) for kind in ("glenn", "market") for server in SERVERS]
    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(lambda job: region_data(*job), jobs))
    snapshot = {"updated": datetime.now(timezone.utc).isoformat(timespec="seconds"),
                "glenn": {}, "market": {}}
    for (kind, server), result in zip(jobs, results):
        snapshot[kind][server] = result
    output.write_text(json.dumps(snapshot, ensure_ascii=True, separators=(",", ":")) + "\n",
                      encoding="utf-8")


if __name__ == "__main__":
    main()
