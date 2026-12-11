# Starsea Fieldbook

Open **index.html** in a browser. Keep the files together in this folder. The app runs as a single page and needs no install.

If you received the ZIP, extract the whole folder first. Open **index.html** from the extracted folder. The pause button beside the language menu controls animations. The app also follows your system’s reduced-motion preference.

- **Overview** has a live-market carousel. It starts on a randomly selected shop or trading board. Switch boards with Previous and Next. Cards show reported stock and prices from the latest Gameta snapshot.
- **Omnidex** opens on Fish and shows one searchable category at a time without pagination. Creature shelves offer habitat, location, season, in-game time, and weather filters, plus card and table views. Cards show documented buy and sell prices, with the game's Dough icon.
- **Crafting Guide** lists Inspo Card sources, finished item prices, and illustrated material quantities and sell values. It includes a crafting list that combines materials across batches.
- **Garden Lab** lists 49 documented flower crosses and 64 crop pattern cards for 16 crops. Search by flower, crop, color, or grade, and page through the illustrated combinations.
- **Starsea Atlas** lists all 44 islets and encounters. Search by islet or by what you want to find. Open an islet for its unlock requirements, tier odds, and illustrated loot and encounter grids.
- **Neighbor gifts** shows all neighbors in an illustrated gallery. Open a card for recorded gift preferences, birthday, and other details.
- **Kitchen Menu** shows one dish per row. Open an ingredient slot to pick from illustrated options that match its recipe group and required grade. The inline chart compares the raw value with the estimated cooked value at all four proficiency levels. Actual sale quotes override the estimates.
- **Greenmarket prices**, **Glenn’s Goods Today**, and **Trading** display Gameta data inside Fieldbook. Browse two-column item cards by server, filter Glenn’s Goods by department and item kind, or search and filter the Trading boards. Glenn’s lists 24 items per page and can shuffle the current server’s matching stock. Greenmarket tabs jump to prices for Wheat, Rice, and Pepper. Open items to see prices and available codes. Omnidex badges open exact item reports. Market item artwork and fallback English names come from Gameta’s public market item catalog. A shared market snapshot is scheduled every five minutes and shows the last successful refresh. Each run checks 16 public board feeds plus up to twelve shop item lookups per server. The collector resumes through the full list and clears codes at each regional restock. Trading racks get up to twelve item lookups per server per hour and keep codes for unchanged stock. Details show the reported stock count and up to eight sampled codes per item. Greenmarket and Trading check live Worker routes on open, with a 60-second cache; the shared snapshot remains the fallback. Posting and sign-in open Gameta.

## Catalog and refresh

The included snapshot has 2,984 public entries from Miracle Parade. Searches, filters, and details use the snapshot and make no API calls. The browser loads game PNG artwork on demand. Crop and selected item thumbnails are bundled locally. The app shows text where the source image is unavailable. The interface and descriptions are in English. The language menu changes item names.

To refresh the snapshot, open PowerShell in this folder and run:

```powershell
python .\refresh-catalog.py
```

The script makes one export request per run with a 15-second network timeout. Reload the page when it finishes. If the request fails, the previous snapshot stays in place. The app has no background API polling.

Garden cross and crop tables are bundled in `garden-data.js` from the Miracle Parade `flower-breeding`, `farming`, and `crop-grades` datasets. Voyage layouts and documented market sources are bundled in `field-data.js` from `islets`, `shops`, and `greenmarket-crops`. Dish details in `kitchen-data.js` use the `cooking` dataset and catalog ingredient notes. These supplemental snapshots are independent of the catalog refresh. Account-backed in-game collection data requires an official integration that is currently unavailable to this app.

Catalog and icon source [Miracle Parade](https://miracleparade.com). Petit Planet and its game artwork belong to HoYoverse. The Fieldbook layout and cover illustration are original fan work.

Kitchen figures use Miracle Parade’s catalog and its [cooking proficiency table](https://miracleparade.com/data/cooking). Supplemental produce prices come from [My Petit Planet](https://mypetitplanet.com/items/), with missing ingredient art from Gameta’s [recipe list](https://gameta.gg/petit-planet/recipes/) and the My Petit Planet item pages. The cooked estimate applies the recorded proficiency percentage to the ingredient total. In-game sale quotes can account for grade bonuses, market offers, and the actual cooking result.

Pastel artwork backgrounds use documented qualities from the catalog, Gameta’s [clothes](https://gameta.gg/petit-planet/clothes/) and [flower data](https://gameta.gg/petit-planet/flowers/breeding/), and [My Petit Planet’s item list](https://mypetitplanet.com/items/). Items without documented quality use a neutral background.

## Live Glenn’s Goods seller codes

Greenmarket items, Glenn’s Goods item pages, and Trading boards use live Worker routes with a 60-second cache and the shared snapshot as fallback. Greenmarket, Glenn’s and Trading code lists show the 8 cheapest codes first and load another 8 on demand, so very large reports do not freeze the page. When no codes are returned, the item view links to the corresponding Gameta page as a fallback. The Worker exposes `/v1/shops` for Glenn’s item codes, `/v1/market` for Greenmarket, `/v1/trading/offers` and `/v1/trading/requests` for Trading boards, and `/v1/trading/item` for Trading rack codes. Deploy the companion Worker with `npx wrangler@4 deploy --config worker/wrangler.jsonc` from an authorized Cloudflare account on the Workers Free plan. Set the `shop-code-api` meta tag in `index.html` to the deployed Worker URL ending in `/v1/shops`. The Worker admits requests from the configured Fieldbook site, merges simultaneous lookups for the same item and server, and caches each result for 60 seconds. Item pages use the shared market snapshot while a live request runs or if the Worker is temporarily unavailable.
