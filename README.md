# Starsea Fieldbook

Open **index.html** in a browser. Keep the files together in this folder. The app runs as a single page and needs no install.

If you received the ZIP, extract the whole folder first. Open **index.html** from the extracted folder. The pause button beside the language menu controls animations. The app also follows your system’s reduced-motion preference.

- **Omnidex** groups entries into shelves such as fish, bugs, shore creatures, crops, flowers, recipes, and furniture. The catch guide offers habitat, location, season, in-game time, and weather filters, plus card and table views. Search works with item names across 15 languages.
- **Garden lab** shows 49 documented flower crosses, 93 illustrated flower variants, step-by-step routes, and planting patterns. All 144 crop grades across 16 crops have bundled PNG thumbnails, including 64 Radiant Crowns.
- **Starsea atlas** shows 44 islets and encounters on zoomable zone charts, searchable by name, type, creature, material, or neighbor. Open a destination for its recorded unlock, tier odds, and finds. Add destinations to a local voyage plan to see landing order and the estimated Star Anchors needed.
- **Daily planner** uses your device date for its checklist. It also shows recorded neighbor birthdays and gift preferences and combines the materials for recipes added to your crafting list.
- **Greenmarket** embeds HoYoverse’s Starmigo Market. Select **Show board** to load it and sign in with HoYoverse within the board. The harvest calculator also compares two prices you enter.
- **Daily shops** embeds Gameta’s live community stock board for Glenn’s Goods items, prices, and Star Codes. Select **Show board**, choose the same server as your game, and enter the visiting code in-game. The shop catalog also lists 1,338 documented shop entries with recorded prices, rotation rules, and unlock levels.

## Catalog and refresh

The included snapshot has 2,984 public entries from Miracle Parade. Searches, filters, and details use the snapshot and make no API calls. The browser loads game PNG artwork on demand. Crop and selected item thumbnails are bundled locally. The app shows text where the source image is unavailable. The interface and descriptions are in English. The language menu changes item names.

To refresh the snapshot, open PowerShell in this folder and run:

```powershell
python .\refresh-catalog.py
```

The script makes one export request per run with a 15-second network timeout. Reload the page when it finishes. If the request fails, the previous snapshot stays in place. The app has no background API polling.

Garden cross and crop tables are bundled in `garden-data.js` from the Miracle Parade `flower-breeding`, `farming`, and `crop-grades` datasets. Voyage layouts and store listings are bundled in `field-data.js` from `islets` and `shops`. These supplemental snapshots are independent of the catalog refresh. Account-backed in-game collection data requires an official integration that is currently unavailable to this app.

Catalog and icon source [Miracle Parade](https://miracleparade.com). Petit Planet and its game artwork belong to HoYoverse. The Fieldbook layout and cover illustration are original fan work.
