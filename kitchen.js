"use strict";

const kitchenDishes = window.FIELD_KITCHEN;
const dishById = new Map(kitchenDishes.map((dish) => [dish.id,dish]));
const kitchen = { tab:"menu", type:"", query:"", dish:"", raw:"", cooked:"", ingredient:"", qty:"1" };
let kitchenSearchTimer;

const dishName = (dish) => byId.has(dish.id) ? nameOf(byId.get(dish.id)) : dish.name;

function kitchenView() {
  const tabs = [["menu","Recipe menu"],["compare","Sell or cook?"]];
  return `<section class="kitchen-banner"><div><p class="eyebrow">STARSEA KITCHEN</p>
    <h1>Kitchen Menu</h1><p>Browse 155 dishes, look up their ingredients, and compare what your harvest could earn.</p></div>
    <div class="kitchen-banner-art" aria-hidden="true">${imageFor(byId.get("recipe.2010024"),true)}</div></section>
    <div class="segments kitchen-tabs" aria-label="Kitchen tools">
      ${tabs.map(([key,label]) => `<button data-kitchen-tab="${key}" aria-pressed="${key === kitchen.tab}">${label}</button>`).join("")}
    </div>
    <div id="kitchen-content">${kitchen.tab === "menu" ? kitchenMenu() : kitchenCompare()}</div>`;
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
      </button></article>`;
    }).join("")}</div>` : `<div class="empty"><h2>No dishes match</h2><p>Try a different ingredient or dish type.</p></div>`}`;
}

function kitchenDishDetails(dish) {
  return `<section class="entry-reference kitchen-entry"><h3>Kitchen details</h3>
    <div class="kitchen-detail-facts"><span>Base price ${priceMarkup(fmt(dish.price))}</span>
    ${dish.chef ? `<span>Chef level ${escape(dish.chef)}</span>` : ""}
    ${dish.cookware ? `<span>${escape(dish.cookware)}</span>` : ""}</div>
    ${dish.ingredients ? `<p><strong>Ingredients</strong> ${escape(dish.ingredients)}</p>` : ""}
    <button class="button gold" type="button" data-kitchen-dish="${escape(dish.id)}">Compare raw and cooked</button></section>`;
}

function kitchenCompare() {
  const dish = dishById.get(kitchen.dish);
  const ingredients = entries.filter((entry) => ["crop","forage","critter"].includes(entry.kind) && Number.isFinite(entry.sellPrice))
    .sort((a,b) => nameOf(a).localeCompare(nameOf(b)));
  return `<section class="panel kitchen-compare"><div class="section-head"><div><h2>Sell raw or cook?</h2>
      <p>Enter what you’d earn from the same ingredients either way. Use total prices for the whole batch.</p></div></div>
      <label class="kitchen-select">Recipe, optional<select id="compare-dish">
      ${gardenOptions([["","Choose a dish"],...kitchenDishes.map((entry) => [entry.id,dishName(entry)]).sort((a,b) => a[1].localeCompare(b[1]))],kitchen.dish)}
      </select></label>
      <div id="compare-recipe">${kitchenRecipeReference(dish)}</div>
      <div class="quote-fields">
        <label>Raw ingredients total<input id="raw-quote" type="number" min="0" max="1000000000" step="1" inputmode="numeric" placeholder="Dough" value="${escape(kitchen.raw)}"></label>
        <label>Cooked batch total<input id="cooked-quote" type="number" min="0" max="1000000000" step="1" inputmode="numeric" placeholder="Dough" value="${escape(kitchen.cooked)}"></label>
      </div>
      <div id="kitchen-answer" role="status">${kitchenAnswer()}</div>
      <details class="kitchen-helper"><summary>Add raw ingredients from the catalog</summary>
        <div class="ingredient-add"><label>Ingredient<select id="raw-ingredient">
        ${gardenOptions([["","Choose an ingredient"],...ingredients.map((entry) => [entry.id,`${nameOf(entry)} · ${fmt(entry.sellPrice)} Dough`])],kitchen.ingredient)}</select></label>
        <label>Quantity<input id="raw-ingredient-qty" type="number" min="1" max="9999" step="1" inputmode="numeric" value="${escape(kitchen.qty)}"></label>
        <button type="button" class="button outline" data-add-raw>Add to raw total</button></div>
        <p>Uses recorded base prices. Edit the raw total if your current offers are different.</p>
      </details>
    </section>`;
}

function kitchenRecipeReference(dish) {
  return dish ? `<p class="comparison-reference">${priceMarkup(fmt(dish.price))} catalog base price per dish${dish.ingredients ? ` · ${escape(dish.ingredients)}` : ""}</p>` : "";
}

function quoteValue(value) {
  const number = Number(value);
  return value !== "" && Number.isInteger(number) && number >= 0 && number <= 1000000000 ? number : null;
}

function kitchenAnswer() {
  const raw = quoteValue(kitchen.raw), cooked = quoteValue(kitchen.cooked);
  if (raw === null || cooked === null) return "<p>Enter both totals to compare.</p>";
  const difference = cooked - raw;
  return `<p><strong>${difference === 0 ? "Same payout" : difference > 0 ? "Cooking pays more" : "Selling raw pays more"}</strong>
    ${difference ? ` · ${priceMarkup(fmt(Math.abs(difference)))} difference` : ` · ${priceMarkup(fmt(raw))} each way`}</p>`;
}

function redrawKitchen() {
  $("#kitchen-content").innerHTML = kitchen.tab === "menu" ? kitchenMenu() : kitchenCompare();
  for (const button of document.querySelectorAll("[data-kitchen-tab]")) {
    button.setAttribute("aria-pressed", String(button.dataset.kitchenTab === kitchen.tab));
  }
}

function openKitchenComparison(id) {
  if ($("#entry-dialog").open) $("#entry-dialog").close();
  kitchen.dish = id;
  kitchen.tab = "compare";
  kitchen.cooked = "";
  navigate("kitchen");
}

function handleKitchenClick(button) {
  if (button.dataset.kitchenTab) {
    kitchen.tab = button.dataset.kitchenTab;
    redrawKitchen();
  }
  if (button.hasAttribute("data-add-raw")) {
    const item = byId.get(kitchen.ingredient);
    const qty = Number(kitchen.qty), raw = kitchen.raw === "" ? 0 : quoteValue(kitchen.raw);
    if (!Number.isFinite(item?.sellPrice) || !Number.isInteger(qty) || qty < 1 || qty > 9999) {
      notify("Choose an ingredient and a whole quantity from 1 to 9,999.");
      return;
    }
    const total = raw === null ? null : raw + item.sellPrice * qty;
    if (total === null || total > 1000000000) {
      notify("Enter a valid raw total before adding more ingredients.");
      return;
    }
    kitchen.raw = String(total);
    $("#raw-quote").value = kitchen.raw;
    $("#kitchen-answer").innerHTML = kitchenAnswer();
    notify(`Added ${fmt(item.sellPrice * qty)} Dough`);
  }
}

function handleKitchenInput(input) {
  if (input.id === "kitchen-query") {
    kitchen.query = input.value;
    clearTimeout(kitchenSearchTimer);
    kitchenSearchTimer = setTimeout(() => {
      if ($("#kitchen-results")) $("#kitchen-results").innerHTML = kitchenResults();
    },140);
  }
  if (input.id === "raw-quote" || input.id === "cooked-quote") {
    kitchen[input.id === "raw-quote" ? "raw" : "cooked"] = input.value;
    $("#kitchen-answer").innerHTML = kitchenAnswer();
  }
  if (input.id === "raw-ingredient-qty") kitchen.qty = input.value;
}

function handleKitchenChange(input) {
  if (input.id === "kitchen-type") {
    kitchen.type = input.value;
    $("#kitchen-results").innerHTML = kitchenResults();
  }
  if (input.id === "compare-dish") {
    kitchen.dish = input.value;
    kitchen.cooked = "";
    $("#cooked-quote").value = "";
    $("#compare-recipe").innerHTML = kitchenRecipeReference(dishById.get(kitchen.dish));
    $("#kitchen-answer").innerHTML = kitchenAnswer();
  }
  if (input.id === "raw-ingredient") kitchen.ingredient = input.value;
}
