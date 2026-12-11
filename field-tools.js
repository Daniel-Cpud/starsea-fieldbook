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
const shopSources = new Map();
for (const offer of referenceData.shops) {
  if (!offer.ref) continue;
  if (!shopSources.has(offer.ref)) shopSources.set(offer.ref, []);
  shopSources.get(offer.ref).push(offer);
}

function priceMarkup(amount, currency = "Dough") {
  return `<span class="game-price">${currency === "Dough" ? pngMarkup("currency.200002") : ""}<span>${escape(amount)} ${escape(currency)}</span></span>`;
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
    <p class="garden-source">Islet photos: <a href="https://gameta.gg/petit-planet/starsea-map/" target="_blank" rel="noopener noreferrer">Gameta</a> &middot; Encounter art: <a href="https://petitplanet.wiki/Islet" target="_blank" rel="noopener noreferrer">Petit Planet Wiki</a> &middot; Data: <a href="https://miracleparade.com/data/islets" target="_blank" rel="noopener noreferrer">Miracle Parade</a></p>`;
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

function isletPhoto(islet) {
  const art = window.FIELD_ISLET_ART?.[islet.islet];
  if (!art) return null;
  if (art.startsWith("wiki:")) {
    const file = art.slice(5);
    return { src: `https://cdn.petitplanet.wiki/thumb/${file}/640px-${file}` };
  }
  const base = "https://gameta.gg/petit-planet/_ipx";
  return { src: `${base}/w_640&q_78${art}`, srcset: `${base}/w_640&q_78${art} 1x, ${base}/w_960&q_80${art} 2x` };
}

function isletArt(islet, eager = false) {
  const photo = isletPhoto(islet);
  if (photo) return `<span class="islet-art islet-photo"><img src="${escape(photo.src)}" ${photo.srcset ? `srcset="${escape(photo.srcset)}" sizes="(max-width:760px) 100vw, 50vw"` : ""} alt="" ${eager ? "" : 'loading="lazy"'} decoding="async" referrerpolicy="no-referrer"></span>`;
  const category = { Fish: "fish", Bugs: "bug", Shore: "critter" }[isletGlyph(islet.kind)];
  const creature = category && islet.creatures?.find((id) => byId.get(id)?.category === category);
  const feature = [islet.neighbor?.[0], creature, ...(islet.specialties || []), ...(islet.creatures || [])]
    .find((id) => byId.has(id) && gamePng(byId.get(id)));
  const planet = islet.galaxy === "Taffeh" ? "planetoid.tafa" : "planetoid.hexia";
  return `<span class="islet-art ${escape(islet.zoneId)}" aria-hidden="true">
    <span class="islet-orbit"></span><span class="islet-planet">${pngMarkup(planet)}</span>
    ${feature ? `<span class="islet-feature" ${rarityArt(byId.get(feature))}>${imageFor(byId.get(feature),false,"")}</span>` : ""}</span>`;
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
    <header class="atlas-detail-header">${isletArt(islet, true)}<div>
      <p class="eyebrow">${escape(islet.kind || "Encounter")}</p>
      <h1 id="islet-title" tabindex="-1">${escape(islet.islet)}</h1>
      <p>${escape(islet.zone || islet.zoneTitle)}</p></div></header>
    ${islet.unlock ? `<p class="voyage-unlock"><b>Unlock</b> ${escape(islet.unlock)}</p>` : ""}
    ${islet.tiers ? `<div class="voyage-tiers" aria-label="Islet tier odds">${islet.tiers.split("·").map((tier) => `<span>${escape(tier.trim())}</span>`).join("")}</div>` : ""}
    ${voyage.route.includes(islet.entry)
      ? `<button class="button outline route-add" data-route-stop="${escape(islet.entry)}">Remove from voyage</button>` : ""}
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
  if (!id || !voyage.route.includes(id)) return;
  voyage.route = voyage.route.filter((stop) => stop !== id && voyageStops.has(stop));
  try { localStorage.setItem("starsea-voyage-route", JSON.stringify(voyage.route)); }
  catch { notify("This browser could not save the plan."); }
  $("#atlas-content").innerHTML = atlasContent();
  ($(".voyage-route .route-remove") || $("#atlas-search") || $("#islet-title"))?.focus({preventScroll:true});
  notify("Islet removed from voyage");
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
