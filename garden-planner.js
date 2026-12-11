"use strict";

const plannerKey = "starsea-garden-planner-v1";
const plannerFlowers = gardenData.variants;
const plannerCropIds = new Set(Object.values(gardenData.cropGrades)
  .map((rows) => rows.find((row) => row.grade === "Regular")?.ref).filter(Boolean));
const plannerParents = new Set(gardenData.pairs.flatMap((pair) => pair.parents));
const plannerUses = new Map();
for (const pair of gardenData.pairs) {
  for (const parent of new Set(pair.parents)) {
    if (!plannerUses.has(parent)) plannerUses.set(parent, []);
    plannerUses.get(parent).push(pair);
  }
}

const planner = { items: {}, query: "", loaded: false };

function plannerLoad() {
  try {
    const raw = JSON.parse(localStorage.getItem(plannerKey));
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    return Object.fromEntries(Object.entries(raw)
      .filter(([id, qty]) => byId.has(id) && Number.isFinite(qty) && qty > 0)
      .map(([id, qty]) => [id, Math.min(999, Math.floor(qty))]));
  } catch {
    return {};
  }
}

function plannerEnsure() {
  if (planner.loaded) return;
  planner.items = plannerLoad();
  planner.loaded = true;
}

function plannerSave() {
  try { localStorage.setItem(plannerKey, JSON.stringify(planner.items)); } catch {}
}

function plannerRender() {
  const results = $("#garden-results");
  if (results) results.innerHTML = gardenResults();
}

function plannerName(id) {
  const entry = byId.get(id);
  return entry ? nameOf(entry) : id;
}

function plannerItem(id, tag) {
  const entry = byId.get(id);
  return `<button class="planner-item" type="button" data-open="${escape(id)}" ${rarityArt(entry)}>
    <span class="planner-item-art" aria-hidden="true">${entry ? imageFor(entry) : ""}</span>
    <span class="planner-item-name">${escape(plannerName(id))}</span>
    ${tag ? `<span class="planner-tag">${escape(tag)}</span>` : ""}</button>`;
}

function plannerSlots() {
  const entries = Object.entries(planner.items);
  const total = Math.max(8, Math.ceil((entries.length + 3) / 4) * 4);
  return Array.from({ length: total }, (_, index) => {
    const [id, qty] = entries[index] || [];
    if (!id) {
      return `<button class="planner-slot is-empty" type="button" data-planner-focus aria-label="Add a plant"><span class="planner-plus" aria-hidden="true">+</span></button>`;
    }
    const entry = byId.get(id);
    const name = plannerName(id);
    return `<div class="planner-slot" ${rarityArt(entry)}>
      <button class="planner-remove" type="button" data-planner-clear="${escape(id)}" aria-label="Remove ${escape(name)}">×</button>
      <span class="planner-slot-art" aria-hidden="true">${entry ? imageFor(entry) : ""}</span>
      <strong>${escape(name)}</strong>
      <span class="planner-qty">
        <button type="button" data-planner-step="${escape(id)}" data-step="-1" aria-label="One less ${escape(name)}">−</button>
        <b>${qty}</b>
        <button type="button" data-planner-step="${escape(id)}" data-step="1" aria-label="One more ${escape(name)}">+</button>
      </span>
    </div>`;
  }).join("");
}

function plannerCandidates() {
  const rows = [
    ...plannerFlowers.map((flower) => ({ id: flower.id, group: flower.species, label: plannerName(flower.id) })),
    ...[...plannerCropIds].map((id) => ({ id, group: "Crop", label: plannerName(id) }))
  ];
  return rows.sort((a, b) => a.group.localeCompare(b.group) || a.label.localeCompare(b.label));
}

function plannerPicks() {
  const all = plannerCandidates().filter((row) => matchesWords(`${row.label} ${row.group}`, planner.query));
  const rows = all.slice(0, 18);
  if (!rows.length) return `<p class="garden-note">No plant matches “${escape(planner.query)}”.</p>`;
  return `<div class="planner-picks-grid">${rows.map((row) => {
    const entry = byId.get(row.id);
    const qty = planner.items[row.id] || 0;
    return `<button class="planner-pick" type="button" data-planner-add="${escape(row.id)}" ${rarityArt(entry)}>
      <span class="planner-pick-art" aria-hidden="true">${entry ? imageFor(entry) : ""}</span>
      <span class="planner-pick-name">${escape(row.label)}</span>
      <small>${escape(row.group)}${qty ? ` · ${qty} added` : ""}</small></button>`;
  }).join("")}</div>
  ${all.length > rows.length ? `<p class="garden-note">${all.length - rows.length} more matches — keep typing to narrow it down.</p>` : ""}`;
}

function plannerAnalysis() {
  const ready = [];
  const near = [];
  const counts = planner.items;
  for (const pair of gardenData.pairs) {
    const [a, b] = pair.parents;
    const ca = counts[a] || 0;
    const cb = counts[b] || 0;
    const need = a === b ? 2 : 1;
    if (ca >= need && cb >= need) {
      ready.push({ pair, runs: a === b ? Math.floor(ca / 2) : Math.min(ca, cb) });
    } else if (ca > 0 || cb > 0) {
      const missing = [];
      if (ca < need) missing.push([a, need - ca]);
      if (b !== a && cb < need) missing.push([b, need - cb]);
      if (missing.length) near.push({ pair, missing });
    }
  }
  ready.sort((x, y) => x.pair.species.localeCompare(y.pair.species)
    || plannerName(x.pair.result).localeCompare(plannerName(y.pair.result)));
  const unusable = Object.keys(counts).filter((id) => !plannerParents.has(id));
  return { ready, near, unusable };
}

function plannerUnlockNote(result) {
  const partners = [...new Set((plannerUses.get(result) || []).flatMap((next) => next.parents)
    .filter((id) => id !== result))].slice(0, 3).map(plannerName);
  return partners.length ? ` Then pair the result with ${partners.join(", ")}.` : "";
}

function plannerOutput() {
  const { ready, near, unusable } = plannerAnalysis();
  if (!Object.keys(planner.items).length) {
    return `<div class="planner-empty"><strong>Nothing planted yet</strong>
      <p>Add the flowers and crops you already have. The planner tells you which crosses you can run right now.</p></div>`;
  }
  const readyBlock = ready.length
    ? `<h3 class="planner-title">Ready to breed <span>${ready.length}</span></h3>
      <div class="planner-results">${ready.map(({ pair, runs }) => `<article class="planner-combo">
        <div class="planner-pair">${plannerItem(pair.parents[0])}<span class="planner-op" aria-hidden="true">×</span>${plannerItem(pair.parents[1])}<span class="planner-op" aria-hidden="true">→</span>${plannerItem(pair.result, "Result")}</div>
        <p class="planner-note">Enough for ${runs} cross${runs === 1 ? "" : "es"}.${plannerUnlockNote(pair.result)}</p>
      </article>`).join("")}</div>`
    : `<div class="planner-empty"><strong>No complete cross yet</strong><p>You need both parents of a pair. Check the close matches below.</p></div>`;

  const nearBlock = near.length
    ? `<h3 class="planner-title">Close to a cross <span>${near.length}</span></h3>
      <ul class="planner-near">${near.slice(0, 8).map(({ pair, missing }) => `<li>
        <span>${escape(plannerName(pair.parents[0]))} × ${escape(plannerName(pair.parents[1]))} → ${escape(plannerName(pair.result))}</span>
        <small>Add ${missing.map(([id, qty]) => `${qty}× ${escape(plannerName(id))}`).join(" and ")}</small></li>`).join("")}
        ${near.length > 8 ? `<li class="garden-note">…and ${near.length - 8} more close matches.</li>` : ""}</ul>`
    : "";

  const unusableBlock = unusable.length
    ? `<div class="planner-warning"><h3 class="planner-title">Not usable for crossing</h3><ul>
      ${unusable.map((id) => {
        const reason = plannerCropIds.has(id)
          ? "This is a crop, and crops do not cross-breed. Use the Crop mutations planting maps instead."
          : plannerFlowers.some((flower) => flower.id === id)
            ? "This flower has no documented cross in the breeding data yet."
            : "This item cannot be used in flower breeding.";
        return `<li><strong>${escape(plannerName(id))}</strong> — ${reason}</li>`;
      }).join("")}</ul></div>`
    : "";

  return `<div class="planner-summary"><span><b>${Object.keys(planner.items).length}</b> plant types tracked</span>
    <span><b>${ready.length}</b> ready crosses</span><span><b>${near.length}</b> close matches</span></div>
    ${readyBlock}${nearBlock}${unusableBlock}`;
}

function plannerView() {
  plannerEnsure();
  return `<section class="garden-section planner" aria-labelledby="garden-planner">
    <h2 class="sr-only" tabindex="-1" id="garden-planner">Breeding planner</h2>
    <div class="panel planner-panel">
      <div class="planner-head"><div><p class="eyebrow">Your garden</p><h3>What did you plant?</h3>
        <p class="garden-note">Tap + to add a flower or crop, then set how many you have. Your list is saved on this device.</p></div>
        <button class="button outline" type="button" data-planner-clear-all ${Object.keys(planner.items).length ? "" : "disabled"}>Clear all</button></div>
      <div class="planner-slots">${plannerSlots()}</div>
      <div class="planner-picker">
        <label class="inline-search"><span class="search-icon" aria-hidden="true"></span>
          <span class="sr-only">Search plants to add</span>
          <input id="planner-search" type="search" placeholder="Search flowers or crops…" value="${escape(planner.query)}"></label>
        <div id="planner-picks">${plannerPicks()}</div>
      </div>
    </div>
    <div class="planner-out">${plannerOutput()}</div>
  </section>`;
}

function handlePlannerInput(input) {
  planner.query = input.value;
  clearTimeout(gardenTimer);
  gardenTimer = setTimeout(() => {
    const picks = $("#planner-picks");
    if (picks) picks.innerHTML = plannerPicks();
  }, 120);
}

function handlePlannerButton(button) {
  plannerEnsure();
  clearTimeout(gardenTimer);
  const { plannerAdd, plannerStep, plannerClear } = button.dataset;
  if ("plannerFocus" in button.dataset) {
    $("#planner-search")?.focus();
    return;
  }
  if ("plannerClearAll" in button.dataset) planner.items = {};
  else if (plannerClear) delete planner.items[plannerClear];
  else if (plannerStep) {
    const next = (planner.items[plannerStep] || 0) + Number(button.dataset.step || 1);
    if (next > 0) planner.items[plannerStep] = Math.min(999, next);
    else delete planner.items[plannerStep];
  } else if (plannerAdd) {
    planner.items[plannerAdd] = Math.min(999, (planner.items[plannerAdd] || 0) + 1);
  } else return;
  plannerSave();
  plannerRender();
  const selector = plannerStep
    ? `[data-planner-step="${CSS.escape(plannerStep)}"][data-step="${button.dataset.step}"]`
    : plannerAdd ? `[data-planner-add="${CSS.escape(plannerAdd)}"]` : null;
  const restore = selector ? document.querySelector(selector) : null;
  if (restore) restore.focus({ preventScroll: true });
}