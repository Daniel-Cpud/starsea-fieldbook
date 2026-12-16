"use strict";

const craft = { query:"", category:"", sort:"index" };
let craftTimer;

function craftOutput(recipe) {
  return byId.get(recipe.output?.id);
}

function craftMaterials(recipe) {
  return (recipe.materials || []).map((material) => ({
    entry: byId.get(material.item?.id), qty: material.qty, material
  }));
}

function materialSellTotal(materials) {
  if (!materials.length || materials.some(({entry,qty}) => !Number.isFinite(entry?.sellPrice) || !Number.isFinite(qty))) return null;
  return materials.reduce((sum,{entry,qty}) => sum + entry.sellPrice * qty,0);
}

function craftMaterialRow(entry, qty, material) {
  const hasPrice = Number.isFinite(entry?.sellPrice);
  const name = entry ? nameOf(entry) : materialHtml(material);
  return `<li class="craft-material-row">
    <span class="mini-art peach" ${rarityArt(entry)}>${entry ? imageFor(entry) : ""}</span>
    <div><strong>${entry ? `<button class="text-btn" data-open="${escape(entry.id)}">${escape(name)}</button>` : name}</strong>
      ${hasPrice ? `<small>Sell ${priceMarkup(fmt(entry.sellPrice))} each</small>` : "<small>Sell value unrecorded</small>"}</div>
    <b>×${fmt(qty)}</b></li>`;
}

function craftView(book = false) {
  const categories = [...new Set(entries.filter((entry) => entry.materials?.length)
    .map((recipe) => craftOutput(recipe)?.subCategory || craftOutput(recipe)?.category).filter(Boolean))]
    .sort((a,b) => human(a).localeCompare(human(b)));
  return `${book ? "" : heading("WORKSHOP", "Crafting Guide", "Find Inspo Cards, gather their materials, and check what the finished item sells for.")}
    <div class="filters craft-filters"><div class="filters-row">
      <label class="inline-search"><span class="search-icon" aria-hidden="true"></span><span class="sr-only">Search crafting recipes</span>
      <input type="search" id="craft-query" placeholder="Search items, Inspo Cards, or materials…" value="${escape(craft.query)}"></label>
      <label class="select"><span class="sr-only">Crafting category</span><select id="craft-category">${gardenOptions(
        [["","All categories"],...categories.map((category) => [category,human(category)])],craft.category)}</select></label>
      <label class="select"><span class="sr-only">Sort crafting recipes</span><select id="craft-sort">${gardenOptions(
        [["index","Inspo Card order"],["name","Item name"],["sell","Finished sell price"],["materials","Material sell value"]],craft.sort)}</select></label>
    </div></div>
    ${book ? "" : craftingList()}
    <div id="craft-results">${craftResults()}</div>`;
}

function craftResults() {
  const recipes = entries.filter((entry) => entry.materials?.length).map((recipe) => {
    const output = craftOutput(recipe), materials = craftMaterials(recipe);
    return { recipe, output, materials, total: materialSellTotal(materials) };
  }).filter(({recipe,output,materials}) => (!craft.category || (output?.subCategory || output?.category) === craft.category)
    && matchesWords([allNames.get(recipe.id),allNames.get(output?.id),...materials.map(({entry}) => allNames.get(entry?.id))].join(" "),craft.query));
  if (craft.sort === "name") recipes.sort((a,b) => nameOf(a.output || a.recipe).localeCompare(nameOf(b.output || b.recipe)));
  if (craft.sort === "sell") recipes.sort((a,b) => (b.output?.sellPrice ?? -1) - (a.output?.sellPrice ?? -1));
  if (craft.sort === "materials") recipes.sort((a,b) => (b.total ?? -1) - (a.total ?? -1));
  return `<div class="result-meta" role="status">${fmt(recipes.length)} crafting ${recipes.length === 1 ? "recipe" : "recipes"}</div>
    ${recipes.length ? `<div class="craft-recipes">${recipes.map(craftRow).join("")}</div>`
      : '<div class="empty"><h2>No crafting recipes match</h2><p>Try a different search or category.</p></div>'}`;
}

function craftRow({ recipe, output, materials, total }) {
  const item = output || recipe;
  const source = dexFact(recipe,"Obtained from");
  return `<article class="panel craft-recipe">
    <div class="craft-output">
      <button class="craft-output-art ${group(item.kind)[1]}" ${rarityArt(item)} data-open="${escape(item.id)}" aria-label="View ${escape(nameOf(item))}">${imageFor(item)}</button>
      <div>
        <p class="eyebrow">${escape(output?.subCategory || output?.category || "Inspo Card")}</p>
        <h2><button class="text-btn" data-open="${escape(item.id)}">${escape(nameOf(item))}</button></h2>
        ${output ? `<div class="craft-output-prices">
          ${Number.isFinite(output.sellPrice) ? `<span><small>Sell</small> ${priceMarkup(fmt(output.sellPrice))}</span>` : ""}
          ${Number.isFinite(output.buyPrice) ? `<span><small>Buy</small> ${priceMarkup(fmt(output.buyPrice))}</span>` : ""}
          <span><small>Makes</small> <strong>×${fmt(recipe.outputQty || 1)}</strong></span></div>` : ""}
        <button class="text-btn craft-inspo" data-open="${escape(recipe.id)}">Inspo Card</button>
        ${typeof source === "string" ? `<p class="craft-source">${escape(source)}</p>` : ""}
      </div>
    </div>
    <div class="craft-requirements">
      <h3>Materials</h3>
      <ul>${materials.map(({entry,qty,material}) => craftMaterialRow(entry,qty,material)).join("")}</ul>
      <div class="craft-row-footer">
        ${total === null ? '<span>Material sell total unrecorded</span>' : `<span>Material sell total ${priceMarkup(fmt(total))}</span>`}
        <button class="button outline" type="button" data-craft-add="${escape(recipe.id)}">Add to list</button>
      </div>
    </div>
  </article>`;
}

function craftingList(book = false) {
  const recipes = Object.entries(state.basket)
    .filter(([id,count]) => Number.isSafeInteger(count) && count > 0 && byId.get(id)?.materials?.length);
  const totals = new Map();
  for (const [id,batches] of recipes) {
    for (const {entry,material,qty} of craftMaterials(byId.get(id))) {
      const key = material.item?.id || JSON.stringify(material);
      const old = totals.get(key);
      totals.set(key,{entry,material,qty:(old?.qty || 0) + qty * batches});
    }
  }
  const combined = [...totals.values()];
  const total = materialSellTotal(combined);
  return `<details class="panel crafting-list" ${book || state.craftOpen ? "open" : ""}>
    <summary>Crafting list${recipes.length ? ` · ${recipes.length} ${recipes.length === 1 ? "recipe" : "recipes"}` : ""}</summary>
    <div class="crafting-list-body">
    ${recipes.length ? `<div class="two-col craft-grid">
      <div><h3>Recipes</h3>${recipes.map(([id,n]) => `<div class="craft-line">
        <button class="text-btn" data-open="${escape(id)}">${escape(nameOf(craftOutput(byId.get(id)) || byId.get(id)))}</button><span>× ${fmt(n)}</span>
        <button class="text-btn" data-remove-recipe="${escape(id)}" aria-label="Remove ${escape(nameOf(byId.get(id)))}">Remove</button></div>`).join("")}</div>
      <div class="craft-requirements"><h3>Combined materials</h3><ul>${combined.map(({entry,qty,material}) => craftMaterialRow(entry,qty,material)).join("")}</ul>
      ${total === null ? "" : `<p class="craft-row-footer">Material sell total ${priceMarkup(fmt(total))}</p>`}</div>
      </div>` : "<p class='muted'>Add a recipe to combine its materials with the rest of your list.</p>"}
    </div></details>`;
}

function updateCraftingList() {
  const list = $(".crafting-list");
  if (!list) return;
  list.outerHTML = craftingList(state.view === "craft" && state.bookPage === "materials");
}

function addCraftRecipe(id, batches) {
  const previous = state.basket[id] || 0;
  if (!byId.get(id)?.materials?.length || !Number.isSafeInteger(batches) || batches < 1
      || batches > 999 || !Number.isSafeInteger(previous + batches)) return;
  state.basket[id] = previous + batches;
  state.craftOpen = true;
  persist();
  updateCraftingList();
  notify("Added to your crafting list");
}

function handleCraftInput(input) {
  if (input.id !== "craft-query") return;
  craft.query = input.value;
  clearTimeout(craftTimer);
  craftTimer = setTimeout(() => {
    if ($("#craft-results")) $("#craft-results").innerHTML = craftResults();
  },140);
}

function handleCraftChange(input) {
  if (input.id === "craft-category") craft.category = input.value;
  else if (input.id === "craft-sort") craft.sort = input.value;
  else return;
  $("#craft-results").innerHTML = craftResults();
}
