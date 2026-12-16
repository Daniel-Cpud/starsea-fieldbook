"use strict";

const kitchenDishes = window.FIELD_KITCHEN;
const dishById = new Map(kitchenDishes.map((dish) => [dish.id,dish]));
const kitchen = { type:"", query:"", effect:"", picker:null };
const kitchenDrafts = new Map();
const kitchenSlots = new Map();
const proficiencyBonuses = [0,10,15,20];
let kitchenSearchTimer;
let kitchenIngredientIndex;

const dishName = (dish) => byId.has(dish.id) ? nameOf(byId.get(dish.id)) : dish.name;

const supplementalIngredients = [
  ["bamboo-shoot","Bamboo Shoot",2,1,["bamboo-shoot","vegetables"]],
  ["cactus-fruit","Cactus Fruit",2,1,["cactus-fruit","fruit"]],
  ["mango","Mango",2,1,["mango","fruit"]],
  ["plum","Plum",2,1,["plum","fruit"]],
  ["garlic","Garlic",12,1,["garlic","vegetables"]],
  ["plump-garlic","Plump Garlic",25,2,["garlic","vegetables"]],
  ["strange-garlic","Strange Garlic",25,2,["garlic","vegetables"]],
  ["dreamcrown-garlic","Dreamcrown Garlic",150,3,["garlic","vegetables"]]
].map(([key,title,sellPrice,cookingGrade,tags]) => ({
  id:"ingredient." + key, name:{eng:title}, sellPrice, cookingGrade,
  art:"art/kitchen-" + key + ".png", countsAs:tags.map((tag) => ({key:tag}))
}));

const temporaryEffectInfo = {
  "Quick Tilling I": {description:"Tilling soil and transplanting plants goes faster.", meta:"40 seconds"},
  "Quick Tilling II": {description:"Tilling soil and transplanting plants goes faster.", meta:"70 seconds"},
  "Quick Tilling III": {description:"Tilling soil and transplanting plants goes faster.", meta:"100 seconds"},
  "Lightfoot I": {description:"Creatures are harder to startle, which helps with bug catching and beachcombing.", meta:"25 seconds"},
  "Lightfoot II": {description:"Creatures are harder to startle, which helps with bug catching and beachcombing.", meta:"40 seconds"},
  "Lightfoot III": {description:"Creatures are harder to startle, which helps with bug catching and beachcombing.", meta:"60 seconds"},
  "Angler's Strength I": {description:"Tough freshwater fish bite more easily and tough saltwater fish are easier to reel in.", meta:"25 seconds"},
  "Angler's Strength II": {description:"Tough freshwater fish bite more easily and tough saltwater fish are easier to reel in.", meta:"40 seconds"},
  "Angler's Strength III": {description:"Tough freshwater fish bite more easily and tough saltwater fish are easier to reel in.", meta:"60 seconds"},
  "Spreading Joy I": {description:"Gives back 30 Strength when gifting the dish.", meta:"Gift effect"},
  "Spreading Joy II": {description:"Gives back 50 Strength when gifting the dish.", meta:"Gift effect"},
  "Power Spread I": {description:"One watering or fertilizing covers up to 12 nearby plots.", meta:"4 uses"},
  "Power Spread II": {description:"One watering or fertilizing covers up to 12 nearby plots.", meta:"8 uses"},
  "Power Spread III": {description:"One watering or fertilizing covers up to 12 nearby plots.", meta:"10 uses"},
  "Mighty Strike I": {description:"One hit on a tree or ore deposit knocks out everything it has left.", meta:"6 uses"},
  "Mighty Strike II": {description:"One hit on a tree or ore deposit knocks out everything it has left.", meta:"9 uses"},
  "Mighty Strike III": {description:"One hit on a tree or ore deposit knocks out everything it has left.", meta:"15 uses"}
};

const temporaryEffectOverrides = {
  "recipe.2010025":"Power Spread I",
  "recipe.2010030":"Mighty Strike I",
  "recipe.2010032":"Power Spread I",
  "recipe.2010045":"Angler's Strength II",
  "recipe.2010048":"Power Spread I",
  "recipe.2010050":"Angler's Strength III",
  "recipe.2010055":"Angler's Strength III",
  "recipe.2010057":"Mighty Strike I",
  "recipe.2010058":"Mighty Strike II",
  "recipe.2010061":"Quick Tilling I",
  "recipe.2010062":"Quick Tilling III",
  "recipe.2010066":"Angler's Strength I",
  "recipe.2010075":"Power Spread I",
  "recipe.2010077":"Mighty Strike I",
  "recipe.2010078":"Power Spread I",
  "recipe.2010081":"Lightfoot II",
  "recipe.2010082":"Quick Tilling III",
  "recipe.2010083":"Mighty Strike III",
  "recipe.2010084":"Quick Tilling III",
  "recipe.2010085":"Angler's Strength III",
  "recipe.2010086":"Power Spread III",
  "recipe.2010088":"Power Spread III",
  "recipe.2010092":"Power Spread I",
  "recipe.2010106":"Power Spread I",
  "recipe.2010113":"Power Spread I",
  "recipe.2010117":"Quick Tilling II",
  "recipe.2010300":"Angler's Strength I",
  "recipe.2010301":"Angler's Strength I",
  "recipe.2010308":"Quick Tilling II",
  "recipe.2010313":"Power Spread II",
  "recipe.2010317":"Quick Tilling I",
  "recipe.2010319":"Power Spread II",
  "recipe.2010329":"Power Spread III",
  "recipe.2010332":"Power Spread III",
  "recipe.2010336":"Quick Tilling II",
  "recipe.2010500":"Quick Tilling II"
};

const temporaryEffectOrder = [
  "Quick Tilling I", "Quick Tilling II", "Quick Tilling III",
  "Lightfoot I", "Lightfoot II", "Lightfoot III",
  "Angler's Strength I", "Angler's Strength II", "Angler's Strength III",
  "Power Spread I", "Power Spread II", "Power Spread III",
  "Mighty Strike I", "Mighty Strike II", "Mighty Strike III",
  "Spreading Joy I", "Spreading Joy II"
];

function temporaryEffectsFor(dish) {
  const names = String(temporaryEffectOverrides[dish.id] || dish.effects || "").split(/\s*,\s*/).filter(Boolean);
  return [...new Set(names)].map((name) => ({
    name,
    info:temporaryEffectInfo[name] || {description:"Effect details are not available in the catalog.", meta:""}
  }));
}

function kitchenEffectFilters() {
  const counts = new Map();
  let withoutEffect = 0;
  kitchenDishes.forEach((dish) => {
    const effects = temporaryEffectsFor(dish);
    if (!effects.length) withoutEffect += 1;
    effects.forEach(({name}) => counts.set(name,(counts.get(name) || 0) + 1));
  });
  const names = [...counts.keys()].sort((a,b) => {
    const ai = temporaryEffectOrder.indexOf(a);
    const bi = temporaryEffectOrder.indexOf(b);
    if (ai < 0 && bi < 0) return a.localeCompare(b);
    if (ai < 0) return 1;
    if (bi < 0) return -1;
    return ai - bi;
  });
  return `<div class="kitchen-effect-filter"><span class="kitchen-effect-filter-label">Temporary skill</span>
    <div class="segments kitchen-effects" aria-label="Temporary skill granted by food">
      <button type="button" data-kitchen-effect="" aria-pressed="${!kitchen.effect}">All skills <span class="chip-count">${kitchenDishes.length}</span></button>
      ${names.map((name) => `<button type="button" data-kitchen-effect="${escape(name)}" aria-pressed="${kitchen.effect === name}">${escape(name)} <span class="chip-count">${counts.get(name)}</span></button>`).join("")}
      <button type="button" data-kitchen-effect="__none" aria-pressed="${kitchen.effect === "__none"}">No skill <span class="chip-count">${withoutEffect}</span></button>
    </div></div>`;
}

function kitchenIngredients() {
  if (!kitchenIngredientIndex) {
    kitchenIngredientIndex = [...entries, ...supplementalIngredients].filter((entry) =>
      Number.isFinite(entry.sellPrice) && (entry.countsAs?.length || entry.classKey)).map((entry) => {
        const tags = new Set((entry.countsAs || []).map(({key}) => key));
        if (entry.slug) tags.add(entry.slug);
        if (entry.classKey) {
          tags.add(entry.classKey);
          if (entry.category === "fish") tags.add("fish");
          if (entry.category === "critter") tags.add("seafood");
        }
        if (tags.has("meat") || tags.has("seafood")) tags.add("meat-dish");
        if (tags.has("vegetables") || tags.has("meat-dish")) tags.add("vegetable-meat-dish");
        return {entry,tags,grade:entry.cookingGrade || entry.rarity || 1};
      });
  }
  return kitchenIngredientIndex;
}

function ingredientSlots(dish) {
  if (!kitchenSlots.has(dish.id)) {
    const slots = (dish.ingredients || "").split(/\s*\+\s*/).filter(Boolean).map((label) => {
      const match = /\s+\((Rare|Stellar)\)$/i.exec(label);
      const grade = match ? (match[1].toLowerCase() === "rare" ? 2 : 3) : 1;
      const keys = label.replace(/\s+\((Rare|Stellar)\)$/i,"").split(/\s*\/\s*/).map((name) =>
        name.toLowerCase().replace(/\s+/g,"-").replace(/^vegetable$/,"vegetables"));
      const choices = kitchenIngredients().filter((ingredient) =>
        ingredient.grade === grade && keys.some((key) => ingredient.tags.has(key)))
        .map(({entry}) => entry).sort((a,b) => a.sellPrice - b.sellPrice || a.name.eng.localeCompare(b.name.eng));
      return { label,choices };
    });
    kitchenSlots.set(dish.id,slots);
  }
  return kitchenSlots.get(dish.id);
}

function kitchenDraft(dish) {
  if (!kitchenDrafts.has(dish.id)) {
    kitchenDrafts.set(dish.id,{ picks:ingredientSlots(dish).map(({choices}) => choices[0]), raw:"", cooked:"" });
  }
  return kitchenDrafts.get(dish.id);
}

function kitchenView(book = false) {
  const types = [...new Set(kitchenDishes.map((dish) => dish.type))].filter(Boolean).sort();
  return `${book ? "" : `<section class="kitchen-banner"><div><p class="eyebrow">STARSEA KITCHEN</p>
    <h1>Kitchen Menu</h1><p>Choose your ingredients and compare raw and cooked prices at every proficiency level.</p></div>
    <div class="kitchen-banner-art" aria-hidden="true">${imageFor(byId.get("recipe.2010024"),true)}</div></section>`}
    <div class="filters kitchen-filters">
      <label class="inline-search"><span class="search-icon" aria-hidden="true"></span><span class="sr-only">Search dishes or ingredients</span>
      <input id="kitchen-query" type="search" placeholder="Search dishes or ingredients…" value="${escape(kitchen.query)}"></label>
      <div class="segments kitchen-types" aria-label="Dish type">${["",...types].map((type) =>
        `<button type="button" data-kitchen-type="${escape(type)}" aria-pressed="${type === kitchen.type}">${escape(type || "All dishes")}</button>`).join("")}</div>
      ${kitchenEffectFilters()}
    </div>
    <p class="kitchen-note">Estimates use catalog ingredient values and the dish’s proficiency bonus. Actual prices can vary with item quality, market offers, and cooking outcomes.</p>
    <div id="kitchen-results">${kitchenResults()}</div>`;
}

function kitchenResults() {
  const matches = kitchenDishes.filter((dish) => {
    if (kitchen.type && kitchen.type !== dish.type) return false;
    const effects = temporaryEffectsFor(dish);
    if (kitchen.effect === "__none" && effects.length) return false;
    if (kitchen.effect && kitchen.effect !== "__none" && !effects.some(({name}) => name === kitchen.effect)) return false;
    const effectText = effects.map(({name,info}) => `${name} ${info.description}`).join(" ");
    return matchesWords([dishName(dish),dish.name,dish.ingredients,dish.category,dish.cookware,dish.type,effectText].join(" "),kitchen.query);
  });
  const effectLabel = kitchen.effect === "__none" ? "no temporary skill" : kitchen.effect;
  return `<p class="result-meta" role="status">${matches.length} ${matches.length === 1 ? "dish" : "dishes"}${effectLabel ? ` - ${escape(effectLabel)}` : ""}</p>
    ${matches.length ? `<div class="kitchen-rows">${matches.map(kitchenRow).join("")}</div>`
      : '<div class="empty"><h2>No dishes match</h2><p>Try a different ingredient or dish type.</p></div>'}`;
}

function ingredientArt(entry) {
  if (!entry) return "";
  return entry.art ? `<img src="${escape(entry.art)}" loading="lazy" decoding="async" alt="">` : imageFor(entry);
}

function kitchenSlot(dish, index, slot, entry) {
  const expanded = kitchen.picker?.dish === dish.id && kitchen.picker.index === index;
  return `<button type="button" class="kitchen-slot" data-ingredient-slot="${index}" aria-expanded="${expanded}"
      ${slot.choices.length ? "" : "disabled"}>
    <span class="mini-art mint" ${rarityArt(entry)}>${ingredientArt(entry)}</span>
    <span><small>${escape(slot.label)}</small><strong>${escape(nameOf(entry) || "No catalog match")}</strong>
      ${entry ? `<small>${priceMarkup(fmt(entry.sellPrice))}</small>` : ""}</span></button>`;
}

function kitchenRow(dish) {
  const entry = byId.get(dish.id);
  const title = dishName(dish);
  const draft = kitchenDraft(dish);
  const slots = ingredientSlots(dish);
  const effects = temporaryEffectsFor(dish);
  return `<article class="dish-card kitchen-row" data-kitchen-row="${escape(dish.id)}">
    <div class="recipe-overview">
      <div class="dish-summary">
      <button class="dish-open" type="button" data-open="${escape(dish.id)}">
        <span class="dish-art" ${rarityArt(entry)}>${entry ? imageFor(entry) : ""}</span>
        <span class="dish-copy"><span class="dish-type">${escape([dish.type,dish.category].filter(Boolean).join(" · "))}</span>
        <strong>${escape(title)}</strong>
        <small>${escape([dish.cookware,dish.chef ? `Chef Lv. ${dish.chef}` : ""].filter(Boolean).join(" · "))}</small></span>
      </button>
        <div class="dish-effects" aria-label="Temporary skills for ${escape(title)}">
          <span class="dish-effects-label">Temporary skill</span>
          ${effects.length ? effects.map(({name,info}) => `<div class="dish-effect">
            <div class="dish-effect-head"><strong>${escape(name)}</strong>
            ${info.meta ? `<span class="dish-effect-meta">${escape(info.meta)}</span>` : ""}</div>
            <p>${escape(info.description)}</p></div>`).join("")
            : '<p class="dish-effects-empty">No temporary skill</p>'}
        </div>
      </div>
      <div class="kitchen-slot-list" aria-label="Ingredients for ${escape(title)}">${slots.length
        ? slots.map((slot,index) => kitchenSlot(dish,index,slot,draft.picks[index])).join("")
        : "<p>Miracle Feast recipes can occur as bonus outcomes. They have no fixed ingredient list.</p>"}</div>
      <div class="kitchen-verdict" aria-live="polite">${kitchenVerdict(dish,draft)}</div>
    </div>
    <div class="ingredient-picker-host">${kitchen.picker?.dish === dish.id ? ingredientPicker(dish) : ""}</div>
    ${slots.length ? `<details class="kitchen-prices">
      <summary>Compare actual sale quotes</summary>
      <div class="kitchen-price-options">
      <label>Raw sale quote<input type="number" min="0" max="1000000000" step="1" inputmode="numeric" data-kitchen-quote="raw" placeholder="Catalog sum" value="${escape(draft.raw)}"></label>
      <label>Cooked sale quote<input type="number" min="0" max="1000000000" step="1" inputmode="numeric" data-kitchen-quote="cooked" placeholder="Estimated value" value="${escape(draft.cooked)}"></label>
      </div>
      <p class="kitchen-note">Use quotes for one dish and the same set of ingredients. A cooked quote gives a separate comparison beside the proficiency estimates.</p>
      </details>` : ""}</article>`;
}

function kitchenDishDetails(dish) {
  return `<section class="entry-reference kitchen-entry"><h3>Kitchen details</h3>
    <div class="kitchen-detail-facts"><span>Catalog base ${priceMarkup(fmt(dish.price))}</span>
    ${dish.chef ? `<span>Chef level ${escape(dish.chef)}</span>` : ""}
    ${dish.cookware ? `<span>${escape(dish.cookware)}</span>` : ""}</div>
    ${dish.ingredients ? `<p><strong>Ingredients</strong> ${escape(dish.ingredients)}</p>` : ""}
    <button class="button outline" type="button" data-kitchen-recipe="${escape(dish.id)}">Compare in Kitchen Menu</button></section>`;
}

function saleQuote(value) {
  const price = Number(value);
  return value !== "" && Number.isInteger(price) && price >= 0 && price <= 1_000_000_000 ? price : null;
}

function ingredientPrice(picks) {
  return picks.length && picks.every(Boolean) ? picks.reduce((sum,entry) => sum + entry.sellPrice,0) : null;
}

function estimatedCookingPrice(raw,level) {
  return raw === null ? null : raw + Math.floor(raw * proficiencyBonuses[level - 1] / 100);
}

function cheapestCookingPicks(dish) {
  const slots = ingredientSlots(dish);
  if (!slots.length || slots.some(({choices}) => !choices.length)) return [];
  return slots.map(({choices}) => choices[0]);
}

function bestCookingPicks(dish) {
  const slots = ingredientSlots(dish);
  if (!slots.length || slots.some(({choices}) => !choices.length)) return [];
  const highest = slots.map(({choices}) => choices.at(-1));
  const cheapest = cheapestCookingPicks(dish);
  const top = proficiencyBonuses.length;
  const margin = (picks) => {
    const raw = ingredientPrice(picks);
    return estimatedCookingPrice(raw,top) - raw;
  };
  return margin(highest) > margin(cheapest) ? highest : cheapest;
}

function comboEstimate(picks) {
  const raw = ingredientPrice(picks);
  if (raw === null) return null;
  const cooked = estimatedCookingPrice(raw,proficiencyBonuses.length);
  return { raw, cooked, gain:cooked - raw };
}

function comboAction(label, attribute, picks) {
  const estimate = comboEstimate(picks);
  const detail = estimate ? `<small class="kitchen-combo-note">Raw ${fmt(estimate.raw)} · Cook Lv${proficiencyBonuses.length} ~${fmt(estimate.cooked)} · +${fmt(estimate.gain)}</small>` : "";
  return `<button type="button" class="button outline kitchen-suggest" ${attribute}>${escape(label)}${detail}</button>`;
}

function proficiencyChart(raw,catalogSum) {
  const values = proficiencyBonuses.map((_,index) => estimatedCookingPrice(catalogSum,index + 1));
  const max = Math.max(1,raw,...values);
  return `<div class="proficiency-chart">
    <p>Raw ${priceMarkup(fmt(raw))}</p>
    <table aria-label="Raw versus cooked by proficiency">
      <thead><tr><th scope="col">Level</th><th scope="col">Cooked est.</th><th scope="col">Better</th></tr></thead>
      <tbody>${values.map((cooked,index) => {
        const diff = cooked - raw;
        const verdict = diff > 0 ? "Cook" : diff < 0 ? "Sell raw" : "Tie";
        const tint = diff > 0 ? "cook" : diff < 0 ? "raw" : "tie";
        const width = Math.round(100 * cooked / max);
        return `<tr><th scope="row">Lv. ${index + 1} <small>+${proficiencyBonuses[index]}%</small></th>
          <td class="proficiency-price" style="--payout-width:${width}%">${fmt(cooked)} <span class="sr-only">Dough</span></td>
          <td class="proficiency-result ${tint}">${verdict}${diff ? ` <small>+${fmt(Math.abs(diff))}</small>` : ""}</td></tr>`;
      }).join("")}</tbody>
    </table></div>`;
}

function kitchenVerdict(dish,draft) {
  const catalogSum = ingredientPrice(draft.picks);
  const rawQuote = saleQuote(draft.raw);
  const cookedQuote = saleQuote(draft.cooked);
  if (catalogSum === null) return `<p>${draft.picks.length
    ? "Some ingredient values are missing. Enter both sale quotes to compare."
    : `Catalog value ${priceMarkup(fmt(dish.price))}`}</p>
    ${!draft.picks.length || rawQuote === null || cookedQuote === null
      ? "" : kitchenPayout(dish,rawQuote,cookedQuote)}`;
  const raw = rawQuote ?? catalogSum;
  const best = bestCookingPicks(dish);
  const cheapest = cheapestCookingPicks(dish);
  const suggested = best.some((entry,index) => entry.id !== draft.picks[index]?.id);
  const sameCombo = !cheapest.length || best.every((entry,index) => entry.id === cheapest[index]?.id);
  const actions = sameCombo
    ? (suggested ? comboAction("Use best estimated combo","data-best-ingredients",best) : "")
    : `<div class="kitchen-combo-actions">${comboAction("Use best estimated combo","data-best-ingredients",best)}${comboAction("Use lowest-cost combo","data-cheapest-ingredients",cheapest)}</div>
      <span class="kitchen-combo-note">Best estimated maximizes payout; lowest-cost minimizes raw material value.</span>`;
  return `${proficiencyChart(raw,catalogSum)}
    ${cookedQuote !== null ? kitchenPayout(dish,raw,cookedQuote) : ""}
    ${actions}`;
}

function kitchenPayout(dish, raw, cooked) {
  const diff = cooked - raw;
  const verdict = diff > 0 ? "Cook" : diff < 0 ? "Sell raw" : "Same payout";
  const art = diff > 0 ? pngMarkup(dish.id) : pngMarkup("currency.200002");
  const amount = (price) => `${priceMarkup(fmt(price))}`;
  return `<div class="kitchen-payouts">
    <span>Raw ${amount(raw)}</span><span>Cooked quote ${amount(cooked)}</span>
    </div><div class="kitchen-stamp ${diff > 0 ? "cook" : diff < 0 ? "raw" : "tie"}">
    <span class="mini-art" ${rarityArt(byId.get(diff > 0 ? dish.id : "currency.200002"))} aria-hidden="true">${art}</span><strong>${verdict}</strong>
    ${diff ? `<small>+${fmt(Math.abs(diff))} Dough</small>` : ""}</div>`;
}

function ingredientPicker(dish) {
  const index = kitchen.picker.index;
  const slot = ingredientSlots(dish)[index];
  return `<section class="ingredient-picker" aria-label="Choose ${escape(slot.label)}">
    <header><h3>Choose ${escape(slot.label)}</h3><button type="button" class="button outline" data-close-ingredients>Done</button></header>
    ${slot.choices.length > 6 ? `<label class="inline-search"><span class="search-icon" aria-hidden="true"></span><span class="sr-only">Search compatible ingredients</span>
      <input id="ingredient-picker-query" type="search" placeholder="Search compatible ingredients…" value="${escape(kitchen.picker.query)}"></label>` : ""}
    <div class="ingredient-choices">${ingredientChoices(dish)}</div></section>`;
}

function ingredientChoices(dish) {
  const {index,query} = kitchen.picker;
  const current = kitchenDraft(dish).picks[index];
  const choices = ingredientSlots(dish)[index].choices.filter((entry) =>
    matchesWords(`${nameOf(entry)} ${entry.name.eng}`,query));
  return choices.length ? `<ul class="ingredient-choice-list">${choices.map((entry) => `<li>
    <button type="button" data-ingredient-choice="${escape(entry.id)}" aria-pressed="${entry === current}">
      <span class="mini-art mint" ${rarityArt(entry)}>${ingredientArt(entry)}</span>
      <span><strong>${escape(nameOf(entry))}</strong><small>${priceMarkup(fmt(entry.sellPrice))}</small></span>
    </button></li>`).join("")}</ul>` : "<p>No compatible ingredients match this search.</p>";
}

function kitchenRowElement(id) {
  return document.querySelector(`[data-kitchen-row="${CSS.escape(id)}"]`);
}

function closeIngredientPicker() {
  if (!kitchen.picker) return;
  const {dish,index} = kitchen.picker;
  const row = kitchenRowElement(dish);
  kitchen.picker = null;
  if (!row) return;
  row.querySelector(".ingredient-picker-host").innerHTML = "";
  row.querySelector(`[data-ingredient-slot="${index}"]`)?.setAttribute("aria-expanded","false");
}

function updateKitchenPicks(dish,row,focusIndex) {
  const draft = kitchenDraft(dish);
  draft.raw = "";
  draft.cooked = "";
  row.querySelectorAll("[data-kitchen-quote]").forEach((input) => { input.value = ""; });
  row.querySelector(".kitchen-slot-list").innerHTML = ingredientSlots(dish)
    .map((slot,index) => kitchenSlot(dish,index,slot,draft.picks[index])).join("");
  row.querySelector(".kitchen-verdict").innerHTML = kitchenVerdict(dish,draft);
  row.querySelector(`[data-ingredient-slot="${focusIndex}"]`)?.focus({preventScroll:true});
}

function handleKitchenClick(button) {
  if ("kitchenType" in button.dataset) {
    clearTimeout(kitchenSearchTimer);
    closeIngredientPicker();
    kitchen.type = button.dataset.kitchenType;
    for (const filter of document.querySelectorAll("[data-kitchen-type]")) {
      filter.setAttribute("aria-pressed",String(filter === button));
    }
    $("#kitchen-results").innerHTML = kitchenResults();
    return;
  }
  if ("kitchenEffect" in button.dataset) {
    clearTimeout(kitchenSearchTimer);
    closeIngredientPicker();
    kitchen.effect = button.dataset.kitchenEffect;
    for (const filter of document.querySelectorAll("[data-kitchen-effect]")) {
      filter.setAttribute("aria-pressed",String(filter === button));
    }
    $("#kitchen-results").innerHTML = kitchenResults();
    return;
  }
  const row = button.closest("[data-kitchen-row]");
  if (!row) return;
  const dish = dishById.get(row.dataset.kitchenRow);
  const draft = kitchenDraft(dish);
  if ("ingredientSlot" in button.dataset) {
    const index = Number(button.dataset.ingredientSlot);
    const alreadyOpen = kitchen.picker?.dish === dish.id && kitchen.picker.index === index;
    closeIngredientPicker();
    if (alreadyOpen) return;
    kitchen.picker = {dish:dish.id,index,query:""};
    button.setAttribute("aria-expanded","true");
    row.querySelector(".ingredient-picker-host").innerHTML = ingredientPicker(dish);
    (row.querySelector("#ingredient-picker-query") || row.querySelector("[data-ingredient-choice]"))?.focus();
  } else if (button.hasAttribute("data-close-ingredients")) {
    const index = kitchen.picker.index;
    closeIngredientPicker();
    row.querySelector(`[data-ingredient-slot="${index}"]`)?.focus();
  } else if (button.dataset.ingredientChoice && kitchen.picker?.dish === dish.id) {
    const index = kitchen.picker.index;
    const entry = ingredientSlots(dish)[index].choices.find((item) => item.id === button.dataset.ingredientChoice);
    if (!entry) return;
    closeIngredientPicker();
    draft.picks[index] = entry;
    updateKitchenPicks(dish,row,index);
  } else if (button.hasAttribute("data-best-ingredients")) {
    closeIngredientPicker();
    draft.picks = bestCookingPicks(dish);
    updateKitchenPicks(dish,row,0);
  } else if (button.hasAttribute("data-cheapest-ingredients")) {
    closeIngredientPicker();
    draft.picks = cheapestCookingPicks(dish);
    updateKitchenPicks(dish,row,0);
  }
}

function handleKitchenInput(input) {
  if (input.id === "kitchen-query") {
    closeIngredientPicker();
    kitchen.query = input.value;
    clearTimeout(kitchenSearchTimer);
    kitchenSearchTimer = setTimeout(() => {
      if ($("#kitchen-results")) {
        closeIngredientPicker();
        $("#kitchen-results").innerHTML = kitchenResults();
      }
    },140);
  } else if (input.id === "ingredient-picker-query" && kitchen.picker) {
    kitchen.picker.query = input.value;
    kitchenRowElement(kitchen.picker.dish).querySelector(".ingredient-choices").innerHTML = ingredientChoices(dishById.get(kitchen.picker.dish));
  } else if (input.dataset.kitchenQuote) {
    const row = input.closest("[data-kitchen-row]");
    const dish = dishById.get(row.dataset.kitchenRow);
    const draft = kitchenDraft(dish);
    draft[input.dataset.kitchenQuote] = input.value;
    row.querySelector(".kitchen-verdict").innerHTML = kitchenVerdict(dish,draft);
  }
}

function openKitchenRecipe(id) {
  const dish = dishById.get(id);
  if (!dish) return;
  if ($("#entry-dialog").open) $("#entry-dialog").close();
  if (!kitchenRowElement(id)) {
    const index = kitchenDishes.indexOf(dish);
    const spread = Math.floor(index / bookSpreadSize) + 1;
    navigate("kitchen",{bookPage:`recipes~${spread}`});
    openBookRecord("kitchen","recipes",index);
  }
  requestAnimationFrame(() => {
    const row = kitchenRowElement(id);
    if (!row) return;
    const details = row.closest("details");
    if (details) details.open = true;
    row.querySelector(".dish-open")?.focus();
  });
}
