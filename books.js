"use strict";

const bookSpreadSize = 4;
const bookIndexQueries = new Map();

const fieldBooks = {
  garden: {
    title:"Flower Breeding", icon:"forage.50195", color:"rose",
    chapters:[
      ["crosses","Flower crosses",flowerCrossEntries],
      ["varieties","Flower varieties",flowerVarietyEntries]
    ],
    tools:{planner:["Breeding planner",() => gardenView("planner")]}
  },
  crops: {
    title:"Crop Breeding", icon:"crop.30220", color:"mint",
    chapters:[
      ["layouts","Planting layouts",cropLayoutEntries],
      ["grades","Harvest grades",cropGradeEntries],
      ["fertilizers","Fertilizers",fertilizerEntries]
    ]
  },
  kitchen: {
    title:"Cookbook", icon:"recipe.2010024", color:"butter",
    chapters:[
      ["recipes","Recipes",cookbookEntries],
      ["ingredients","Ingredients",ingredientEntries],
      ["proficiency","Proficiency",proficiencyEntries]
    ]
  },
  craft: {
    title:"Workshop Book", icon:"recipe.111101", color:"peach",
    chapters:[["recipes","Inspo Cards",workshopEntries]],
    tools:{materials:["Materials list",() => craftingList(true)]}
  }
};

function bookRecord(title, summary, draw, search = "", icon = "") {
  return {title, summary, draw, search, icon};
}

function flowerCrossEntries() {
  return gardenFlowerRows.map((row) => {
    const parents = row.parents.map((id) => nameOf(byId.get(id))).join(" × ");
    return bookRecord(nameOf(byId.get(row.result)), parents, () => flowerCard(row),
      [row.species,...[...row.parents,row.result].map((id) => allNames.get(id))].join(" "));
  });
}

function flowerVarietyEntries() {
  return gardenData.variants.map(({species,id,tier,source,seed}) =>
    bookRecord(nameOf(byId.get(id)), [species,tier,seed || source].filter(Boolean).join(" · "),
      null,allNames.get(id),id));
}

function cropLayoutEntries() {
  return gardenCropRows.map((row) =>
    bookRecord(row.crop + " · " + cropLayouts[row.layout][0], cropLayouts[row.layout][1],
      () => cropCard(row), cropResults[row.layout].join(" ")));
}

function cropGradeEntries() {
  return gardenSpecies.crops.flatMap((crop) => gardenData.cropGrades[crop].map(({ref,grade,sell}) =>
    bookRecord(nameOf(byId.get(ref)), [crop,grade,Number.isFinite(sell) ? fmt(sell) + " Dough" : ""].filter(Boolean).join(" · "),
      null,allNames.get(ref),ref)));
}

function fertilizerEntries() {
  return gardenData.fertilizers.map(({fertilizer,effect,limits}) =>
    bookRecord(fertilizer,effect,() => `<p>${escape(limits)}</p>`,limits));
}

function cookbookEntries() {
  return kitchenDishes.map((dish) =>
    bookRecord(dishName(dish), [dish.cookware,dish.ingredients].filter(Boolean).join(" · "),
      () => kitchenRow(dish),
      [dish.name,dish.type,dish.category,...temporaryEffectsFor(dish).map(({name}) => name)].join(" "),dish.id));
}

function ingredientEntries() {
  return kitchenIngredients().map(({entry,tags,grade}) =>
    bookRecord(nameOf(entry), `Grade ${grade} · ${fmt(entry.sellPrice)} Dough · ${Array.from(tags,human).join(" · ")}`,
      entry.art ? () => ingredientArt(entry) : null,entry.name.eng,entry.id))
    .sort((a,b) => a.title.localeCompare(b.title));
}

function proficiencyEntries() {
  return proficiencyBonuses.map((bonus,index) =>
    bookRecord(`Level ${index + 1}`, `+${bonus}% estimated sale value`,
      () => "<p>The estimate uses the total raw ingredient value and rounds the bonus down. Actual sale prices can vary with quality and market offers.</p>"));
}

function workshopEntries() {
  return entries.filter((recipe) => recipe.materials?.length).map((recipe) => {
    const output = craftOutput(recipe);
    const materials = craftMaterials(recipe);
    const item = output || recipe;
    const supplies = materials.map(({entry,qty,material}) => `${qty} × ${nameOf(entry) || material.item?.name?.eng || "Material"}`);
    return bookRecord(nameOf(item),supplies.join(" · "),
      () => craftRow({recipe,output,materials,total:materialSellTotal(materials)}),
      [allNames.get(recipe.id),allNames.get(item.id),...materials.map(({entry}) => allNames.get(entry?.id))].join(" "),item.id);
  });
}

function resolveBookPage(view, page) {
  const book = fieldBooks[view];
  const [chapter,spread,entry] = page.split("~");
  if (Object.hasOwn(book.tools || {},chapter)) return chapter;
  const found = book.chapters.find(([key]) => key === chapter);
  if (!found) return "index";
  const count = Math.ceil(found[2]().length / bookSpreadSize);
  const resolved = Math.max(1,Math.min(count,Number.parseInt(spread,10) || 1));
  return `${chapter}~${resolved}${/^[0-3]$/.test(entry) ? `~${entry}` : ""}`;
}

function bookLink(view,page,label,extra = "") {
  return `<a href="${viewHash(view,page === "index" ? "" : page)}" data-view="${view}" data-book-page="${page}" ${extra}>${label}</a>`;
}

function bookView(view,page) {
  const book = fieldBooks[view];
  const [key,spread,entry] = page.split("~");
  const tool = book.tools?.[key];
  const isIndex = page === "index";
  return `<article class="book-reader book-${book.color}">
    <header class="reader-heading"><h1>${book.title}</h1>
      <nav class="reader-chapters" aria-label="Book chapters">
        ${bookLink(view,"index","Search index",isIndex ? 'aria-current="page"' : "")}
        ${book.chapters.map(([chapter,title]) => bookLink(view,chapter,title,chapter === key ? 'aria-current="page"' : "")).join("")}
        ${Object.entries(book.tools || {}).map(([chapter,[title]]) => bookLink(view,chapter,title,chapter === key ? 'aria-current="page"' : "")).join("")}
      </nav>
    </header>
    ${isIndex ? bookIndex(view) : tool ? `<section class="book-paper reader-tool"><h2 id="book-page-title" tabindex="-1">${tool[0]}</h2>${tool[1]()}</section>`
      : bookSpread(view,book.chapters.find(([chapter]) => chapter === key),Number(spread),Number(entry))}
  </article>`;
}

function bookIndex(view) {
  const query = bookIndexQueries.get(view) || "";
  const firstChapter = fieldBooks[view].chapters[0][0];
  return `<section class="book-paper reader-index" aria-labelledby="book-page-title">
    <div class="reader-index-heading"><h2 id="book-page-title" tabindex="-1">Search index</h2>
      ${bookLink(view,firstChapter,"Open at page 1 →")}</div>
    <label class="inline-search"><span class="sr-only">Search this book</span>
      <input id="book-index-query" type="search" placeholder="Search this book…" value="${escape(query)}"></label>
    <div id="book-index-results">${bookIndexResults(view,query)}</div>
  </section>`;
}

function bookIndexResults(view,query) {
  const rows = fieldBooks[view].chapters.flatMap(([chapter,label,list]) =>
    list().map((entry,index) => ({...entry,label,
      page:Math.floor(index / 2) + 1,
      target:`${chapter}~${Math.floor(index / bookSpreadSize) + 1}~${index % bookSpreadSize}`})))
    .filter(({title,summary,search,label}) => matchesWords([title,summary,search,label].join(" "),query));
  return `<p class="result-meta" role="status">${fmt(rows.length)} ${rows.length === 1 ? "entry" : "entries"}</p>
    <ul class="reader-index-list">${rows.map(({title,summary,label,page,target}) =>
      `<li>${bookLink(view,target,`<span><strong>${escape(title)}</strong><small>${escape(summary)}</small></span><span class="index-page">${label} · p. ${page}</span>`)}</li>`).join("")}</ul>`;
}

function bookSpread(view,[chapter,title,list],spread,selected) {
  const chapters = fieldBooks[view].chapters;
  const chapterIndex = chapters.findIndex(([key]) => key === chapter);
  const earlier = chapters[chapterIndex - 1];
  const later = chapters[chapterIndex + 1];
  const rows = list();
  const total = Math.ceil(rows.length / bookSpreadSize);
  const numberOfPages = Math.ceil(rows.length / 2);
  const first = (spread - 1) * bookSpreadSize;
  const previous = spread > 1 ? `${chapter}~${spread - 1}`
    : earlier ? `${earlier[0]}~${Math.ceil(earlier[2]().length / bookSpreadSize)}` : "";
  const next = spread < total ? `${chapter}~${spread + 1}` : later ? `${later[0]}~1` : "";
  return `<section class="reader-spread-section" aria-labelledby="book-page-title">
    <div class="reader-controls">
      ${previous ? bookLink(view,previous,"← Previous") : '<span aria-hidden="true"></span>'}
      <h2 tabindex="-1" id="book-page-title">${title} <small>${Math.floor(first / 2) + 1}–${Math.min(Math.floor(first / 2) + 2,numberOfPages)} of ${numberOfPages}</small></h2>
      ${next ? bookLink(view,next,"Next →") : '<span aria-hidden="true"></span>'}
    </div>
    <div class="reader-spread" tabindex="0" role="group" aria-label="${title}. Use the arrow keys to turn pages."
      data-reader-prev="${previous}" data-reader-next="${next}">
      ${[0,2].map((offset) => {
        const page = Math.floor((first + offset) / 2) + 1;
        const cards = rows.slice(first + offset,first + offset + 2);
        return `<section class="reader-leaf" aria-label="${cards.length ? `Page ${page}` : "Inside back cover"}" tabindex="0">
          <div class="reader-entries">${cards.map((entry,index) => `<div class="reader-card"${selected === offset + index
            ? ' id="reader-match" tabindex="-1" aria-label="Entry selected from the index"' : ""}>${drawBookRecord(entry,view,chapter)}</div>`).join("")}</div>
          ${cards.length ? `<span class="reader-page-number">${page}</span>` : ""}</section>`;
      }).join("")}
    </div>
    <nav class="reader-bottom reader-controls" aria-label="Turn pages">
      ${previous ? bookLink(view,previous,"← Previous") : "<span></span>"}
      ${bookLink(view,"index","Search index")}
      ${next ? bookLink(view,next,"Next →") : "<span></span>"}
    </nav>
  </section>`;
}

function drawBookRecord({title,summary,draw,icon},view,chapter) {
  if (chapter === "crosses" || chapter === "layouts") return draw();
  const expanded = (view === "kitchen" || view === "craft") && chapter === "recipes";
  const artwork = icon ? pngMarkup(icon) : "";
  return `<article class="reader-entry"><header>${artwork}
    <div><h3>${escape(title)}</h3><p>${escape(summary)}</p></div></header>
    ${expanded ? `<details><summary>${view === "craft" ? "Materials and crafting list" : "Ingredients and price calculator"}</summary>${draw()}</details>`
      : draw?.() || ""}</article>`;
}

let bookWheel = {delta:0, last:0, lockedUntil:0};

document.addEventListener("wheel",(event) => {
  const spread = event.target.closest?.(".reader-spread");
  if (!spread || event.ctrlKey || event.shiftKey || !event.deltaY ||
      Math.abs(event.deltaX) > Math.abs(event.deltaY) || $("#entry-dialog").open ||
      event.target.closest("input,select,textarea")) return;
  const direction = Math.sign(event.deltaY);
  const leaf = event.target.closest(".reader-leaf");
  if (leaf && (direction < 0 ? leaf.scrollTop > 1
    : leaf.scrollTop + leaf.clientHeight < leaf.scrollHeight - 1)) return;
  const destination = direction > 0 ? spread.dataset.readerNext : spread.dataset.readerPrev;
  if (!destination) return;
  event.preventDefault();
  const now = performance.now();
  if (now < bookWheel.lockedUntil) return;
  if (now - bookWheel.last > 200 || Math.sign(bookWheel.delta) !== direction) bookWheel.delta = 0;
  bookWheel.last = now;
  bookWheel.delta += event.deltaY * (event.deltaMode === 1 ? 18 : event.deltaMode === 2 ? 80 : 1);
  if (Math.abs(bookWheel.delta) < 45) return;
  bookWheel = {delta:0,last:now,lockedUntil:now + 480};
  navigate(state.view,{bookPage:destination,scroll:false});
},{passive:false});

document.addEventListener("keydown",(event) => {
  const spread = event.target.closest?.(".reader-spread");
  if (!spread || !event.target.matches(".reader-spread,.reader-leaf") || event.altKey || event.ctrlKey || event.metaKey) return;
  const destination = event.key === "ArrowRight" ? spread.dataset.readerNext
    : event.key === "ArrowLeft" ? spread.dataset.readerPrev : "";
  if (!destination) return;
  event.preventDefault();
  navigate(state.view,{bookPage:destination,scroll:false});
  $(".reader-spread")?.focus({preventScroll:true});
});
