"use strict";

const bookSpreadSize = 4;
const legendPageSize = 5;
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
      [row.species,...[...row.parents,row.result].map((id) => allNames.get(id))].join(" "),row.result);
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
      () => cropCard(row), cropResults[row.layout].join(" "),row.variants.find(({grade}) => grade === "Regular")?.ref));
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
  if (!found) {
    const number = chapter === "index" ? Math.max(1,Math.min(legendSpreadCount(view),Number.parseInt(spread,10) || 1)) : 1;
    return number === 1 ? "index" : `index~${number}`;
  }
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
  const isIndex = key === "index";
  return `<article class="book-reader book-${book.color}">
    <header class="reader-heading"><h1>${book.title}</h1>
      <nav class="reader-chapters" aria-label="Book chapters">
        ${bookLink(view,"index","Search index",isIndex ? 'aria-current="page"' : "")}
        ${book.chapters.map(([chapter,title]) => bookLink(view,chapter,title,chapter === key ? 'aria-current="page"' : "")).join("")}
        ${Object.entries(book.tools || {}).map(([chapter,[title]]) => bookLink(view,chapter,title,chapter === key ? 'aria-current="page"' : "")).join("")}
      </nav>
    </header>
    ${isIndex ? bookIndex(view,Number(spread) || 1) : tool ? bookToolSpread(view,key,tool[0])
      : bookSpread(view,book.chapters.find(([chapter]) => chapter === key),Number(spread),Number(entry))}
  </article>`;
}

function bookIndex(view,spread) {
  const query = bookIndexQueries.get(view) || "";
  const rows = bookIndexRows(view,query);
  const total = Math.max(1,Math.ceil(rows.length / (legendPageSize * 2)));
  const previous = spread > 1 ? `index~${spread - 1}` : "";
  const next = spread < total ? `index~${spread + 1}` : fieldBooks[view].chapters[0][0] + "~1";
  const first = (spread - 1) * legendPageSize * 2;
  return openBookSpread(view,"Search index",previous,next,[0,legendPageSize].map((offset) => {
    const left = offset === 0;
    return readerLeaf((spread - 1) * 2 + (left ? 1 : 2),`
      <h3 class="legend-heading">${left ? "Contents" : "Find a page"}</h3>
      ${left ? `<label class="reader-search"><span class="sr-only">Search this book</span>
        <input id="book-index-query" type="search" placeholder="Search…" value="${escape(query)}"></label>`
        : `<div class="legend-actions"><p class="legend-count" role="status">${fmt(rows.length)} entries</p>
            ${bookLink(view,fieldBooks[view].chapters[0][0],"Start reading →")}</div>`}
      <ul class="reader-index-list">${rows.slice(first + offset,first + offset + legendPageSize).map(({title,label,page,target}) =>
        `<li>${bookLink(view,target,`<strong>${escape(title)}</strong><small>${label} · p. ${page}</small>`)}</li>`).join("")}</ul>`);
  }).join(""));
}

function bookIndexRows(view,query) {
  const chapters = fieldBooks[view].chapters.map(([key,label,list]) => ({key,label,rows:list()}));
  const count = chapters.reduce((total,{rows}) => total + rows.length,0);
  let page = 2 * Math.max(1,Math.ceil(count / (legendPageSize * 2))) + 1;
  return chapters.flatMap(({key,label,rows}) => {
    const first = page;
    page += Math.ceil(rows.length / bookSpreadSize) * 2;
    return rows.map((entry,i) => ({...entry,label,page:first + Math.floor(i / 2),
      target:`${key}~${Math.floor(i / bookSpreadSize) + 1}~${i % bookSpreadSize}`}));
  }).filter(({title,summary,search,label}) => matchesWords([title,summary,search,label].join(" "),query));
}

function legendSpreadCount(view) {
  return Math.max(1,Math.ceil(bookIndexRows(view,bookIndexQueries.get(view) || "").length / (legendPageSize * 2)));
}

function searchBookIndex(input) {
  const {value,selectionStart,selectionEnd} = input;
  bookIndexQueries.set(state.view,value);
  navigate(state.view,{bookPage:"index",scroll:false,animateBook:false,replaceBook:true});
  const search = $("#book-index-query");
  search.focus({preventScroll:true});
  search.setSelectionRange(selectionStart,selectionEnd);
}

function bookSpread(view,[chapter,title,list],spread,selected) {
  const chapters = fieldBooks[view].chapters;
  const chapterIndex = chapters.findIndex(([key]) => key === chapter);
  const earlier = chapters[chapterIndex - 1];
  const later = chapters[chapterIndex + 1];
  const rows = list();
  const total = Math.ceil(rows.length / bookSpreadSize);
  const first = (spread - 1) * bookSpreadSize;
  const chapterStart = bookIndexRows(view,"").find(({target}) => target.startsWith(chapter + "~"))?.page || 3;
  const previous = spread > 1 ? `${chapter}~${spread - 1}`
    : earlier ? `${earlier[0]}~${Math.ceil(earlier[2]().length / bookSpreadSize)}` : `index~${legendSpreadCount(view)}`;
  const next = spread < total ? `${chapter}~${spread + 1}` : later ? `${later[0]}~1`
    : Object.keys(fieldBooks[view].tools || {})[0] || "";
  return openBookSpread(view,title,previous,next,[0,2].map((offset) => {
    const page = chapterStart + Math.floor((first + offset) / 2);
    const cards = rows.slice(first + offset,first + offset + 2);
    return readerLeaf(page,`<div class="reader-entries">${cards.map((entry,index) =>
      `<div class="reader-card"${selected === offset + index ? ' id="reader-match" tabindex="-1"' : ""}>
        ${drawBookRecord(entry,first + offset + index)}</div>`).join("")}</div>`);
  }).join(""));
}

function readerLeaf(page,body) {
  return `<section class="reader-leaf" aria-label="Page ${page}">
    ${body}<span class="reader-page-number">${page}</span></section>`;
}

function openBookSpread(view,title,previous,next,leaves) {
  return `<section class="reader-spread-section" aria-labelledby="book-page-title">
    <div class="reader-controls">
      ${previous ? bookLink(view,previous,"← Previous") : '<span aria-hidden="true"></span>'}
      <h2 tabindex="-1" id="book-page-title">${title}</h2>
      ${next ? bookLink(view,next,"Next →") : '<span aria-hidden="true"></span>'}
    </div>
    <div class="reader-spread" tabindex="0" role="group" aria-label="${title}. Use the arrow keys to turn pages."
      data-reader-prev="${previous}" data-reader-next="${next}">
      ${leaves}
    </div>
    <nav class="reader-bottom reader-controls" aria-label="Turn pages">
      ${previous ? bookLink(view,previous,"← Previous") : "<span></span>"}
      ${bookLink(view,"index","Search index")}
      ${next ? bookLink(view,next,"Next →") : "<span></span>"}
    </nav>
  </section>`;
}

function bookToolSpread(view,key,title) {
  const last = fieldBooks[view].chapters.at(-1);
  const previous = `${last[0]}~${Math.ceil(last[2]().length / bookSpreadSize)}`;
  const lastPage = 2 + Math.ceil((bookIndexRows(view,"").at(-1)?.page || 0) / 2) * 2;
  return openBookSpread(view,title,previous,"",
    readerLeaf(lastPage - 1,`<article class="reader-entry"><h3>${title}</h3>
      <button type="button" class="button outline" data-book-tool="${key}">Open ${title.toLowerCase()}</button></article>`)
      + readerLeaf(lastPage,""));
}

function drawBookRecord({title,summary,draw,icon},index) {
  const artwork = icon ? pngMarkup(icon) : "";
  return `<article class="reader-entry"><header>${artwork}
    <div><h3>${escape(title)}</h3><p>${escape(summary)}</p></div></header>
    ${draw ? `<button class="text-btn" type="button" data-book-detail="${index}">Details</button>`
      : artwork && byId.has(icon) ? `<button class="text-btn" type="button" data-open="${escape(icon)}">Details</button>` : ""}</article>`;
}

let bookWheel = {delta:0, last:0, lockedUntil:0};

function openBookDetail(title,body) {
  const dialog = $("#reader-dialog");
  $("#reader-dialog-title").textContent = title;
  $("#reader-dialog-content").innerHTML = body;
  if (!dialog.open) dialog.showModal();
}

function openBookRecord(view,chapter,index) {
  const entry = fieldBooks[view]?.chapters.find(([key]) => key === chapter)?.[2]()[index];
  if (entry?.draw) openBookDetail(entry.title,entry.draw());
}

function animateBookTurn(previous,reverse) {
  const spread = $(".reader-spread");
  if (!spread || !previous) return;
  const front = previous.children[reverse ? 0 : 1].cloneNode(true);
  const back = spread.children[reverse ? 1 : 0].cloneNode(true);
  const sheet = document.createElement("div");
  sheet.className = `reader-turn-sheet ${reverse ? "turn-back" : "turn-forward"}`;
  sheet.inert = true;
  sheet.setAttribute("aria-hidden","true");
  front.classList.add("reader-turn-front");
  back.classList.add("reader-turn-back");
  sheet.append(front,back);
  sheet.querySelectorAll("[id]").forEach((element) => element.removeAttribute("id"));
  spread.append(sheet);
  sheet.addEventListener("animationend",() => sheet.remove(),{once:true});
}

document.addEventListener("click",(event) => {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.hasAttribute("data-book-detail")) {
    openBookRecord(state.view,state.bookPage.split("~")[0],Number(button.dataset.bookDetail));
  }
  if (button.dataset.bookTool) {
    const tool = fieldBooks[state.view]?.tools?.[button.dataset.bookTool];
    if (tool) openBookDetail(tool[0],tool[1]());
  }
  if (button.matches("#reader-dialog > .close")) $("#reader-dialog").close();
});

document.addEventListener("wheel",(event) => {
  const spread = event.target.closest?.(".reader-spread");
  if (!spread || event.ctrlKey || event.shiftKey || !event.deltaY ||
      Math.abs(event.deltaX) > Math.abs(event.deltaY) || $("#entry-dialog").open || $("#reader-dialog").open ||
      event.target.closest("input,select,textarea")) return;
  const direction = Math.sign(event.deltaY);
  const destination = direction > 0 ? spread.dataset.readerNext : spread.dataset.readerPrev;
  if (!destination) return;
  event.preventDefault();
  const now = performance.now();
  if (now < bookWheel.lockedUntil) return;
  if (now - bookWheel.last > 200 || Math.sign(bookWheel.delta) !== direction) bookWheel.delta = 0;
  bookWheel.last = now;
  bookWheel.delta += event.deltaY * (event.deltaMode === 1 ? 18 : event.deltaMode === 2 ? 80 : 1);
  if (Math.abs(bookWheel.delta) < 45) return;
  bookWheel = {delta:0,last:now,lockedUntil:now + 620};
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

document.addEventListener("close",(event) => {
  if (event.target.id === "reader-dialog" && !event.target.open) $("#reader-dialog-content").replaceChildren();
},true);
