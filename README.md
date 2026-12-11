# Starsea Fieldbook

Open **index.html** in a browser. Keep the files together in this folder. The app runs as a single page and needs no install.

If you received the ZIP, extract the whole folder first. Open **index.html** from the extracted folder. The pause button beside the language menu controls animations. The app also follows your system’s reduced-motion preference.

- **Overview** has a live-market carousel. It starts on a randomly selected shop or trading board. Switch boards with Previous and Next. Items and prices are provided by Gameta’s live boards.
- **Omnidex** opens on Fish and shows one searchable category at a time without pagination. Creature shelves offer habitat, location, season, in-game time, and weather filters, plus card and table views. Cards show documented buy and sell prices, with the game's Dough icon.
- **Crafting Guide** lists Inspo Card sources, finished item prices, and illustrated material quantities and sell values. It includes a crafting list that combines materials across batches.
- **Garden lab** shows 49 documented flower crosses, 93 illustrated flower variants, step-by-step routes, and planting patterns. All 144 crop grades across 16 crops have bundled PNG thumbnails, including 64 Radiant Crowns.
- **Starsea atlas** shows 44 islets and encounters on zoomable zone charts, searchable by name, type, creature, material, or neighbor. Open a destination for its recorded unlock, tier odds, and finds. Add destinations to a local voyage plan to see landing order and the estimated Star Anchors needed.
- **Neighbor gifts** shows all neighbors in an illustrated gallery. Open a card for recorded gift preferences, birthday, and other details.
- **Kitchen Menu** shows 155 catalog dishes with base prices, available ingredient notes, cookware, and chef requirements. Open **Sell or cook?** to compare raw and cooked totals for the same batch. The raw ingredient helper adds recorded base sell values to your raw total.
- **Greenmarket prices**, **Glenn’s Goods Today**, and **Trading** display the dedicated live Gameta pages in the Fieldbook. The embedded view starts at the server controls, with a source link above the board. Green Omnidex badges identify documented market or shop sources. Open a badge and copy the item name for the live board search. Stock changes throughout the day.

## Catalog and refresh

The included snapshot has 2,984 public entries from Miracle Parade. Searches, filters, and details use the snapshot and make no API calls. The browser loads game PNG artwork on demand. Crop and selected item thumbnails are bundled locally. The app shows text where the source image is unavailable. The interface and descriptions are in English. The language menu changes item names.

To refresh the snapshot, open PowerShell in this folder and run:

```powershell
python .\refresh-catalog.py
```

The script makes one export request per run with a 15-second network timeout. Reload the page when it finishes. If the request fails, the previous snapshot stays in place. The app has no background API polling.

Garden cross and crop tables are bundled in `garden-data.js` from the Miracle Parade `flower-breeding`, `farming`, and `crop-grades` datasets. Voyage layouts and documented market sources are bundled in `field-data.js` from `islets`, `shops`, and `greenmarket-crops`. Dish details in `kitchen-data.js` use the `cooking` dataset and catalog ingredient notes. These supplemental snapshots are independent of the catalog refresh. Account-backed in-game collection data requires an official integration that is currently unavailable to this app.

Catalog and icon source [Miracle Parade](https://miracleparade.com). Petit Planet and its game artwork belong to HoYoverse. The Fieldbook layout and cover illustration are original fan work.
