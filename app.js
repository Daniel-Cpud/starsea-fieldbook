"use strict";

const $ = (selector) => document.querySelector(selector);
const catalog = window.FIELD_CATALOG || { entries: [] };
const entries = catalog.entries;
const byId = new Map(entries.map((entry) => [entry.id, entry]));
const groups = {
  critter: ["Creatures", "blue"], crop: ["Crops", "mint"],
  forage: ["Forage & materials", "peach"], furniture: ["Furniture", "lilac"],
  clothing: ["Clothing", "rose"], recipe: ["Recipes", "butter"],
  neighbor: ["Neighbors", "butter"], planetoid: ["Planets", "lilac"],
  item: ["Tools & items", "peach"], islet: ["Islets", "mint"],
  currency: ["Currencies", "butter"], shop: ["Shops", "rose"],
  banner: ["Starsea Calls", "lilac"], "furniture-set": ["Furniture sets", "lilac"],
  "outfit-set": ["Outfit sets", "rose"], guide: ["Guides", "blue"]
};
const tabs = [
  ["home", "Overview", "planetoid.hexia"], ["updates", "Latest Event Updates", "currency.200008"],
  ["event", "Season of Snowfall", "currency.200008"],
  ["catalog", "Omnidex", "critter.41001"],
  ["atlas", "Starsea Atlas", "planetoid.tafa"],
  ["gifts", "Neighbor gifts", "neighbor.12"], ["minicorner", "MiniCorner", "planetoid.hexia"],
  ...Object.entries(fieldBooks).map(([key,{title,icon}]) => [key,title,icon]),
  ["market", "Greenmarket prices", "currency.200002"],
  ["shops", "Glenn’s Goods Today", "neighbor.3"], ["trading", "Trading", "forage.30161"]
];
const locales = {
  eng: "English", ita: "Italiano", jpn: "日本語", spa: "Español", fra: "Français", deu: "Deutsch",
  por: "Português", chs: "简体中文", cht: "繁體中文", kor: "한국어", ind: "Indonesia",
  rus: "Русский", tha: "ไทย", tur: "Türkçe", vie: "Tiếng Việt"
};
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
const motionAllowed = () => !reduceMotion.matches && !state.motionPaused;

function reveal(elements, { duration = 365, gap = 32, distance = 12 } = {}) {
  if (!motionAllowed()) return;
  for (const [index, element] of Array.from(elements).entries()) {
    element.animate([
      { opacity: 0, transform: `translateY(${distance}px)` },
      { opacity: 1, transform: "translateY(0)" }
    ], { duration, delay: Math.min(index, 9) * gap, easing: "cubic-bezier(.16,1,.3,1)", fill: "backwards" });
  }
}

function sparkle(anchor, tint) {
  if (!anchor || !motionAllowed()) return;
  const { left, top, width, height } = anchor.getBoundingClientRect();
  const burst = document.createElement("span");
  burst.className = "sparkle-burst";
  burst.setAttribute("aria-hidden", "true");
  burst.style.left = `${left + width / 2}px`;
  burst.style.top = `${top + height / 2}px`;
  burst.style.color = tint;
  const dialog = $("#entry-dialog");
  (dialog.open ? dialog : document.body).append(burst);
  for (let index = 0; index < 7; index++) {
    const star = document.createElement("span");
    const angle = index * Math.PI * 2 / 7;
    const distance = 32 + (index % 3) * 11;
    burst.append(star);
    star.animate([
      { opacity: 0, transform: "scale(.3)" },
      { opacity: 1, offset: .24 },
      { opacity: 0, transform: `translate(${Math.cos(angle) * distance}px, ${Math.sin(angle) * distance}px) rotate(65deg) scale(.5)` }
    ], { duration: 540, easing: "cubic-bezier(.15,.55,.3,1)", fill: "both" });
  }
  setTimeout(() => burst.remove(), 550);
}

function getSaved() {
  try { return JSON.parse(localStorage.getItem("starsea-fieldbook-v1")) || {}; }
  catch { return {}; }
}
const saved = getSaved();
const state = {
  view: "home", kind: "fish", category: "", query: "", sort: "index", marketItem: "", bookPage: "",
  locale: locales[saved.locale] ? saved.locale : "eng",
  motionPaused: saved.motionPaused === true,
  basket: saved.basket || {}
};
function persist() {
  try {
    localStorage.setItem("starsea-fieldbook-v1", JSON.stringify({
      locale: state.locale, motionPaused: state.motionPaused,
      basket: state.basket
    }));
  } catch { notify("Browser storage is unavailable. Changes last for this session."); }
}

const escape = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[char]);
const fmt = (value) => new Intl.NumberFormat().format(value);
const human = (value) => String(value ?? "").replace(/([a-z])([A-Z])/g, "$1 $2")
  .replace(/[-_]/g, " ").replace(/^./, (letter) => letter.toUpperCase());
const group = (kind) => groups[kind] || [human(kind), "lilac"];
const nameOf = (entry) => entry?.name?.[state.locale] || entry?.name?.eng
  || Object.values(entry?.name || {}).find(Boolean) || human(entry?.slug);
const allNames = new Map(entries.map((entry) => [entry.id,
  [entry.slug?.replaceAll("-", " "), ...Object.values(entry.name || {}), human(entry.category),
    human(entry.subCategory), human(entry.creatureClass), human(entry.habitat), group(entry.kind)[0],
    ...(entry.spawn || []).flatMap((spawn) => (spawn.biomes || []).map((ref) => byId.get(ref.id)?.name?.eng)),
    ...(entry.locations || []).map((ref) => byId.get(ref.id)?.name?.eng)].join(" ").toLowerCase()
]));
const monthName = (month) => new Intl.DateTimeFormat("en", { month: "long" }).format(new Date(2026, month));

const rarityTiers = ["Common", "Uncommon", "Rare", "Stellar", "Miracle"];
const rarityByEntry = new Map(Object.entries(window.FIELD_RARITY || {}).flatMap(([tier,ids]) =>
  ids.map((id) => [id,tier])));
const flowerRarities = new Map(gardenData.variants.map(({id,tier}) => [id,tier]));
const cropRarities = {
  Stunted:"Common", Regular:"Uncommon", Plump:"Rare", Strange:"Rare",
  Dreamcrown:"Stellar", "Radiant Crown":"Stellar"
};

function itemRarity(entry, marketId) {
  if (!entry) return marketId ? rarityByEntry.get(`clothing.${marketId}`) : undefined;
  return dexFact(entry,"Quality") || rarityByEntry.get(entry.id) || flowerRarities.get(entry.id)
    || cropRarities[dexFact(entry,"Grade")] || rarityTiers[entry.cookingGrade || entry.rarity];
}

function rarityArt(entry, marketId) {
  const tier = itemRarity(entry,marketId);
  return rarityTiers.includes(tier)
    ? `data-item-rarity="${tier.toLowerCase()}" title="${tier}"` : 'data-item-rarity="unrecorded"';
}

function rarityLegend() {
  return `<ul class="rarity-legend" aria-label="Rarity colors">${rarityTiers.map((tier) =>
    `<li><span data-item-rarity="${tier.toLowerCase()}" aria-hidden="true"></span>${tier}</li>`).join("")}</ul>`;
}

function gamePng(entry) {
  if (entry.kind === "neighbor") {
    if (entry.icon === "/art/kookoo.svg") return "https://miracleparade.com/art/kookoo.svg";
    return /^https:\/\/cdn\.miracleparade\.com\/icons\/[^/]+\.webp$/.test(entry.icon) ? entry.icon : "";
  }
  const relative = entry.pieces?.find((item) => byId.get(item.id)?.icon) || entry.keeper || entry.featured?.[0];
  const icon = entry.icon || byId.get(relative?.id)?.icon;
  if (typeof icon !== "string") return "";
  const thumbnail = window.FIELD_ART?.[icon];
  if (thumbnail) return thumbnail;
  if (/^https:\/\/cdn\.miracleparade\.com\/icons\/[^/]+\.webp$/.test(icon)) {
    return icon.replace("/icons/", "/icons/full/").replace(/\.webp$/, ".png");
  }
  return /^https:\/\/cdn\.miracleparade\.com\/icons\/[^?#]+\.png$/.test(icon) ? icon : "";
}

function pngMarkup(id) {
  const entry = byId.get(id);
  const png = entry && gamePng(entry);
  return png ? `<img src="${escape(png)}" alt="" decoding="async" referrerpolicy="no-referrer">` : "";
}

function imageFor(entry, eager = false, fallbackLabel = "Artwork unavailable") {
  const png = gamePng(entry);
  const initials = nameOf(entry)?.split(/\s+/).slice(0,2).map((part) => part[0]).join("").toUpperCase();
  const fallback = entry.kind === "neighbor"
    ? `<span class="art-fallback neighbor-monogram" aria-hidden="true">${escape(initials || "?")}</span>`
    : `<span class="art-fallback" aria-hidden="true">${escape(fallbackLabel)}</span>`;
  if (!png) return fallback;
  return `${fallback}<img src="${escape(png)}" alt="" ${eager ? "" : 'loading="lazy"'} decoding="async" referrerpolicy="no-referrer">`;
}

function card(entry, eager = false) {
  const [label, tint] = group(entry.kind);
  const category = entry.kind === "critter" ? dexHabitat(entry) : entry.subCategory || entry.category || label;
  const offer = shopSources.get(entry.id)?.find((item) => Number.isFinite(item.price));
  const buy = entry.buyPrice ?? entry.shopPrice ?? offer?.price;
  const currency = Number.isFinite(entry.buyPrice ?? entry.shopPrice) ? "Dough" : offer?.currency || "Dough";
  const dish = dishById.get(entry.id);
  return `<article class="card">
    <button class="card-open" data-open="${escape(entry.id)}">
      <span class="card-art ${tint}" ${rarityArt(entry)}>${imageFor(entry, eager)}</span>
      <span class="card-text"><span class="card-kind">${escape(human(category))}</span>
      <strong>${escape(nameOf(entry))}</strong>
      ${Number.isFinite(entry.sellPrice) ? `<span class="card-meta"><small>Sell</small>${priceMarkup(fmt(entry.sellPrice))}</span>` : ""}
      ${dish && !Number.isFinite(entry.sellPrice) ? `<span class="card-meta"><small>Base price</small>${priceMarkup(fmt(dish.price))}</span>` : ""}
      ${Number.isFinite(buy) ? `<span class="card-meta"><small>Buy</small>${buy === 0 ? '<span>Free</span>' : priceMarkup(fmt(buy),currency)}</span>` : ""}
      ${entry.kind === "critter" ? `<small class="dex-card-region">${escape(dexFact(entry,"Distribution"))}</small>` : ""}</span>
    </button>
    ${marketShortcut(entry)}
  </article>`;
}

function navigate(view, { kind = "fish", query = "", scroll = true, marketItem = "", atlasItem = "", bookPage = "", animateBook = true, replaceBook = false } = {}) {
  const changedView = state.view !== view;
  const previousPage = state.bookPage;
  if (state.view === "minicorner" && changedView) stopMiniCorner();
  state.view = view;
  const book = fieldBooks[view];
  state.bookPage = book ? resolveBookPage(view,bookPage) : "";
  if ((changedView || previousPage !== state.bookPage) && $("#reader-dialog").open) $("#reader-dialog").close();
  state.kind = kind;
  const validMarketItem = view === "market" ? marketCrops.includes(marketItem)
    : byId.has(marketItem) || /^\d{1,9}$/.test(marketItem);
  state.marketItem = marketBoards[view] && validMarketItem ? marketItem : "";
  state.query = query;
  state.category = "";
  state.sort = "index";
  if (view === "catalog") resetCatchFilters();
  if (view === "atlas") voyage.selected = voyageStops.has(atlasItem) ? atlasItem : "";
  const hash = viewHash(view, view === "atlas" ? voyage.selected : book && state.bookPage !== "index" ? state.bookPage : state.marketItem);
  if (location.hash !== hash && !(view === "catalog" && location.hash === "#catalog")) {
    if (replaceBook) history.replaceState({view},"",hash);
    else history.pushState({view},"",hash);
  }
  const turningPage = !changedView && book && previousPage !== state.bookPage;
  const previousSpread = turningPage && animateBook && motionAllowed() ? $(".reader-spread") : null;
  render(changedView);
  const [chapter,spread] = state.bookPage.split("~");
  const [oldChapter,oldSpread] = previousPage.split("~");
  if (previousSpread) {
    const sequence = ["index",...book.chapters.map(([key]) => key),...Object.keys(book.tools || {})];
    const reverse = chapter === oldChapter ? (Number(spread) || 1) < (Number(oldSpread) || 1)
      : sequence.indexOf(chapter) < sequence.indexOf(oldChapter);
    animateBookTurn(previousSpread,reverse);
  }
  if (scroll) {
    window.scrollTo(0, 0);
    const match = $("#reader-match");
    if (match) match.scrollIntoView({block:"nearest"});
    (match || $(turningPage ? "#book-page-title" : "#main")).focus({ preventScroll: true });
  }
}
function renderNav() {
  const nav = $("#nav");
  if (!nav.children.length) {
    nav.innerHTML = `<p>EXPLORE</p>` + tabs.filter(([key]) => !fieldBooks[key] && !marketBoards[key]).map(navLink).join("")
      + `<p>BOOKS</p>` + tabs.filter(([key]) => fieldBooks[key]).map(navLink).join("")
      + `<p>MARKET BOARDS</p>` + tabs.filter(([key]) => marketBoards[key]).map(navLink).join("");
  }
  for (const link of nav.querySelectorAll("a")) {
    if (link.dataset.view === state.view) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  $("#view-title").textContent = tabs.find(([key]) => key === state.view)[1];
}
function viewHash(view, item = "") {
  const key = view === "catalog" ? "omnidex" : view;
  return `#${key}${item ? "/" + encodeURIComponent(item) : ""}`;
}
function navLink([key, label, icon]) {
  return `<a href="${viewHash(key)}" data-view="${key}" ${key === state.view ? 'aria-current="page"' : ""}><span class="nav-art" aria-hidden="true">${pngMarkup(icon)}</span><span>${label}${key === "updates" ? '<small class="nav-update-date"><time datetime="2026-12-16">Dec 16</time> · Starry Surprise Day</small>' : ""}</span></a>`;
}
function heading(eyebrow, title, copy, action = "") {
  return `<div class="section-head"><div><p class="eyebrow">${eyebrow}</p><h1>${title}</h1><p>${copy}</p></div>${action}</div>`;
}
function home() {
  return `<section class="hero">
    <div class="hero-landscape" aria-hidden="true"></div>
    <div class="stardust" aria-hidden="true">${[
      [49, 18], [63, 12], [89, 39], [52, 73], [94, 72], [75, 87], [42, 43], [84, 15], [60, 90]
    ].map(([x, y], index) => `<i style="--x:${x}%;--y:${y}%;--phase:${index * -.59}s;--size:${index % 3 + .5}"></i>`).join("")}</div>
    <div class="hero-copy"><p class="hero-kicker">THE PLANET TENDER’S COMPANION</p>
    <h1>Starsea<br><em>Fieldbook</em></h1>
    <p>A little guide to a very big Starsea. Discover, collect, and make yourself at home.</p>
    <button class="button gold" data-view="catalog">Open the Omnidex</button></div>
  </section>
  <div class="quick-grid">
    ${quick("atlas", "planetoid.tafa", "Starsea Atlas", "Find islets, creatures, and materials", "lilac")}
    ${quick("garden", "forage.50195", "Flower Breeding", "Plan crosses and find flower varieties", "rose")}
    ${quick("crops", "crop.30220", "Crop Breeding", "Compare planting layouts and harvest grades", "mint")}
    ${quick("gifts", "neighbor.12", "Neighbor gifts", "Look up birthdays and favorite gifts", "butter")}
  </div>
  ${homeMarketCarousel()}`;
}
function quick(view, icon, title, subtitle, tint) {
  return `<button data-view="${view}" class="quick"><span class="quick-icon ${tint}" aria-hidden="true">${pngMarkup(icon)}</span>
    <span><strong>${title}</strong><small>${subtitle}</small></span></button>`;
}

function catalogView() {
  const scope = dexScope();
  const isCreature = creatureShelves.has(state.kind);
  const familyCounts = new Map();
  for (const entry of entries) familyCounts.set(dexShelf(entry), (familyCounts.get(dexShelf(entry)) || 0) + 1);
  const categoryOptions = [...new Set(scope.map((entry) => entry.subCategory || entry.category).filter(Boolean))]
    .sort((a, b) => human(a).localeCompare(human(b)));
  return `${heading("EXPLORER’S REFERENCE", "Omnidex", "Choose a category to see its items and documented prices.")}
    <section class="dex-shelves" aria-label="Omnidex shelves">
      ${shelves.filter(([key]) => familyCounts.has(key)).map(([key,label,art]) =>
        `<button data-kind="${key}" aria-pressed="${state.kind === key}"><span class="shelf-art" aria-hidden="true">${pngMarkup(art)}</span>
        <span><strong>${label}</strong><small>${fmt(familyCounts.get(key))}</small></span></button>`).join("")}
    </section>
    <div class="filters dex-filters">
      <div class="filters-row">
        <label class="inline-search"><span class="search-icon" aria-hidden="true"></span><span class="sr-only">Filter entries</span>
        <input type="search" id="catalog-query" placeholder="Search this shelf…" value="${escape(state.query)}"></label>
        ${!isCreature && categoryOptions.length && state.kind ? `<label class="select"><span class="sr-only">Subcategory</span><select id="category">
        <option value="">All types</option>${gardenOptions(categoryOptions.map((option) => [option,human(option)]),state.category)}</select></label>` : ""}
        <label class="select"><span class="sr-only">Sort entries</span><select id="sort">
          ${gardenOptions([["index","Omnidex order"],["name","Name A–Z"],["price","Sell price"],...(isCreature ? [["rarity","Rarity"]] : [])],state.sort)}
        </select></label>
        ${isCreature ? `<div class="segments" aria-label="Display mode">
          <button data-dex-layout="cards" aria-pressed="${dexLayout === "cards"}">Cards</button>
          <button data-dex-layout="table" aria-pressed="${dexLayout === "table"}">Table</button>
        </div>` : ""}
      </div>
      ${isCreature ? dexCatchControls(scope) : ""}
    </div>
    ${rarityLegend()}
    <div id="results"></div>`;
}
function renderResults(animate = false) {
  const terms = state.query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const filtered = dexScope().filter((entry) => dexMatches(entry)
    && (!state.category || (entry.subCategory || entry.category) === state.category)
    && terms.every((term) => allNames.get(entry.id).includes(term)));
  if (state.sort === "name") filtered.sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
  if (state.sort === "price") filtered.sort((a, b) => (b.sellPrice ?? -1) - (a.sellPrice ?? -1));
  if (state.sort === "rarity") filtered.sort((a, b) => (b.rarity ?? -1) - (a.rarity ?? -1));
  const shelfLabel = shelves.find(([key]) => key === state.kind)?.[1] || "Entries";
  $("#results").innerHTML = filtered.length ? `<div class="result-meta" role="status">${fmt(filtered.length)} entries · ${shelfLabel}</div>
    ${dexCards(filtered)}`
    : `<div class="empty"><h2>No matches in ${shelfLabel}</h2><p>Try a different search or category.</p></div>`;
  if (animate) reveal([...$("#results").querySelectorAll(".card, .empty")].slice(0,12), { duration: 305, gap: 23, distance: 9 });
}

function neighborGiftsView() {
  const neighbors = entries.filter((entry) => entry.kind === "neighbor")
    .sort((a,b) => nameOf(a).localeCompare(nameOf(b)));
  return `${heading("NEIGHBORS", "Neighbor gifts", "Open a neighbor’s card to see their gifts and details.")}
    <div class="cards neighbor-cards">${neighbors.map((entry) => `<article class="card">
      <button class="card-open" data-open="${escape(entry.id)}">
        <span class="card-art neighbor-art butter" ${rarityArt(entry)}>${imageFor(entry)}</span>
        <span class="card-text"><strong>${escape(nameOf(entry))}</strong>
        <small class="card-meta">${entry.birthday
          ? `Birthday · ${monthName(entry.birthday.month - 1)} ${entry.birthday.day}`
          : "Birthday unrecorded"}</small></span>
      </button></article>`).join("")}</div>
    <p class="garden-source">Character portraits from <a href="https://miracleparade.com/neighbors" target="_blank" rel="noopener noreferrer">Miracle Parade</a></p>`;
}

function refHtml(ref) {
  const entry = byId.get(ref?.id);
  if (!entry) return escape(ref?.name?.eng || ref?.name || human(ref?.key || ref?.id || ""));
  return `<button class="text-btn" data-open="${escape(entry.id)}">${escape(nameOf(entry))}</button>`;
}
function materialHtml(material) {
  return refHtml(material.item || material.group || material)
    || escape(human(material.ingredient || material.type || "Ingredient"));
}
function valueHtml(value) {
  if (Array.isArray(value)) return value.map(valueHtml).filter(Boolean).join(" · ");
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") return fmt(value);
  if (typeof value === "string") return escape(human(value));
  if (value?.id || value?.key) return refHtml(value);
  if (value?.w && value?.h) return `${value.w} × ${value.h}`;
  if (value?.month && value?.day) return `${monthName(value.month - 1)} ${value.day}`;
  if (value && typeof value === "object") {
    return Object.entries(value).map(([key, val]) => {
      const content = valueHtml(val);
      return content ? `${escape(human(key))} ${content}` : "";
    }).filter(Boolean).join(" · ");
  }
  return "";
}

let activeEntry = null;
let entryOpener = null;
function showEntry(id) {
  const entry = byId.get(id);
  if (!entry) return;
  const dialog = $("#entry-dialog");
  if (!dialog.open) entryOpener = document.activeElement;
  activeEntry = id;
  const [label, tint] = group(entry.kind);
  const dish = dishById.get(entry.id);
  const ignored = new Set(["id", "slug", "kind", "catalogNo", "name", "description", "icon", "notes", "extra", "materials", "lovedGifts", "likedGifts", "dislikedGifts"]);
  const fields = Object.entries(entry).filter(([key]) => !ignored.has(key)).map(([key, value]) => {
    const rendered = valueHtml(value);
    return rendered ? `<div><dt>${escape(human(key))}</dt><dd>${rendered}</dd></div>` : "";
  }).join("");
  const extras = Array.isArray(entry.extra) ? entry.extra.filter((extra) => extra.label && extra.value && !(dish && ["Ingredients", "Cooked in"].includes(extra.label)))
    .map((extra) => `<div><dt>${escape(extra.label)}</dt><dd>${valueHtml(extra.value)}</dd></div>`).join("") : "";
  $("#entry-content").innerHTML = `<div class="entry-banner ${tint}${entry.kind === "neighbor" ? " neighbor-entry-art" : ""}" ${rarityArt(entry)}>${imageFor(entry, true)}</div>
    <div class="entry-body"><p class="eyebrow">${escape(label)}${entry.catalogNo ? ` · #${escape(entry.catalogNo)}` : ""}${itemRarity(entry) ? ` · ${escape(itemRarity(entry))}` : ""}</p>
    <h2 id="entry-title">${escape(nameOf(entry))}</h2>${typeof entry.description === "string" ? `<p class="description">${escape(entry.description)}</p>` : ""}
    ${entry.materials?.length ? `<section class="recipe"><h3>Recipe materials</h3>
      <ul>${entry.materials.map((material) => `<li>${materialHtml(material)} <strong>× ${escape(material.qty ?? 1)}</strong></li>`).join("")}</ul>
      <form id="add-recipe"><input type="hidden" name="entry" value="${escape(id)}"><label>Batches <input type="number" name="batches" min="1" max="999" value="1" required></label>
      <button class="button primary">Add to crafting list</button></form></section>` : ""}
    ${entry.kind === "neighbor" ? neighborGiftDetails(entry) : ""}
    ${dish ? kitchenDishDetails(dish) : ""}
    ${marketShortcut(entry)}
    ${entryReferences(entry)}
    ${fields || extras ? `<dl class="facts">${fields}${extras}</dl>` : ""}
    ${typeof entry.notes === "string" ? `<div class="entry-notes">${entry.notes.split(/\n\s*\n/).map((part) => `<p>${escape(part)}</p>`).join("")}</div>` : ""}
    </div>`;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
function render(animate = false) {
  clearTimeout(searchTimer);
  renderNav();
  $("#global-query").value = state.view === "catalog" ? state.query : bookIndexQueries.get(state.view) || "";
  const main = $("#main");
  main.dataset.view = state.view;
  if (state.view === "home") {
    main.innerHTML = home();
    loadMarketSlide();
  }
  if (state.view === "event" && typeof window.eventView === "function") main.innerHTML = window.eventView();
  if (state.view === "updates") main.innerHTML = window.eventUpdatesView();
  if (state.view === "catalog") {
    main.innerHTML = catalogView();
    renderResults(animate);
    hydrateMarketBadges();
  }
  if (state.view === "gifts") main.innerHTML = neighborGiftsView();
  if (state.view === "minicorner") {
    main.innerHTML = miniCornerView();
    loadMiniCorner();
  }
  if (fieldBooks[state.view]) main.innerHTML = bookView(state.view,state.bookPage);
  if (state.view === "atlas") main.innerHTML = atlasView();
  if (marketBoards[state.view]) {
    main.innerHTML = marketBoardView(state.view);
    loadNativeMarket();
  }
  if (animate) {
    reveal(main.querySelectorAll(
      ":scope > .section-head, :scope > .filters, :scope > .segments, .hero-copy > *, .quick, .live-carousel > .section-head, .neighbor-cards .card, :scope > .two-col > .panel, .atlas-detail, .atlas-card-list li:nth-child(-n+6), .garden-section:first-child .garden-combo:nth-child(-n+6), .event-hero, .event-facts, .event-section, .event-neighbor-card"
    ));
  }
}
let toastTimer;
let searchTimer;
function notify(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("shown");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("shown"), 2600);
}

function updateMotion() {
  const toggle = $("#motion-toggle");
  const label = state.motionPaused ? "Resume animations" : "Pause animations";
  toggle.hidden = reduceMotion.matches;
  toggle.setAttribute("aria-label", label);
  toggle.setAttribute("aria-pressed", String(state.motionPaused));
  toggle.title = label;
  toggle.firstElementChild.textContent = state.motionPaused ? "Play" : "Pause";
  document.documentElement.classList.toggle("motion-paused", !motionAllowed());
  if (!motionAllowed()) {
    for (const animation of document.getAnimations()) {
      if (animation.playState !== "finished") animation.cancel();
    }
  }
}
$("#motion-toggle").addEventListener("click", () => {
  state.motionPaused = !state.motionPaused;
  updateMotion();
  persist();
});
reduceMotion.addEventListener("change", updateMotion);
updateMotion();

document.addEventListener("toggle", (event) => {
  if (event.target.matches(".crafting-list") && event.target.isConnected) state.craftOpen = event.target.open;
}, true);

document.addEventListener("click", (event) => {
  const button = event.target.closest("button, a[data-view]");
  if (!button) return;
  const data = button.dataset;
  if (data.view) {
    event.preventDefault();
    if (data.marketItem && $("#entry-dialog").open) $("#entry-dialog").close();
    navigate(data.view, { marketItem: data.marketItem, bookPage: data.bookPage });
  }
  if ("kind" in data) {
    state.kind = data.kind;
    state.category = "";
    resetCatchFilters();
    if (state.sort === "rarity" && !creatureShelves.has(state.kind)) state.sort = "index";
    render(true);
    [...document.querySelectorAll("[data-kind]")].find((item) => item.dataset.kind === state.kind)?.focus();
  }
  if (data.dexLayout) {
    dexLayout = data.dexLayout;
    for (const control of document.querySelectorAll("[data-dex-layout]")) {
      control.setAttribute("aria-pressed", String(control.dataset.dexLayout === dexLayout));
    }
    renderResults();
  }
  if (data.atlasEntry) openAtlasEntry(data.atlasEntry);
  if (data.atlasFind) findInAtlas(data.atlasFind);
  if (data.open) showEntry(data.open);
  if (data.kitchenRecipe) openKitchenRecipe(data.kitchenRecipe);
  if (state.view === "kitchen") handleKitchenClick(button);
  if (state.view === "garden" || state.view === "crops") handleGardenButton(button);
  if (state.view === "minicorner") handleMiniCornerClick(button);
  if (state.view === "atlas") handleFieldClick(button);
  if ("marketSlide" in data && state.view === "home") moveMarketSlide(Number(data.marketSlide));
  if (data.copyMarket) copyMarketItem(data.copyMarket, data.copyKind);
  if (marketBoards[state.view]) handleNativeMarketClick(button);
  if (data.craftAdd) {
    addCraftRecipe(data.craftAdd, 1);
    sparkle(button, "#bd8550");
  }
  if (data.removeRecipe) {
    delete state.basket[data.removeRecipe];
    persist();
    updateCraftingList();
    $(".crafting-list summary")?.focus();
    notify("Recipe removed");
  }
  if (button.matches("#entry-dialog > .close")) $("#entry-dialog").close();
});
$("#entry-dialog").addEventListener("click", (event) => {
  if (event.target === $("#entry-dialog")) $("#entry-dialog").close();
});
$("#entry-dialog").addEventListener("close", () => {
  if (entryOpener?.isConnected) entryOpener.focus();
  else [...document.querySelectorAll("[data-open]")].find((button) => button.dataset.open === activeEntry)?.focus();
  activeEntry = null;
});
document.addEventListener("error", (event) => {
  const image = event.target;
  if (!(image instanceof HTMLImageElement)) return;
  if (image.dataset.marketArtBackup) {
    const backup = image.dataset.marketArtBackup;
    delete image.dataset.marketArtBackup;
    image.src = backup;
  } else image.hidden = true;
}, true);
document.addEventListener("submit", (event) => {
  if (event.target.id === "global-search") {
    event.preventDefault();
    const query = $("#global-query").value.trim();
    const matching = query ? entries.filter((entry) => matchesWords(allNames.get(entry.id), query)) : [];
    const dexMatches = matching.filter((entry) => dexShelf(entry));
    if (fieldBooks[state.view]) {
      bookIndexQueries.set(state.view,query);
      navigate(state.view);
      return;
    }
    if (!dexMatches.length && matching.some((entry) => entry.materials?.length)) {
      bookIndexQueries.set("craft",query);
      navigate("craft");
      return;
    }
    if (!dexMatches.length && query
        && kitchenDishes.some((dish) => matchesWords(dishName(dish) + " " + dish.name, query))) {
      bookIndexQueries.set("kitchen",query);
      navigate("kitchen");
      return;
    }
    const currentShelf = state.view === "catalog" ? state.kind : "fish";
    const kind = dexMatches.some((entry) => dexShelf(entry) === currentShelf)
      ? currentShelf : dexMatches.length ? dexShelf(dexMatches[0]) : currentShelf;
    navigate("catalog", { kind, query });
  }
  if (event.target.id === "add-recipe") {
    event.preventDefault();
    const { entry, batches } = Object.fromEntries(new FormData(event.target));
    addCraftRecipe(entry, Number(batches));
    sparkle(event.submitter, "#bd8550");
  }
});
document.addEventListener("input", (event) => {
  handleFieldInput(event.target);
  if (marketBoards[state.view]) handleNativeMarketInput(event.target);
  if (state.view === "garden" || state.view === "crops") handleGardenInput(event.target);
  if (event.target.id === "book-index-query") {
    if (!event.isComposing) searchBookIndex(event.target);
  }
  if (state.view === "craft") handleCraftInput(event.target);
  if (state.view === "kitchen") handleKitchenInput(event.target);
  if (event.target.id === "catalog-query") {
    state.query = event.target.value;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => renderResults(true), 140);
  }

});
document.addEventListener("change", (event) => {
  const input = event.target;
  if (input.id === "mini-server" && state.view === "minicorner") {
    miniCornerState.server = input.value;
    loadMiniCorner();
  }
  if (marketBoards[state.view]) handleNativeMarketChange(input);
  if (state.view === "craft") handleCraftChange(input);
  if (state.view === "catalog") dexFilterChanged(input);
  if (input.id === "locale") {
    state.locale = input.value;
    persist();
    render();
  }
  if (input.id === "sort" || input.id === "category") {
    state[input.id] = input.value;
    renderResults(true);
  }

});
document.addEventListener("keydown", (event) => {
  if (event.key === "/" && !event.target.matches("input,textarea,select") && !document.querySelector("dialog[open]")) {
    event.preventDefault();
    $("#global-query").focus();
  }
});
function syncRoute() {
  let [hash, item = ""] = location.hash.slice(1).split("/");
  if (hash === "planner") {
    hash = "gifts";
    history.replaceState(null, "", "#gifts");
  }
  const route = hash === "omnidex" ? "catalog" : hash;
  if (tabs.some(([key]) => key === route)) navigate(route, { scroll: false, marketItem: item, atlasItem: item, bookPage: item });
  else if (!route && state.view !== "home") navigate("home", { scroll: false });
}
window.addEventListener("popstate", syncRoute);
$("#locale").innerHTML = Object.entries(locales).map(([key, label]) => `<option value="${key}">${escape(label)}</option>`).join("");
$("#locale").value = state.locale;
$("#snapshot").textContent = catalog.updated ? `Catalog snapshot · ${new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(new Date(catalog.updated))}` : "Catalog unavailable";
syncRoute();
render(true);
