"use strict";

const referenceData = window.FIELD_REFERENCE;
const voyage = { zone: referenceData.zones[0].id, selected: "", query: "" };
const stock = { vendor: "", query: "", limit: 18 };
let giftNeighbor = "";
let fieldTimer;

function marketEmbed(key) {
  const official = key === "starmigo";
  return `<section class="panel market-embed">
    <div class="panel-title"><div><p class="eyebrow">${official ? "HOYOVERSE · OFFICIAL" : "GAMETA · COMMUNITY"}</p>
    <h2>${official ? "Starmigo Market" : "Glenn’s Goods today"}</h2><p>${official
      ? "Compare live crop prices and Star Codes. HoYoverse requires an account."
      : "Search today’s shared-planet stock, prices, and Star Codes."}</p></div>
    <button class="button gold" type="button" data-market-embed="${key}" aria-controls="${key}-board" aria-expanded="false">Show board</button></div>
    <div class="market-frame" id="${key}-board" hidden></div></section>`;
}

function toggleMarketEmbed(button) {
  const key = button.dataset.marketEmbed;
  const wrapper = document.getElementById(`${key}-board`);
  const official = key === "starmigo";
  const open = wrapper.hidden;
  wrapper.hidden = !open;
  button.setAttribute("aria-expanded", String(open));
  button.textContent = open ? "Hide board" : "Show board";
  if (!open) {
    wrapper.replaceChildren();
    return;
  }
  const frame = document.createElement("iframe");
  frame.title = official ? "Official Starmigo Market" : "Gameta Glenn’s Goods stock";
  frame.referrerPolicy = "no-referrer";
  frame.setAttribute("sandbox", "allow-scripts allow-same-origin allow-forms");
  frame.setAttribute("allow", "clipboard-write");
  frame.src = official ? marketUrl : "https://gameta.gg/petit-planet/glenns-goods/";
  wrapper.append(frame);
}

function matchesWords(text, query) {
  return query.toLocaleLowerCase().trim().split(/\s+/).every((word) => text.toLocaleLowerCase().includes(word));
}

function matchingIslets(zone) {
  return zone.islets.filter((islet) => {
    const linked = [...(islet.creatures || []), ...(islet.specialties || []), ...(islet.neighbor || [])];
    return matchesWords([islet.islet, islet.kind, islet.galaxy, islet.zone, ...linked.map((id) => allNames.get(id))].join(" "), voyage.query);
  });
}

function atlasView() {
  const tabs = referenceData.zones.map((zone) => {
    const label = zone.id === "season-of-snowfall-h84" ? "Snowfall H84" : zone.id === "encounters" ? "Encounters" : zone.title;
    return `<button data-voyage-zone="${escape(zone.id)}" aria-pressed="${zone.id === voyage.zone}">${escape(label)}</button>`;
  }).join("");
  return `${heading("VOYAGES", "Starsea atlas", "Find an islet by name, or look up a creature or material before setting sail.")}
    <section class="atlas-shell">
      <div class="atlas-controls">
        <div class="segments" aria-label="Voyage zone">${tabs}</div>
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
  const chart = zone.id !== "encounters" ? `<div class="voyage-chart ${escape(zone.id)}" aria-label="${escape(zone.title)} islet map">
    <span class="chart-orbit" aria-hidden="true"></span>
    ${zone.islets.map((islet) => {
      const shown = hits.includes(islet);
      const glyph = isletGlyph(islet.kind);
      const style = `--x:${Math.max(4,Math.min(96,Number(islet.x) * 100))}%;--y:${Math.max(10,Math.min(93,Number(islet.y) * 100))}%`;
      return shown ? `<button class="voyage-pin" style="${style}" data-voyage-islet="${escape(islet.entry)}"
        aria-label="${escape(islet.islet)}" aria-pressed="${islet === selected}"><span aria-hidden="true">${glyph}</span></button>`
        : `<span class="voyage-faded" style="${style}" aria-hidden="true">·</span>`;
    }).join("")}
  </div>` : "";
  return `${matches}<div class="atlas-columns">
    <div>${chart}
      <div class="atlas-list"><p class="result-meta" role="status">${hits.length} ${hits.length === 1 ? "islet" : "islets"} in ${escape(zone.title)}</p>
      ${hits.length ? hits.map((islet) => `<button class="line" data-voyage-islet="${escape(islet.entry)}" aria-pressed="${islet === selected}">
        <span class="atlas-list-icon" aria-hidden="true">${isletGlyph(islet.kind)}</span>
        <strong>${escape(islet.islet)}</strong><small>${escape(islet.kind || islet.galaxy)}</small></button>`).join("")
        : "<p>Choose another zone or try a different search.</p>"}</div>
    </div>
    ${selected ? isletDetails(selected) : ""}</div>`;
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
    ${listing || "<p class='garden-note'>No creatures, specialties, or encounters are documented for this entry.</p>"}
  </section>`;
}

function giftFinder() {
  const neighbors = entries.filter((entry) => entry.kind === "neighbor").sort((a,b) => nameOf(a).localeCompare(nameOf(b)));
  const neighbor = byId.get(giftNeighbor) || neighbors.find((item) => item.lovedGifts?.length) || neighbors[0];
  if (!neighbor) return "";
  giftNeighbor = neighbor.id;
  const birthday = neighbor.birthday;
  const gifts = [["Loved gifts","lovedGifts"],["Liked gifts","likedGifts"],["Disliked gifts","dislikedGifts"]]
    .filter(([,key]) => neighbor[key]?.length);
  return `<section class="panel span-two" id="gift-finder">
    <div class="panel-title"><div><h2>Neighbor gifts</h2><p>Find a gift before your next visit.</p></div>
    <label class="select"><span class="sr-only">Choose a neighbor</span><select id="gift-neighbor">
      ${gardenOptions(neighbors.map((item) => [item.id,nameOf(item)]), giftNeighbor)}</select></label></div>
    <div class="gift-display"><div class="gift-profile">${gardenItem(neighbor.id, undefined, birthday ? `Birthday · ${monthName(birthday.month - 1)} ${birthday.day}` : "")}</div>
    <div>${gifts.length ? gifts.map(([label,key]) => `<h3>${label}</h3><div class="garden-gallery">${neighbor[key].map((ref) => {
      const entry = byId.get(ref.id);
      const output = byId.get(entry?.output?.id);
      return gardenItem(ref.id, output ? nameOf(output) : undefined, output ? "Open recipe" : "");
    }).join("")}</div>`).join("") : "<p>No gift preferences are recorded for this neighbor.</p>"}</div></div>
  </section>`;
}

function shopIndex() {
  const vendors = [...new Set(referenceData.shops.map((row) => row.vendor))];
  return `<section class="panel shop-index">
    <div class="panel-title"><div><h2>Shop catalog</h2><p>Look up stores, prices, unlock levels, and rotation rules.</p></div></div>
    <div class="filters-row"><label class="inline-search"><span class="search-icon" aria-hidden="true"></span><span class="sr-only">Search shop catalog</span>
      <input type="search" id="stock-query" value="${escape(stock.query)}" placeholder="Try Star Anchor or flooring"></label>
      <label class="select"><span class="sr-only">Filter by store</span><select id="stock-vendor">
        ${gardenOptions([["","All stores"],...vendors.map((vendor) => [vendor,vendor])],stock.vendor)}</select></label>
    </div>
    <div id="stock-results">${shopResults()}</div>
    <p class="garden-source"><a href="https://miracleparade.com/data/shops" target="_blank" rel="noopener noreferrer">Miracle Parade shop data</a></p>
  </section>`;
}

function stockPrice(row) {
  return Number.isFinite(row.price) ? (row.price === 0 ? "Free" : [fmt(row.price),row.currency].filter(Boolean).join(" ")) : "Price unrecorded";
}

function shopResults() {
  const rows = referenceData.shops.filter((row) => (!stock.vendor || row.vendor === stock.vendor)
    && matchesWords([row.name,row.vendor,row.group,row.currency,row.ref && allNames.get(row.ref)].join(" "),stock.query));
  return `<p class="result-meta" role="status">${fmt(rows.length)} shop ${rows.length === 1 ? "listing" : "listings"}</p>
    <div class="stock-list">${rows.slice(0,stock.limit).map((row) => {
      const entry = byId.get(row.ref);
      const image = entry ? imageFor(entry) : '<span class="art-fallback" aria-hidden="true">Stock</span>';
      const label = escape(entry ? nameOf(entry) : row.name);
      const details = [row.level && `Shop level ${row.level}`, row.limit && `Limit ${row.limit}`, row.restocks]
        .filter(Boolean).map(escape).join(" · ");
      return `<article class="stock-row"><span class="mini-art lilac" aria-hidden="true">${image}</span>
        <div><h3>${entry ? `<button class="text-btn" data-open="${escape(entry.id)}">${label}</button>` : label}</h3>
        <p>${escape(row.vendor)}${details ? ` · ${details}` : ""}</p></div><b>${escape(stockPrice(row))}</b></article>`;
    }).join("")}</div>
    ${rows.length > stock.limit ? '<button class="button outline stock-more" data-stock-more>Show more listings</button>' : ""}
    ${!rows.length ? '<p>Try a different search or store.</p>' : ""}`;
}

function entryReferences(entry) {
  const offers = referenceData.shops.filter((row) => row.ref === entry.id);
  const islands = referenceData.zones.flatMap((zone) => zone.islets).filter((islet) =>
    [islet.creatures,islet.specialties,islet.neighbor].some((refs) => refs?.includes(entry.id)));
  const recipients = entries.filter((neighbor) => neighbor.kind === "neighbor" && neighbor.lovedGifts?.some((ref) => ref.id === entry.id));
  return `${offers.length ? `<section class="entry-reference"><h3>Shop sources</h3><ul>${offers.map((offer) =>
    `<li><strong>${escape(offer.vendor)}</strong> · ${escape(stockPrice(offer))}${offer.restocks ? ` · ${escape(offer.restocks)}` : ""}</li>`).join("")}</ul></section>` : ""}
  ${islands.length ? `<section class="entry-reference"><h3>Found on these islets</h3><ul>${islands.map((islet) =>
    `<li><button class="text-btn" data-open="${escape(islet.entry)}">${escape(islet.islet)}</button> · ${escape(islet.galaxy)}</li>`).join("")}</ul></section>` : ""}
  ${recipients.length ? `<section class="entry-reference"><h3>Loved by</h3><p>${recipients.map((neighbor) => refHtml(neighbor)).join(" · ")}</p></section>` : ""}`;
}

function handleFieldClick(button) {
  if (button.dataset.voyageZone) {
    voyage.zone = button.dataset.voyageZone;
    voyage.selected = "";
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
    $("#atlas-content").innerHTML = atlasContent();
    [...document.querySelectorAll(type)].find((tab) => tab.dataset.voyageIslet === voyage.selected)?.focus({ preventScroll:true });
    reveal(document.querySelectorAll(".atlas-detail"),{ distance:7 });
  }
  if (button.hasAttribute("data-stock-more")) {
    const previous = stock.limit;
    stock.limit += 18;
    $("#stock-results").innerHTML = shopResults();
    document.querySelectorAll(".stock-row")[previous]?.scrollIntoView({ block:"nearest" });
    $("#stock-results [data-stock-more]")?.focus({ preventScroll:true });
  }
}

function handleFieldInput(input) {
  if (input.id === "atlas-search") {
    voyage.query = input.value;
    clearTimeout(fieldTimer);
    fieldTimer = setTimeout(() => {
      const content = $("#atlas-content");
      if (content) content.innerHTML = atlasContent();
    }, 140);
  }
  if (input.id === "stock-query") {
    stock.query = input.value;
    stock.limit = 18;
    clearTimeout(fieldTimer);
    fieldTimer = setTimeout(() => {
      const content = $("#stock-results");
      if (content) content.innerHTML = shopResults();
    }, 140);
  }
}

function handleFieldChange(input) {
  if (input.id === "gift-neighbor") {
    giftNeighbor = input.value;
    $("#gift-finder").outerHTML = giftFinder();
    $("#gift-neighbor").focus({ preventScroll:true });
    reveal(document.querySelectorAll(".gift-display .garden-item"),{ gap:18,distance:7 });
  }
  if (input.id === "stock-vendor") {
    stock.vendor = input.value;
    stock.limit = 18;
    $("#stock-results").innerHTML = shopResults();
  }
}
