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
const counts = new Map();
for (const entry of entries) counts.set(entry.kind, (counts.get(entry.kind) || 0) + 1);
const tabs = [
  ["home", "Overview", "planetoid.hexia"], ["catalog", "Omnidex", "critter.41001"],
  ["garden", "Garden lab", "crop.30220"], ["atlas", "Starsea atlas", "planetoid.tafa"],
  ["planner", "Daily planner", "recipe.111101"], ["market", "Greenmarket", "forage.30161"],
  ["shops", "Daily shops", "neighbor.3"]
];
const locales = {
  eng: "English", ita: "Italiano", jpn: "日本語", spa: "Español", fra: "Français", deu: "Deutsch",
  por: "Português", chs: "简体中文", cht: "繁體中文", kor: "한국어", ind: "Indonesia",
  rus: "Русский", tha: "ไทย", tur: "Türkçe", vie: "Tiếng Việt"
};
const tasks = [
  ["market", "Check Greenmarket prices", "Compare prices before selling crops."],
  ["harvest", "Harvest and water crops", "Get your garden ready for the next harvest."],
  ["orders", "Fill StarDash orders", "Check which orders you can fill from storage."],
  ["shop", "Visit Glenn’s Goods", "Browse today's stock."],
  ["gifts", "Visit your neighbors", "Check birthdays and bring a favorite gift."],
  ["explore", "Explore the Starsea", "Look for creatures and materials you still need."]
];
const marketUrl = "https://act.hoyoverse.com/planet/event/e20261204market-r3pqf8/index.html?game_biz=hyg_global&hyl_presentation_style=fullscreen&hyl_auth_required=true&hyl_hide_status_bar=true&mode=fullscreen&win_mode=fullscreen";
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
  view: "home", kind: "", category: "", query: "", sort: "index", page: 1,
  locale: locales[saved.locale] ? saved.locale : "eng", month: new Date().getMonth(),
  motionPaused: saved.motionPaused === true,
  daily: saved.daily || {}, basket: saved.basket || {}, market: saved.market || {}
};
function persist() {
  try {
    localStorage.setItem("starsea-fieldbook-v1", JSON.stringify({
      locale: state.locale, motionPaused: state.motionPaused,
      daily: state.daily, basket: state.basket, market: state.market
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

function gamePng(entry) {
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
  const fallback = `<span class="art-fallback" aria-hidden="true">${escape(fallbackLabel)}</span>`;
  if (!png) return fallback;
  return `${fallback}<img src="${escape(png)}" alt="" ${eager ? "" : 'loading="lazy"'} decoding="async" referrerpolicy="no-referrer">`;
}

function card(entry, eager = false) {
  const [label, tint] = group(entry.kind);
  const category = entry.kind === "critter" ? dexHabitat(entry) : entry.subCategory || entry.category || label;
  const price = entry.sellPrice ?? entry.buyPrice;
  return `<article class="card">
    <button class="card-open" data-open="${escape(entry.id)}">
      <span class="card-art ${tint}">${imageFor(entry, eager)}</span>
      <span class="card-text"><span class="card-kind">${escape(human(category))}</span>
      <strong>${escape(nameOf(entry))}</strong>
      <span class="card-meta">${Number.isFinite(price) ? `${fmt(price)} Dough` : escape(label)}</span>
      ${entry.kind === "critter" ? `<small class="dex-card-region">${escape(dexFact(entry,"Distribution"))}</small>` : ""}</span>
    </button>
  </article>`;
}
function navigate(view, { kind = "", query = "", scroll = true } = {}) {
  const changedView = state.view !== view;
  state.view = view;
  state.kind = kind;
  state.query = query;
  state.category = "";
  state.sort = "index";
  state.page = 1;
  if (view === "catalog") resetCatchFilters();
  const hash = viewHash(view);
  if (location.hash !== hash && !(view === "catalog" && location.hash === "#catalog")) history.pushState({ view }, "", hash);
  render(changedView);
  if (scroll) {
    window.scrollTo(0, 0);
    $("#main").focus({ preventScroll: true });
  }
}
function renderNav() {
  const nav = $("#nav");
  if (!nav.children.length) {
    nav.innerHTML = `<p>EXPLORE</p>` + tabs.slice(0, 4).map(navLink).join("")
      + `<p>YOUR FIELDKIT</p>` + tabs.slice(4).map(navLink).join("");
  }
  for (const link of nav.querySelectorAll("a")) {
    if (link.dataset.view === state.view) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  $("#view-title").textContent = tabs.find(([key]) => key === state.view)[1];
}
function viewHash(view) { return view === "catalog" ? "#omnidex" : `#${view}`; }
function navLink([key, label, icon]) {
  return `<a href="${viewHash(key)}" data-view="${key}" ${key === state.view ? 'aria-current="page"' : ""}><span class="nav-art" aria-hidden="true">${pngMarkup(icon)}</span>${label}</a>`;
}
function heading(eyebrow, title, copy, action = "") {
  return `<div class="section-head"><div><p class="eyebrow">${eyebrow}</p><h1>${title}</h1><p>${copy}</p></div>${action}</div>`;
}
function home() {
  const picks = ["critter.41001", "forage.30161", "furniture.1101", "neighbor.3", "recipe.111101"]
    .map((id) => byId.get(id)).filter(Boolean);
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
    ${quick("atlas", "planetoid.tafa", "Starsea atlas", "Find islets, creatures, and materials", "lilac")}
    ${quick("garden", "crop.30220", "Garden lab", "Plan flower crosses and crop layouts", "mint")}
    ${quick("shops", "neighbor.3", "Daily shops", "Browse stock on visiting planets", "butter")}
  </div>
  <section class="featured">
    <div class="section-head"><div><p class="eyebrow">FROM THE OMNIDEX</p><h2>First discoveries</h2></div>
    <button class="button outline" data-view="catalog">View the Omnidex</button></div>
    <div class="cards featured-cards">${picks.map((entry) => card(entry, true)).join("")}</div>
  </section>`;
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
  return `${heading("EXPLORER’S REFERENCE", "Omnidex", "Look up what to catch, grow, gather, and craft across the Starsea.")}
    <section class="dex-shelves" aria-label="Omnidex shelves">
      <button data-kind="" aria-pressed="${!state.kind}"><strong>All entries</strong><small>${fmt(entries.length)}</small></button>
      <button data-kind="creatures" aria-pressed="${state.kind === "creatures"}"><strong>Catch guide</strong><small>${fmt(counts.get("critter"))} creatures</small></button>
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
  const pageSize = 24;
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  state.page = Math.min(state.page, pages);
  const start = (state.page - 1) * pageSize;
  const end = Math.min(start + pageSize, filtered.length);
  $("#results").innerHTML = filtered.length ? `<div class="result-meta" role="status">Showing ${fmt(start + 1)}–${fmt(end)} of ${fmt(filtered.length)} entries</div>
    ${dexCards(filtered.slice(start, end))}
    ${pages > 1 ? `<div class="pagination"><button class="button outline" data-page="${state.page - 1}" ${state.page === 1 ? "disabled" : ""}>Previous</button>
    <span>Page ${state.page} of ${pages}</span>
    <button class="button outline" data-page="${state.page + 1}" ${state.page === pages ? "disabled" : ""}>Next</button></div>` : ""}`
    : `<div class="empty"><h2>No discoveries found</h2>
      <p>Try a different search or category.</p>
      <button class="button outline" data-view="catalog">Browse all entries</button></div>`;
  if (animate) reveal($("#results").querySelectorAll(".card, .empty"), { duration: 305, gap: 23, distance: 9 });
}

function localDay() {
  const today = new Date();
  return [today.getFullYear(), today.getMonth() + 1, today.getDate()].join("-");
}
function planner() {
  const today = localDay();
  const checked = state.daily[today] || [];
  const birthdays = entries.filter((entry) => entry.kind === "neighbor" && entry.birthday?.month === state.month + 1)
    .sort((a, b) => a.birthday.day - b.birthday.day);
  const recipes = Object.entries(state.basket).filter(([id]) => byId.get(id)?.materials?.length);
  const ingredients = new Map();
  for (const [id, batches] of recipes) {
    for (const material of byId.get(id).materials) {
      const key = material.item?.id || material.group?.key || material.key || JSON.stringify(material.item || material.group || material);
      const old = ingredients.get(key);
      ingredients.set(key, { material, qty: (old?.qty || 0) + (material.qty || 1) * batches });
    }
  }
  return `${heading("YOUR FIELDKIT", "Daily planner", "Keep a list for today, check birthdays, and plan your next craft.")}
    <div class="two-col">
      <section class="panel"><div class="panel-title"><div><h2>Today’s checklist</h2><p>${escape(new Intl.DateTimeFormat("en", { dateStyle: "long" }).format(new Date()))} · Device date</p></div><b class="lozenge">${checked.length} / ${tasks.length}</b></div>
      <div class="tasks">${tasks.map(([key, title, text]) => `<label><input type="checkbox" data-task="${key}" ${checked.includes(key) ? "checked" : ""}><span><strong>${title}</strong><small>${text}</small></span></label>`).join("")}</div></section>
      <section class="panel"><div class="panel-title"><div><h2>Neighbor birthdays</h2><p>Open a neighbor to see their known gifts.</p></div>
        <label class="select"><span class="sr-only">Birthday month</span><select id="birth-month">${Array.from({ length: 12 }, (_, month) => `<option value="${month}" ${month === state.month ? "selected" : ""}>${monthName(month)}</option>`).join("")}</select></label></div>
        ${birthdays.length ? `<div class="birthday-list">${birthdays.map((entry) => `<button class="line" data-open="${escape(entry.id)}"><span class="mini-art butter">${imageFor(entry)}</span><strong>${escape(nameOf(entry))}</strong><span>${monthName(state.month)} ${entry.birthday.day}</span></button>`).join("")}</div>` : "<p class='muted'>No birthdays recorded this month.</p>"}
      </section>
      ${giftFinder()}
      <section class="panel span-two"><div class="panel-title"><div><h2>Crafting list</h2><p>Ingredient totals for the recipe batches you add.</p></div><button class="button outline" data-kind-link="recipe">Find recipes</button></div>
      ${recipes.length ? `<div class="two-col craft-grid"><div><h3>Recipes</h3>${recipes.map(([id, n]) => `<div class="craft-line"><button class="text-btn" data-open="${escape(id)}">${escape(nameOf(byId.get(id)))}</button><span>× ${n}</span><button class="text-btn" data-remove-recipe="${escape(id)}" aria-label="Remove ${escape(nameOf(byId.get(id)))}">×</button></div>`).join("")}</div>
      <div><h3>Materials</h3>${[...ingredients.values()].map(({ material, qty }) => `<div class="craft-line"><span>${materialHtml(material)}</span><strong>× ${fmt(qty)}</strong></div>`).join("")}</div></div>` : "<p class='muted'>Open a recipe and add it to your crafting list.</p>"}
      </section>
    </div>`;
}

function market() {
  const crops = Object.values(gardenData.cropGrades).flat().map((row) => byId.get(row.ref))
    .filter(Boolean).sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
  return `${heading("CROP SALES", "Greenmarket", "Check current crop prices on HoYoverse’s official market.")}
    <section class="panel official-market">
      <div class="official-market-art" aria-hidden="true">${pngMarkup("crop.30220")}</div>
      <div><h2>Starmigo Market</h2><p>Sign in with the HoYoverse account you use for Petit Planet to see live offers and Star Codes.</p>
        <a class="button gold" href="${escape(marketUrl)}" target="_blank" rel="noopener noreferrer">Open official Starmigo Market</a></div>
    </section>
    <details class="panel market-grid market-extra">
      <summary>Harvest calculator</summary>
      <div class="market-extra-body">
        <form id="market-form">
        <label>Crop<select id="market-crop"><option value="">Choose a crop</option>${crops.map((entry) => `<option value="${escape(entry.id)}"${state.market.crop === entry.id ? " selected" : ""}>${escape(nameOf(entry))}</option>`).join("")}</select></label>
        <div class="market-inputs">
        ${[["qty", "Harvest quantity", 1], ["local", "Your price per crop", ""], ["offer", "Other price per crop", ""]].map(([key, label, fallback]) => `<label>${label}<input type="number" min="0" max="1000000" step="1" name="${key}" value="${escape(state.market[key] ?? fallback)}"></label>`).join("")}
        </div></form>
        <div id="market-results" aria-live="polite"></div>
      </div>
    </details>`;
}
function marketTotals() {
  const form = $("#market-form");
  const unit = form.elements.qty.valueAsNumber;
  const local = form.elements.local.valueAsNumber;
  const offer = form.elements.offer.valueAsNumber;
  const reference = byId.get($("#market-crop").value)?.sellPrice;
  const valid = (value) => Number.isInteger(value) && value >= 0 && value <= 1000000;
  $("#market-results").innerHTML = `${Number.isFinite(reference) ? `<p class="reference">Catalog sell price · ${fmt(reference)} Dough per crop</p>` : ""}
    <div class="market-totals"><div><small>Your total</small><strong>${valid(unit) && valid(local) ? fmt(unit * local) + " Dough" : "—"}</strong></div>
    <div><small>Other total</small><strong>${valid(unit) && valid(offer) ? fmt(unit * offer) + " Dough" : "—"}</strong></div></div>
    ${valid(unit) && valid(local) && valid(offer) ? `<p class="delta">${local === offer || unit === 0 ? "Both offers pay the same." : `${offer > local ? "Other offer" : "Your offer"} pays ${fmt(unit * Math.abs(offer - local))} Dough more.`}</p>` : ""}`;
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
  const ignored = new Set(["id", "slug", "kind", "catalogNo", "name", "description", "icon", "notes", "extra", "materials"]);
  const fields = Object.entries(entry).filter(([key]) => !ignored.has(key)).map(([key, value]) => {
    const rendered = valueHtml(value);
    return rendered ? `<div><dt>${escape(human(key))}</dt><dd>${rendered}</dd></div>` : "";
  }).join("");
  const extras = Array.isArray(entry.extra) ? entry.extra.filter((extra) => extra.label && extra.value)
    .map((extra) => `<div><dt>${escape(extra.label)}</dt><dd>${valueHtml(extra.value)}</dd></div>`).join("") : "";
  $("#entry-content").innerHTML = `<div class="entry-banner ${tint}">${imageFor(entry, true)}</div>
    <div class="entry-body"><p class="eyebrow">${escape(label)}${entry.catalogNo ? ` · #${escape(entry.catalogNo)}` : ""}</p>
    <h2 id="entry-title">${escape(nameOf(entry))}</h2>${typeof entry.description === "string" ? `<p class="description">${escape(entry.description)}</p>` : ""}
    ${entry.materials?.length ? `<section class="recipe"><h3>Recipe materials</h3>
      <ul>${entry.materials.map((material) => `<li>${materialHtml(material)} <strong>× ${escape(material.qty ?? 1)}</strong></li>`).join("")}</ul>
      <form id="add-recipe"><input type="hidden" name="entry" value="${escape(id)}"><label>Batches <input type="number" name="batches" min="1" max="999" value="1" required></label>
      <button class="button primary">Add to crafting list</button></form></section>` : ""}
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
  $("#global-query").value = state.view === "catalog" ? state.query : "";
  const main = $("#main");
  main.dataset.view = state.view;
  if (state.view === "home") main.innerHTML = home();
  if (state.view === "catalog") {
    main.innerHTML = catalogView();
    renderResults(animate);
  }
  if (state.view === "planner") main.innerHTML = planner();
  if (state.view === "garden") main.innerHTML = gardenView();
  if (state.view === "atlas") main.innerHTML = atlasView();
  if (state.view === "shops") main.innerHTML = shopsView();
  if (state.view === "market") {
    main.innerHTML = market();
    marketTotals();
  }
  if (animate) {
    reveal(main.querySelectorAll(
      ":scope > .section-head, :scope > .filters, :scope > .segments, .hero-copy > *, .quick, .featured > .section-head, .featured .card, :scope > .two-col > .panel, .atlas-shell, .shop-index"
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

document.addEventListener("click", (event) => {
  const button = event.target.closest("button, a[data-view]");
  if (!button) return;
  const data = button.dataset;
  if (data.view) { event.preventDefault(); navigate(data.view); }
  if ("kind" in data) {
    state.kind = data.kind;
    state.category = "";
    resetCatchFilters();
    if (state.sort === "rarity" && !creatureShelves.has(state.kind)) state.sort = "index";
    state.page = 1;
    render(true);
    [...document.querySelectorAll("[data-kind]")].find((item) => item.dataset.kind === state.kind)?.focus();
  }
  if (data.kindLink) navigate("catalog", { kind: data.kindLink });
  if (data.dexLayout) {
    dexLayout = data.dexLayout;
    for (const control of document.querySelectorAll("[data-dex-layout]")) {
      control.setAttribute("aria-pressed", String(control.dataset.dexLayout === dexLayout));
    }
    renderResults();
  }
  if (data.atlasEntry) openAtlasEntry(data.atlasEntry);
  if (data.atlasFind) findInAtlas(data.atlasFind);
  if (data.page) {
    state.page = Number(data.page);
    renderResults(true);
    $(".result-meta")?.scrollIntoView({ block: "start" });
    $("#results .card-open, #results .dex-creature-link")?.focus({ preventScroll: true });
  }
  if (data.open) showEntry(data.open);
  if (state.view === "garden") handleGardenButton(button);
  if (state.view === "atlas" || state.view === "shops") handleFieldClick(button);
  if (data.removeRecipe) {
    delete state.basket[data.removeRecipe];
    persist();
    render();
    notify("Recipe removed");
  }
  if (button.classList.contains("close")) $("#entry-dialog").close();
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
  if (event.target instanceof HTMLImageElement) event.target.hidden = true;
}, true);
document.addEventListener("submit", (event) => {
  if (event.target.id === "global-search") {
    event.preventDefault();
    navigate("catalog", { query: $("#global-query").value.trim() });
  }
  if (event.target.id === "market-form") event.preventDefault();
  if (event.target.id === "add-recipe") {
    event.preventDefault();
    const { entry, batches } = Object.fromEntries(new FormData(event.target));
    state.basket[entry] = (state.basket[entry] || 0) + Number(batches);
    persist();
    if (state.view === "planner") render();
    sparkle(event.submitter, "#8c5cc9");
    notify("Added to your crafting list");
  }
});
document.addEventListener("input", (event) => {
  handleFieldInput(event.target);
  if (event.target.id === "catalog-query") {
    state.query = event.target.value;
    state.page = 1;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => renderResults(true), 140);
  }
  if (event.target.closest("#market-form")) {
    const form = $("#market-form");
    state.market = { crop: $("#market-crop").value, ...Object.fromEntries(new FormData(form)) };
    persist();
    marketTotals();
  }
});
document.addEventListener("change", (event) => {
  const input = event.target;
  if (state.view === "garden") handleGardenSelect(input);
  handleFieldChange(input);
  if (state.view === "catalog") dexFilterChanged(input);
  if (input.id === "locale") {
    state.locale = input.value;
    persist();
    render();
  }
  if (input.id === "sort" || input.id === "category") {
    state[input.id] = input.value;
    state.page = 1;
    renderResults(true);
  }
  if (input.id === "birth-month") {
    state.month = Number(input.value);
    render();
    $("#birth-month").focus();
  }
  if (input.dataset.task) {
    const key = input.dataset.task;
    const today = localDay();
    const checked = state.daily[today] || [];
    state.daily[today] = input.checked ? [...new Set([...checked, key])] : checked.filter((item) => item !== key);
    persist();
    $(".lozenge").textContent = `${state.daily[today].length} / ${tasks.length}`;
    if (input.checked) sparkle(input, "#8c5cc9");
  }
});
document.addEventListener("keydown", (event) => {
  if (event.key === "/" && !event.target.matches("input,textarea,select") && !$("#entry-dialog").open) {
    event.preventDefault();
    $("#global-query").focus();
  }
});
function syncRoute() {
  const hash = location.hash.slice(1);
  const route = hash === "omnidex" ? "catalog" : hash;
  if (tabs.some(([key]) => key === route)) navigate(route, { scroll: false });
  else if (!route && state.view !== "home") navigate("home", { scroll: false });
}
window.addEventListener("popstate", syncRoute);
$("#locale").innerHTML = Object.entries(locales).map(([key, label]) => `<option value="${key}">${escape(label)}</option>`).join("");
$("#locale").value = state.locale;
$("#snapshot").textContent = catalog.updated ? `Catalog snapshot · ${new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(new Date(catalog.updated))}` : "Catalog unavailable";
syncRoute();
render(true);
