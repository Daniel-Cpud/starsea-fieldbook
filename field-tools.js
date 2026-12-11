"use strict";

const referenceData = window.FIELD_REFERENCE;
const voyage = {
  zone: referenceData.zones[0].id, selected: "", query: "", type: "", zoom: 1, route: readVoyageRoute()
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
const documentedMarkets = new Set(referenceData.greenmarketCrops);
const shopSources = new Map();
for (const offer of referenceData.shops) {
  if (!offer.ref) continue;
  if (!shopSources.has(offer.ref)) shopSources.set(offer.ref, []);
  shopSources.get(offer.ref).push(offer);
}

function marketHint(entry) {
  if (documentedMarkets.has(entry.id)) return { board: "market", label: "Greenmarket crop" };
  if (shopSources.get(entry.id)?.some((offer) => offer.vendor === "Glenn’s Goods")) {
    return { board: "shops", label: "Glenn’s Goods source" };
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
  const itemName = entry?.name?.eng || nameOf(entry);
  const offers = key === "shops" && entry ? (shopSources.get(entry.id) || [])
    .filter((offer) => offer.vendor === "Glenn’s Goods") : [];
  return `<header class="shop-board-heading"><div><h1>${board.title}</h1>
    ${entry ? `<div class="market-item-prompt"><span class="mini-art mint">${imageFor(entry)}</span>
      <p>Search the board for <strong>${escape(itemName)}</strong></p><button class="button outline" data-copy-market="${escape(itemName)}">Copy item name</button></div>` : ""}
    </div><div class="market-board-tools">
      <a href="${board.url}" target="_blank" rel="noopener noreferrer">Live board by Gameta</a>
    </div></header>
    ${offers.length ? `<section class="panel board-item-sources"><h2>${escape(itemName)} at Glenn’s Goods</h2>
      <ul>${offers.map((offer) => `<li>${Number.isFinite(offer.price) ? (offer.price ? priceMarkup(fmt(offer.price),offer.currency) : "Free") : "Price unrecorded"}${offer.level ? ` · Shop level ${escape(offer.level)}` : ""}${offer.restocks ? ` · ${escape(offer.restocks)}` : ""}</li>`).join("")}</ul></section>` : ""}
    ${marketFrame(key)}`;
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
    const crop = layout[key] - 7;
    const gutter = width < 720 ? 18 : 10;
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

async function copyMarketItem(name) {
  try {
    await navigator.clipboard.writeText(name);
    notify("Item name copied");
  } catch {
    notify("Select the item name above the board to copy it.");
  }
}
let fieldTimer;

function matchesWords(text, query) {
  return query.toLocaleLowerCase().trim().split(/\s+/).every((word) => text.toLocaleLowerCase().includes(word));
}

function matchingIslets(zone) {
  return zone.islets.filter((islet) => {
    const linked = [...(islet.creatures || []), ...(islet.specialties || []), ...(islet.neighbor || [])];
    return (!voyage.type || isletGlyph(islet.kind) === voyage.type) && matchesWords([islet.islet, islet.kind, islet.galaxy, islet.zone, ...linked.map((id) => allNames.get(id))].join(" "), voyage.query);
  });
}

function atlasView() {
  const tabs = referenceData.zones.map((zone) => {
    const label = zone.id === "season-of-snowfall-h84" ? "Snowfall H84" : zone.id === "encounters" ? "Encounters" : zone.title;
    return `<button data-voyage-zone="${escape(zone.id)}" aria-pressed="${zone.id === voyage.zone}">${escape(label)}</button>`;
  }).join("");
  return `${heading("VOYAGES", "Starsea atlas", "Chart a route through Hexia, Taffeh, and the Snowfall zone.")}
    <section class="atlas-shell">
      <div class="atlas-controls">
        <div class="segments" aria-label="Voyage zone">${tabs}</div>
        <label class="select"><span class="sr-only">Islet type</span><select id="atlas-type">${gardenOptions([
        ["","All islet types"],["Ore","Ore"],["Fish","Fish"],["Bugs","Bugs"],["Crops","Crops"],["Shore","Shore"],["Forage","Forage"],["Visit","Encounters & activities"]
        ],voyage.type)}</select></label>
        <label class="inline-search atlas-filter"><span class="search-icon" aria-hidden="true"></span><span class="sr-only">Find an islet or item</span>
        <input type="search" id="atlas-search" placeholder="Try Calico Koi or Quartz" value="${escape(voyage.query)}"></label>
      </div>
      <div id="atlas-content">${atlasContent()}</div>
    </section>
    <p class="garden-source"><a href="https://miracleparade.com/data/islets" target="_blank" rel="noopener noreferrer">Miracle Parade islet data</a></p>`;
}

function atlasContent() {
  const zone = referenceData.zones.find((item) => item.id === voyage.zone);
  const hits = matchingIslets(zone);
  const selected = hits.find((islet) => islet.entry === voyage.selected) || hits[0];
  voyage.selected = selected?.entry || "";
  const matches = voyage.query.trim()
    ? `<div class="atlas-matches" aria-label="Matching zones">${referenceData.zones.map((item) =>
      `<button data-voyage-zone="${escape(item.id)}" aria-pressed="${item.id === voyage.zone}">${escape(item.title)} · ${matchingIslets(item).length}</button>`).join("")}</div>`
    : "";
  const encounters = referenceData.zones.find((item) => item.id === "encounters")
    .islets.filter((islet) => islet.zone === zone.title);
  return `${matches}<div class="atlas-columns">
    <div>
      ${zone.id !== "encounters" ? voyageChart(zone, hits, selected) : ""}
      ${voyageRoutePanel()}
      <div class="atlas-list"><p class="result-meta" role="status">${hits.length} ${hits.length === 1 ? "islet" : "islets"} in ${escape(zone.title)}</p>
      ${hits.length ? hits.map((islet) => `<button class="line" data-voyage-islet="${escape(islet.entry)}" aria-pressed="${islet === selected}">
        <span class="atlas-list-icon" aria-hidden="true">${isletGlyph(islet.kind)}</span>
        <strong>${escape(islet.islet)}</strong><small>${escape(islet.kind || islet.galaxy)}</small></button>`).join("")
        : "<p>Choose another zone or try a different search.</p>"}</div>
      ${encounters.length && !voyage.query && !voyage.type ? `<div class="atlas-encounters"><h3>Neighbor encounters</h3>
        ${encounters.map((islet) => `<button class="text-btn" data-atlas-entry="${escape(islet.entry)}">${escape(nameOf(byId.get(islet.neighbor?.[0])) || islet.islet)} · ${escape(islet.islet.replace(/^Encounter: /,""))}</button>`).join("")}</div>` : ""}
    </div>
    ${selected ? isletDetails(selected) : ""}
  </div>`;
}

function mapPosition(islet) {
  return [Math.max(4,Math.min(96,Number(islet.x) * 100)), Math.max(10,Math.min(93,Number(islet.y) * 100))];
}

function voyageChart(zone, hits, selected) {
  const segments = voyage.route.slice(1).map((id,index) => {
    const from = voyageStops.get(voyage.route[index]), to = voyageStops.get(id);
    if (from?.zoneId !== zone.id || to?.zoneId !== zone.id) return "";
    const [x1,y1] = mapPosition(from), [x2,y2] = mapPosition(to);
    const dx = x2 - x1, dy = (y2 - y1) / 1.55;
    return `<i style="left:${x1}%;top:${y1}%;width:${Math.hypot(dx,dy)}%;rotate:${Math.atan2(dy,dx)}rad"></i>`;
  }).join("");
  return `<div class="voyage-chart-frame">
    <div class="chart-toolbar"><strong>${escape(zone.title)}</strong><div class="segments" aria-label="Map zoom">
      <button data-map-zoom="out" ${voyage.zoom === 1 ? "disabled" : ""} aria-label="Zoom out">−</button>
      <button data-map-zoom="reset" aria-label="Reset map zoom">${Math.round(voyage.zoom * 100)}%</button>
      <button data-map-zoom="in" ${voyage.zoom >= 2.2 ? "disabled" : ""} aria-label="Zoom in">+</button>
    </div></div>
    <div class="chart-viewport" tabindex="0" aria-label="Scrollable voyage chart">
    <div class="voyage-chart illustrated-chart ${escape(zone.id)}" style="--map-width:${voyage.zoom * 100}%" aria-label="${escape(zone.title)} islet map">
      ${pngMarkup(zone.id === "taffeh-t31" ? "planetoid.tafa" : "planetoid.hexia")}
      <span class="chart-orbit" aria-hidden="true"></span>
      <div class="route-lines" aria-hidden="true">${segments}</div>
      ${zone.islets.map((islet) => {
        const [x,y] = mapPosition(islet);
        const style = `--x:${x}%;--y:${y}%`;
        const route = voyage.route.indexOf(islet.entry) + 1;
        const category = { Fish: "fish", Bugs: "bug", Shore: "critter" }[isletGlyph(islet.kind)];
        const specimen = category && islet.creatures?.find((id) => byId.get(id)?.category === category);
        const art = pngMarkup(specimen || islet.specialties?.[0] || islet.creatures?.[0]);
        return hits.includes(islet) ? `<button class="voyage-pin" style="${style}" data-voyage-islet="${escape(islet.entry)}" title="${escape(islet.islet)}"
          aria-label="${escape(islet.islet)}" aria-pressed="${islet === selected}">
          ${art || `<span aria-hidden="true">${isletGlyph(islet.kind)}</span>`}
          ${route ? `<span class="pin-order" aria-hidden="true">${route}</span>` : ""}
          ${voyage.zoom > 1 || islet === selected ? `<span class="pin-name" aria-hidden="true">${escape(islet.islet)}</span>` : ""}</button>`
          : `<span class="voyage-faded" style="${style}" aria-hidden="true">·</span>`;
      }).join("")}
    </div></div></div>`;
}

function voyageRoutePanel() {
  const route = voyage.route.map((id) => voyageStops.get(id)).filter(Boolean);
  return `<section class="panel voyage-route"><div class="panel-title"><div><h2>Voyage plan</h2>
      <p>${route.length ? `${route.length} planned ${route.length === 1 ? "landing" : "landings"} · ${route.length} estimated Star ${route.length === 1 ? "Anchor" : "Anchors"}` : "Add an islet to plan your next landings."}</p></div></div>
    ${route.length ? `<ol>${route.map((islet) => `<li><button class="text-btn" data-atlas-entry="${escape(islet.entry)}">${escape(islet.islet)}</button>
      <small>${escape(islet.zone || islet.zoneTitle)}</small><button class="route-remove" data-route-stop="${escape(islet.entry)}" aria-label="Remove ${escape(islet.islet)}">Remove</button></li>`).join("")}</ol>` : ""}</section>`;
}

function updateAtlasBody(center = false) {
  const viewport = $(".chart-viewport");
  const oldX = viewport?.scrollLeft || 0, oldY = viewport?.scrollTop || 0;
  $("#atlas-content").innerHTML = atlasContent();
  const next = $(".chart-viewport");
  if (next) {
    next.scrollLeft = oldX;
    next.scrollTop = oldY;
    if (center && voyage.zoom > 1) $(".voyage-pin[aria-pressed=true]")?.scrollIntoView({ block:"nearest",inline:"center" });
  }
}

function openAtlasEntry(id) {
  const stop = voyageStops.get(id);
  if (!stop) return;
  if ($("#entry-dialog").open) $("#entry-dialog").close();
  voyage.zone = stop.zoneId;
  voyage.selected = id;
  voyage.query = "";
  voyage.type = "";
  voyage.zoom = 1;
  navigate("atlas");
}

function findInAtlas(id) {
  const zones = referenceData.zones.filter((zone) => zone.islets.some((islet) =>
    [islet.creatures,islet.specialties,islet.neighbor].some((refs) => refs?.includes(id))));
  if (!zones.length) return;
  if ($("#entry-dialog").open) $("#entry-dialog").close();
  voyage.zone = zones[0].id;
  voyage.selected = "";
  voyage.type = "";
  voyage.zoom = 1;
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
  const sections = [["creatures","Creatures"],["specialties","Specialties"],["neighbor","Encounter"]];
  let listing = "";
  for (const [key,label] of sections) {
    if (!islet[key]?.length) continue;
    listing += `<h3>${label}</h3><div class="garden-gallery">${islet[key].map((id) => gardenItem(id)).join("")}</div>`;
  }
  return `<section class="panel atlas-detail">
    <p class="eyebrow">${escape([islet.galaxy,islet.kind].filter(Boolean).join(" · "))}</p>
    <h2>${escape(islet.islet)}</h2>
    ${islet.zone ? `<p>${escape(islet.zone)}</p>` : ""}
    ${islet.unlock ? `<p class="voyage-unlock"><b>Unlock</b> ${escape(islet.unlock)}</p>` : ""}
    ${islet.tiers ? `<div class="voyage-tiers" aria-label="Islet tier odds">${islet.tiers.split("·").map((tier) => `<span>${escape(tier.trim())}</span>`).join("")}</div>` : ""}
    <button class="button gold route-add" data-route-stop="${escape(islet.entry)}" aria-pressed="${voyage.route.includes(islet.entry)}">
      ${voyage.route.includes(islet.entry) ? "Remove from voyage" : "Add to voyage"}</button>
    ${listing || "<p class='garden-note'>No creatures, specialties, or encounters are documented for this entry.</p>"}
  </section>`;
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
  if (button.dataset.voyageZone) {
    voyage.zone = button.dataset.voyageZone;
    voyage.selected = "";
    voyage.zoom = 1;
    for (const tab of $(".atlas-controls").querySelectorAll("[data-voyage-zone]")) {
      tab.setAttribute("aria-pressed", String(tab.dataset.voyageZone === voyage.zone));
    }
    $("#atlas-content").innerHTML = atlasContent();
    [...$(".atlas-controls").querySelectorAll("[data-voyage-zone]")].find((tab) => tab.dataset.voyageZone === voyage.zone)?.focus();
    reveal(document.querySelectorAll(".voyage-chart,.atlas-detail"), { distance: 7 });
  }
  if (button.dataset.voyageIslet) {
    voyage.selected = button.dataset.voyageIslet;
    const type = button.classList.contains("voyage-pin") ? ".voyage-pin" : ".atlas-list .line";
    updateAtlasBody();
    [...document.querySelectorAll(type)].find((tab) => tab.dataset.voyageIslet === voyage.selected)?.focus({ preventScroll:true });
    reveal(document.querySelectorAll(".atlas-detail"),{ distance:7 });
  }
  if (button.dataset.mapZoom) {
    const zoom = button.dataset.mapZoom;
    voyage.zoom = zoom === "reset" ? 1 : Math.max(1, Math.min(2.2, Math.round((voyage.zoom + (zoom === "in" ? .4 : -.4)) * 10) / 10));
    updateAtlasBody(true);
    const same = document.querySelector(`[data-map-zoom="${zoom}"]:not(:disabled)`);
    (same || $("[data-map-zoom=reset]"))?.focus({preventScroll:true});
  }
  if (button.dataset.routeStop) {
    const id = button.dataset.routeStop;
    voyage.route = voyage.route.filter((stop) => voyageStops.has(stop));
    const added = !voyage.route.includes(id);
    voyage.route = added ? [...voyage.route,id] : voyage.route.filter((stop) => stop !== id);
    try { localStorage.setItem("starsea-voyage-route", JSON.stringify(voyage.route)); }
    catch { notify("This browser could not save the plan."); }
    updateAtlasBody();
    $(".route-add")?.focus({preventScroll:true});
    notify(added ? "Islet added to voyage" : "Islet removed from voyage");
  }

}

function handleFieldInput(input) {
  if (input.id === "atlas-search") {
    voyage.query = input.value;
    clearTimeout(fieldTimer);
    fieldTimer = setTimeout(() => {
      const content = $("#atlas-content");
      if (content) updateAtlasBody();
    }, 140);
  }

}

function handleFieldChange(input) {
  if (input.id === "atlas-type") {
    voyage.type = input.value;
    updateAtlasBody();
  }

}
