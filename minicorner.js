"use strict";

const miniCornerUrl = "https://gameta.gg/petit-planet";
const miniCornerKinds = [["all","All posts"],["blueprint","Blueprints"],["outfit","Outfit ideas"]];
const miniCornerState = { server:"eu", kind:"all" };
let miniCornerObserver;

function miniCornerView() {
  const {server,kind} = miniCornerState;
  return `${heading("PLAYER GALLERY","MiniCorner","Snapshots, Blueprints and outfits shared by Petit Planet players.",
    `<a class="button outline" id="mini-source" href="${miniCornerSource()}" target="_blank" rel="noopener noreferrer">Full feed on Gameta</a>`)}
    <section class="mini-corner-controls panel">
      <div class="segments" role="group" aria-label="MiniCorner post type">${miniCornerKinds.map(([key,label]) =>
        `<button type="button" data-mini-kind="${key}" aria-pressed="${kind === key}">${label}</button>`).join("")}</div>
      <label>Server <select id="mini-server" aria-label="Server">${marketServers.filter(([key]) => key !== "cht").map(([key,label]) =>
        `<option value="${key}" ${server === key ? "selected" : ""}>${label}</option>`).join("")}</select></label>
      <button class="button outline" type="button" id="mini-refresh">Aggiorna</button>
    </section>
    <p class="result-meta" id="mini-refresh-status" role="status"></p>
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

function stopMiniCorner() {
  miniCornerObserver?.disconnect();
}

async function loadMiniCorner({refresh = false} = {}) {
  stopMiniCorner();
  const results = $("#mini-results");
  if (!results) return;
  const {server,kind} = miniCornerState;
  const refreshButton = $("#mini-refresh");
  const refreshStatus = $("#mini-refresh-status");
  const request = document.createElement("div");
  results.replaceChildren(request);
  results.setAttribute("aria-busy","true");
  refreshButton.setAttribute("aria-disabled","true");
  refreshStatus.textContent = refresh ? "Controllo dei nuovi post…" : "";
  request.innerHTML = '<p class="result-meta">Loading MiniCorner posts…</p>';
  const url = new URL(publishedMarketData);
  if (refresh) url.searchParams.set("refresh",Date.now());
  const latest = await (refresh ? fetchMarketData(url) : readMarketData()).catch(() => null);
  if (latest && (!marketData || Date.parse(latest.updated) >= Date.parse(marketData.updated))) {
    marketData = latest;
  }
  if (!request.isConnected) return;
  let feed = marketData?.minicorner?.[server]?.[kind];
  if (!feed?.pages) {
    // The branch's short CDN alias can refresh before its full-ref URL.
    const fresh = await fetchMarketData(publishedMarketData.replace("/refs/heads/","")).catch(() => null);
    if (!request.isConnected) return;
    const candidate = fresh?.minicorner?.[server]?.[kind];
    if (candidate?.pages) feed = candidate;
  }
  results.setAttribute("aria-busy","false");
  refreshButton.removeAttribute("aria-disabled");
  if (!latest && refresh) {
    refreshStatus.textContent = feed ? "Aggiornamento non riuscito. Mostro gli ultimi post disponibili." : "Aggiornamento non riuscito. Riprova.";
  } else if (refresh) {
    refreshStatus.textContent = "Controllo completato.";
  }
  if (!feed?.posts.length) {
    request.innerHTML = `<p class="result-meta">No recent posts available. <a href="${miniCornerSource()}" target="_blank" rel="noopener noreferrer">Open the feed on Gameta</a>.</p>`;
    return;
  }
  request.innerHTML = `<div class="mini-result-heading"><p class="result-meta">Recent posts</p>
    <small>Checked ${escape(new Date(feed.updated * 1000).toLocaleString())}</small></div>
    <div class="mini-grid"></div>
    <div class="mini-more"><p class="result-meta" role="status"></p><button class="button outline" type="button">Load more posts</button></div>`;
  const grid = request.querySelector(".mini-grid");
  const marker = request.querySelector(".mini-more");
  const status = marker.querySelector("p");
  const button = marker.querySelector("button");
  const seen = new Set();
  let pending = [...feed.posts];
  let nextPage = 2;
  let loading = false;
  const more = () => pending.length || nextPage <= (feed.pages || 1);
  const observer = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) append();
  },{rootMargin:"240px"});
  miniCornerObserver = observer;

  async function append() {
    if (loading || !request.isConnected || !more()) return;
    loading = true;
    observer.unobserve(marker);
    button.disabled = true;
    let failed = false;
    try {
      if (!pending.length) {
        status.textContent = "Loading older posts…";
        const url = new URL(`minicorner/${server}/${kind}/${nextPage}.json`,publishedMarketData);
        url.searchParams.set("updated",feed.updated);
        const response = await fetch(url,{signal:AbortSignal.timeout(10_000)});
        if (!response.ok) throw new Error("MiniCorner request failed");
        const page = await response.json();
        if (!Array.isArray(page.posts)) throw new Error("Unexpected MiniCorner response");
        pending = page.posts;
        nextPage++;
      }
      if (!request.isConnected) return;
      const batch = pending.splice(0,12).filter((post) => {
        if (!post.id || seen.has(post.id)) return false;
        seen.add(post.id);
        return true;
      });
      grid.insertAdjacentHTML("beforeend",batch.map(miniCornerCard).join(""));
      status.textContent = more() ? `${seen.size} posts loaded` : `${seen.size} recent posts loaded. Open the full feed on Gameta for older posts.`;
    } catch {
      failed = true;
      status.textContent = "Older posts could not load. Try again.";
    } finally {
      loading = false;
      button.disabled = false;
      button.hidden = !more();
      if (request.isConnected && more() && !failed) observer.observe(marker);
    }
  }

  button.addEventListener("click",append);
  append();
}

function handleMiniCornerClick(button) {
  if (button.id === "mini-refresh" && button.getAttribute("aria-disabled") !== "true") {
    loadMiniCorner({refresh:true});
    return;
  }
  const {miniKind} = button.dataset;
  if (miniKind) {
    miniCornerState.kind = miniKind;
    document.querySelectorAll("[data-mini-kind]").forEach((option) =>
      option.setAttribute("aria-pressed",String(option === button)));
    $("#mini-source").href = miniCornerSource();
    loadMiniCorner();
  }
}
