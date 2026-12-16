"use strict";

const gardenData = window.FIELD_GARDEN;
const garden = { tab: "flowers", filters: {
  flowers: { query: "", species: "", page: 1 },
  crops: { query: "", species: "", layout: "", page: 1 }
} };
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
const gardenSpecies = {
  flowers: [...new Set(gardenFlowerRows.map(({species}) => species))],
  crops: Object.keys(gardenData.cropGrades).sort((a,b) => a.localeCompare(b))
};

const gardenTabs = [
  { key: "flowers", title: "Flower breeding", note: "Cross two blooms to unlock new colors and species.", icon: "forage.50195" },
  { key: "crops", title: "Crop mutations", note: "Plump, Strange, Mixed and Dreamcrown beds.", icon: "crop.30220" },
  { key: "planner", title: "Breeding planner", note: "Track what you planted and see every possible cross.", icon: "forage.56200" }
];

function gardenTabButton({ key, title, note, icon }) {
  const entry = byId.get(icon);
  const art = entry ? imageFor(entry) : "";
  return `<button class="garden-tab" type="button" id="garden-tab-${key}" aria-controls="garden-results" aria-pressed="${garden.tab === key}" data-garden-jump="${key}">
    <span class="garden-tab-art" aria-hidden="true">${art}</span>
    <span class="garden-tab-text"><strong>${escape(title)}</strong><small>${escape(note)}</small></span></button>`;
}

function gardenFilters() {
  const filters = garden.filters[garden.tab];
  if (!filters) return "";
  const flowers = garden.tab === "flowers";
  const speciesLabel = flowers ? "Flower" : "Crop";
  return `<div class="garden-workbench">
    <label class="inline-search"><span class="search-icon" aria-hidden="true"></span>
      <span class="sr-only">Search ${flowers ? "flowers and colors" : "crops and grades"}</span>
      <input id="garden-search" type="search" placeholder="${flowers ? "Search flowers and colors…" : "Search crops and grades…"}" value="${escape(filters.query)}"></label>
    <label>${speciesLabel}<select aria-label="${speciesLabel}" data-garden-filter="species">${gardenOptions([["",`All ${speciesLabel.toLowerCase()}s`],...gardenSpecies[garden.tab].map((species) => [species,species])],filters.species)}</select></label>
    ${flowers ? "" : `<label>Mutation<select aria-label="Mutation" data-garden-filter="layout">${gardenOptions([["","All mutations"],...Object.entries(cropLayouts).map(([key,[title]]) => [key,title])],filters.layout)}</select></label>`}
    <button class="button outline" type="button" data-garden-reset>Clear filters</button>
  </div>`;
}

function gardenView() {
  return `${heading("GROWING GUIDE", "Garden Lab", "Find what to plant, where to plant it, and which results to look for.")}
    <nav class="garden-tabs" aria-label="Garden Lab sections">${gardenTabs.map(gardenTabButton).join("")}</nav>
    <div id="garden-filters">${gardenFilters()}</div>
    <div id="garden-results" aria-labelledby="garden-tab-${garden.tab}">${gardenResults()}</div>
    <details class="panel garden-fertilizers"><summary>Fertilizers</summary>
      <div class="fertilizers">${gardenData.fertilizers.map((row) => `<article><h3>${escape(row.fertilizer)}</h3><p>${escape(row.effect)}</p><p>${escape(row.limits)}</p></article>`).join("")}</div></details>
    <p class="garden-source"><a href="https://miracleparade.com/data/flower-breeding" target="_blank" rel="noopener noreferrer">Miracle Parade flower breeding data</a> ·
      <a href="https://miracleparade.com/guides/farming" target="_blank" rel="noopener noreferrer">Miracle Parade farming guide</a></p>`;
}

function gardenResults() {
  if (garden.tab === "planner") return plannerView();
  const filters = garden.filters[garden.tab];
  const flowers = gardenFlowerRows.filter(({species,parents,result}) =>
    (!filters.species || filters.species === species)
    && matchesWords([species,...[...parents,result].map((id) => allNames.get(id))].join(" "),filters.query));
  const crops = gardenCropRows.filter(({crop,layout,variants,crowns}) => {
    if ((filters.species && filters.species !== crop) || (filters.layout && filters.layout !== layout)) return false;
    const grades = cropResults[layout];
    const variantsMatch = variants.filter(({grade}) => grades.includes(grade)).map(({ref}) => allNames.get(ref));
    const crownsMatch = layout === "dream" ? crowns.flatMap(({id,color}) => [allNames.get(id),color]) : [];
    return matchesWords([crop,...cropLayouts[layout].slice(0,2),...grades,...variantsMatch,...crownsMatch].join(" "),filters.query);
  });
  return garden.tab === "crops"
    ? gardenSection("crops","Crop mutations",crops,cropCard)
    : gardenSection("flowers","Flower breeding",flowers,flowerCard);
}

function gardenSection(key, label, rows, card) {
  const pages = Math.ceil(rows.length / gardenPageSize);
  const page = Math.min(garden.filters[key].page, Math.max(1,pages));
  const first = (page - 1) * gardenPageSize;
  const pagination = pages > 1 ? `<nav class="garden-pagination" aria-label="${label} pages">
    <button class="button outline" data-garden-section="${key}" data-garden-page="${page - 1}" ${page === 1 ? "disabled" : ""}>Previous</button>
    ${Array.from({ length: pages }, (_,index) => `<button class="button outline" data-garden-section="${key}" data-garden-page="${index + 1}" aria-label="Page ${index + 1}" ${index + 1 === page ? 'aria-current="page"' : ""}>${index + 1}</button>`).join("")}
    <button class="button outline" data-garden-section="${key}" data-garden-page="${page + 1}" ${page === pages ? "disabled" : ""}>Next</button>
    </nav>` : "";
  return `<section class="garden-section" aria-labelledby="garden-${key}">
    <h2 class="sr-only" tabindex="-1" id="garden-${key}">${label}</h2>
    ${key === "crops" ? '<p class="garden-note">Unlock the relevant Farming Task in GreenNote and water every growth stage.</p>' : ""}
    <p class="result-meta" role="status">${rows.length ? `${first + 1}–${Math.min(first + gardenPageSize, rows.length)} of ${rows.length} combinations` : "No matching combinations. Try clearing a filter."}</p>
    <div class="garden-combinations">${rows.slice(first,first + gardenPageSize).map(card).join("")}</div>
    ${pagination}</section>`;
}

function flowerCard({ species, parents: [a,b], result }) {
  const title = (id) => nameOf(byId.get(id)) || id;
  const legend = { A: { id: a, label: title(a) }, B: { id: b, label: title(b) }, ".": { label: "Empty ground" } };
  return `<article class="panel garden-combo flower-combo">
    <p class="eyebrow">${escape(species)}</p>
    <div class="garden-cross">${gardenItem(a)}<span class="garden-cross-op" aria-label="cross with">×</span>${gardenItem(b)}<span class="garden-cross-op" aria-label="produces">→</span><div class="garden-result">${gardenItem(result,undefined,"Result")}</div></div>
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
  const field = input.id === "garden-search" ? "query" : input.dataset.gardenFilter;
  const filters = garden.filters[garden.tab];
  if (!field || !filters) return;
  filters[field] = input.value;
  filters.page = 1;
  clearTimeout(gardenTimer);
  if (field === "query") gardenTimer = setTimeout(paintGardenResults,140);
  else paintGardenResults();
}

function paintGardenResults() {
  const results = $("#garden-results");
  if (results) {
    results.innerHTML = gardenResults();
    results.setAttribute("aria-labelledby","garden-tab-" + garden.tab);
  }
}

function handleGardenButton(button) {
  if (button.matches("[data-planner-add],[data-planner-step],[data-planner-clear],[data-planner-clear-all],[data-planner-focus]")) {
    handlePlannerButton(button);
    return;
  }
  const { gardenSection: section, gardenPage: page, gardenJump: jump } = button.dataset;
  const reset = button.hasAttribute("data-garden-reset");
  if (!section && !jump && !reset) return;
  clearTimeout(gardenTimer);
  if (jump) garden.tab = jump;
  if (section) garden.filters[section].page = Number(page);
  if (reset) Object.assign(garden.filters[garden.tab],{query:"",species:"",layout:"",page:1});
  if (jump || reset) {
    $("#garden-filters").innerHTML = gardenFilters();
    document.querySelectorAll(".garden-tab").forEach((tab) => tab.setAttribute("aria-pressed",String(tab.dataset.gardenJump === garden.tab)));
  }
  paintGardenResults();
  if (reset) $("#garden-search")?.focus();
  const target = section && document.getElementById("garden-" + section);
  if (target) { target.scrollIntoView({ block:"start" }); target.focus({ preventScroll:true }); }
}
