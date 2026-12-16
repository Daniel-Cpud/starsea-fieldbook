"use strict";

const fieldBooks = {
  garden: {
    title:"Flower Breeding", icon:"forage.50195", color:"rose", art:["forage.50195","forage.50197","forage.56200"],
    pages:[
      ["crosses","Flower crosses","Find parent pairs and see where to plant them.",() => gardenView("flowers")],
      ["varieties","Flower varieties","Look up documented colors, seed sources and breeding outcomes.",flowerVarieties],
      ["planner","Breeding planner","Save your plants and check which crosses you can make.",() => gardenView("planner")]
    ]
  },
  crops: {
    title:"Crop Breeding", icon:"crop.30220", color:"mint", art:["forage.30215","crop.30220","forage.120138"],
    pages:[
      ["layouts","Planting layouts","Plan a bed for Plump, Strange, Dreamcrown or Radiant crops.",() => gardenView("crops")],
      ["grades","Harvest grades","Compare documented base sale prices for each crop grade.",cropGradesReference],
      ["fertilizers","Fertilizers","Check the effect and limits of each fertilizer.",fertilizerReference]
    ]
  },
  kitchen: {
    title:"Cookbook", icon:"recipe.2010024", color:"butter", art:["recipe.2010024","crop.30220","recipe.111101"],
    pages:[
      ["recipes","Recipes","Choose ingredients, find temporary skills and compare cooking returns.",() => kitchenView(true)],
      ["ingredients","Ingredients","Look up cooking groups, grades and base sale prices.",ingredientReference],
      ["proficiency","Proficiency","Compare the estimated sale bonus at each cooking level.",cookingProficiency]
    ]
  },
  craft: {
    title:"Workshop Book", icon:"recipe.111101", color:"peach", art:["recipe.111101","forage.30161"],
    pages:[
      ["recipes","Inspo Cards","Find project instructions, materials and finished item prices.",() => craftView(true)],
      ["materials","Materials list","Combine the materials needed for every batch on your list.",() => craftingList(true)]
    ]
  }
};

function bookView(view,page) {
  const book = fieldBooks[view];
  const [,title,description,content] = book.pages.find(([key]) => key === page);
  const index = book.pages.findIndex(([key]) => key === page);
  const pageLink = ([key,label],direction) =>
    `<a href="${viewHash(view,key)}" data-view="${view}" data-book-page="${key}" aria-label="${direction === "back" ? "Previous" : "Next"} page: ${label}">${direction === "back" ? "← " : ""}${label}${direction === "next" ? " →" : ""}</a>`;
  const pageTurns = `${index ? pageLink(book.pages[index - 1],"back") : "<span></span>"}
    ${index + 1 < book.pages.length ? pageLink(book.pages[index + 1],"next") : ""}`;
  return `<article class="field-book book-${book.color}">
    <aside class="book-cover">
      <h1>${book.title}</h1>
      <div class="book-cover-art" aria-hidden="true">${book.art.map(pngMarkup).join("")}</div>
      <nav class="book-pages" aria-label="${book.title} contents">${book.pages.map(([key,label],i) =>
        `<a href="${viewHash(view,key)}" data-view="${view}" data-book-page="${key}" ${key === page ? 'aria-current="page"' : ""}><span>${label}</span><small aria-label="Page ${i + 1}">${i + 1}</small></a>`).join("")}</nav>
    </aside>
    <section class="book-paper" aria-labelledby="book-page-title">
      <header class="book-page-heading"><div><h2 id="book-page-title" tabindex="-1">${title}</h2><p>${description}</p></div><span class="book-folio">Page ${index + 1} of ${book.pages.length}</span></header>
      <nav class="book-turn book-turn-top" aria-label="Turn book page">${pageTurns}</nav>
      ${content()}
      <nav class="book-turn" aria-label="Turn book page at end of chapter">${pageTurns}</nav>
    </section>
  </article>`;
}

function flowerVarieties() {
  return `<div class="book-reference">${gardenSpecies.flowers.map((species) => {
    const blooms = gardenData.variants.filter((row) => row.species === species);
    return `<details><summary>${escape(species)} <small>${blooms.length} varieties</small></summary>
      <div class="garden-gallery">${blooms.map(({id,tier,source,seed}) =>
        gardenItem(id,undefined,[tier,seed || source].filter(Boolean).join(" · "))).join("")}</div></details>`;
  }).join("")}</div>`;
}

function cropGradesReference() {
  return `<div class="book-reference">${gardenSpecies.crops.map((crop) =>
    `<details><summary>${escape(crop)}</summary><div class="garden-gallery">
      ${[...gardenData.cropGrades[crop]].sort((a,b) => a.sell - b.sell).map(({ref,grade,sell}) =>
        gardenItem(ref,undefined,`${grade}${Number.isFinite(sell) ? ` · ${fmt(sell)} Dough` : ""}`)).join("")}
    </div></details>`).join("")}</div>`;
}

function fertilizerReference() {
  return `<div class="fertilizers">${gardenData.fertilizers.map(({fertilizer,effect,limits}) =>
    `<article><h3>${escape(fertilizer)}</h3><p>${escape(effect)}</p><p>${escape(limits)}</p></article>`).join("")}</div>
    <p class="garden-source"><a href="https://miracleparade.com/guides/farming" target="_blank" rel="noopener noreferrer">Miracle Parade farming guide</a></p>`;
}

function cookingProficiency() {
  return `<div class="book-levels">${proficiencyBonuses.map((bonus,index) =>
    `<div><span>Level ${index + 1}</span><strong>+${bonus}%</strong></div>`).join("")}</div>
    <p>Each estimate adds the proficiency bonus to the total raw ingredient value and rounds the bonus down. Actual sale prices can vary with quality and market offers.</p>
    <p class="garden-source"><a href="https://miracleparade.com/data/cooking" target="_blank" rel="noopener noreferrer">Miracle Parade cooking data</a></p>`;
}

function ingredientReference() {
  return `<label class="inline-search"><span class="sr-only">Find an ingredient</span>
    <input id="book-ingredient-query" type="search" placeholder="Find an ingredient or cooking group…"></label>
    <div id="book-ingredient-results">${ingredientReferenceRows("")}</div>`;
}

function ingredientReferenceRows(query) {
  const rows = kitchenIngredients().filter(({entry,tags}) =>
    matchesWords([nameOf(entry),entry.name.eng,...Array.from(tags,human)].join(" "),query))
    .sort((a,b) => nameOf(a.entry).localeCompare(nameOf(b.entry)));
  return `<p class="result-meta" role="status">${fmt(rows.length)} ingredients${rows.length > 36 ? " · Showing the first 36" : ""}</p>
    <ul class="book-ingredients">${rows.slice(0,36).map(({entry,tags,grade}) => `<li>
      <span class="mini-art mint">${ingredientArt(entry)}</span><div>
        ${byId.has(entry.id) ? `<button class="text-btn" data-open="${escape(entry.id)}">${escape(nameOf(entry))}</button>`
          : `<strong>${escape(nameOf(entry))}</strong>`}
        <small>${escape(Array.from(tags,human).slice(0,4).join(" · "))}</small></div>
      <div><small>Grade ${escape(grade)}</small>${priceMarkup(fmt(entry.sellPrice))}</div></li>`).join("")}</ul>`;
}
