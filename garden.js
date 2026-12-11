"use strict";

const gardenData = window.FIELD_GARDEN;
const garden = {
  tab: "flowers", species: "Sunflower", parents: ["", ""], target: "",
  flowerLayout: "rows", crop: "Tomato", companion: "Strawberry", cropLayout: "dream"
};

function gardenOptions(values, current) {
  return values.map(([key, label]) => `<option value="${escape(key)}"${key === current ? " selected" : ""}>${escape(label)}</option>`).join("");
}

function gardenAsset(id, label) {
  const entry = byId.get(id);
  const title = label || (entry ? nameOf(entry) : id);
  const picture = entry ? imageFor(entry) : '<span aria-hidden="true" class="art-fallback">🌱</span>';
  return `<span class="garden-art mint" aria-hidden="true">${picture}</span><strong>${escape(title)}</strong>`;
}

function gardenItem(id, label, subtitle = "") {
  const content = `${gardenAsset(id, label)}${subtitle ? `<small>${escape(subtitle)}</small>` : ""}`;
  if (!byId.has(id)) return `<span class="garden-item">${content}</span>`;
  return `<button class="garden-item" type="button" data-open="${escape(id)}">${content}</button>`;
}

function pattern(rows, legend, label) {
  const columns = rows[0].length;
  return `<div class="plot-box"><div class="plot" role="img" aria-label="${escape(label)}" style="--columns:${columns}">
    ${rows.flatMap((row) => row.map((tile) => {
      const item = legend[tile];
      if (tile === ".") return '<span class="plot-tile plot-empty" aria-hidden="true">·</span>';
      const entry = byId.get(item.id);
      return `<span class="plot-tile plot-${tile.toLowerCase()}" aria-hidden="true">${entry ? imageFor(entry) : tile}</span>`;
    })).join("")}
  </div><div class="plot-legend">${Object.entries(legend).map(([key, entry]) =>
    `<span><i class="plot-${key === "." ? "empty" : key.toLowerCase()}"></i>${escape(entry.label)}</span>`).join("")}</div></div>`;
}

function gardenView() {
  return `${heading("GROWING GUIDE", "Garden lab", "Look up flower crosses and plan your crop beds with illustrated patterns.")}
    <div class="segments garden-tabs" aria-label="Garden activity">
      <button data-garden-tab="flowers" aria-pressed="${garden.tab === "flowers"}">❀ Flower breeding</button>
      <button data-garden-tab="crops" aria-pressed="${garden.tab === "crops"}">🌱 Crop mutations</button>
    </div>
    <div id="garden-body">${garden.tab === "flowers" ? flowerView() : cropView()}</div>`;
}

function flowerView() {
  const species = [...new Set(gardenData.variants.map((row) => row.species))].sort();
  const variants = gardenData.variants.filter((row) => row.species === garden.species);
  const pairs = gardenData.pairs.filter((row) => row.species === garden.species);
  if (!garden.parents.every((id) => variants.some((row) => row.id === id))) {
    garden.parents = pairs[0]?.parents.slice() || [variants[0]?.id, variants[0]?.id];
  }
  const [a, b] = garden.parents;
  const matches = pairs.filter(({ parents }) => parents.includes(a) && parents.includes(b)
    && (a !== b || parents[0] === parents[1]));
  const targets = [...new Set(pairs.map((pair) => pair.result))];
  if (!targets.includes(garden.target)) garden.target = targets.at(-1) || "";
  const routes = flowerRoute(garden.target, pairs, new Set());
  const title = (id) => nameOf(byId.get(id)) || id;
  const variantOptions = variants.map((row) => [row.id, title(row.id)]);
  const rows = garden.flowerLayout === "rows" ? [["A","B","A","B","A","B"],["B","A","B","A","B","A"],
    [".",".",".",".",".","."]] : [["A",".","A","."],[".","B",".","B"],["A",".","A","."],[".","B",".","B"]];
  const layoutDescription = garden.flowerLayout === "rows"
    ? "Two alternating rows of parents with one bare row for new sprouts." : "Alternate parents on diagonals and leave the tiles between them empty.";

  return `<div class="two-col">
    <section class="panel"><div class="panel-title"><div><h2>Cross calculator</h2><p>Choose two colors of the same flower.</p></div></div>
      <div class="garden-fields">
      <label>Species<select id="flower-species">${gardenOptions(species.map((key) => [key, key]), garden.species)}</select></label>
      <label>Parent A<select id="flower-a">${gardenOptions(variantOptions, a)}</select></label>
      <label>Parent B<select id="flower-b">${gardenOptions(variantOptions, b)}</select></label>
      </div>
      <div class="cross-summary"><div class="cross-parents">${gardenItem(a)}<span aria-hidden="true">×</span>${gardenItem(b)}</div>
      ${matches.length ? `<p class="eyebrow">DOCUMENTED RESULT</p><div class="cross-results">${matches.map((pair) => gardenItem(pair.result)).join("")}</div>`
        : '<p class="cross-message">No cross is documented for these two colors.</p>'}</div>
    </section>
    <section class="panel"><div class="panel-title"><div><h2>Planting pattern</h2><p>${layoutDescription}</p></div></div>
      <label class="garden-control">Pattern<select id="flower-layout">${gardenOptions([["rows","Alternating rows"],["gaps","Diagonal gaps"]], garden.flowerLayout)}</select></label>
      ${pattern(rows, { A: { id: a, label: title(a) }, B: { id: b, label: title(b) }, ".": { label: "Empty ground" } }, layoutDescription)}
      <p class="garden-note">Water daily and leave space for sprouts. Breeding is chance-based.</p>
    </section>
    <section class="panel"><div class="panel-title"><div><h2>Grow a target color</h2><p>Follow the documented crosses from the starter colors.</p></div></div>
      ${targets.length ? `<label class="garden-control">Target color<select id="flower-target">${gardenOptions(targets.map((key) => [key, title(key)]), garden.target)}</select></label>
      <ol class="grow-steps">${routes.map((pair) => `<li>${escape(title(pair.parents[0]))} × ${escape(title(pair.parents[1]))} → <strong>${escape(title(pair.result))}</strong></li>`).join("")}</ol>`
      : '<p>No breeding route is documented for this species yet.</p>'}
    </section>
    <section class="panel"><div class="panel-title"><div><h2>All crosses for ${escape(garden.species)}</h2><p>Choose a cross to load its parents and planting pattern.</p></div></div>
      ${pairs.length ? `<div class="cross-list">${pairs.map((pair, index) => `<button type="button" class="line" data-use-cross="${index}">
      <span class="mini-art mint">${byId.has(pair.result) ? imageFor(byId.get(pair.result)) : "❀"}</span><span><strong>${escape(title(pair.result))}</strong><small>${escape(title(pair.parents[0]))} × ${escape(title(pair.parents[1]))}</small></span></button>`).join("")}</div>`
      : '<p>No crosses are recorded for this species.</p>'}
    </section>
    <section class="panel span-two"><div class="panel-title"><div><h2>${escape(garden.species)} color gallery</h2><p>Click a flower for its catalog entry.</p></div></div>
      <div class="garden-gallery">${variants.map((row) => gardenItem(row.id, undefined, [row.tier, row.source].filter(Boolean).join(" · "))).join("")}</div>
    </section>
  </div><p class="garden-source"><a href="https://miracleparade.com/data/flower-breeding" target="_blank" rel="noopener noreferrer">Miracle Parade flower breeding data</a></p>`;
}

function flowerRoute(target, pairs, seen) {
  if (!target || seen.has(target)) return [];
  seen.add(target);
  const pair = pairs.find((item) => item.result === target);
  if (!pair) return [];
  return [...pair.parents.flatMap((id) => flowerRoute(id, pairs, seen)), pair];
}

const cropLayouts = {
  plump: ["Plump", "Plant one crop in a solid block and water every growth stage.",
    [["A","A","A"],["A","A","A"],["A","A","A"]]],
  strange: ["Strange", "Alternate two crops so every side neighbor is a different species.",
    [["A","B","A","B"],["B","A","B","A"],["A","B","A","B"]]],
  mixed: ["Mixed rows", "Plant matching crops in each row and alternate rows when you want a chance at either grade.",
    [["A","A","A","A"],["B","B","B","B"],["A","A","A","A"]]],
  dream: ["Dreamcrown / Radiant", "Set mature Plump and Strange plants diagonally. Put regular seedlings in the two gaps so each seedling shares a side with both parents.",
    [["P","A"],["A","S"]]]
};
function cropFact(entry, label) {
  return entry.extra?.find((detail) => detail.label === label)?.value;
}
function cropView() {
  const allCrops = entries.filter((entry) => entry.kind === "crop" || cropFact(entry, "Grade") === "Radiant Crown")
    .filter((entry) => cropFact(entry, "Crop"));
  const names = [...new Set([...allCrops.map((entry) => cropFact(entry, "Crop")), ...gardenData.radiant.map((row) => row.crop)])].sort();
  const variants = allCrops.filter((entry) => cropFact(entry, "Crop") === garden.crop);
  const byGrade = (grade) => variants.find((entry) => cropFact(entry, "Grade") === grade)?.id;
  const companion = allCrops.find((entry) => cropFact(entry, "Crop") === garden.companion && cropFact(entry, "Grade") === "Regular");
  const [layout, description, rows] = cropLayouts[garden.cropLayout];
  const legend = { A: { id: byGrade("Regular"), label: garden.crop + (garden.cropLayout === "dream" ? " seedling" : "") } };
  if (garden.cropLayout === "strange" || garden.cropLayout === "mixed") legend.B = { id: companion?.id, label: garden.companion };
  if (garden.cropLayout === "dream") {
    legend.P = { id: byGrade("Plump"), label: "Mature Plump " + garden.crop };
    legend.S = { id: byGrade("Strange"), label: "Mature Strange " + garden.crop };
  }
  const crowns = gardenData.radiant.filter((row) => row.crop === garden.crop);
  return `<div class="two-col">
    <section class="panel"><div class="panel-title"><div><h2>Crop patterns</h2><p>${description}</p></div></div>
      <div class="garden-fields">
      <label>Crop<select id="crop-species">${gardenOptions(names.map((name) => [name,name]), garden.crop)}</select></label>
      <label>Pattern<select id="crop-layout">${gardenOptions(Object.entries(cropLayouts).map(([key, item]) => [key,item[0]]), garden.cropLayout)}</select></label>
      ${legend.B ? `<label>Second crop<select id="crop-companion">${gardenOptions(names.filter((name) => name !== garden.crop).map((name) => [name,name]), garden.companion)}</select></label>` : ""}
      </div>${pattern(rows, legend, `${layout}. ${description}`)}
      <p class="garden-note">Unlock the relevant Farming Task in GreenNote, keep the parent plants standing, and water each growth stage. A layout improves the odds of a mutation.</p>
    </section>
    <section class="panel"><div class="panel-title"><div><h2>${escape(garden.crop)} grades</h2><p>Catalog artwork and prices for recorded variants.</p></div></div>
      <div class="garden-gallery">${["Stunted","Regular","Plump","Strange","Dreamcrown"].map((grade) => byGrade(grade))
        .filter(Boolean).map((id) => {const e=byId.get(id); return gardenItem(id, undefined, Number.isFinite(e.sellPrice) ? fmt(e.sellPrice) + " Dough base sell price" : "");}).join("") || '<p>Variant entries are still being documented.</p>'}</div>
      <h3 class="garden-subhead">Radiant Crowns</h3>
      <p class="garden-note">After the level 12 Farming Task, try a Dreamcrown bed with nearby plants of the listed color.</p>
      <div class="garden-gallery">${crowns.map((row) => gardenItem(row.id, undefined, row.color ? "Nearby color · " + row.color : "")).join("") || '<p>No Crown variants are recorded for this crop.</p>'}</div>
    </section>
    <section class="panel span-two"><div class="panel-title"><div><h2>Fertilizers</h2></div></div>
      <div class="fertilizers">${gardenData.fertilizers.map((row) => `<article><h3>${escape(row.fertilizer)}</h3><p>${escape(row.effect)}</p><p>${escape(row.limits)}</p></article>`).join("")}</div>
    </section>
  </div><p class="garden-source"><a href="https://miracleparade.com/guides/farming" target="_blank" rel="noopener noreferrer">Miracle Parade farming guide</a></p>`;
}

function redrawGarden(focusId) {
  const body = $("#garden-body");
  body.innerHTML = garden.tab === "flowers" ? flowerView() : cropView();
  if (focusId) document.getElementById(focusId)?.focus({ preventScroll: true });
}

function handleGardenSelect(input) {
  const key = {
    "flower-species":"species", "flower-target":"target", "flower-layout":"flowerLayout",
    "crop-species":"crop", "crop-layout":"cropLayout", "crop-companion":"companion"
  }[input.id];
  if (input.id === "flower-a" || input.id === "flower-b") {
    garden.parents[input.id === "flower-a" ? 0 : 1] = input.value;
  } else if (key) {
    if (key === "crop" && input.value === garden.companion) garden.companion = garden.crop;
    garden[key] = input.value;
  } else return;
  redrawGarden(input.id);
}

function handleGardenButton(button) {
  if (button.dataset.gardenTab) {
    garden.tab = button.dataset.gardenTab;
    for (const tab of document.querySelectorAll("[data-garden-tab]")) {
      tab.setAttribute("aria-pressed", String(garden.tab === tab.dataset.gardenTab));
    }
    redrawGarden();
    reveal($("#garden-body").querySelectorAll(".panel"));
  }
  if (button.dataset.useCross !== undefined) {
    garden.parents = gardenData.pairs.filter((row) => row.species === garden.species)[Number(button.dataset.useCross)].parents.slice();
    redrawGarden("flower-a");
    $("#flower-a").scrollIntoView({ block:"nearest" });
    notify("Cross loaded");
  }
}

function shopsView() {
  return `${heading("SHOPPING ACROSS THE STARSEA", "Daily shops", "Find today’s Glenn’s Goods stock on shared planets and visit to buy in-game.")}
  <div class="two-col">
    <section class="panel live-panel"><p class="eyebrow">COMMUNITY STOCK BOARD</p><h2>Glenn’s Goods today</h2>
      <p>Choose your server on Gameta. Browse reported items and prices, then copy the Star Code for the planet carrying the item.</p>
      <a class="button gold" href="https://gameta.gg/petit-planet/glenns-goods/" target="_blank" rel="noopener noreferrer">Browse today’s shop stock</a></section>
    <section class="panel"><div class="panel-title"><div><h2>Visit a listed planet</h2></div></div>
      <ol class="grow-steps"><li>Match your in-game server to the board.</li><li>Copy the listing’s Star Code and enter it in Petit Planet’s visit interface.</li><li>Check Glenn’s shop and its display area. Stock can change or sell out.</li></ol>
      <p class="garden-note">A Star Code is a visiting address. Gameta publishes the stock reported for shared planets.</p>
    </section>
    <section class="panel span-two"><div class="panel-title"><div><h2>Looking for crop prices?</h2><p>Check live Starmigo Market listings or compare two offers with the harvest calculator.</p></div><button class="button outline" data-view="market">Open Greenmarket</button></div></section>
  </div>${shopIndex()}`;
}
