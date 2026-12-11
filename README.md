# Starsea Fieldbook

Open **index.html** in a browser. Keep the files together in this folder. The app runs as a single page and needs no install.

If you received the ZIP, extract the whole folder first. Open **index.html** from the extracted folder. The pause button beside the language menu controls animations. The app also follows your system’s reduced-motion preference.

- **Overview** has a live-market carousel. It starts on a randomly selected shop or trading board. Switch boards with Previous and Next. Items and prices are provided by Gameta’s live boards.
- **Omnidex** opens on Fish and shows one searchable category at a time without pagination. Creature shelves offer habitat, location, season, in-game time, and weather filters, plus card and table views. Cards show documented buy and sell prices, with the game's Dough icon.
- **Crafting Guide** lists Inspo Card sources, finished item prices, and illustrated material quantities and sell values. It includes a crafting list that combines materials across batches.
- **Garden Lab** lists 49 documented flower crosses and 64 crop pattern cards for 16 crops. Search by flower, crop, color, or grade, and page through the illustrated combinations.
- **Starsea Atlas** lists all 44 islets and encounters. Search by islet or by what you want to find. Open an islet for its unlock requirements, tier odds, and illustrated loot and encounter grids. Save destinations to your voyage plan.
- **Neighbor gifts** shows all neighbors in an illustrated gallery. Open a card for recorded gift preferences, birthday, and other details.
- **Kitchen Menu** shows 155 catalog dishes with base prices, available ingredient notes, cookware, and chef requirements. Use **Sell or cook?** on any recipe card to compare raw and cooked totals for that batch. The raw ingredient helper adds recorded base sell values to your raw total.
- **Greenmarket prices**, **Glenn’s Goods Today**, and **Trading** display the dedicated live Gameta pages in the Fieldbook. The embedded view starts at the server controls, with a source link above the board. Omnidex badges open item reports for Glenn’s Goods and for Wheat, Rice, and Pepper on Gameta’s Greenmarket. The item reports include the snapshot time, and crop offers include Star Codes. The full Glenn’s Goods board has the individual sellers. An hourly GitHub Actions job refreshes the public snapshot using eight requests.

## Catalog and refresh

The included snapshot has 2,984 public entries from Miracle Parade. Searches, filters, and details use the snapshot and make no API calls. The browser loads game PNG artwork on demand. Crop and selected item thumbnails are bundled locally. The app shows text where the source image is unavailable. The interface and descriptions are in English. The language menu changes item names.

To refresh the snapshot, open PowerShell in this folder and run:

```powershell
python .\refresh-catalog.py
```

The script makes one export request per run with a 15-second network timeout. Reload the page when it finishes. If the request fails, the previous snapshot stays in place. The app has no background API polling.

Garden cross and crop tables are bundled in `garden-data.js` from the Miracle Parade `flower-breeding`, `farming`, and `crop-grades` datasets. Voyage layouts and documented market sources are bundled in `field-data.js` from `islets`, `shops`, and `greenmarket-crops`. Dish details in `kitchen-data.js` use the `cooking` dataset and catalog ingredient notes. These supplemental snapshots are independent of the catalog refresh. Account-backed in-game collection data requires an official integration that is currently unavailable to this app.

Catalog and icon source [Miracle Parade](https://miracleparade.com). Petit Planet and its game artwork belong to HoYoverse. The Fieldbook layout and cover illustration are original fan work.
