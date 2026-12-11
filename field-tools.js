"use strict";

const referenceData = window.FIELD_REFERENCE;
const voyage = {
  selected: "", query: "", route: readVoyageRoute()
};
const voyageStops = new Map(referenceData.zones.flatMap((zone) =>
  zone.islets.map((islet) => [islet.entry, { ...islet, zoneId: zone.id, zoneTitle: zone.title }])));

function readVoyageRoute() {
  try {
    const ids = JSON.parse(localStorage.getItem("starsea-voyage-route"));
    return Array.isArray(ids) ? [...new Set(ids.filter((id) => typeof id === "string"))] : [];
  } catch {
    return [];
  }
}
const marketBoards = {
  market: { title: "Greenmarket prices", url: "https://gameta.gg/petit-planet/greenmarket/" },
  shops: { title: "Glenn’s Goods Today", url: "https://gameta.gg/petit-planet/glenns-goods/" },
  trading: { title: "Trading", url: "https://gameta.gg/petit-planet/trading/" }
};
const marketSlides = ["trading", "shops", "market"];
let marketSlide = Math.random() < 0.5 ? 0 : 1;
const currentMarketSlide = () => marketSlides[marketSlide];
// These are the crops on Gameta's live board. The in-game crop list is broader.
const liveMarketCrops = new Set(["forage.30215", "forage.120027", "forage.120082"]);
const marketServers = [["us", "America"], ["eu", "Europe"], ["asia", "Asia"], ["cht", "TW, HK, MO"]];
const publishedMarketData = "https://raw.githubusercontent.com/Daniel-Cpud/starsea-fieldbook/market-data/market-stock.json";
let marketDataRequest;
let cropOfferServer = "eu";
let activeMarketOffers;

const shopSources = new Map();
for (const offer of referenceData.shops) {
  if (!offer.ref) continue;
  if (!shopSources.has(offer.ref)) shopSources.set(offer.ref, []);
  shopSources.get(offer.ref).push(offer);
}

function marketHint(entry) {
  if (liveMarketCrops.has(entry.id)) return { board: "market", label: "Greenmarket prices" };
  if (shopSources.get(entry.id)?.some((offer) => offer.vendor === "Glenn’s Goods")) {
    return { board: "shops", label: "Check Glenn’s stock" };
  }
  return null;
}

function marketShortcut(entry) {
  const hint = marketHint(entry);
  return hint ? `<a class="source-badge" href="${viewHash(hint.board,entry.id)}" data-view="${hint.board}" data-market-item="${escape(entry.id)}">
    <span aria-hidden="true"></span>${hint.label}</a>` : "";
}

function priceMarkup(amount, currency = "Dough") {
  return `<span class="game-price">${currency === "Dough" ? pngMarkup("currency.200002") : ""}<span>${escape(amount)} ${escape(currency)}</span></span>`;
}

function marketBoardView(key) {
  const board = marketBoards[key];
  const entry = byId.get(state.marketItem);
  if (entry && marketHint(entry)?.board === key) return marketItemView(key,entry);
  return `<header class="shop-board-heading"><div><h1>${board.title}</h1></div><div class="market-board-tools">
      <a href="${board.url}" target="_blank" rel="noopener noreferrer">Live board by Gameta</a>
    </div></header>${marketFrame(key)}`;
}

function marketItemView(key, entry) {
  const name = nameOf(entry);
  const searchName = entry.name?.eng || name;
  return `${heading(marketBoards[key].title,escape(name),"")}
    <section class="panel market-item-panel">
      <header class="market-item-header">
        <span class="mini-art mint">${imageFor(entry)}</span>
        <div><h2>${key === "shops" ? "Stock by server" : "Best prices by server"}</h2><p>Reported by Gameta</p></div>
      </header>
      <div id="market-item-offers" aria-live="polite"><p>Loading market reports…</p></div>
    </section>
    <div class="market-item-actions">
      <a class="button outline" data-view="${key}" href="${viewHash(key)}">Open full board</a>
      ${key === "shops" ? `<button class="button outline" data-copy-market="${escape(searchName)}">Copy item name for board search</button>` : ""}
    </div>`;
}

async function fetchMarketData(url) {
  const response = await fetch(url,{ signal:AbortSignal.timeout(5500) });
  if (!response.ok) throw new Error("Market snapshot unavailable");
  const data = await response.json();
  if (!Number.isFinite(Date.parse(data.updated)) || !data.glenn || !data.market) {
    throw new Error("Market snapshot is invalid");
  }
  return data;
}

function readMarketData() {
  if (!marketDataRequest) {
    marketDataRequest = fetchMarketData(publishedMarketData)
      .catch(() => fetchMarketData("market-stock.json"))
      .finally(() => { marketDataRequest = undefined; });
  }
  return marketDataRequest;
}

function loadMarketItem(key, id) {
  const region = $("#market-item-offers");
  if (!region) return;
  const item = Number(id.split(".").at(-1));
  readMarketData().then((data) => {
    if (!region.isConnected) return;
    activeMarketOffers = { region,key,item,data };
    showMarketOffers();
  }).catch(() => {
    if (region.isConnected) region.innerHTML = "<p>Market reports could not load. The full board is available below.</p>";
  });
}

function marketDate(timestamp) {
  return new Intl.DateTimeFormat(undefined,{ dateStyle:"medium",timeStyle:"short" }).format(timestamp);
}

function showMarketOffers() {
  const { region,key,item,data } = activeMarketOffers;
  const now = Date.now();
  const updated = Date.parse(data.updated);
  const expired = now - updated > 2 * 60 * 60 * 1000;
  let offers;
  if (expired) offers = "<p>This snapshot is over two hours old. Open the full board to see current results.</p>";
  else if (key === "shops") {
    offers = `<ul class="market-region-list">${marketServers.map(([server,label]) => {
      const row = data.glenn[server];
      const offer = row?.items[item];
      const available = row?.restock > now / 1000;
      return `<li><strong>${label}</strong>
        <span>${!available ? "Waiting for a fresh report" : offer
          ? `${fmt(offer[1])} ${offer[1] === 1 ? "shop" : "shops"} · From ${priceMarkup(fmt(offer[0]))}`
          : "No stock reported"}</span></li>`;
    }).join("")}</ul><p class="market-item-note">Search the full board for this item to see individual shops and their Star Codes.</p>`;
  } else {
    const rows = (data.market[cropOfferServer]?.[item] || []).filter((row) => row[2] > now / 1000);
    offers = `<div class="segments" aria-label="Crop price servers">${marketServers.map(([server,label]) =>
      `<button type="button" data-crop-offer-server="${server}" aria-pressed="${server === cropOfferServer}">${label}</button>`).join("")}</div>
      ${rows.length ? `<ul class="market-region-list">${rows.map(([code,coin]) =>
        `<li><strong>${priceMarkup(fmt(coin))}</strong><button class="button outline" data-copy-market="${escape(code)}"
           data-copy-kind="Star Code">Copy ${escape(code)}</button></li>`).join("")}</ul>`
        : "<p>No current offers reported for this server.</p>"}`;
  }
  region.innerHTML = `${offers}<p class="market-item-note">Snapshot updated ${escape(marketDate(updated))}</p>`;
}

function selectCropOfferServer(server) {
  if (!activeMarketOffers?.region.isConnected || !marketServers.some(([code]) => code === server)) return;
  cropOfferServer = server;
  showMarketOffers();
  document.querySelector(`[data-crop-offer-server="${server}"]`)?.focus({ preventScroll:true });
}

function marketFrame(key) {
  const board = marketBoards[key];
  return `<div class="market-frame" id="gameta-board">
      <div class="market-window">
      <iframe title="${board.title} · Gameta" src="${board.url}"
        sandbox="allow-scripts allow-same-origin allow-forms" allow="clipboard-write"
        referrerpolicy="no-referrer"></iframe>
      </div>
    </div>`;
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
    <div id="market-slide-board">${marketFrame(key)}</div>
    <div class="live-carousel-links">
      <a id="market-slide-source" href="${marketBoards[key].url}" target="_blank" rel="noopener noreferrer">Live board by Gameta</a>
      <a id="market-slide-open" class="button outline" data-view="${key}" href="${viewHash(key)}">Open full board</a>
    </div>
  </section>`;
}

function moveMarketSlide(step) {
  marketSlide = (marketSlide + step + marketSlides.length) % marketSlides.length;
  const key = currentMarketSlide();
  $("#market-slide-title").textContent = marketBoards[key].title;
  $("#market-slide-source").href = marketBoards[key].url;
  const open = $("#market-slide-open");
  open.href = viewHash(key);
  open.dataset.view = key;
  $("#market-slide-board").innerHTML = marketFrame(key);
  fitMarketBoard(key);
}

// Keep the foreign document at a measured layout width so its intro wraps
// predictably. All measurements are constants. The app only moves the frame.
const marketLayouts = [
  { width:319, market:491, shops:491, trading:439 },
  { width:359, market:491, shops:465, trading:413 },
  { width:439, market:413, shops:413, trading:381 },
  { width:514, market:413, shops:388, trading:381 },
  { width:579, market:381, shops:381, trading:381 },
  { width:699, market:441, shops:441, trading:415 },
  { width:901, market:469, shops:469, trading:469 },
  { width:1095, market:421, shops:421, trading:421 },
  { width:1445, market:421, shops:421, trading:396 }
];
let marketResize;

function fitMarketBoard(key) {
  marketResize?.disconnect();
  const windowBox = $(".market-window");
  if (!marketBoards[key] || !windowBox) return;
  const frame = windowBox.querySelector("iframe");
  function resize() {
    const { width, height } = windowBox.getBoundingClientRect();
    if (!width || !height) return;
    const layout = marketLayouts.reduce((best, candidate) =>
      Math.abs(candidate.width - width) < Math.abs(best.width - width) ? candidate : best);
    const scale = width / layout.width;
    // The mobile layout can lose several lines above the server row when
    // browser fonts or text scaling differ. Leave room inside the live board,
    // before applying the outer gutter, so the complete row stays tappable.
    const compact = width < 720;
    const clearance = compact ? 76 : 7;
    const crop = layout[key] - clearance;
    const gutter = compact ? 16 : 10;
    windowBox.style.setProperty("--market-inset", `${gutter}px`);
    frame.style.width = `${layout.width}px`;
    frame.style.height = `${Math.ceil((height - gutter) / scale + crop)}px`;
    frame.style.top = `${gutter - crop * scale}px`;
    frame.style.scale = String(scale);
  }
  resize();
  marketResize = new ResizeObserver(resize);
  marketResize.observe(windowBox);
}

async function copyMarketItem(name, kind = "Item name") {
  try {
    await navigator.clipboard.writeText(name);
    notify(`${kind} copied`);
  } catch {
    notify("Clipboard access is unavailable in this browser.");
  }
}
let fieldTimer;

function matchesWords(text, query) {
  return query.toLocaleLowerCase().trim().split(/\s+/).every((word) => text.toLocaleLowerCase().includes(word));
}

function atlasView() {
  const stop = voyageStops.get(voyage.selected);
  return `${stop ? "" : `${heading("VOYAGES", "Starsea Atlas", "Browse islets by name or search for the creatures, materials, and neighbors found there.")}
    <div class="filters atlas-search"><label class="inline-search"><span class="search-icon" aria-hidden="true"></span>
      <span class="sr-only">Find an islet or item</span><input type="search" id="atlas-search" placeholder="Search islets, creatures, or loot…" value="${escape(voyage.query)}"></label></div>`}
    <div id="atlas-content">${atlasContent()}</div>
    <p class="garden-source"><a href="https://miracleparade.com/data/islets" target="_blank" rel="noopener noreferrer">Miracle Parade islet data</a></p>`;
}

function atlasContent() {
  const stop = voyageStops.get(voyage.selected);
  if (stop) return `<button class="button outline atlas-back" data-atlas-back>Back to all islets</button>${isletDetails(stop)}`;
  const hits = [...voyageStops.values()].filter((islet) => {
    const linked = [...(islet.creatures || []), ...(islet.specialties || []), ...(islet.neighbor || [])];
    return matchesWords([islet.islet,islet.kind,islet.galaxy,islet.zone,islet.zoneTitle,allNames.get(islet.entry),
      ...linked.map((id) => allNames.get(id))].join(" "), voyage.query);
  });
  return `<p class="result-meta" role="status">${hits.length} ${hits.length === 1 ? "islet" : "islets"}</p>
    ${hits.length ? `<ul class="atlas-card-list">${hits.map(atlasCard).join("")}</ul>`
      : '<div class="empty"><h2>No matching islets</h2><p>Try a different name, creature, or material.</p></div>'}
    ${voyage.route.length ? voyageRoutePanel() : ""}`;
}

function isletArt(islet) {
  const category = { Fish: "fish", Bugs: "bug", Shore: "critter" }[isletGlyph(islet.kind)];
  const creature = category && islet.creatures?.find((id) => byId.get(id)?.category === category);
  const feature = [islet.neighbor?.[0], creature, ...(islet.specialties || []), ...(islet.creatures || [])]
    .find((id) => byId.has(id) && gamePng(byId.get(id)));
  const planet = islet.galaxy === "Taffeh" ? "planetoid.tafa" : "planetoid.hexia";
  return `<span class="islet-art ${escape(islet.zoneId)}" aria-hidden="true">
    <span class="islet-orbit"></span><span class="islet-planet">${pngMarkup(planet)}</span>
    ${feature ? `<span class="islet-feature">${imageFor(byId.get(feature),false,"")}</span>` : ""}</span>`;
}

function atlasCard(islet) {
  return `<li><button class="atlas-card" type="button" data-atlas-entry="${escape(islet.entry)}">
    ${isletArt(islet)}<span class="atlas-card-copy"><strong>${escape(islet.islet)}</strong>
    <small>${escape(islet.zone || islet.zoneTitle)} · ${escape(islet.kind || "Encounter")}</small></span>
    <span class="atlas-card-arrow" aria-hidden="true">›</span></button></li>`;
}

function voyageRoutePanel() {
  const route = voyage.route.map((id) => voyageStops.get(id)).filter(Boolean);
  return `<section class="panel voyage-route"><div class="panel-title"><div><h2>Voyage plan</h2>
      <p>${route.length ? `${route.length} planned ${route.length === 1 ? "landing" : "landings"} · ${route.length} estimated Star ${route.length === 1 ? "Anchor" : "Anchors"}` : "Add an islet to plan your next landings."}</p></div></div>
    ${route.length ? `<ol>${route.map((islet) => `<li><button class="text-btn" data-atlas-entry="${escape(islet.entry)}">${escape(islet.islet)}</button>
      <small>${escape(islet.zone || islet.zoneTitle)}</small><button class="route-remove" data-route-stop="${escape(islet.entry)}" aria-label="Remove ${escape(islet.islet)}">Remove</button></li>`).join("")}</ol>` : ""}</section>`;
}

function openAtlasEntry(id) {
  if (!voyageStops.has(id)) return;
  if ($("#entry-dialog").open) $("#entry-dialog").close();
  navigate("atlas", { atlasItem: id });
  $("#islet-title")?.focus({ preventScroll:true });
}

function findInAtlas(id) {
  if (![...voyageStops.values()].some((islet) =>
    [islet.creatures,islet.specialties,islet.neighbor].some((refs) => refs?.includes(id)))) return;
  if ($("#entry-dialog").open) $("#entry-dialog").close();
  voyage.query = nameOf(byId.get(id));
  navigate("atlas");
}

function isletGlyph(kind) {
  const type = (kind || "").toLowerCase();
  if (type.includes("ore")) return "Ore";
  if (type.includes("fish")) return "Fish";
  if (type.includes("insect")) return "Bugs";
  if (type.includes("crop")) return "Crops";
  if (type.includes("tide") || type.includes("sea") || type.includes("shore")) return "Shore";
  if (type.includes("specialt")) return "Forage";
  return "Visit";
}

function isletDetails(islet) {
  const sections = [["specialties","Specialties & materials"],["creatures","Creatures"],["neighbor","Neighbor encounters"]];
  const loot = sections.filter(([key]) => islet[key]?.length).map(([key,label]) =>
    `<section class="atlas-loot"><h3>${label}</h3><div class="garden-gallery">${islet[key].map((id) => gardenItem(id)).join("")}</div></section>`).join("");
  return `<article class="panel atlas-detail">
    <header class="atlas-detail-header">${isletArt(islet)}<div>
      <p class="eyebrow">${escape(islet.kind || "Encounter")}</p>
      <h1 id="islet-title" tabindex="-1">${escape(islet.islet)}</h1>
      <p>${escape(islet.zone || islet.zoneTitle)}</p></div></header>
    ${islet.unlock ? `<p class="voyage-unlock"><b>Unlock</b> ${escape(islet.unlock)}</p>` : ""}
    ${islet.tiers ? `<div class="voyage-tiers" aria-label="Islet tier odds">${islet.tiers.split("·").map((tier) => `<span>${escape(tier.trim())}</span>`).join("")}</div>` : ""}
    <button class="button outline route-add" data-route-stop="${escape(islet.entry)}" aria-pressed="${voyage.route.includes(islet.entry)}">
      ${voyage.route.includes(islet.entry) ? "Remove from voyage" : "Add to voyage"}</button>
    ${loot || "<p class='garden-note'>No creatures, specialties, or encounters are documented for this entry.</p>"}
  </article>`;
}

function neighborGiftDetails(neighbor) {
  const groups = [["Loved gifts","lovedGifts"],["Liked gifts","likedGifts"],["Disliked gifts","dislikedGifts"]]
    .filter(([,key]) => neighbor[key]?.length);
  return `<section class="entry-reference gift-details" aria-label="Gift preferences">
    ${groups.length ? groups.map(([label, key]) => `<h3>${label}</h3><div class="garden-gallery">${neighbor[key].map((ref) => {
      const entry = byId.get(ref.id);
      const output = byId.get(entry?.output?.id);
      return gardenItem(ref.id, output ? nameOf(output) : undefined, output ? "Open recipe" : "");
    }).join("")}</div>`).join("") : "<h3>Gift preferences</h3><p>No gift preferences are recorded for this neighbor.</p>"}
  </section>`;
}

function entryReferences(entry) {
  const offers = shopSources.get(entry.id) || [];
  const islands = referenceData.zones.flatMap((zone) => zone.islets).filter((islet) =>
    [islet.creatures,islet.specialties,islet.neighbor].some((refs) => refs?.includes(entry.id)));
  const recipients = entries.filter((neighbor) => neighbor.kind === "neighbor" && neighbor.lovedGifts?.some((ref) => ref.id === entry.id));
  return `${offers.length ? `<section class="entry-reference"><h3>Shop sources</h3><ul>${offers.map((offer) =>
    `<li><strong>${escape(offer.vendor)}</strong> · ${Number.isFinite(offer.price) ? (offer.price ? priceMarkup(fmt(offer.price),offer.currency) : "Free") : "Price unrecorded"}${offer.restocks ? ` · ${escape(offer.restocks)}` : ""}</li>`).join("")}</ul></section>` : ""}
  ${islands.length ? `<section class="entry-reference"><h3>Found on these islets</h3><button class="button outline" data-atlas-find="${escape(entry.id)}">Find on Starsea atlas</button><ul>${islands.map((islet) =>
    `<li><button class="text-btn" data-atlas-entry="${escape(islet.entry)}">${escape(islet.islet)}</button> · ${escape(islet.galaxy)}</li>`).join("")}</ul></section>` : ""}
  ${recipients.length ? `<section class="entry-reference"><h3>Loved by</h3><p>${recipients.map((neighbor) => refHtml(neighbor)).join(" · ")}</p></section>` : ""}`;
}

function handleFieldClick(button) {
  if ("atlasBack" in button.dataset) {
    const previous = voyage.selected;
    navigate("atlas", { scroll:false });
    document.querySelector(`.atlas-card[data-atlas-entry="${CSS.escape(previous)}"]`)?.focus();
    return;
  }
  const id = button.dataset.routeStop;
  if (!id) return;
  voyage.route = voyage.route.filter((stop) => voyageStops.has(stop));
  const added = !voyage.route.includes(id);
  voyage.route = added ? [...voyage.route,id] : voyage.route.filter((stop) => stop !== id);
  try { localStorage.setItem("starsea-voyage-route", JSON.stringify(voyage.route)); }
  catch { notify("This browser could not save the plan."); }
  $("#atlas-content").innerHTML = atlasContent();
  ($(".route-add") || $(".voyage-route .route-remove") || $("#atlas-search"))?.focus({preventScroll:true});
  notify(added ? "Islet added to voyage" : "Islet removed from voyage");
}

function handleFieldInput(input) {
  if (input.id !== "atlas-search") return;
  voyage.query = input.value;
  clearTimeout(fieldTimer);
  fieldTimer = setTimeout(() => {
    const content = $("#atlas-content");
    if (content && !voyage.selected) content.innerHTML = atlasContent();
  }, 140);
}
