"use strict";

const gardenData = window.FIELD_GARDEN;
const garden = { query: "", tab: "flowers", pages: { flowers: 1, crops: 1 } };
const gardenPageSize = 8;
let gardenTimer;

function gardenOptions(values, current) {
  return values.map(([key, label]) => `<option value="${escape(key)}"${key === current ? " selected" : ""}>${escape(label)}</option>`).join("");
}

function gardenAsset(id, label) {
  const entry = byId.get(id);
  const title = label || (entry ? nameOf(entry) : id);
  const picture = entry ? imageFor(entry) : '<span aria-hidden="true" class="art-fallback">Artwork unavailable</span>';
  return `<span class="garden-art mint" ${rarityArt(entry)} aria-hidden="true">${picture}</span><strong>${escape(title)}</strong>`;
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
      return `<span class="plot-tile plot-${tile.toLowerCase()}" ${entry ? rarityArt(entry) : ""} aria-hidden="true">${entry ? imageFor(entry, false, tile) : tile}</span>`;
    })).join("")}
  </div><div class="plot-legend">${Object.entries(legend).map(([key, entry]) =>
    `<span><i class="plot-${key === "." ? "empty" : key.toLowerCase()}"></i>${escape(entry.label)}</span>`).join("")}</div></div>`;
}

const cropLayouts = {
  plump: ["Plump", "Plant one crop in a solid block and water every growth stage.",
    [["A","A","A"],["A","A","A"],["A","A","A"]]],
  strange: ["Strange", "Alternate the target crop with any other crop so every side neighbor is a different species.",
    [["A","B","A","B"],["B","A","B","A"],["A","B","A","B"]]],
  mixed: ["Mixed rows", "Plant matching crops in each row and alternate rows when you want a chance at either grade.",
    [["A","A","A","A"],["B","B","B","B"],["A","A","A","A"]]],
  dream: ["Dreamcrown & Radiant", "Set mature Plump and Strange plants diagonally. Put regular seedlings in the two gaps so each seedling shares a side with both parents.",
    [["P","A"],["A","S"]]]
};

const gardenFlowerRows = [...gardenData.pairs].sort((a,b) => a.species.localeCompare(b.species));
const gardenCropRows = Object.entries(gardenData.cropGrades)
  .sort(([a],[b]) => a.localeCompare(b))
  .flatMap(([crop, variants]) => Object.keys(cropLayouts).map((layout) => ({
    crop, layout, variants, crowns: gardenData.radiant.filter((row) => row.crop === crop)
  })));

const gardenTabs = [
  { key: "flowers", title: "Flower breeding", note: "Cross two blooms to unlock new colors and species.", icon: "forage.50195" },
  { key: "crops", title: "Crop mutations", note: "Plump, Strange, Mixed and Dreamcrown beds.", icon: "crop.30220" },
  { key: "planner", title: "Breeding planner", note: "Track what you planted and see every possible cross.", icon: "forage.56200" }
];

function gardenTabButton({ key, title, note, icon }) {
  const entry = byId.get(icon);
  const art = entry ? imageFor(entry) : "";
  const count = key === "flowers" ? gardenFlowerRows.length : key === "crops" ? Object.keys(gardenData.cropGrades).length : gardenData.variants.length;
  return `<button class="garden-tab" type="button" role="tab" aria-controls="garden-results" aria-selected="${garden.tab === key}" data-garden-jump="${key}">
    <span class="garden-tab-art" aria-hidden="true">${art}</span>
    <span class="garden-tab-text"><strong>${escape(title)}</strong><small>${escape(note)}</small></span>
    <span class="garden-tab-count" aria-hidden="true">${count}</span></button>`;
}

function gardenView() {
  return `${heading("GROWING GUIDE", "Garden Lab", "Pick a section, then follow the planting map for every cross and mutation.")}
    <nav class="garden-tabs" role="tablist" aria-label="Garden Lab sections">${gardenTabs.map(gardenTabButton).join("")}</nav>
    <div class="filters garden-search"${garden.tab === "planner" ? " hidden" : ""}><label class="inline-search"><span class="search-icon" aria-hidden="true"></span>
      <span class="sr-only">Search garden combinations</span><input id="garden-search" type="search" placeholder="Search crops, flowers, colors, or grades…" value="${escape(garden.query)}"></label></div>
    <div id="garden-results" role="tabpanel" aria-live="polite">${gardenResults()}</div>
    <details class="panel garden-fertilizers"><summary>Fertilizers</summary>
      <div class="fertilizers">${gardenData.fertilizers.map((row) => `<article><h3>${escape(row.fertilizer)}</h3><p>${escape(row.effect)}</p><p>${escape(row.limits)}</p></article>`).join("")}</div></details>
    <p class="garden-source"><a href="https://miracleparade.com/data/flower-breeding" target="_blank" rel="noopener noreferrer">Miracle Parade flower breeding data</a> ·
      <a href="https://miracleparade.com/guides/farming" target="_blank" rel="noopener noreferrer">Miracle Parade farming guide</a></p>`;
}

function gardenResults() {
  const flowers = gardenFlowerRows.filter(({species,parents,result}) =>
    matchesWords([species,...[...parents,result].map((id) => allNames.get(id))].join(" "), garden.query));
  const crops = gardenCropRows.filter(({crop,layout,variants,crowns}) => {
    const grades = cropResults[layout];
    const variantsMatch = variants.filter(({grade}) => grades.includes(grade)).map(({ref}) => allNames.get(ref));
    const crownsMatch = layout === "dream" ? crowns.flatMap(({id,color}) => [allNames.get(id),color]) : [];
    return matchesWords([crop,...cropLayouts[layout].slice(0,2),...grades,...variantsMatch,...crownsMatch].join(" "),garden.query);
  });
  if (garden.tab === "planner") return plannerView();
  return garden.tab === "crops"
    ? gardenSection("crops","Crop mutations",crops,cropCard)
    : gardenSection("flowers","Flower breeding",flowers,flowerCard);
}

function gardenSection(key, label, rows, card) {
  const pages = Math.ceil(rows.length / gardenPageSize);
  const page = Math.min(garden.pages[key], Math.max(1,pages));
  const first = (page - 1) * gardenPageSize;
  const pagination = pages > 1 ? `<nav class="garden-pagination" aria-label="${label} pages">
    <button class="button outline" data-garden-section="${key}" data-garden-page="${page - 1}" ${page === 1 ? "disabled" : ""}>Previous</button>
    ${Array.from({ length: pages }, (_,index) => `<button class="button outline" data-garden-section="${key}" data-garden-page="${index + 1}" aria-label="Page ${index + 1}" ${index + 1 === page ? 'aria-current="page"' : ""}>${index + 1}</button>`).join("")}
    <button class="button outline" data-garden-section="${key}" data-garden-page="${page + 1}" ${page === pages ? "disabled" : ""}>Next</button>
    </nav>` : "";
  return `<section class="garden-section" aria-labelledby="garden-${key}">
    <h2 class="sr-only" tabindex="-1" id="garden-${key}">${label}</h2>
    ${key === "crops" ? '<p class="garden-note">Unlock the relevant Farming Task in GreenNote and water every growth stage.</p>' : ""}
    <p class="result-meta" role="status">${rows.length ? `${first + 1}–${Math.min(first + gardenPageSize, rows.length)} of ${rows.length}` : "No matching combinations"}</p>
    <div class="garden-combinations">${rows.slice(first,first + gardenPageSize).map(card).join("")}</div>
    ${pagination}</section>`;
}

function flowerCard({ species, parents: [a,b], result }) {
  const title = (id) => nameOf(byId.get(id)) || id;
  const legend = { A: { id: a, label: title(a) }, B: { id: b, label: title(b) }, ".": { label: "Empty ground" } };
  return `<article class="panel garden-combo flower-combo">
    <p class="eyebrow">${escape(species)}</p><h3>${escape(title(result))}</h3>
    <div class="garden-cross">${gardenItem(a)}<span class="garden-cross-op" aria-label="cross with">×</span>${gardenItem(b)}<span class="garden-cross-op" aria-label="produces">→</span><div class="garden-result">${gardenItem(result)}<span class="garden-chip">✦ Result</span></div></div>
    <details><summary>Planting pattern</summary>
      <p class="garden-note">Alternating rows</p>
      ${pattern([["A","B","A","B"],["B","A","B","A"],[".",".",".","."]],legend,"Alternate both parents and leave one row empty for sprouts.")}
      <p class="garden-note">Diagonal gaps</p>
      ${pattern([["A",".","A","."],[".","B",".","B"],["A",".","A","."],[".","B",".","B"]],legend,"Alternate parents on diagonals and leave the tiles between them empty.")}
      <p class="garden-note">Water daily and leave space for sprouts. Breeding is chance-based.</p>
    </details></article>`;
}

const cropResults = {
  plump: ["Plump"], strange: ["Strange"], mixed: ["Plump","Strange"], dream: ["Dreamcrown","Radiant Crown"]
};

function cropCard({ crop, layout, variants, crowns }) {
  const [title, description, rows] = cropLayouts[layout];
  const byGrade = (grade) => variants.find((variant) => variant.grade === grade);
  const legend = { A: { id: byGrade("Regular")?.ref, label: layout === "dream" ? crop + " seedling" : crop } };
  if (layout === "strange" || layout === "mixed") legend.B = { label: "Any other crop" };
  if (layout === "dream") {
    legend.P = { id: byGrade("Plump")?.ref, label: "Mature Plump " + crop };
    legend.S = { id: byGrade("Strange")?.ref, label: "Mature Strange " + crop };
  }
  const outcomes = cropResults[layout].filter((grade) => grade !== "Radiant Crown").map(byGrade).filter(Boolean);
  return `<article class="panel garden-combo crop-combo">
    <p class="eyebrow">${escape(title)}</p><h3>${escape(crop)}</h3>
    <p class="garden-note">${escape(description)}</p>
    <div class="garden-combo-body">
      <div class="garden-map"><p class="garden-subhead"><span aria-hidden="true">▦</span> Planting map</p>
        ${pattern(rows,legend,title + ". " + description)}</div>
      <div class="garden-results-col"><p class="garden-subhead"><span aria-hidden="true">✿</span> Results</p>
        <div class="garden-gallery garden-outcomes">${outcomes.map(({ref,sell}) => gardenItem(ref, undefined,
          Number.isFinite(sell) ? fmt(sell) + " Dough base sell price" : "")).join("")}</div></div>
    </div>
    ${layout === "dream" && crowns.length ? `<details class="garden-crowns"><summary>${crowns.length} Radiant Crown variants</summary>
      <p class="garden-note">After the level 12 Farming Task, try this bed with nearby plants of the listed color.</p>
      <div class="garden-gallery">${crowns.map(({id,color}) => gardenItem(id,undefined,color ? "Nearby color · " + color : "")).join("")}</div></details>` : ""}
    </article>`;
}

function handleGardenInput(input) {
  if (input.id === "planner-search") { handlePlannerInput(input); return; }
  if (input.id !== "garden-search") return;
  garden.query = input.value;
  garden.pages = { flowers: 1, crops: 1 };
  clearTimeout(gardenTimer);
  gardenTimer = setTimeout(() => {
    const results = $("#garden-results");
    if (results) results.innerHTML = gardenResults();
  },140);
}

function handleGardenButton(button) {
  if (button.matches("[data-planner-add],[data-planner-step],[data-planner-clear],[data-planner-clear-all],[data-planner-focus]")) {
    handlePlannerButton(button);
    return;
  }
  const { gardenSection: section, gardenPage: page, gardenJump: jump } = button.dataset;
  if (!section && !jump) return;
  clearTimeout(gardenTimer);
  if (jump) {
    garden.tab = jump;
    garden.pages[jump] = 1;
  } else {
    garden.pages[section] = Number(page);
  }
  const results = $("#garden-results");
  if (results) results.innerHTML = gardenResults();
  document.querySelectorAll(".garden-tab").forEach((tab) => tab.setAttribute("aria-selected", String(tab.dataset.gardenJump === garden.tab)));
  const gardenSearch = document.querySelector(".garden-search");
  if (gardenSearch) gardenSearch.hidden = garden.tab === "planner";
  const target = document.getElementById("garden-" + (section || jump));
  if (target) { target.scrollIntoView({ block:"start" }); target.focus({ preventScroll:true }); }
}
