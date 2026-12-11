"use strict";

const kitchenDishes = window.FIELD_KITCHEN;
const dishById = new Map(kitchenDishes.map((dish) => [dish.id,dish]));
const kitchen = { type:"", query:"" };
const kitchenQuotes = new Map();
let kitchenSearchTimer;
let kitchenComparisonOpener;

const dishName = (dish) => byId.has(dish.id) ? nameOf(byId.get(dish.id)) : dish.name;

function kitchenView() {
  return `<section class="kitchen-banner"><div><p class="eyebrow">STARSEA KITCHEN</p>
    <h1>Kitchen Menu</h1><p>Browse 155 dishes, look up their ingredients, and compare what your harvest could earn.</p></div>
    <div class="kitchen-banner-art" aria-hidden="true">${imageFor(byId.get("recipe.2010024"),true)}</div></section>
    ${kitchenMenu()}`;
}

function kitchenMenu() {
  const types = [...new Set(kitchenDishes.map((dish) => dish.type))].filter(Boolean).sort();
  return `<div class="filters kitchen-filters"><div class="filters-row">
      <label class="inline-search"><span class="search-icon" aria-hidden="true"></span><span class="sr-only">Search dishes or ingredients</span>
      <input id="kitchen-query" type="search" placeholder="Search dishes or ingredients…" value="${escape(kitchen.query)}"></label>
      <label class="select"><span class="sr-only">Dish type</span><select id="kitchen-type">
      ${gardenOptions([["","All dishes"],...types.map((type) => [type,type])],kitchen.type)}</select></label>
    </div></div>
    <p class="kitchen-note">Base prices are catalog values. The amount offered in-game can vary with ingredients, dish quality, and proficiency.</p>
    <div id="kitchen-results">${kitchenResults()}</div>`;
}

function kitchenResults() {
  const matches = kitchenDishes.filter((dish) => (!kitchen.type || kitchen.type === dish.type)
    && matchesWords([dishName(dish),dish.name,dish.ingredients,dish.category,dish.cookware,dish.type].join(" "),kitchen.query));
  return `<p class="result-meta" role="status">${matches.length} ${matches.length === 1 ? "dish" : "dishes"}</p>
    ${matches.length ? `<div class="kitchen-grid">${matches.map((dish) => {
      const entry = byId.get(dish.id);
      return `<article class="dish-card"><button class="dish-open" data-open="${escape(dish.id)}">
        <span class="dish-art ${dish.type === "Drink" ? "mint" : dish.type === "Dessert" ? "rose" : "butter"}">${entry ? imageFor(entry) : ""}</span>
        <span class="dish-copy"><span class="dish-type">${escape(dish.type)}${dish.category ? ` · ${escape(dish.category)}` : ""}</span>
        <strong>${escape(dishName(dish))}</strong><span class="dish-ingredients">${escape(dish.ingredients || "Ingredients unrecorded")}</span>
        <span class="dish-price"><small>Base price</small>${priceMarkup(fmt(dish.price))}</span></span>
      </button><div class="dish-actions">${kitchenCompareButton(dish)}</div></article>`;
    }).join("")}</div>` : `<div class="empty"><h2>No dishes match</h2><p>Try a different ingredient or dish type.</p></div>`}`;
}

function kitchenDishDetails(dish) {
  return `<section class="entry-reference kitchen-entry"><h3>Kitchen details</h3>
    <div class="kitchen-detail-facts"><span>Base price ${priceMarkup(fmt(dish.price))}</span>
    ${dish.chef ? `<span>Chef level ${escape(dish.chef)}</span>` : ""}
    ${dish.cookware ? `<span>${escape(dish.cookware)}</span>` : ""}</div>
    ${dish.ingredients ? `<p><strong>Ingredients</strong> ${escape(dish.ingredients)}</p>` : ""}
    ${kitchenCompareButton(dish)}</section>`;
}

function kitchenCompareButton(dish) {
  return `<button class="button outline dish-compare" type="button" data-kitchen-dish="${escape(dish.id)}"
    aria-haspopup="dialog" aria-label="Sell or cook? ${escape(dishName(dish))}">Sell or cook?</button>`;
}

function kitchenCompare(dish, { raw, cooked }) {
  const ingredients = entries.filter((entry) => ["crop","forage","critter"].includes(entry.kind) && Number.isFinite(entry.sellPrice))
    .sort((a,b) => nameOf(a).localeCompare(nameOf(b)));
  return `<section class="kitchen-compare">
      <p class="eyebrow">SELL OR COOK?</p>
      <h2 id="kitchen-comparison-title">${escape(dishName(dish))}</h2>
      <p class="comparison-reference">${priceMarkup(fmt(dish.price))} catalog base price per dish${dish.ingredients ? ` · ${escape(dish.ingredients)}` : ""}</p>
      <p>Compare the same batch. The cooked total starts at the base price for one dish. Adjust it for your batch size or actual sell price.</p>
      <div class="quote-fields">
        <label>Raw ingredients total<input id="raw-quote" type="number" min="0" max="1000000000" step="1" inputmode="numeric" placeholder="Dough" value="${escape(raw)}"></label>
        <label>Cooked batch total<input id="cooked-quote" type="number" min="0" max="1000000000" step="1" inputmode="numeric" placeholder="Dough" value="${escape(cooked)}"></label>
      </div>
      <div id="kitchen-answer" role="status">${kitchenAnswer(raw,cooked)}</div>
      <details class="kitchen-helper"><summary>Add raw ingredients from the catalog</summary>
        <div class="ingredient-add"><label>Ingredient<select id="raw-ingredient">
        ${gardenOptions([["","Choose an ingredient"],...ingredients.map((entry) => [entry.id,`${nameOf(entry)} · ${fmt(entry.sellPrice)} Dough`])],"")}</select></label>
        <label>Quantity<input id="raw-ingredient-qty" type="number" min="1" max="9999" step="1" inputmode="numeric" value="1"></label>
        <button type="button" class="button outline" data-add-raw>Add to raw total</button></div>
        <p id="kitchen-helper-status" role="status"></p>
        <p>Uses recorded base prices. Edit the raw total if your current offers are different.</p>
      </details>
    </section>`;
}

function quoteValue(value) {
  const number = Number(value);
  return value !== "" && Number.isInteger(number) && number >= 0 && number <= 1000000000 ? number : null;
}

function kitchenAnswer(rawQuote, cookedQuote) {
  const raw = quoteValue(rawQuote), cooked = quoteValue(cookedQuote);
  if (raw === null || cooked === null) return "<p>Enter both totals to compare.</p>";
  const difference = cooked - raw;
  return `<p><strong>${difference === 0 ? "Same payout" : difference > 0 ? "Cooking pays more" : "Selling raw pays more"}</strong>
    ${difference ? ` · ${priceMarkup(fmt(Math.abs(difference)))} difference` : ` · ${priceMarkup(fmt(raw))} each way`}</p>`;
}

function openKitchenComparison(id, opener) {
  const dish = dishById.get(id);
  if (!dish) return;
  const dialog = $("#kitchen-comparison");
  const quote = kitchenQuotes.get(id) || { raw:"", cooked:String(dish.price) };
  kitchenComparisonOpener = opener;
  dialog.dataset.dish = id;
  $("#kitchen-comparison-content").innerHTML = kitchenCompare(dish,quote);
  dialog.showModal();
  dialog.scrollTop = 0;
}

function updateKitchenQuote() {
  const raw = $("#raw-quote").value, cooked = $("#cooked-quote").value;
  kitchenQuotes.set($("#kitchen-comparison").dataset.dish, { raw,cooked });
  $("#kitchen-answer").innerHTML = kitchenAnswer(raw,cooked);
}

function addKitchenIngredient() {
  const item = byId.get($("#raw-ingredient").value);
  const qty = Number($("#raw-ingredient-qty").value);
  const input = $("#raw-quote");
  const status = $("#kitchen-helper-status");
  const raw = input.value === "" && !input.validity.badInput ? 0 : quoteValue(input.value);
  if (!Number.isFinite(item?.sellPrice) || !Number.isInteger(qty) || qty < 1 || qty > 9999) {
    status.textContent = "Choose an ingredient and a whole quantity from 1 to 9,999.";
    return;
  }
  const total = raw === null ? null : raw + item.sellPrice * qty;
  if (total === null || total > 1000000000) {
    status.textContent = "Enter a valid raw total before adding more ingredients.";
    return;
  }
  input.value = String(total);
  status.textContent = `Added ${fmt(item.sellPrice * qty)} Dough.`;
  updateKitchenQuote();
}

function handleKitchenInput(input) {
  if (input.id === "kitchen-query") {
    kitchen.query = input.value;
    clearTimeout(kitchenSearchTimer);
    kitchenSearchTimer = setTimeout(() => {
      if ($("#kitchen-results")) $("#kitchen-results").innerHTML = kitchenResults();
    },140);
  }
}

function handleKitchenChange(input) {
  if (input.id !== "kitchen-type") return;
  kitchen.type = input.value;
  $("#kitchen-results").innerHTML = kitchenResults();
}

const kitchenComparison = document.getElementById("kitchen-comparison");
kitchenComparison.addEventListener("input", (event) => {
  if (["raw-quote","cooked-quote"].includes(event.target.id)) updateKitchenQuote();
});
kitchenComparison.addEventListener("click", (event) => {
  if (event.target === kitchenComparison) kitchenComparison.close();
  if (event.target.closest("[data-add-raw]")) addKitchenIngredient();
});

kitchenComparison.addEventListener("close", () => {
  if (kitchenComparisonOpener?.isConnected) kitchenComparisonOpener.focus();
  kitchenComparisonOpener = null;
});
