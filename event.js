"use strict";

(() => {
  const event = {
    title: "Season of Snowfall",
    subtitle: "A Leisurely Winter Day",
    start: Date.parse("2026-12-11T06:00:00+08:00"),
    end: Date.parse("2027-02-22T06:00:00+08:00"),
    neighbors: [
      { key: "heyu", id: "neighbor.1019", islet: "Home of Yesteryear Islet", fallbackRole: "Hot Spring Innkeeper" },
      { key: "medowlyn", id: "neighbor.12", islet: "Cloudslumber Islet", fallbackRole: "Plushie Designer" },
      { key: "rebella", id: "neighbor.1008", islet: "Mineral Maze Islet", fallbackRole: "Gemsmith" }
    ]
  };

  const costs = [6, 6, 6, 10, 10, 10, 10, 10, 10, 11, 12, 13];
  const totalFree = costs.slice(0, 11).reduce((sum, value) => sum + value, 0);
  const rewards = {
    heyu: {
      free: [
        "Lucasprout x10", "Moonlit Crane Scroll Stand", "Dough x1,000", "Lucasprout x10",
        "Crane Stance", "Sea Whistle x1", "Lucasprout x10", "Cloudborne Crane Towel Turban",
        "Dough x1,000", "Lucasprout x10", "Soaring Cranes", "-"
      ],
      pass: [
        "Cloudborne Crane Feather Fan", "Lucasprout x10", "Sea Whistle x1", "Plum-Perched Crane Rock",
        "Lucasprout x10", "Dough x2,000", "Moonlit Crane & Plum Pavilion", "Lucasprout x10",
        "Sea Whistle x1", "Cloudborne Crane Bathrobe", "Lucasprout x10", "Mirabell x1"
      ]
    },
    medowlyn: {
      free: [
        "Lucasprout x10", "Florium Waltz Pillar", "Dough x1,000", "Lucasprout x10",
        "Brush Hair", "Sea Whistle x1", "Lucasprout x10", "Winter Banquet Shoes",
        "Dough x1,000", "Lucasprout x10", "Drowsy Cloudlet", "-"
      ],
      pass: [
        "Winter Banquet Headband", "Lucasprout x10", "Sea Whistle x1", "Florium Secret Bench",
        "Lucasprout x10", "Dough x2,000", "Florium Gift Sleigh", "Lucasprout x10",
        "Sea Whistle x1", "Winter Banquet Dress", "Lucasprout x10", "Mirabell x1"
      ]
    },
    rebella: {
      free: [
        "Lucasprout x10", "Azure Fluorite Steps", "Dough x1,000", "Lucasprout x10",
        "Rawr Rawr", "Sea Whistle x1", "Lucasprout x10", "Lumenite Miner's Hat",
        "Dough x1,000", "Lucasprout x10", "Iridescent Cliffs", "-"
      ],
      pass: [
        "Lumenite Mattock", "Lucasprout x10", "Sea Whistle x1", "Azure Fluorite Arch",
        "Lucasprout x10", "Dough x2,000", "Azure Mattock in the Stone", "Lucasprout x10",
        "Sea Whistle x1", "Lumenite Gloves", "Lucasprout x10", "Mirabell x1"
      ]
    }
  };

  const rewardArt = {
    "Lucasprout x10": "currency.200010",
    "Sea Whistle x1": "currency.200029",
    "Dough x1,000": "currency.200002",
    "Dough x2,000": "currency.200002",
    "Mirabell x1": "currency.200009",
    "Moonlit Crane Scroll Stand": "furniture.2231",
    "Plum-Perched Crane Rock": "furniture.2232",
    "Moonlit Crane & Plum Pavilion": "furniture.2230",
    "Florium Waltz Pillar": "furniture.2226",
    "Florium Secret Bench": "furniture.2229",
    "Florium Gift Sleigh": "furniture.2225",
    "Azure Fluorite Steps": "furniture.2221",
    "Azure Fluorite Arch": "furniture.2222",
    "Azure Mattock in the Stone": "furniture.2220",
    "Lumenite Mattock": "item.61386",
    "Cloudborne Crane Towel Turban": "clothing.61383",
    "Cloudborne Crane Feather Fan": "clothing.61384",
    "Cloudborne Crane Bathrobe": "clothing.61385",
    "Winter Banquet Headband": "clothing.61380",
    "Winter Banquet Dress": "clothing.61381",
    "Winter Banquet Shoes": "clothing.61382",
    "Lumenite Miner's Hat": "clothing.61387",
    "Lumenite Gloves": "clothing.61388"
  };
  const rewardGlyph = {
    "Crane Stance": "&#10022;",
    "Soaring Cranes": "&#10022;",
    "Brush Hair": "&#10022;",
    "Drowsy Cloudlet": "&#10022;",
    "Rawr Rawr": "&#10022;",
    "Iridescent Cliffs": "&#10022;"
  };

  const seasonal = {
    fish: [
      "critter.41082", "critter.41097", "critter.41098", "critter.41099", "critter.41100",
      "critter.41101", "critter.41102", "critter.41103", "critter.41104", "critter.41105",
      "critter.41106", "critter.41107", "critter.41318", "critter.41319", "critter.41320",
      "critter.41321", "critter.41322", "critter.41323", "critter.41324", "critter.41325",
      "critter.41326", "critter.41327", "critter.41328", "critter.41329"
    ],
    shore: [
      "critter.43069", "critter.43072", "critter.43112", "critter.43113", "critter.43114",
      "critter.43115", "critter.43116", "critter.43117", "critter.43118", "critter.43119",
      "critter.43120", "critter.43121"
    ],
    bugs: [
      "critter.44124", "critter.44134", "critter.44155", "critter.44156", "critter.44157",
      "critter.44158", "critter.44159", "critter.44160", "critter.44161", "critter.44162",
      "critter.44163", "critter.44164"
    ],
    plants: [
      "crop.120208", "crop.120209", "crop.120210", "forage.50366", "forage.51016",
      "forage.52064", "forage.52067", "forage.52070"
    ]
  };

  const islets = [
    ["Snowmine Islet", "islet.snowmine-islet", "Ore"],
    ["Snowberry Islet", "islet.snowberry-islet", "Crop"],
    ["Snowspring Islet", "islet.snowspring-islet", "Local Specialty"],
    ["Islet of Paths", "islet.islet-of-paths", "Saltwater Fish"],
    ["Countryside Islet", "islet.countryside-islet", "Insect"],
    ["Little Pond Islet", "islet.little-pond-islet", "Freshwater Fish"],
    ["Pinespring Islet", "islet.pinespring-islet", "Local Specialty"],
    ["Beach Islet", "islet.beach-islet", "Shore-Dweller"],
    ["Snowtide Islet", "islet.snowtide-islet", "Fish"],
    ["Snowy Boardwalk Islet", "islet.snowy-boardwalk-islet", "Gameplay"],
    ["Snowfield Islet", "islet.snowfield-islet", "Insect"],
    ["Lobster Islet", "islet.lobster-islet", "Shore-Dweller"]
  ];

  const furnitureSets = [
    "furniture-set.icy-fluorite", "furniture-set.winter-plum",
    "furniture-set.fluffy-snowdrift", "furniture-set.medowlyn-s-handmade-plushie-shop"
  ];
  const wardrobe = [
    "clothing.61380", "clothing.61381", "clothing.61382", "clothing.61383",
    "clothing.61385", "clothing.61387", "clothing.61388", "clothing.61389"
  ];
  const keepsakes = ["furniture.2411", "clothing.61389"];

  const timeline = [
    ["16 dic 2026 – 22 feb 2027", "Storia invernale. Il volume 1 si sblocca il 16 dicembre alle 06:00. Gli altri cinque volumi si aprono gradualmente, secondo gli avvisi in gioco."],
    ["31 dic 2026 – 4 gen 2027", "New Year Fireworks."],
    ["13 gen – 24 feb 2027", "Starsea Call. Completi Wildbloom Promenade e Wildbloom Saunter."],
    ["18 gen – 22 feb 2027", "Cozy Winter Check-Ins. Evento di accesso."],
    ["25 gen – 22 feb 2027", "Spring Revel: Woolsome Reunion. Fireworks Ring Out the Old (5 feb), Traditions Come to Life (6–15 feb) e Lanterns Light Up the Night (18–22 feb)."],
    ["25 gen – 22 feb 2027", "Starsea Call. Completi Everbliss ed Everjoy e arredi Everfortune."],
    ["14 – 17 feb 2027", "Gravity Day: A Starlit Encounter."],
    ["22 feb 2027, 05:59", "Chiusura della Season of Snowfall. Spendi gli Snowspring Archiboo e completa gli obiettivi stagionali entro la chiusura."]
  ];

  const festival = [
    ["16 dic 06:00 – 28 dic 05:59", "Palloncini. Raccogli una Starry Surprise Bell sul tuo pianeta e lanciala contro un palloncino. La Surprise Box può contenere un arredo del festival."],
    ["20 dic 06:00 – 25 dic 05:59", "Invia un regalo. Trova il Gift Planet osservando le stelle e manda un regalo con un desiderio. Prendi una Starry Surprise Stocking da Mobai e appendila a casa."],
    ["25 dic 06:00 – 28 dic 05:59", "Ritira il regalo di risposta dalla calza. Se resta lì alla chiusura dell'evento, lo ricevi tramite PuffPost."],
    ["16 dic 06:00 – 28 dic 05:59", "Loomix Mart. In vendita gli arredi Starry Surprise Night e il completo Starlight Parade."]
  ];

  const deadlines = [
    ["25 dic 2026, 10:00", "Besties, Made to Match! Forma una squadra di tre per ottenere un Archiboo Top Choice Pack.", "https://planet.hoyoverse.com/en-us/home?detail=167464"],
    ["Fino al 31 dic 2026", "Discord Quest. Completa la missione Petit Planet su Discord.", "https://www.hoyolab.com/article/47676815"],
    ["3 gen 2027, 05:59", "A Letter to Planet Tenders. Ritira i premi di preregistrazione nell’Event Center. Dopo la scadenza saranno disponibili via PuffPost.", "https://planet.hoyoverse.com/en-us/home/news/167634"],
    ["3 gen 2027, 10:00", "Riscatta PTPL1204 per 10 Curio Sea Whistles da Settings → Account → Redemption Code.", "https://planet.hoyoverse.com/en-us/?shareCode=9CLG1G8N"],
    ["6 gen 2027, 23:59", "Twitch Drops. Collega l’account e guarda le dirette idonee per ottenere materiali e fino a 20 Lucasprout.", "https://www.hoyolab.com/article/47757005"],
    ["Fino al 31 gen 2027", "HoYoLAB Seasonal Creation Event. Invia le creazioni entro gennaio. Risultati dal 22 febbraio al 1° marzo.", "https://planet.hoyoverse.com/en-us/news/167638"]
  ];

  const esc = (value) => escape(value);
  const fact = (entry, label) => entry?.extra?.find((item) => item.label === label)?.value || "";
  const gametaArt = (path, width = 640, quality = 78) => path ? `https://gameta.gg/petit-planet/_ipx/w_${width}&q_${quality}${path}` : "";
  const archibooIcon = `<img class="bp-coin" src="https://cdn.miracleparade.com/icons/currency/snowspring-archiboo.webp" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">`;

  function statusCopy(now) {
    if (now < event.start) return { label: "In arrivo", detail: "Apre l'11 dicembre" };
    if (now >= event.end) return { label: "Concluso", detail: "Chiuso il 22 febbraio 2027" };
    const days = Math.max(0, Math.ceil((event.end - now) / 86400000));
    return { label: "In corso", detail: `${days} giorni rimasti` };
  }

  function hero() {
    const status = statusCopy(Date.now());
    const art = gametaArt(window.FIELD_ISLET_ART?.["Snowspring Islet"], 960, 80);
    return `<section class="event-hero season-hero" id="event-start">
      <div class="event-hero-copy">
        <p class="eyebrow">WONDER SEASON &middot; PETIT PLANET</p>
        <div class="event-status"><span class="event-status-dot"></span>${esc(status.label)}<small>${esc(status.detail)}</small></div>
        <h1>${esc(event.title)}<em>${esc(event.subtitle)}</em></h1>
        <p class="event-lede">Zona H84, tre nuovi vicini e 33 ricompense gratuite. Il Travel Pass non serve per invitarli.</p>
        <div class="event-period">
          <span><small>INIZIO</small><strong>11 dic 2026</strong><em>06:00 UTC+8</em></span>
          <span><small>FINE</small><strong>22 feb 2027</strong><em>05:59 UTC+8</em></span>
        </div>
        <div class="event-actions">
          <button class="button gold" type="button" data-event-jump="event-pass">Battle pass</button>
          <button class="button outline" type="button" data-event-jump="event-collection">Collezione</button>
        </div>
      </div>
      <div class="event-hero-art" aria-hidden="true">
        ${art ? `<img src="${esc(art)}" alt="" decoding="async" fetchpriority="high" referrerpolicy="no-referrer">` : pngMarkup("currency.200008")}
        <span class="event-hero-stamp"><b>33</b><small>reward gratis</small></span>
      </div>
    </section>
    <div class="event-facts" aria-label="Numeri chiave">
      <div><strong>3</strong><span>vicini stagionali</span></div>
      <div><strong>48</strong><span>voci Omnidex</span></div>
      <div><strong>12</strong><span>isole H84</span></div>
      <div><strong>${fmt(totalFree)}</strong><span>Archiboo per track</span></div>
    </div>`;
  }

  function quickStart() {
    return `<section class="season-quick" aria-label="Quick start">
      <div><b>01</b><strong>Daily Footprints</strong><span>Archiboo ogni giorno</span></div>
      <div><b>02</b><strong>2 incontri</strong><span>Con lo stesso vicino</span></div>
      <div><b>03</b><strong>Bond Lv. 2</strong><span>Poi puoi invitarlo</span></div>
      <div><b>04</b><strong>22 feb, 05:59 UTC+8</strong><span>Spendi gli Archiboo</span></div>
    </section>`;
  }

  function rewardChip(label) {
    const matched = label.match(/^(.*?)\s+x([\d,]+)$/);
    const name = matched ? matched[1] : label;
    const qty = matched ? matched[2] : "";
    const id = rewardArt[label];
    const art = id ? pngMarkup(id) : "";
    const glyph = rewardGlyph[label];
    return `<span class="bp-reward" title="${esc(label)}">
      <span class="bp-reward-art">${art || (glyph ? `<i>${glyph}</i>` : "&#10022;")}</span>
      <span class="bp-reward-name">${esc(name)}</span>
      ${qty ? `<span class="bp-reward-qty">x${esc(qty)}</span>` : ""}
    </span>`;
  }

  function passTrack(neighbor) {
    const entry = byId.get(neighbor.id);
    const role = fact(entry, "Role") || neighbor.fallbackRole;
    const steps = Array.from({ length: 12 }, (_, index) => {
      const level = index + 1;
      const free = rewards[neighbor.key].free[index];
      const paid = rewards[neighbor.key].pass[index];
      return `<div class="bp-step${level === 12 ? " pass" : ""}" title="Lv. ${level}">
        <b class="bp-lv">Lv. ${level}</b>
        <span class="bp-cost">${archibooIcon}${costs[index]} <i>Archiboo</i></span>
        <span class="bp-rewards">
          <span class="bp-slot"><em>Free</em>${free === "-" ? '<span class="bp-none">Nessuna</span>' : rewardChip(free)}</span>
          <span class="bp-slot pass"><em>Pass</em>${rewardChip(paid)}</span>
        </span>
      </div>`;
    }).join("");
    return `<article class="bp-card">
      <header class="bp-head">
        <span class="bp-portrait">${entry ? imageFor(entry) : ""}</span>
        <div><p class="eyebrow">TRACK STAGIONALE</p><h3>${entry ? esc(nameOf(entry)) : esc(neighbor.id)}</h3><small>${esc(role)}</small></div>
      </header>
      <div class="bp-rail" role="list">${steps}</div>
      <footer class="bp-foot"><span>11 reward free</span><b>${archibooIcon}${fmt(totalFree)} Archiboo</b><span>Pass opzionale</span></footer>
    </article>`;
  }

  function passSection() {
    return `<section class="event-section" id="event-pass">
      <div class="section-head"><div><p class="eyebrow">REWARD TRACKS</p><h2>Heyu, Medowlyn e Rebella</h2>
        <p>Due reward per livello: Free e Travel Pass. Le 33 free costano ${fmt(totalFree)} Archiboo per vicino.</p></div></div>
      <div class="bp-grid">${event.neighbors.map(passTrack).join("")}</div>
    </section>`;
  }

  function itemMeta(entry, group) {
    if (group === "plants") return fact(entry, "Type") || fact(entry, "Grade") || (entry.kind === "crop" ? "Crop" : "Material");
    const label = group === "fish" ? "Fish" : group === "shore" ? "Shore" : "Bug";
    const islet = (fact(entry, "Islets") || "").split(",")[0].trim();
    return islet ? `${label} - ${islet}` : label;
  }

  function seasonCard(id, group) {
    const entry = byId.get(id);
    if (!entry) return "";
    return `<button type="button" class="season-card" data-open="${esc(entry.id)}" data-event-item="${group}">
      <span class="season-card-art" ${rarityArt(entry)}>${imageFor(entry)}</span>
      <span class="season-card-copy"><strong>${esc(nameOf(entry))}</strong><small>${esc(itemMeta(entry, group))}</small></span>
    </button>`;
  }

  function collectionSection() {
    const groups = [["all", "Tutti", 56], ["fish", "Pesci", seasonal.fish.length], ["shore", "Shore", seasonal.shore.length], ["bugs", "Insetti", seasonal.bugs.length], ["plants", "Piante", seasonal.plants.length]];
    const cards = ["fish", "shore", "bugs", "plants"].map((group) => seasonal[group].map((id) => seasonCard(id, group)).join("")).join("");
    return `<section class="event-section season-collection" id="event-collection">
      <div class="section-head"><div><p class="eyebrow">COLLEZIONE H84</p><h2>Cosa c'e di nuovo</h2>
        <p>Tocca una card per aprire la scheda completa.</p></div></div>
      <div class="season-chips" role="group" aria-label="Filtra la collezione">
        ${groups.map(([key, label, count], index) => `<button type="button" class="season-chip${index ? "" : " active"}" data-event-filter="${key}">${label} <b>${count}</b></button>`).join("")}
      </div>
      <div class="season-grid">${cards}</div>
    </section>`;
  }

  function isletPhoto(name) {
    const art = window.FIELD_ISLET_ART?.[name];
    if (!art) return null;
    if (art.startsWith("wiki:")) {
      const file = art.slice(5);
      return { src: `https://cdn.petitplanet.wiki/thumb/${file}/640px-${file}` };
    }
    const base = "https://gameta.gg/petit-planet/_ipx";
    return { src: `${base}/w_640&q_78${art}`, srcset: `${base}/w_640&q_78${art} 1x, ${base}/w_960&q_80${art} 2x` };
  }

  function isletSection() {
    return `<section class="event-section" id="event-islets">
      <div class="section-head"><div><p class="eyebrow">DOVE ANDARE</p><h2>Le 12 isole H84</h2>
        <p>Tocca un'isola per aprirla nello Starsea Atlas.</p></div></div>
      <div class="season-islet-grid">${islets.map(([name, entry, kind]) => {
        const photo = isletPhoto(name);
        return `<button type="button" class="season-islet" data-atlas-entry="${esc(entry)}">
          <span class="season-islet-art">${photo ? `<img src="${esc(photo.src)}" ${photo.srcset ? `srcset="${esc(photo.srcset)}" sizes="(max-width:760px) 50vw, 25vw"` : ""} alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : ""}</span>
          <span class="season-islet-copy"><strong>${esc(name)}</strong><small>${esc(kind)}</small></span>
        </button>`;
      }).join("")}</div>
    </section>`;
  }

  function collectibleCard(id, note) {
    const entry = byId.get(id);
    if (!entry) return "";
    return `<button type="button" class="season-collectible" data-open="${esc(entry.id)}">
      <span class="season-collectible-art">${imageFor(entry)}</span>
      <span class="season-collectible-copy"><strong>${esc(nameOf(entry))}</strong><small>${esc(note)}</small></span>
    </button>`;
  }

  function extrasSection() {
    return `<section class="event-section" id="event-sets">
      <div class="section-head"><div><p class="eyebrow">ARREDI E LOOK</p><h2>Set, vestiti e keepsake</h2></div></div>
      <div class="season-collectible-grid">
        ${furnitureSets.map((id) => collectibleCard(id, `${byId.get(id)?.pieces?.length || 0} pezzi`)).join("")}
        ${wardrobe.map((id) => collectibleCard(id, "Wardrobe")).join("")}
        ${keepsakes.map((id) => collectibleCard(id, "Wonder Keepsake")).join("")}
      </div>
      <p class="event-note">Snowspring Waters non ha ancora una voce catalogo: la aggiungiamo appena compare nei dati.</p>
    </section>`;
  }

  function timelineList(rows) {
    return `<ol class="event-timeline">${rows.map(([when, what, source]) => `<li><strong class="event-date">${esc(when)}</strong><span>${esc(what)}${source ? ` <a href="${esc(source)}" target="_blank" rel="noopener noreferrer">Fonte ufficiale</a>` : ""}</span></li>`).join("")}</ol>`;
  }

  function festivalSection() {
    return `<section class="event-section" id="event-calendar">
      <div class="section-head"><div><p class="eyebrow">16–28 DICEMBRE 2026</p><h2>Jingle! It's Starry Surprise Day!</h2>
        <p>Apri la pagina dell'evento in gioco. Gli orari del festival seguono l'orologio del tuo server.</p></div></div>
      ${timelineList(festival)}
      <div class="season-collectible-grid">
        ${collectibleCard("furniture-set.starry-surprise-night", "Loomix Mart")}
        ${collectibleCard("outfit-set.starlight-parade", "Loomix Mart")}
      </div>
      <p class="event-note"><a href="https://x.com/PetitPlanetGame/status/2132664440432861380" target="_blank" rel="noopener noreferrer">Dettagli ufficiali del festival</a> · <a href="https://www.youtube.com/watch?v=IuCxFyh9WOg" target="_blank" rel="noopener noreferrer">Trailer ufficiale</a></p>
    </section>`;
  }

  function eventUpdatesView() {
    return `${heading("16 DICEMBRE 2026", "Ultimi aggiornamenti", "Starry Surprise Day e il primo volume della storia invernale.",
      '<a class="button outline" href="#event" data-view="event">Guida alla Season of Snowfall</a>')}
      <div class="update-briefs">
        <article class="panel"><h2>Starry Surprise Day</h2>
          <p>Dal 16 dicembre alle 06:00, cerca le campanelle sul tuo pianeta e usale per far scoppiare i palloncini. Lo scambio regali apre il 20 dicembre.</p>
          <button type="button" class="button outline" data-event-jump="event-calendar">Orari, ricompense e Loomix Mart</button></article>
        <article class="panel"><h2>Storia invernale · Volume 1</h2>
          <p>Il primo capitolo si sblocca il 16 dicembre alle 06:00 UTC+8. Serve la Planet Station. Controlla gli avvisi in gioco per i cinque volumi successivi.</p>
          <p><a href="https://www.hoyolab.com/article/47743405" target="_blank" rel="noopener noreferrer">Guida ufficiale alla stagione</a></p></article>
      </div>
      ${festivalSection()}`;
  }

  function detailsSection() {
    return `<details class="season-details">
      <summary>Calendario invernale, premi e aggiornamenti</summary>
      <div class="season-details-body">
        <div>
          <h3>Calendario invernale</h3>
          <p>Le date e gli orari indicati qui sono in UTC+8.</p>
          ${timelineList(timeline)}
        </div>
        <div>
          <h3>Premi e campagne da riscattare</h3>
          ${timelineList(deadlines)}
          <h3>Correzioni della versione 1.0</h3>
          <p>L'aggiornamento del 14 dicembre ha corretto un problema di accesso su alcuni dispositivi e un comportamento anomalo di Heyu.</p>
        </div>
        <ul class="event-source-list">
          <li><a href="https://www.hoyolab.com/article/47753609" target="_blank" rel="noopener noreferrer">Calendario ufficiale HoYoLAB</a></li>
          <li><a href="https://www.hoyolab.com/article/47743405" target="_blank" rel="noopener noreferrer">Guida ufficiale alla stagione</a></li>
          <li><a href="https://www.hoyolab.com/article/47663555" target="_blank" rel="noopener noreferrer">Note ufficiali sulle correzioni</a></li>
          <li><a href="https://game8.co/games/Petit-Planet/archives/641229" target="_blank" rel="noopener noreferrer">Game8 guide</a></li>
          <li><a href="https://petitplanet.wiki/Season_of_Snowfall" target="_blank" rel="noopener noreferrer">Petit Planet Wiki</a></li>
          <li><a href="https://gameta.gg/petit-planet/starsea-map/" target="_blank" rel="noopener noreferrer">Foto isole: Gameta</a></li>
        </ul>
      </div>
    </details>`;
  }

  function eventView() {
    return `${hero()}
      <nav class="event-jump" aria-label="Sezioni evento">
        <button type="button" data-event-jump="event-calendar">Starry Surprise Day</button>
        <button type="button" data-event-jump="event-collection">Collezione</button>
        <button type="button" data-event-jump="event-pass">Battle pass</button>
        <button type="button" data-event-jump="event-islets">Isole</button>
        <button type="button" data-event-jump="event-sets">Set e vestiti</button>
      </nav>
      ${quickStart()}
      ${festivalSection()}
      ${detailsSection()}
      ${collectionSection()}
      ${passSection()}
      ${isletSection()}
      ${extrasSection()}`;
  }

  document.addEventListener("click", (clickEvent) => {
    const jump = clickEvent.target.closest("[data-event-jump]");
    if (jump) {
      const target = document.getElementById(jump.dataset.eventJump);
      if (!target) return;
      clickEvent.preventDefault();
      target.scrollIntoView({ behavior: motionAllowed() ? "smooth" : "auto", block: "start" });
      target.setAttribute("tabindex", "-1");
      target.focus({ preventScroll: true });
      return;
    }
    const filter = clickEvent.target.closest("[data-event-filter]");
    if (!filter) return;
    const section = filter.closest(".season-collection");
    if (!section) return;
    const key = filter.dataset.eventFilter;
    section.querySelectorAll("[data-event-filter]").forEach((button) => button.classList.toggle("active", button === filter));
    section.querySelectorAll("[data-event-item]").forEach((card) => {
      card.hidden = key !== "all" && card.dataset.eventItem !== key;
    });
  });

  window.eventView = eventView;
  window.eventUpdatesView = eventUpdatesView;
})();
