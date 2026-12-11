"""Refresh the bundled catalog with one Miracle Parade export request."""
import argparse
import json
from datetime import datetime, timezone
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

API = "https://api.miracleparade.com/v1/export"
ROOT = Path(__file__).resolve().parent
def trim(value):
    if isinstance(value, dict):
        if "value" in value and set(value) <= {"value", "game", "override"}:
            return trim(value["value"])
        if "eng" in value:
            return value["eng"]
        return {key: trim(item) for key, item in value.items()}
    if isinstance(value, list):
        return [trim(item) for item in value]
    return value

def bundle(source):
    if not isinstance(source, dict) or not all(source.get(key) for key in ("critter", "crop", "furniture")):
        raise ValueError("The export is missing core catalog categories.")
    rows = []
    for kind, entries in source.items():
        if isinstance(entries, list):
            for entry in entries:
                if not isinstance(entry, dict) or not entry.get("id") or not entry.get("name"):
                    raise ValueError(f"Invalid record in {kind}.")
                row = {key: trim(value) for key, value in entry.items()
                       if key not in {"visibility", "gameId", "createdAt", "updatedAt", "authors"}}
                row["name"] = entry["name"]
                rows.append({key: value for key, value in row.items()
                             if value is not None and value != [] and value != ""})
    if len({row["id"] for row in rows}) != len(rows):
        raise ValueError("The export contains duplicate IDs.")
    return {"updated": datetime.now(timezone.utc).isoformat(timespec="seconds"), "entries": rows}

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--from-file", type=Path, help="Reuse an already downloaded export.")
    options = parser.parse_args()
    try:
        if options.from_file:
            source = json.loads(options.from_file.read_text(encoding="utf-8"))
        else:
            with urlopen(Request(API, headers={"User-Agent": "StarseaFieldbook/1.0"}), timeout=15) as reply:
                source = json.load(reply)
        data = bundle(source)
    except HTTPError as error:
        retry = error.headers.get("Retry-After")
        wait = f" Wait at least {retry} seconds before retrying." if retry and retry.isdigit() else ""
        parser.exit(1, f"Catalog request returned HTTP {error.code}.{wait} Existing catalog kept.\n")
    except (OSError, URLError, ValueError) as error:
        parser.exit(1, f"Catalog refresh failed: {error}. Existing catalog kept.\n")
    path = ROOT / "catalog.js"
    staging = path.with_suffix(".tmp")
    staging.write_text("window.FIELD_CATALOG = " + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8")
    staging.replace(path)
    print(f"Bundled {len(data['entries']):,} entries.")

if __name__ == "__main__":
    main()
