"use strict";

const miniCornerUrl = "https://gameta.gg/petit-planet";
const miniCornerKinds = [["all","All posts"],["blueprint","Blueprints"],["outfit","Outfit ideas"]];
const miniCornerState = { server:"eu", kind:"all", page:1 };
const miniCornerPageSize = 12;

function miniCornerView() {
  const {server,kind} = miniCornerState;
  return `${heading("PLAYER GALLERY","MiniCorner","Snapshots, Blueprints and outfits shared by Petit Planet players.",
    `<a class="button outline" id="mini-source" href="${miniCornerSource()}" target="_blank" rel="noopener noreferrer">Full feed on Gameta</a>`)}
    <section class="mini-corner-controls panel">
      <div class="segments" role="group" aria-label="MiniCorner post type">${miniCornerKinds.map(([key,label]) =>
        `<button type="button" data-mini-kind="${key}" aria-pressed="${kind === key}">${label}</button>`).join("")}</div>
      <label>Server <select id="mini-server" aria-label="Server">${marketServers.filter(([key]) => key !== "cht").map(([key,label]) =>
        `<option value="${key}" ${server === key ? "selected" : ""}>${label}</option>`).join("")}</select></label>
    </section>
    <div id="mini-results" aria-busy="true"><p class="result-meta">Loading MiniCorner posts…</p></div>`;
}

function miniCornerSource() {
  const path = { all:"minicorner", blueprint:"blueprint-codes", outfit:"outfit-ideas" }[miniCornerState.kind];
  return `${miniCornerUrl}/${path}/`;
}

function miniCornerImage(file) {
  return typeof file === "string" && /^[a-z0-9-]+\.webp$/i.test(file)
    ? `${miniCornerUrl}/api/minicorner/pic/${file}` : "";
}

function miniCornerCard(post) {
  const {author,kind,likes,num,parts,pic,saves,time,uid,id} = post;
  const type = kind === "blueprint" ? "Blueprint" : kind === "outfit" ? "Outfit" : "Snapshot";
  const image = miniCornerImage(pic?.small);
  const fullImage = miniCornerImage(pic?.large) || image;
  const date = Number.isFinite(time) ? new Date(time * 1000) : null;
  const validId = (value) => /^\d+$/.test(String(value));
  const authorLabel = author ? escape(author) : "Petit Planet player";
  const authorLink = validId(uid) ? `${miniCornerUrl}/minicorner/player/${uid}/` : "";
  const detail = kind === "blueprint" && validId(num) ? `${miniCornerUrl}/blueprint-codes/${num}/`
    : kind === "outfit" && validId(id) ? `${miniCornerUrl}/outfit-ideas/${id}/` : "";
  const clothes = kind === "outfit" && Array.isArray(parts)
    ? parts.map((part) => byId.get("clothing." + part.id)).filter(Boolean) : [];
  return `<article class="mini-card">
    ${image ? `<a class="mini-photo" href="${fullImage}" target="_blank" rel="noopener noreferrer" aria-label="Open full-size ${type.toLowerCase()}">
      <img src="${image}" alt="Player ${type.toLowerCase()}" loading="lazy" decoding="async" referrerpolicy="no-referrer"></a>` : ""}
    <div class="mini-card-body">
      <div class="mini-post-meta"><span class="mini-post-type">${type}</span>
        ${date ? `<time datetime="${date.toISOString()}">${escape(date.toLocaleDateString(undefined,{day:"numeric",month:"short",year:"numeric"}))}</time>` : ""}</div>
      <div class="mini-post-stats">${authorLink ? `<a href="${authorLink}" target="_blank" rel="noopener noreferrer">${authorLabel}</a>` : `<span>${authorLabel}</span>`}
        <small>${fmt(likes || 0)} likes · ${fmt(saves || 0)} saves</small></div>
      ${clothes.length ? `<details class="mini-outfit"><summary>${clothes.length} catalog pieces</summary>
        <ul>${clothes.map((entry) => `<li><button type="button" data-open="${escape(entry.id)}">${pngMarkup(entry.id)}${escape(nameOf(entry))}</button></li>`).join("")}</ul></details>` : ""}
      ${detail ? `<a class="mini-detail" href="${detail}" target="_blank" rel="noopener noreferrer">${kind === "blueprint" ? "View Blueprint code on Gameta" : "Outfit details on Gameta"} ↗</a>` : ""}
    </div></article>`;
}

function paintMiniCorner() {
  const results = $("#mini-results");
  if (!results) return;
  const { server,kind } = miniCornerState;
  const feed = marketData?.minicorner?.[server]?.[kind];
  const posts = feed?.posts || [];
  const pages = Math.ceil(posts.length / miniCornerPageSize);
  const page = Math.max(1,Math.min(pages,miniCornerState.page));
  const start = (page - 1) * miniCornerPageSize;
  results.setAttribute("aria-busy","false");
  results.innerHTML = posts.length ? `<div class="mini-result-heading"><p class="result-meta" id="mini-page-status" role="status" tabindex="-1">${start + 1}–${Math.min(start + miniCornerPageSize, posts.length)} of ${posts.length} recent posts</p>
    <small>Checked ${escape(new Date(feed.updated * 1000).toLocaleString())}</small></div>
    <div class="mini-grid">${posts.slice(start,start + miniCornerPageSize).map(miniCornerCard).join("")}</div>
    ${marketPaginator(page,pages,"MiniCorner pages","data-mini-page")}`
    : `<p class="result-meta">No recent posts available. <a href="${miniCornerSource()}" target="_blank" rel="noopener noreferrer">Open the feed on Gameta</a>.</p>`;
}

function loadMiniCorner() {
  readMarketData().then(paintMiniCorner,paintMiniCorner);
}

function handleMiniCornerClick(button) {
  const {miniKind,miniPage} = button.dataset;
  if (miniKind) {
    miniCornerState.kind = miniKind;
    miniCornerState.page = 1;
    document.querySelectorAll("[data-mini-kind]").forEach((option) =>
      option.setAttribute("aria-pressed",String(option === button)));
    $("#mini-source").href = miniCornerSource();
    paintMiniCorner();
  }
  if (miniPage) {
    miniCornerState.page = Number(miniPage);
    paintMiniCorner();
    $("#mini-page-status")?.focus();
  }
}
