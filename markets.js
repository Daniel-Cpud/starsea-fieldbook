"use strict";

const marketBoards = {
  market: { title:"Greenmarket prices", icon:"forage.30215", url:"https://gameta.gg/petit-planet/greenmarket/" },
  shops: { title:"Glenn’s Goods Today", art:"art/market-glenn.png", url:"https://gameta.gg/petit-planet/glenns-goods/" },
  trading: { title:"Trading", art:"art/market-rack.png", url:"https://gameta.gg/petit-planet/trading/" }
};
const marketServers = [["us","America"],["eu","Europe"],["asia","Asia"],["cht","TW, HK, MO"]];
const marketCrops = ["forage.30215","crop.30220","forage.120138"];
const marketCropIds = new Set(marketCrops.map((id) => Number(id.split(".").at(-1))));
const marketSlides = ["trading","shops","market"];
let marketSlide = Math.floor(Math.random() * marketSlides.length);
const currentMarketSlide = () => marketSlides[marketSlide];
const marketPageSize = 24;
const glennDepartments = ["General Goods", "Gardening", "Planet Building"];
const boardFilters = Object.fromEntries(marketSlides.map((key) => [key,{
  server:"eu", query:"", page:1, mode:"offers", department:"", kind:"",
  rarity:"", price:"", sort:"stock", codes:false
}]));
const glennBrowse = {page:1, order:null};
const marketPollInterval = 5 * 60_000;
const publishedMarketData = "https://raw.githubusercontent.com/Daniel-Cpud/starsea-fieldbook/refs/heads/market-data/market-stock.json";
const shopCodeApi = document.querySelector('meta[name="shop-code-api"]')?.content;
const shopCodePageSize = 8;
const shopCodeLookups = new Map();
const liveBoardLookups = new Map();
const greenmarketBrowse = { crop:marketCrops[0], page:1 };
const greenmarketPageSize = 12;

let marketData, marketRequest, marketReadSlot = -1, marketSearchTimer;
let catalogMarketIds;
const marketGameId = (id) => Number(id.split(".").at(-1));

function marketCatalogEntry(item) {
  if (!catalogMarketIds) {
    catalogMarketIds = new Map();
    for (const entry of entries) {
      const id = marketGameId(entry.id);
      if (Number.isSafeInteger(id) && ["forage","crop","critter","item","currency","furniture","clothing"].includes(entry.kind)) {
        if (!catalogMarketIds.has(id)) catalogMarketIds.set(id,entry);
      }
    }
  }
  return catalogMarketIds.get(Number(item));
}

function marketItemName(item, entry) {
  return nameOf(entry) || marketData?.itemNames[item] || "Name unavailable";
}

function marketItemArt(item, entry, eager = false) {
  const vendorArt = Number.isSafeInteger(item) && item > 0
    ? `https://gameta.gg/petit-planet/_ipx/w_96&f_png/planets/i/${item}.webp` : "";
  const catalogArt = entry && gamePng(entry);
  const primary = catalogArt || vendorArt;
  const altArt = catalogArt && vendorArt ? ` data-market-art-backup="${escape(vendorArt)}"` : "";
  return `<span class="market-art mint" ${rarityArt(entry,item)} aria-hidden="true">
    <span class="art-fallback">Art unavailable</span>${primary ? `<img src="${escape(primary)}" alt="" ${eager ? "" : 'loading="lazy"'}
      decoding="async" referrerpolicy="no-referrer"${altArt}>` : ""}</span>`;
}

function marketHeaderArt(key, id, entry) {
  if (id) return marketItemArt(marketGameId(id),entry,true);
  const board = marketBoards[key];
  return `<span class="market-art market-board-art butter" aria-hidden="true">${board.art
    ? `<img src="${board.art}" alt="" decoding="async">` : pngMarkup(board.icon)}</span>`;
}

function marketHeading(key) {
  const board = marketBoards[key];
  const id = state.marketItem;
  const item = marketGameId(id);
  const entry = byId.get(id) || marketCatalogEntry(item);
  const title = !id ? board.title : entry || marketData ? marketItemName(item,entry) : "Market item";
  return `${marketHeaderArt(key,id,entry)}<div>${id ? `<p class="eyebrow">${board.title}</p>` : ""}
    <h1>${escape(title)}</h1>${id && title === "Name unavailable" ? `<p class="market-item-note">Catalog ID ${escape(item)}</p>` : ""}</div>`;
}

function marketDataFresh() {
  return marketData && Date.now() - Date.parse(marketData.updated) <= 2 * 60 * 60 * 1000;
}

async function fetchMarketData(url) {
  const response = await fetch(url,{ signal:AbortSignal.timeout(5500) });
  if (!response.ok) throw new Error("Market snapshot unavailable");
  const data = await response.json();
  if (!Number.isFinite(Date.parse(data.updated)) || !data.glenn || !data.market || !data.trade || !data.itemNames || !data.itemCategories) {
    throw new Error("Market snapshot is invalid");
  }
  return data;
}

function readMarketData() {
  const slot = Math.floor(Date.now() / marketPollInterval);
  if (!marketRequest) {
    if (marketData && marketReadSlot === slot) return Promise.resolve(marketData);
    // All clients share the same CDN cache key during each refresh window.
    marketRequest = fetchMarketData(`${publishedMarketData}?slot=${slot}`)
      .catch(() => marketData || fetchMarketData("market-stock.json"))
      .then((data) => {
        if (!marketData || Date.parse(data.updated) >= Date.parse(marketData.updated)) marketData = data;
        marketReadSlot = slot;
        return marketData;
      })
      .finally(() => { marketRequest = undefined; });
  }
  return marketRequest;
}

function codeApiRoot() {
  return shopCodeApi?.replace(/\/shops\/?$/, "") || "";
}

function readShopCodes(id,server,view = "shops") {
  const key = `${view}/${server}/${id}`;
  const existing = shopCodeLookups.get(key);
  if (existing && existing.expires > Date.now()) return existing;
  for (const [cacheKey,lookup] of shopCodeLookups) {
    if (lookup.expires <= Date.now()) shopCodeLookups.delete(cacheKey);
  }
  const lookup = { status:"loading", expires:Infinity };
  shopCodeLookups.set(key,lookup);
  const url = new URL(`${codeApiRoot()}/${view === "shops" ? "shops" : "trading/item"}`);
  url.search = new URLSearchParams({server,id:String(id)}).toString();
  fetch(url,{signal:AbortSignal.timeout(12_000)}).then(async (response) => {
    if (!response.ok) throw new Error("Live lookup unavailable");
    const data = await response.json();
    if (data.id !== id || data.server !== server || !Array.isArray(data.rows)) {
      throw new Error("Unexpected item or server");
    }
    Object.assign(lookup,{status:"ready", rows:data.rows, shown:shopCodePageSize, updated:Date.now(), expires:Date.now() + 60_000});
  }).catch(() => {
    Object.assign(lookup,{status:"error", expires:Date.now() + 15_000});
  }).finally(() => {
    if (state.view === view && marketGameId(state.marketItem) === id && boardFilters[view].server === server) {
      paintMarketResults();
    }
  });
  return lookup;
}

function liveTradingItems(payload) {
  const items = {};
  for (const item of payload.items || []) {
    if (!Number.isSafeInteger(item.id) || !Number.isSafeInteger(item.price) || item.price < 0
        || !Number.isSafeInteger(item.n) || item.n <= 0) continue;
    items[String(item.id)] = [item.price, item.n];
  }
  return items;
}

function liveTradingRequests(payload, server) {
  return (payload.requests || []).filter((row) =>
    row.server === server && Array.isArray(row.want) && row.give && typeof row.give === "object");
}

function liveMarketRows(payload) {
  const offers = Object.fromEntries([...marketCropIds].map((id) => [id, []]));
  const planets = new Map();
  const now = Date.now() / 1000;
  for (const planet of payload.planets || []) {
    const market = planet.greenmarket;
    const code = planet.code;
    const reset = planet.resets?.prices;
    if (!planet.current || !market?.open || typeof code !== "string" || !code
        || !Number.isInteger(reset) || reset <= now) continue;
    if (planets.has(code)) continue;
    const prices = {};
    for (const {item_id,coin,pct} of market.crops || []) {
      if (!marketCropIds.has(item_id) || !Number.isSafeInteger(coin) || coin < 0) continue;
      prices[item_id] = [coin, Number.isFinite(pct) ? pct : null];
    }
    if (!Object.keys(prices).length) continue;
    planets.set(code, prices);
    for (const [item,[coin]] of Object.entries(prices)) offers[item].push([code, coin, reset, prices]);
  }
  for (const rows of Object.values(offers)) {
    rows.sort((a,b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }
  return offers;
}

function readLiveBoard(kind, server) {
  const key = `${kind}/${server}`;
  const existing = liveBoardLookups.get(key);
  if (existing && existing.expires > Date.now()) return existing;
  for (const [cacheKey,lookup] of liveBoardLookups) {
    if (lookup.expires <= Date.now()) liveBoardLookups.delete(cacheKey);
  }
  const lookup = { status:"loading", expires:Infinity };
  liveBoardLookups.set(key,lookup);
  const root = codeApiRoot();
  const endpoint = (path) => {
    const url = new URL(`${root}/${path}`);
    url.search = new URLSearchParams({server}).toString();
    return url;
  };
  const work = (async () => {
    if (kind === "market") {
      const response = await fetch(endpoint("market"),{signal:AbortSignal.timeout(12_000)});
      if (!response.ok) throw new Error("Live market unavailable");
      const data = await response.json();
      if (data.server !== server || !Array.isArray(data.planets)) throw new Error("Unexpected market");
      Object.assign(lookup,{status:"ready", market:liveMarketRows(data), updated:Date.now(), expires:Date.now() + 60_000});
      return;
    }
    const [offersResponse, requestsResponse] = await Promise.all([
      fetch(endpoint("trading/offers"),{signal:AbortSignal.timeout(12_000)}),
      fetch(endpoint("trading/requests"),{signal:AbortSignal.timeout(12_000)})
    ]);
    if (!offersResponse.ok || !requestsResponse.ok) throw new Error("Live trading unavailable");
    const [offers, requests] = await Promise.all([offersResponse.json(), requestsResponse.json()]);
    if (offers.server !== server || !Array.isArray(offers.items) || !Array.isArray(requests.requests)) {
      throw new Error("Unexpected trading board");
    }
    Object.assign(lookup,{status:"ready", items:liveTradingItems(offers), requests:liveTradingRequests(requests,server),
      sourceUpdated:Date.parse(offers.checked) || Date.now(), updated:Date.now(), expires:Date.now() + 60_000});
  })();
  work.catch(() => {
    Object.assign(lookup,{status:"error", expires:Date.now() + 15_000});
  }).finally(() => {
    if (state.view === kind && boardFilters[kind].server === server) paintMarketResults();
  });
  return lookup;
}
function glennRegion(server) {
  const region = marketData?.glenn[server];
  return region?.restock > Date.now() / 1000 ? region : null;
}

function marketShortcuts(entry) {
  const item = marketGameId(entry.id);
  if (!Number.isSafeInteger(item)) return "";
  const available = (kind) => marketDataFresh() && marketServers.some(([server]) =>
    (kind === "shops" ? glennRegion(server) : marketData.trade[server])?.items[item]);
  const hasShopSource = shopSources.get(entry.id)?.some((offer) => offer.vendor === "Glenn’s Goods");
  const links = [
    ["market","Greenmarket prices",marketCrops.includes(entry.id)],
    ["shops",available("shops") ? "Glenn’s stock" : "Check Glenn’s stock",hasShopSource || available("shops")]
  ];
  return links.filter(([, , visible]) => visible).map(([key,label]) =>
    `<a class="source-badge" href="${viewHash(key,entry.id)}" data-view="${key}" data-market-item="${escape(entry.id)}"><span aria-hidden="true"></span>${label}</a>`).join("");
}

function marketShortcut(entry) {
  const links = marketShortcuts(entry);
  return `<div class="market-badges" data-market-badges="${escape(entry.id)}"${links ? "" : " hidden"}>${links}</div>`;
}

function hydrateMarketBadges() {
  readMarketData().then(() => {
    for (const wrap of document.querySelectorAll("[data-market-badges]")) {
      if (wrap.contains(document.activeElement)) continue;
      const links = marketShortcuts(byId.get(wrap.dataset.marketBadges));
      wrap.innerHTML = links;
      wrap.hidden = !links;
    }
  }).catch(() => {});
}

function serverButtons(key) {
  return `<div class="segments market-servers" aria-label="Market servers">${marketServers.map(([code,label]) =>
    `<button type="button" data-native-server="${code}" aria-pressed="${code === boardFilters[key].server}">${label}</button>`).join("")}</div>`;
}

function greenmarketTabs(id) {
  const selected = id || greenmarketBrowse.crop;
  return `<div class="segments market-crop-tabs" role="group" aria-label="Best crop price">${marketCrops.map((crop) =>
    `<button type="button" data-greenmarket-crop="${crop}" aria-pressed="${crop === selected}">${pngMarkup(crop)}${escape(nameOf(byId.get(crop)))}</button>`).join("")}</div>`;
}

function marketCategory(item) {
  const [department,kind] = marketData.itemCategories[item] || [];
  const entry = marketCatalogEntry(item);
  const scope = {
    fish:"Fish", shore:"Shore creatures", bug:"Bugs", crop:"Crops", flowers:"Flowers",
    clothing:"Clothing", furniture:"Furniture", forage:"Materials"
  };
  return {department:department || "Other", kind:kind || (entry ? scope[dexShelf(entry)] : "") || "Other"};
}

function marketCategoryControls(key) {
  const filters = boardFilters[key];
  const requests = key === "trading" && filters.mode === "requests";
  const ids = requests
    ? (marketData.trade[filters.server]?.requests || []).flatMap(({want}) => want.map(([id]) => id))
    : Object.keys(marketInventory(key,filters.server)?.items || {});
  const kinds = [...new Set(ids.map(marketCategory).filter((item) =>
    !filters.department || item.department === filters.department).map((item) => item.kind))].sort();
  if (filters.kind && !kinds.includes(filters.kind)) filters.kind = "";
  const buttons = (values, active, attr, allLabel) => ["",...values].map((value) =>
    `<button type="button" ${attr}="${escape(value)}" aria-pressed="${value === active}">${escape(value || allLabel)}</button>`).join("");
  return `${key === "shops" ? `<div class="segments market-departments" aria-label="Glenn’s departments">
    ${buttons(glennDepartments,filters.department,"data-market-department","All items")}</div>` : ""}
    ${kinds.length > 1 || filters.kind ? `<details class="market-kinds"><summary>${escape(filters.kind || "All kinds")}</summary>
      <div class="segments" aria-label="${requests ? "Wanted item kind" : "Item kind"}">${buttons(kinds,filters.kind,"data-market-kind","All kinds")}</div>
    </details>` : ""}`;
}

function updateMarketCategories() {
  const controls = $("#market-categories");
  if (controls && marketData) controls.innerHTML = marketCategoryControls(state.view);
}

function marketAdvancedFilters(key) {
  const filters = boardFilters[key];
  if (key === "trading" && filters.mode === "requests") return "";
  const option = (field,value,label) =>
    `<option value="${escape(value)}" ${filters[field] === value ? "selected" : ""}>${escape(label)}</option>`;
  return `<div class="market-advanced-filters" aria-label="Rarity, price and sort">
    <label>Rarity<select data-market-filter="rarity">
      ${option("rarity","","All rarities")}${option("rarity","rare","Rare or better")}
      ${option("rarity","stellar","Stellar or better")}${option("rarity","miracle","Miracle only")}
    </select></label>
    <label>Price<select data-market-filter="price">
      ${option("price","","Any price")}${option("price","budget","1,000 or less")}
      ${option("price","mid","1,001-5,000")}${option("price","premium","Over 5,000")}
    </select></label>
    <label>Sort<select data-market-filter="sort">
      ${option("sort","stock","Most stocked")}${option("sort","priceAsc","Lowest price")}
      ${option("sort","priceDesc","Highest price")}${option("sort","rarity","Rarest first")}
    </select></label>
    ${key === "shops" ? `<label class="market-code-filter"><input type="checkbox" data-market-filter="codes" ${filters.codes ? "checked" : ""}> Codes ready</label>` : ""}
  </div>`;
}

function marketRefreshNote(key) {
  if (key === "market") return "Live Greenmarket prices · 60-second cache";
  if (key === "trading") return "Live offers and requests · 60-second cache";
  return shopCodeApi ? "Star Codes checked on demand · 60-second cache" : "Star Codes collected in batches";
}

function marketBoardView(key) {
  const board = marketBoards[key];
  const {query,mode} = boardFilters[key];
  const id = state.marketItem;
  const activity = key === "market" ? "Share a planet on Gameta" : key === "shops" ? "Share shop stock on Gameta" : "Post or sign in on Gameta";
  return `<header class="shop-board-heading"><div class="market-heading" id="market-heading">${marketHeading(key)}</div>
    <div class="market-board-tools">
      ${id ? `<a class="button outline" data-view="${key}" href="${viewHash(key)}">Browse all items</a>` : ""}
      <a href="${board.url}" target="_blank" rel="noopener noreferrer">${activity}</a>
    </div></header>
    <nav class="daily-market-nav" aria-label="Daily Market boards">${["market","shops","trading"].map((boardKey) => {
      const tab = marketBoards[boardKey];
      return `<a href="${viewHash(boardKey)}" data-view="${boardKey}" ${key === boardKey ? 'aria-current="page"' : ""}>
        ${tab.art ? `<img src="${tab.art}" alt="">` : pngMarkup(tab.icon)}<strong>${tab.title}</strong></a>`;
    }).join("")}</nav>
    <section class="panel market-native">
      <div class="market-refresh"><span>Last refresh <time id="market-refresh-time">Checking…</time></span>
        <span>${marketRefreshNote(key)}</span></div>
      <div class="market-filter-row">
        ${serverButtons(key)}
        ${!id && key !== "market" ? `<label class="inline-search market-search"><span class="search-icon" aria-hidden="true"></span>
          <span class="sr-only">Search market items</span><input id="market-search" type="search" value="${escape(query)}" placeholder="Search items…"></label>` : ""}
        ${key === "market" ? greenmarketTabs(id) : ""}
      </div>
      ${!id && key !== "market" ? `<div class="market-filter-tools">
        ${key === "trading" ? `<div class="segments market-mode" aria-label="Trading activity">
        <button data-market-mode="offers" aria-pressed="${mode === "offers"}">Offers</button>
        <button data-market-mode="requests" aria-pressed="${mode === "requests"}">Requests</button></div>` : ""}
        <div id="market-categories" class="market-categories"></div>
        ${marketAdvancedFilters(key)}
        ${key === "shops" ? `<div class="glenn-browse-tools">
          <button class="button gold glenn-randomizer" type="button" data-glenn-randomize disabled>
            <span class="glenn-randomizer-art" aria-hidden="true">${pngMarkup("planetoid.hexia")}</span>
            <span data-glenn-randomizer-label>Randomizer</span></button>
          <button class="button outline" type="button" data-glenn-sort hidden>Most stocked</button>
        </div>` : ""}</div>` : ""}
      <div id="market-native-results"><p>Loading market reports…</p></div>
    </section>`;
}

function updateMarketRefreshTime() {
  const time = $("#market-refresh-time");
  if (!time) return;
  const key = state.view;
  const server = boardFilters[key]?.server;
  const itemId = state.marketItem ? marketGameId(state.marketItem) : null;
  const itemLive = itemId && (key === "shops" || key === "trading")
    ? shopCodeLookups.get(`${key}/${server}/${itemId}`) : null;
  const boardLive = shopCodeApi && (key === "market" || key === "trading")
    ? liveBoardLookups.get(`${key}/${server}`) : null;
  const live = itemLive || boardLive;
  if (live?.status === "loading") {
    time.removeAttribute("datetime");
    time.removeAttribute("data-delayed");
    time.textContent = "Live update in progress";
    time.title = "Refreshing live data from Gameta.";
    return;
  }
  if (live?.status === "ready") {
    const liveUpdated = new Date(live.sourceUpdated || live.updated || Date.now());
    const liveSeconds = Math.max(0,Math.floor((Date.now() - liveUpdated.getTime()) / 1000));
    const liveMinutes = Math.floor(liveSeconds / 60);
    const liveHours = Math.floor(liveMinutes / 60);
    const liveElapsed = !liveMinutes ? `${liveSeconds}s ago` : liveHours ? `${liveHours}h ${liveMinutes % 60}m ago` : `${liveMinutes}m ago`;
    time.dateTime = liveUpdated.toISOString();
    time.removeAttribute("data-delayed");
    time.textContent = `${liveElapsed} · Live`;
    time.title = `Live data from Gameta · ${new Intl.DateTimeFormat(undefined,{dateStyle:"medium",timeStyle:"short"}).format(liveUpdated)}`;
    return;
  }
  if (live?.status === "error") {
    time.removeAttribute("datetime");
    time.removeAttribute("data-delayed");
    time.textContent = "Gameta unavailable";
    time.title = "Live data is unavailable. The saved snapshot remains available.";
    return;
  }
  if (!marketData) return;
  const updated = new Date(marketData.updated);
  const seconds = Math.max(0,Math.floor((Date.now() - updated.getTime()) / 1000));
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const elapsed = !minutes ? `${seconds}s ago` : hours ? `${hours}h ${minutes % 60}m ago` : `${minutes}m ago`;
  const localTime = new Intl.DateTimeFormat(undefined,{timeStyle:"short"}).format(updated);
  time.dateTime = updated.toISOString();
  time.toggleAttribute("data-delayed",minutes >= 15);
  time.textContent = `${elapsed} · ${localTime}`;
  time.title = new Intl.DateTimeFormat(undefined,{dateStyle:"medium",timeStyle:"short"}).format(updated);
}

function loadNativeMarket() {
  const results = $("#market-native-results");
  if (!results) return;
  updateMarketRefreshTime();
  const liveShop = shopCodeApi && state.view === "shops" && state.marketItem;
  const liveMarket = shopCodeApi && state.view === "market";
  if (liveShop || liveMarket) paintMarketResults();
  const prior = marketData?.updated;
  readMarketData().then(() => {
    if (!results.isConnected) return;
    updateMarketRefreshTime();
    const stale = !marketDataFresh();
    if (prior !== marketData.updated || !results.hasAttribute("data-loaded") || stale !== results.hasAttribute("data-stale")) {
      if (state.marketItem && !byId.has(state.marketItem)) {
        $("#market-heading").innerHTML = marketHeading(state.view);
      }
      updateMarketCategories();
      paintMarketResults();
      results.setAttribute("data-loaded","");
      results.toggleAttribute("data-stale",stale);
    }
  }).catch(() => {
    if (results.isConnected && !results.hasAttribute("data-loaded")) {
      if (!liveShop && !liveMarket) {
        results.innerHTML = '<p>Market reports could not load.</p>';
        $("#market-refresh-time").textContent = "Unavailable";
      }
    }
  });
}

window.setInterval(updateMarketRefreshTime,15_000);
window.setInterval(() => {
  if (document.visibilityState === "visible") loadNativeMarket();
},marketPollInterval);
document.addEventListener("visibilitychange",() => {
  if (document.visibilityState === "visible") loadNativeMarket();
});

function marketOpenLink(key, item, entry) {
  const id = entry?.id || String(item);
  return `<a class="market-row-title" href="${viewHash(key,id)}" data-view="${key}" data-market-item="${escape(id)}">
    ${marketItemArt(Number(item),entry)}
    <strong>${escape(marketItemName(item,entry))}</strong></a>`;
}

function marketRow(key, item, price, count) {
  const entry = marketCatalogEntry(item);
  const tier = itemRarity(entry, Number(item));
  const unit = key === "shops" ? "shop" : "rack";
  const server = boardFilters[key].server;
  const inventory = marketInventory(key,server);
  const savedTrade = marketDataFresh() ? marketData?.trade[server] : null;
  const savedItem = savedTrade?.items[item];
  const codes = inventory?.codes?.[item]
    || (key === "trading" && savedItem?.[0] === price && savedItem[1] === count ? savedTrade.codes?.[item] : null);
  const best = codes?.[0];
  return `<li>${marketOpenLink(key,item,entry)}<span class="market-row-facts">
    ${priceMarkup(fmt(price))}<small>${fmt(count)} ${unit}${count === 1 ? "" : "s"}</small>${tier
      ? `<small class="market-rarity" data-item-rarity="${tier.toLowerCase()}">${escape(tier)}</small>` : ""}</span>
    ${best ? `<div class="market-sampled-code"><small>Best sampled code · ${priceMarkup(fmt(best[1]))}</small>${marketCodeButton(best[0])}</div>` : ""}</li>`;
}

function marketCodeButton(code, kind = "Star Code") {
  return `<button class="button outline" data-copy-market="${escape(code)}" data-copy-kind="${kind}">Copy ${escape(code)}</button>`;
}

function marketInventory(key, server) {
  if (key === "shops") return glennRegion(server);
  if (key === "trading") {
    const live = liveBoardLookups.get(`trading/${server}`);
    if (live?.status === "ready") return { items: live.items, requests: live.requests };
  }
  return marketData?.trade[server];
}

function marketStockRows(key, server, query = "", department = "", kind = "", options = null) {
  const region = marketInventory(key,server);
  const items = Object.entries(region?.items || {});
  const rarity = options?.rarity || "";
  const price = options?.price || "";
  const sort = options?.sort || "stock";
  const codesOnly = options?.codes === true;
  const rarityRank = (tier) => {
    const needle = String(tier || "").toLowerCase();
    const index = rarityTiers.findIndex((value) => value.toLowerCase() === needle);
    return index < 0 ? 0 : index + 1;
  };
  const inPriceBand = (value) => price === "budget" ? value <= 1000
    : price === "mid" ? value > 1000 && value <= 5000
    : price === "premium" ? value > 5000 : true;
  return items.filter(([id]) => {
    const category = marketCategory(id);
    if ((department && department !== category.department) || (kind && kind !== category.kind)) return false;
    const entry = marketCatalogEntry(id);
    if (rarity && rarityRank(itemRarity(entry, Number(id))) < rarityRank(rarity)) return false;
    if (!inPriceBand(Number(region?.items?.[id]?.[0]))) return false;
    if (codesOnly && !(region?.codes?.[id]?.length)) return false;
    return matchesWords(`${marketItemName(id,entry)} ${marketData.itemNames[id] || ""} ${allNames.get(entry?.id) || ""} ${id}`,query);
  })
    .sort((a,b) => {
      if (sort === "priceAsc") return a[1][0] - b[1][0] || b[1][1] - a[1][1];
      if (sort === "priceDesc") return b[1][0] - a[1][0] || b[1][1] - a[1][1];
      if (sort === "rarity") {
        const rank = rarityRank(itemRarity(marketCatalogEntry(b[0]), Number(b[0]))) - rarityRank(itemRarity(marketCatalogEntry(a[0]), Number(a[0])));
        return rank || b[1][1] - a[1][1];
      }
      return b[1][1] - a[1][1];
    });
}

function marketCropRows(id, server) {
  const live = liveBoardLookups.get(`market/${server}`);
  const source = live?.status === "ready" ? live.market : marketData?.market[server];
  return (source?.[marketGameId(id)] || []).filter((row) => row[2] > Date.now() / 1000);
}

function marketCropView(server) {
  return `<ul class="native-market-list">${marketCrops.map((id) => {
    const entry = byId.get(id);
    const [best] = marketCropRows(id,server);
    return `<li>${marketOpenLink("market",marketGameId(id),entry)}<span class="market-row-facts">${best
      ? `${priceMarkup(fmt(best[1]))}<small>Best reported price</small>` : "<small>No current prices reported</small>"}</span></li>`;
  }).join("")}</ul>`;
}

function greenmarketListing(id, server) {
  const rows = marketCropRows(id,server);
  const pages = Math.ceil(rows.length / greenmarketPageSize);
  const page = Math.max(1,Math.min(pages,greenmarketBrowse.page));
  greenmarketBrowse.page = page;
  const first = (page - 1) * greenmarketPageSize;
  const selected = marketGameId(id);
  const status = rows.length
    ? `${fmt(first + 1)}–${fmt(Math.min(first + greenmarketPageSize, rows.length))} of ${fmt(rows.length)} reported Star Codes · Highest ${nameOf(byId.get(id))} price first`
    : "No current prices reported for this crop on this server.";
  return `<p class="result-meta" id="greenmarket-page-status" role="status" tabindex="-1">${escape(status)}</p>
    ${rows.length ? `<ul class="greenmarket-cards">${rows.slice(first,first + greenmarketPageSize).map(([code,coin,reset,prices]) =>
      `<li class="greenmarket-quote">
        <dl>${marketCrops.map((crop) => {
          const item = marketGameId(crop);
          const [value,pct] = prices?.[item] || [item === selected ? coin : null,null];
          return `<div class="${item === selected ? "top-crop" : ""}"><dt>${pngMarkup(crop)}${escape(nameOf(byId.get(crop)))}</dt>
            <dd>${value === null ? '<span aria-label="Price unreported">—</span>' : priceMarkup(fmt(value))}
            ${Number.isFinite(pct) ? `<small class="${pct < 0 ? "price-down" : ""}">${pct > 0 ? "+" : ""}${fmt(pct)}%</small>` : ""}</dd></div>`;
        }).join("")}</dl>
        <footer><small>Prices reset at <time datetime="${new Date(reset * 1000).toISOString()}">${escape(new Date(reset * 1000).toLocaleTimeString([], {hour:"numeric", minute:"2-digit"}))}</time> local time</small>
          ${marketCodeButton(code)}</footer></li>`).join("")}</ul>`
      : `<p><a href="${marketBoards.market.url}" target="_blank" rel="noopener noreferrer">Check prices on Gameta</a></p>`}
    ${marketPaginator(page,pages,"Greenmarket pages","data-greenmarket-page")}`;
}

function marketItemReport(key, id, server, live) {
  const item = marketGameId(id);
  const entry = byId.get(id) || marketCatalogEntry(item);
  const details = entry ? `<button class="button outline" data-open="${escape(entry.id)}">View in Omnidex</button>` : "";
  if (key === "market") {
    return `${details}${greenmarketListing(id,server)}`;
  }
  const inventory = live && !marketDataFresh() ? null : marketInventory(key,server);
  const reported = inventory?.items[item];
  const codes = live?.status === "ready" ? live.rows : inventory?.codes?.[item] || [];
  const shownCodes = live?.status === "ready" ? Math.min(codes.length,live.shown || shopCodePageSize) : codes.length;
  const visibleCodes = codes.slice(0,shownCodes);
  const offer = live?.status === "ready" ? (codes.length ? [codes[0][1],codes.length] : null) : reported;
  const unit = key === "shops" ? "shop" : "rack";
  const region = marketServers.find(([code]) => code === server)[1];
  const codeNote = live?.status === "loading" ? "Checking Star Codes…"
    : live?.status === "error" ? (codes.length ? "Live lookup unavailable. Showing saved Star Codes." : "Live lookup unavailable. Try again.")
    : codes.length
    ? live?.status === "ready" && shownCodes < codes.length
      ? `Cheapest ${fmt(shownCodes)} of ${fmt(codes.length)} Star Codes shown`
      : `${fmt(codes.length)} Star Code${codes.length === 1 ? "" : "s"} shown`
    : live?.status === "ready" || Object.hasOwn(inventory?.codes || {},item)
      ? "No Star Codes returned in the last lookup."
      : `No saved Star Codes for this item on ${region} yet.`;
  const gametaItem = (key === "shops" || key === "trading") && !codes.length && live?.status !== "loading"
    ? `<a class="button outline" href="${marketBoards[key].url}?server=${encodeURIComponent(server)}&item=${encodeURIComponent(item)}" target="_blank" rel="noopener noreferrer">Show on Gameta</a>` : "";
  const moreCodes = live?.status === "ready" && shownCodes < codes.length
    ? `<button class="button outline" type="button" data-shop-code-more>Show next ${fmt(Math.min(shopCodePageSize,codes.length - shownCodes))} Star Codes</button>` : "";
  const summary = !inventory && live?.status !== "ready" ? "Waiting for a fresh report on this server."
    : !offer ? `No ${unit}s reported for this item on this server.` : `${fmt(offer[1])} ${unit}${offer[1] === 1 ? "" : "s"} reported · From ${priceMarkup(fmt(offer[0]))}`;
  return `${details}<h2>${key === "shops" ? "Shop stock" : "Trading rack stock"}</h2><p class="market-item-summary">${summary}</p>
    ${offer || live ? `<p class="market-item-note" role="status">${codeNote}</p>` : ""}${gametaItem}
    ${live?.status === "error" ? '<button class="button outline" type="button" data-shop-code-retry>Try again</button>' : ""}
    ${offer && visibleCodes.length ? `<ul class="market-region-list">${visibleCodes.map(([code,coin,qty]) =>
      `<li><strong>${priceMarkup(fmt(coin))}${Number.isInteger(qty) ? ` · ×${fmt(qty)}` : ""}</strong>${marketCodeButton(code)}</li>`).join("")}</ul>`
      : ""}${moreCodes}`;
}

function wantedItem(id, quantity) {
  const entry = marketCatalogEntry(id);
  const label = `<strong>${escape(marketItemName(id,entry))}</strong><small>×${fmt(quantity)}</small>`;
  const content = `${marketItemArt(Number(id),entry)}<span>${label}</span>`;
  return entry ? `<button class="market-request-item" type="button" data-open="${escape(entry.id)}">${content}</button>`
    : `<span class="market-request-item">${content}</span>`;
}

function tradingRequestRows(server, query, kind) {
  const searchable = (id) => {
    const entry = marketCatalogEntry(id);
    return `${marketItemName(id,entry)} ${marketData.itemNames[id] || ""} ${allNames.get(entry?.id) || ""} ${id}`;
  };
  const live = liveBoardLookups.get(`trading/${server}`);
  const rows = live?.status === "ready" ? live.requests : marketData?.trade[server]?.requests || [];
  return rows.filter(({want,give}) =>
    (!kind || want.some(([id]) => marketCategory(id).kind === kind)) && matchesWords([...want.map(([id]) => searchable(id)),give.id ? searchable(give.id) : give.kind].join(" "),query));
}

function tradingRequestRow({want,give,uid}) {
  const wanted = want.map(([id,qty]) => wantedItem(id,qty)).join("");
  const reward = give.kind === "dough" ? priceMarkup(fmt(give.n))
    : give.kind === "item" ? wantedItem(give.id,give.n) : "Open to offers";
  return `<li class="market-request-row"><div class="market-request-groups">
    <div><small>Wants</small><div>${wanted}</div></div>
    <div><small>Offers</small><div>${reward}</div></div></div>
    ${uid ? marketCodeButton(String(uid),"Player UID") : ""}</li>`;
}

function glennRows() {
  const filters = boardFilters.shops;
  const {server,query,department,kind} = filters;
  const rows = marketStockRows("shops",server,query,department,kind,filters);
  if (!glennBrowse.order) return rows;
  const rank = (id) => glennBrowse.order.get(id) ?? Number.MAX_SAFE_INTEGER;
  return rows.sort(([a],[b]) => rank(a) - rank(b));
}

function marketPaginator(page,pages,label,attribute = "data-glenn-page") {
  if (pages <= 1) return "";
  const visible = [...new Set([1,page - 1,page,page + 1,pages])]
    .filter((index) => index >= 1 && index <= pages).sort((a,b) => a - b);
  return `<nav class="segments glenn-pages" aria-label="${label}">
    <button ${attribute}="${page - 1}" ${page === 1 ? "disabled" : ""}>Previous</button>
    ${visible.map((index,position) => `${position && index - visible[position - 1] > 1 ? '<span aria-hidden="true">…</span>' : ""}
      <button ${attribute}="${index}" aria-label="Page ${index}" ${index === page ? 'aria-current="page"' : ""}>${index}</button>`).join("")}
    <button ${attribute}="${page + 1}" ${page === pages ? "disabled" : ""}>Next</button></nav>`;
}

function glennListing() {
  const rows = glennRows();
  const pages = Math.ceil(rows.length / marketPageSize);
  const page = Math.max(1,Math.min(pages,glennBrowse.page));
  glennBrowse.page = page;
  const first = (page - 1) * marketPageSize;
  const randomize = $("[data-glenn-randomize]");
  randomize.disabled = rows.length < 2;
  randomize.querySelector("[data-glenn-randomizer-label]").textContent = glennBrowse.order ? "Randomize again" : "Randomizer";
  $("[data-glenn-sort]").hidden = !glennBrowse.order;
  return `<div class="glenn-list-heading">
    <p class="result-meta" id="glenn-page-status" role="status" tabindex="-1">${rows.length
      ? `${fmt(first + 1)}–${fmt(Math.min(first + marketPageSize,rows.length))} of ${fmt(rows.length)} ${rows.length === 1 ? "item" : "items"} · Page ${page} of ${pages}${glennBrowse.order ? " · Random order" : ""}`
      : "No matching reports on this server."}</p>
    ${marketPaginator(page,pages,"Glenn’s pages above listings")}</div>
    ${rows.length ? `<ul class="native-market-list">${rows.slice(first,first + marketPageSize)
      .map((row) => marketRow("shops",row[0],...row[1])).join("")}</ul>` : ""}
    ${marketPaginator(page,pages,"Glenn’s pages below listings")}`;
}

function randomizeGlenn() {
  const previous = glennRows();
  if (previous.length < 2) return;
  const ids = Object.keys(glennRegion(boardFilters.shops.server)?.items || {});
  for (let index = ids.length - 1; index > 0; index--) {
    const next = Math.floor(Math.random() * (index + 1));
    [ids[index],ids[next]] = [ids[next],ids[index]];
  }
  const order = new Map(ids.map((id,index) => [id,index]));
  const visible = previous.map(([id]) => id).sort((a,b) => order.get(a) - order.get(b));
  if (visible[0] === previous[0][0]) {
    const [first,second] = visible;
    const rank = order.get(first);
    order.set(first,order.get(second));
    order.set(second,rank);
  }
  glennBrowse.order = order;
  glennBrowse.page = 1;
}

function paintMarketResults() {
  const results = $("#market-native-results");
  if (!results) return;
  const key = state.view, id = state.marketItem;
  const {server,query,mode,department,kind,rarity,price,sort,codes} = boardFilters[key];
  if (shopCodeApi && key === "market") readLiveBoard("market", server);
  if (shopCodeApi && key === "trading" && !id) readLiveBoard("trading", server);
  if (shopCodeApi && id && (key === "shops" || key === "trading")) {
    results.innerHTML = marketItemReport(key,id,server,readShopCodes(marketGameId(id),server,key));
    return;
  }
  const liveBoard = key === "market" || key === "trading" ? liveBoardLookups.get(`${key}/${server}`) : null;
  if (!marketData && key !== "market") return;
  if (!marketDataFresh() && liveBoard?.status !== "ready") {
    const randomize = $("[data-glenn-randomize]");
    if (randomize) randomize.disabled = true;
    results.innerHTML = shopCodeApi && liveBoard?.status === "loading"
      ? `<p>Loading live ${key === "market" ? "Greenmarket prices" : "Trading boards"} from Gameta…</p>`
      : `<p>No current market report is available. <a href="${marketBoards[key].url}" target="_blank" rel="noopener noreferrer">Check Gameta for current results.</a></p>`;
    return;
  }
  let html;
  if (id) html = marketItemReport(key,id,server);
  else if (key === "market") html = greenmarketListing(greenmarketBrowse.crop,server);
  else if (key === "shops") html = glennListing();
  else {
    const requests = key === "trading" && mode === "requests";
    const rows = requests ? tradingRequestRows(server,query,kind) : marketStockRows(key,server,query,department,kind,{rarity,price,sort,codes});
    const noun = requests ? "request" : "item";
    const pages = Math.ceil(rows.length / marketPageSize);
    const page = Math.max(1,Math.min(pages,boardFilters[key].page));
    const first = (page - 1) * marketPageSize;
    boardFilters[key].page = page;
    html = `<p class="result-meta" id="trading-page-status" role="status" tabindex="-1">${rows.length ? `${fmt(first + 1)}–${fmt(Math.min(first + marketPageSize,rows.length))} of ` : ""}${fmt(rows.length)} ${noun}${rows.length === 1 ? "" : "s"}</p>
      ${rows.length ? `<ul class="native-market-list">${rows.slice(first,first + marketPageSize).map((row) => requests
        ? tradingRequestRow(row) : marketRow(key,row[0],...row[1])).join("")}</ul>` : "<p>No matching reports on this server.</p>"}
      ${marketPaginator(page,pages,"Trading pages","data-trading-page")}`;
  }
  results.innerHTML = html;
}

function handleNativeMarketClick(button) {
  const key = state.view;
  const filters = boardFilters[key];
  if (!filters) return;
  if (button.hasAttribute("data-shop-code-more")) {
    const lookup = shopCodeLookups.get(`${key}/${filters.server}/${marketGameId(state.marketItem)}`);
    if (lookup?.status === "ready") {
      lookup.shown = Math.min(lookup.rows.length,(lookup.shown || shopCodePageSize) + shopCodePageSize);
      paintMarketResults();
      $("[data-shop-code-more]")?.focus({preventScroll:true});
    }
    return;
  }
  if (button.dataset.greenmarketCrop) {
    greenmarketBrowse.crop = button.dataset.greenmarketCrop;
    greenmarketBrowse.page = 1;
    if (state.marketItem) {
      navigate("market",{marketItem:greenmarketBrowse.crop});
      return;
    }
    document.querySelectorAll("[data-greenmarket-crop]").forEach((option) =>
      option.setAttribute("aria-pressed",String(option === button)));
    paintMarketResults();
    return;
  }
  if (button.dataset.greenmarketPage) {
    greenmarketBrowse.page = Number(button.dataset.greenmarketPage);
    paintMarketResults();
    $("#greenmarket-page-status")?.focus();
    return;
  }
  if (button.hasAttribute("data-shop-code-retry")) {
    shopCodeLookups.delete(`${key}/${filters.server}/${marketGameId(state.marketItem)}`);
    paintMarketResults();
    return;
  }
  if (button.dataset.glennPage) {
    glennBrowse.page = Number(button.dataset.glennPage);
    paintMarketResults();
    $("#glenn-page-status")?.focus();
    return;
  }
  if (button.hasAttribute("data-glenn-randomize")) {
    if (!marketDataFresh()) return;
    randomizeGlenn();
    paintMarketResults();
    const art = button.querySelector(".glenn-randomizer-art");
    if (art && motionAllowed()) art.animate([{transform:"rotate(0deg)"},{transform:"rotate(360deg)"}],{duration:380,easing:"ease-out"});
    return;
  }
  if (button.hasAttribute("data-glenn-sort")) {
    glennBrowse.order = null;
    glennBrowse.page = 1;
    paintMarketResults();
    $("[data-glenn-randomize]")?.focus();
    return;
  }
  if (button.dataset.nativeServer) {
    if (key === "market") greenmarketBrowse.page = 1;
    if (key === "shops" && filters.server !== button.dataset.nativeServer) glennBrowse.order = null;
    filters.server = button.dataset.nativeServer;
    filters.page = 1;
    for (const option of document.querySelectorAll("[data-native-server]")) {
      option.setAttribute("aria-pressed",String(option === button));
    }
  } else if (button.dataset.marketMode) {
    filters.mode = button.dataset.marketMode;
    filters.kind = "";
    filters.page = 1;
    for (const option of document.querySelectorAll("[data-market-mode]")) {
      option.setAttribute("aria-pressed",String(option === button));
    }
  } else if ("marketDepartment" in button.dataset) {
    filters.department = button.dataset.marketDepartment;
    filters.kind = "";
    filters.page = 1;
    glennBrowse.order = null;
  } else if ("marketKind" in button.dataset) {
    filters.kind = button.dataset.marketKind;
    filters.page = 1;
    glennBrowse.order = null;
  } else if (button.dataset.tradingPage) {
    filters.page = Number(button.dataset.tradingPage);
    paintMarketResults();
    $("#trading-page-status")?.focus();
    return;
  } else return;
  if (key === "shops") glennBrowse.page = 1;
  updateMarketCategories();
  paintMarketResults();
  if ("marketDepartment" in button.dataset) {
    document.querySelector(`[data-market-department="${CSS.escape(filters.department)}"]`)?.focus({preventScroll:true});
  }
  if ("marketKind" in button.dataset) $(".market-kinds summary")?.focus({preventScroll:true});
}

function handleNativeMarketInput(input) {
  if (input.id !== "market-search") return;
  const filters = boardFilters[state.view];
  filters.query = input.value;
  if (state.view === "shops") glennBrowse.page = 1;
  glennBrowse.order = null;
  filters.page = 1;
  clearTimeout(marketSearchTimer);
  marketSearchTimer = setTimeout(paintMarketResults,140);
}

function handleNativeMarketChange(input) {
  const field = input.dataset.marketFilter;
  const filters = boardFilters[state.view];
  if (!field || !filters) return;
  if (field === "codes") filters.codes = input.checked;
  else filters[field] = input.value;
  filters.page = 1;
  glennBrowse.page = 1;
  glennBrowse.order = null;
  paintMarketResults();
}

function homeMarketCarousel() {
  const key = currentMarketSlide();
  return `<section class="live-carousel" aria-roledescription="carousel" aria-labelledby="market-carousel-title">
    <div class="section-head"><div><h2 id="market-carousel-title">Live market</h2><p aria-live="polite" id="market-slide-title">${marketBoards[key].title}</p></div>
      <div class="live-carousel-controls">
        <button class="button outline" type="button" data-market-slide="-1" aria-controls="market-slide-board">Previous</button>
        <button class="button outline" type="button" data-market-slide="1" aria-controls="market-slide-board">Next</button>
      </div>
    </div>
    <div id="market-slide-board" class="panel"><p>Loading market reports…</p></div>
    <div class="live-carousel-links"><a id="market-slide-open" class="button outline" data-view="${key}" href="${viewHash(key)}">Open full board</a></div>
  </section>`;
}

function loadMarketSlide() {
  const slide = $("#market-slide-board");
  if (!slide) return;
  readMarketData().then(() => {
    if (!slide.isConnected) return;
    if (!marketDataFresh()) { slide.innerHTML = "<p>Waiting for a fresh snapshot.</p>"; return; }
    const key = currentMarketSlide(), server = boardFilters[key].server;
    if (key === "market") { slide.innerHTML = marketCropView(server); return; }
    const rows = marketStockRows(key,server);
    const first = Math.floor(Math.random() * Math.max(1,rows.length - 4));
    slide.innerHTML = rows.length ? `<ul class="native-market-list">${rows.slice(first,first + 5)
      .map(([id,facts]) => marketRow(key,id,...facts)).join("")}</ul>` : "<p>No current reports for this server.</p>";
  }).catch(() => {
    if (slide.isConnected) slide.innerHTML = "<p>Market reports could not load.</p>";
  });
}

function moveMarketSlide(step) {
  marketSlide = (marketSlide + step + marketSlides.length) % marketSlides.length;
  const key = currentMarketSlide();
  $("#market-slide-title").textContent = marketBoards[key].title;
  const open = $("#market-slide-open");
  open.href = viewHash(key);
  open.dataset.view = key;
  loadMarketSlide();
}

async function copyMarketItem(name, kind = "Item name") {
  const text = kind === "Star Code" ? String(name).replace(/^[A-Z]{2,5}-/, "") : name;
  try {
    await navigator.clipboard.writeText(text);
    notify(`${kind} copied`);
  } catch {
    notify("Clipboard access is unavailable in this browser.");
  }
}
