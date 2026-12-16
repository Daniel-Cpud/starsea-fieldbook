# Starsea Fieldbook

Open **index.html** in a browser. Keep the files together in this folder. The app runs as a single page and needs no install.

If you received the ZIP, extract the whole folder first. Open **index.html** from the extracted folder. The pause button beside the language menu controls animations. The app also follows your system’s reduced-motion preference.

- **Overview** has a live-market carousel. It starts on a randomly selected shop or trading board. Switch boards with Previous and Next. Cards show reported stock and prices from the latest Gameta snapshot.
- **Omnidex** opens on Fish and shows one searchable category at a time without pagination. Creature shelves offer habitat, location, season, in-game time, and weather filters, plus card and table views. Cards show documented buy and sell prices, with the game's Dough icon.
- **Workshop Book** has pages for Inspo Cards and a materials list that combines quantities across batches.
- **Flower Breeding** has pages for parent crosses, flower varieties, and the saved breeding planner. **Crop Breeding** covers crop layouts, harvest grades and fertilizers.
- **Starsea Atlas** lists all 44 islets and encounters. Search by islet or by what you want to find. Open an islet for its unlock requirements, tier odds, and illustrated loot and encounter grids.
- **Neighbor gifts** shows Miracle Parade portraits where available and initials for entries without published artwork. Open a card for recorded gift preferences, birthday, and other details.
- **MiniCorner** shows recent player snapshots, Blueprints and outfits from Gameta. Scroll to load more in the same feed, or use the on-screen load button. The shared feed checks up to 180 recent posts per server and post type on a roughly 15-minute refresh. The full feed stays accessible on Gameta.
- **Cookbook** has recipe, ingredient and proficiency pages. Pick illustrated ingredients in a recipe to compare raw and cooked value estimates at all four proficiency levels.
- Each book opens on two searchable contents pages. Turn through more contents pages or select an entry to jump to its spread. The book keeps two facing pages across screen sizes, with up to two entries per content page. Longer details open separately. Turn spreads with the mouse wheel, arrow keys while the spread has focus, or Previous and Next.
- **Daily Market** uses Gameta data. Greenmarket ranks planets by their highest reported Wheat, Tomato or Carrot sale payout and shows 12 Star Codes per page. Glenn’s Goods and Trading show 24 entries per page, with the cheapest sampled Star Code on cards where available. Open an item for its codes and stock details. The shared market snapshot is scheduled every five minutes. Greenmarket and Trading also check live Worker routes with a 60-second cache. Posting and sign-in open Gameta.

## Catalog and refresh

The included snapshot has 3,108 public entries from Miracle Parade. Searches, filters, and details use the snapshot and make no API calls. The browser loads game PNG artwork on demand. Crop and selected item thumbnails are bundled locally. The app shows text where the source image is unavailable. The interface and descriptions are in English. The language menu changes item names.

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

Greenmarket, Glenn’s Goods item pages, and Trading boards use live Worker routes with a 60-second cache and the shared snapshot as fallback. Glenn’s and Trading item details show the 8 cheapest codes first and load another 8 on demand. When no codes are returned, the item view links to the corresponding Gameta page. The Worker exposes `/v1/shops` for Glenn’s item codes, `/v1/market` for Greenmarket, `/v1/trading/offers` and `/v1/trading/requests` for Trading boards, and `/v1/trading/item` for Trading rack codes. Deploy the companion Worker with `npx wrangler@4 deploy --config worker/wrangler.jsonc` from an authorized Cloudflare account on the Workers Free plan. Set the `shop-code-api` meta tag in `index.html` to the deployed Worker URL ending in `/v1/shops`. The Worker admits requests from the configured Fieldbook site, merges simultaneous lookups for the same item and server, and caches each result for 60 seconds. Item pages use the shared market snapshot while a live request runs or if the Worker is temporarily unavailable.
