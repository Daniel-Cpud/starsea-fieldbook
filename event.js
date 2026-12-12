"use strict";

(() => {
  const event = {
    title: "Season of Snowfall",
    subtitle: "A Leisurely Winter Day",
    zone: "Season of Snowfall - Hexia Zone H84",
    start: Date.parse("2026-12-11T06:00:00+08:00"),
    end: Date.parse("2027-02-22T05:59:00+08:00"),
    neighbors: [
      {
        id: "neighbor.1019",
        islet: "Home of Yesteryear Islet",
        role: "Locandiere delle sorgenti termali",
        note: "Il suo percorso ruota attorno alla locanda termale, alle gru e alle decorazioni invernali."
      },
      {
        id: "neighbor.12",
        islet: "Cloudslumber Islet",
        role: "Disegnatrice di peluche",
        note: "Il suo percorso mescola peluche, tessuti morbidi e arredi floreali."
      },
      {
        id: "neighbor.1008",
        islet: "Mineral Maze Islet",
        role: "Gioielliera",
        note: "Il suo percorso premia chi esplora miniere, cristalli e materiali luminosi."
      }
    ]
  };

  const costs = [6, 6, 6, 10, 10, 10, 10, 10, 10, 11, 12, 13];
  const rewards = {
    heyu: [
      "Lucasprout x10", "Moonlit Crane Scroll Stand", "Dough x1,000", "Lucasprout x10",
      "Crane Stance", "Sea Whistle x1", "Lucasprout x10", "Cloudborne Crane Towel Turban",
      "Dough x1,000", "Lucasprout x10", "Soaring Cranes"
    ],
    medowlyn: [
      "Lucasprout x10", "Florium Waltz Pillar", "Dough x1,000", "Lucasprout x10",
      "Brush Hair", "Sea Whistle x1", "Lucasprout x10", "Winter Banquet Shoes",
      "Dough x1,000", "Lucasprout x10", "Drowsy Cloudlet"
    ],
    rebella: [
      "Lucasprout x10", "Azure Fluorite Steps", "Dough x1,000", "Lucasprout x10",
      "Rawr Rawr", "Sea Whistle x1", "Lucasprout x10", "Lumenite Miner's Hat",
      "Dough x1,000", "Lucasprout x10", "Iridescent Cliffs"
    ]
  };

  const timeline = [
    ["11 dic 2026", "Parte la Season of Snowfall, si apre Hexia Zone H84 e parte il Travel Pass."],
    ["16 dic 2026", "Apre il primo volume della storia stagionale e inizia Jingle! It's Starry Surprise Day! fino al 28 dicembre."],
    ["31 dic 2026 - 4 gen 2027", "New Year Fireworks."],
    ["18 gen - 22 feb 2027", "Cozy Winter Check-ins, il calendario di login invernale."],
    ["25 gen - 22 feb 2027", "Spring Revel: Woolsome Reunion."],
    ["14 - 17 feb 2027", "Gravity Day: A Starlit Encounter."],
    ["21 feb 2027, 22:59 CET", "Chiusura della stagione: 22 febbraio 2027 alle 05:59 UTC+8."]
  ];

  const islets = [
    "Snowmine Islet", "Snowberry Islet", "Snowspring Islet", "Islet of Paths",
    "Countryside Islet", "Little Pond Islet", "Pinespring Islet", "Beach Islet",
    "Snowtide Islet", "Snowy Boardwalk Islet", "Snowfield Islet", "Lobster Islet"
  ];

  const startLabel = "11 dic 2026 · 06:00 UTC+8";
  const startItaly = `10 dic 2026, ${new Intl.DateTimeFormat("it-IT", { timeStyle: "short", timeZone: "Europe/Rome" }).format(event.start)} in Italia`;
  const endLabel = "22 feb 2027 · 05:59 UTC+8";
  const endItaly = `21 feb 2027, ${new Intl.DateTimeFormat("it-IT", { timeStyle: "short", timeZone: "Europe/Rome" }).format(event.end)} in Italia`;
  const totalFree = costs.slice(0, 11).reduce((sum, value) => sum + value, 0);
  const freeRewardsEach = rewards.heyu.length;

  const esc = (value) => escape(value);
  const fact = (entry, label) => entry?.extra?.find((item) => item.label === label)?.value || "";
  const giftName = (id) => {
    const entry = byId.get(id);
    return entry ? nameOf(entry) : id;
  };

  function statusCopy(now) {
    if (now < event.start) return { label: "In arrivo", detail: `Apre l'11 dicembre alle 06:00 UTC+8 (${startItaly})` };
    if (now > event.end) return { label: "Concluso", detail: `Chiuso il 22 febbraio alle 05:59 UTC+8 (${endItaly})` };
    const days = Math.max(0, Math.ceil((event.end - now) / 86400000));
    return { label: "In corso", detail: `${days} giorni rimasti` };
  }

  function hero() {
    const now = Date.now();
    const status = statusCopy(now);
    const art = window.FIELD_ISLET_ART?.["Snowspring Islet"] || "";
    return `<section class="event-hero" id="event-start">
      <div class="event-hero-copy">
        <p class="eyebrow">WONDER SEASON · PETIT PLANET</p>
        <div class="event-status"><span class="event-status-dot"></span>${esc(status.label)}<small>${esc(status.detail)}</small></div>
        <h1>${esc(event.title)}<em>${esc(event.subtitle)}</em></h1>
        <p class="event-lede">La prima Wonder Season di Petit Planet porta una zona stagionale, tre nuovi vicini e un percorso gratuito di ricompense. Questa pagina raccoglie date, costo reale in Snowspring Archiboo, regali, isole e piano giornaliero senza passare dal Travel Pass.</p>
        <div class="event-period">
          <span><small>INIZIO</small><strong>${esc(startLabel)}</strong><em>${esc(startItaly)}</em></span>
          <span><small>FINE</small><strong>${esc(endLabel)}</strong><em>${esc(endItaly)}</em></span>
        </div>
        <div class="event-actions">
          <button class="button gold" type="button" data-event-jump="event-neighbors">Conosci i tre vicini</button>
          <button class="button outline" type="button" data-event-jump="event-keepsakes">Vedi le ricompense</button>
        </div>
      </div>
      <div class="event-hero-art" aria-hidden="true">
        ${art ? `<img src="${esc(art)}" alt="" decoding="async" referrerpolicy="no-referrer">` : pngMarkup("currency.200008")}
        <span class="event-hero-stamp"><b>100%</b><small>percorso gratuito</small></span>
      </div>
    </section>
    <div class="event-facts" aria-label="Numeri chiave dell'evento">
      <div><strong>3</strong><span>vicini stagionali</span></div>
      <div><strong>12</strong><span>isole nella zona H84</span></div>
      <div><strong>48</strong><span>voci Omnidex stagionali</span></div>
      <div><strong>${fmt(totalFree)}</strong><span>Archiboo per le 33 ricompense gratuite</span></div>
    </div>`;
  }

  function neighborCard(item) {
    const entry = byId.get(item.id);
    if (!entry) return "";
    const role = fact(entry, "Role") || item.role;
    const gifts = (entry.lovedGifts || []).map((gift) => {
      const giftEntry = byId.get(gift.id);
      return `<li><span class="event-gift-art">${giftEntry ? imageFor(giftEntry) : ""}</span><span>${esc(giftName(gift.id))}</span></li>`;
    }).join("");
    const birthday = entry.birthday ? `${entry.birthday.day} ${monthName(entry.birthday.month)}` : "Non registrato";
    return `<article class="event-neighbor-card">
      <div class="event-neighbor-art" aria-hidden="true">${imageFor(entry, true)}</div>
      <div class="event-neighbor-copy">
        <p class="eyebrow">VICINO STAGIONALE</p>
        <h3>${esc(nameOf(entry))}</h3>
        <p class="event-role">${esc(role)}</p>
        <p>${esc(item.note)}</p>
        <dl class="event-mini-facts">
          <div><dt>Isola</dt><dd>${esc(item.islet)}</dd></div>
          <div><dt>Compleanno</dt><dd>${esc(birthday)}</dd></div>
          <div><dt>Regalo segreto</dt><dd>${esc(fact(entry, "Secret Recipe") || "Non registrato")}</dd></div>
        </dl>
        <details class="event-details">
          <summary>Regali preferiti e abilita</summary>
          <ul class="event-gifts">${gifts || "<li>Nessun regalo registrato</li>"}</ul>
          <p><strong>Abilita di viaggio:</strong> ${esc(fact(entry, "Voyage skills") || "Non registrate")}</p>
        </details>
        <button class="button outline" type="button" data-open="${esc(entry.id)}">Apri scheda completa</button>
      </div>
    </article>`;
  }

  function neighborsSection() {
    return `<section class="event-section" id="event-neighbors">
      <div class="section-head"><div><p class="eyebrow">CHI ARRIVA</p><h2>Heyu, Medowlyn e Rebella</h2>
        <p>Si incontrano nella zona stagionale, non nel villaggio. Per invitarli servono due incontri e Bond Lv. 2 prima della fine della stagione.</p></div></div>
      <div class="event-neighbor-grid">${event.neighbors.map(neighborCard).join("")}</div>
    </section>`;
  }

  function keepsakeSection() {
    const rows = Array.from({ length: 12 }, (_, index) => {
      const level = index + 1;
      const cells = ["heyu", "medowlyn", "rebella"].map((key) =>
        `<td>${level === 12 ? '<span class="event-muted">Solo Travel Pass: Mirabell x1</span>' : esc(rewards[key][index])}</td>`).join("");
      return `<tr><th scope="row">Lv. ${level}</th><td>${costs[index]}</td>${cells}</tr>`;
    }).join("");
    return `<section class="event-section" id="event-keepsakes">
      <div class="section-head"><div><p class="eyebrow">PERCORSO GRATUITO</p><h2>Le 33 ricompense che puoi prendere senza pagare</h2>
        <p>Ogni vicino ha 11 tappe gratuite. La dodicesima e solo del Travel Pass. Il totale per completare tutte e tre le colonne gratuite e ${fmt(totalFree)} Snowspring Archiboo.</p></div></div>
      <div class="event-callout"><span class="event-callout-icon">${pngMarkup("currency.200008")}</span><div><strong>Non serve comprare il pass per invitare i vicini.</strong><p>Il pass aggiunge la colonna extra e un Mirabell, ma Heyu, Medowlyn e Rebella si invitano con due incontri e Bond Lv. 2. Le 33 ricompense gratuite si prendono con i soli Snowspring Archiboo delle Daily Footprints.</p></div></div>
      <div class="event-table-wrap"><table class="event-keepsake-table">
        <thead><tr><th>Lv.</th><th>Costo</th><th>Heyu</th><th>Medowlyn</th><th>Rebella</th></tr></thead>
        <tbody>${rows}</tbody>
        <tfoot><tr><th>Totale</th><td>${fmt(totalFree)}</td><td colspan="3">${freeRewardsEach} ricompense a vicino, 33 in totale. Il livello 12 e escluso dal percorso gratuito.</td></tr></tfoot>
      </table></div>
      <p class="event-note">Costi verificati: Lv. 1-3 = 6 Archiboo, Lv. 4-9 = 10, Lv. 10 = 11, Lv. 11 = 12. Il Lv. 12 costa 13 ed e riservato al pass.</p>
    </section>`;
  }

  function howToSection() {
    return `<section class="event-section" id="event-how">
      <div class="section-head"><div><p class="eyebrow">PRIMI PASSI</p><h2>Come sbloccare tutto, gratis</h2>
        <p>La stagione non appare se non hai finito la prima traversata. Questo e l'ordine che evita di perdere giorni.</p></div></div>
      <div class="event-two-col">
        <ol class="event-steps">
          <li><strong>Completa First Starsea Voyage.</strong><span>Sblocca il pannello della stagione e il Travel Pass. Senza questa quest la zona H84 non si apre.</span></li>
          <li><strong>Parti per Hexia Zone H84.</strong><span>Usa gli Star Anchor e visita le isole stagionali. Gli incontri sono casuali: piu isole giri, piu possibilita hai.</span></li>
          <li><strong>Incontra lo stesso vicino due volte.</strong><span>Il primo incontro non basta. Serve un secondo incontro per far avanzare l'amicizia.</span></li>
          <li><strong>Porta il Bond a Lv. 2.</strong><span>Parla e regala oggetti graditi. Quando il legame e almeno 2, puoi invitarlo a vivere sul tuo pianeta.</span></li>
          <li><strong>Fai le Daily Footprints ogni giorno.</strong><span>Sono la fonte principale di Snowspring Archiboo. Consegnali ai tre vicini prima della fine della stagione.</span></li>
        </ol>
        <aside class="event-side-card">
          <p class="eyebrow">ATTENZIONE</p>
          <h3>Non aspettare l'ultimo giorno</h3>
          <p>I tre vicini sono limitati alla stagione. Se non completi due incontri e Bond Lv. 2 entro il 21 febbraio 2027, non potrai piu invitarli. Dopo l'invito restano sul pianeta anche a evento finito.</p>
          <p class="event-small">Gli Snowspring Archiboo non spesi si trasformano in Footprints alla chiusura. Meglio convertirli in ricompense prima.</p>
        </aside>
      </div>
    </section>`;
  }

  function zoneSection() {
    return `<section class="event-section" id="event-zone">
      <div class="section-head"><div><p class="eyebrow">DOVE ANDARE</p><h2>Hexia Zone H84</h2>
        <p>Dodici isole stagionali, 14 Wandering Stars e 48 creature dedicate. La zona e separata da Hexia H83 e resta solo per la durata della stagione.</p></div></div>
      <div class="event-two-col">
        <div class="panel event-zone-panel">
          <h3>Le 12 isole</h3>
          <ul class="event-islet-list">${islets.map((name) => `<li><span>${pngMarkup("islet.snowspring-islet")}</span>${esc(name)}</li>`).join("")}</ul>
          <button class="button gold" type="button" data-view="atlas">Apri lo Starsea Atlas</button>
        </div>
        <div class="panel event-zone-panel">
          <h3>Omnidex stagionale</h3>
          <p>Le catture della zona riempiono una collezione separata. Le soglie danno Omni-Voucher, poi il Tomo e il titolo finale.</p>
          <ul class="event-reward-chips">
            <li><b>5</b> Omni-Voucher x5</li>
            <li><b>15</b> Omni-Voucher x10</li>
            <li><b>25</b> Omni-Voucher x15</li>
            <li><b>35</b> Omni-Voucher x20</li>
            <li><b>48</b> Omni-Tome + titolo Snow-Defying Explorer</li>
          </ul>
        </div>
      </div>
    </section>`;
  }

  function dailySection() {
    return `<section class="event-section" id="event-daily">
      <div class="section-head"><div><p class="eyebrow">ROUTINE</p><h2>Cosa fare ogni giorno</h2>
        <p>La stagione dura 74 giorni. La parte gratuita si completa soprattutto con costanza: footprint, consegne, incontri e un occhio al meteo.</p></div></div>
      <div class="event-checklist">
        <div><b>01</b><strong>Daily Footprints</strong><span>Completa le attivita giornaliere e ritira gli Snowspring Archiboo.</span></div>
        <div><b>02</b><strong>Consegna ai vicini</strong><span>Avanza nelle tappe di Heyu, Medowlyn e Rebella. Non tenere tutto da parte.</span></div>
        <div><b>03</b><strong>Due incontri per vicino</strong><span>Se ti manca ancora un invito, continua a navigare H84 finche non li rivedi.</span></div>
        <div><b>04</b><strong>Controlla il meteo</strong><span>Nei giorni di neve costruisci pupazzi e raccogli cristalli per i mobili invernali.</span></div>
        <div><b>05</b><strong>Omnidex H84</strong><span>Pesca, insetti e shore-dweller contano per le 48 voci stagionali.</span></div>
        <div><b>06</b><strong>Storia e eventi</strong><span>Il primo volume parte il 16 dicembre. I Wonder Keepsake richiedono progressi nella storia.</span></div>
      </div>
    </section>`;
  }

  function snowSection() {
    return `<section class="event-section" id="event-snow">
      <div class="section-head"><div><p class="eyebrow">INVERNO</p><h2>Neve, pupazzi e materiali</h2>
        <p>La neve non e solo scenografia: sblocca creature, materiali e una linea di mobili. Le date sicure sono poche, quindi conviene pianificarle.</p></div></div>
      <div class="event-three-col">
        <article class="panel"><h3>Date sicure</h3><p><strong>22-25 dicembre</strong>, <strong>29 dicembre-1 gennaio</strong> e <strong>3-6 febbraio</strong>. Negli altri giorni la neve e casuale: il Weather Clock mostra la previsione.</p></article>
        <article class="panel"><h3>Materiali</h3><p>Un pupazzo di neve da 1 <strong>Pure Snowflake</strong>. I cumuli si puliscono e danno <strong>Snow Crystal</strong>. Servono per la serie Fluffy Snowdrift.</p></article>
        <article class="panel"><h3>Creature</h3><p>10 creature compaiono solo con la neve. Tieni pronti canna, retino e pinze per shore-dweller durante le giornate utili.</p></article>
      </div>
      <p class="event-note">Il meteo si sblocca con il passo Weather del Luca Arbor. Fai tre pupazzi piccoli invece di uno enorme: ogni pupazzo paga lo stesso materiale.</p>
    </section>`;
  }

  function timelineSection() {
    return `<section class="event-section" id="event-calendar">
      <div class="section-head"><div><p class="eyebrow">CALENDARIO</p><h2>Le date da segnare</h2>
        <p>La stagione e lunga, ma gli eventi interni si sovrappongono. Questa e la sequenza utile per non perdere storia, login e ricompense.</p></div></div>
      <ol class="event-timeline">${timeline.map(([when, what]) => `<li><time>${esc(when)}</time><span>${esc(what)}</span></li>`).join("")}</ol>
    </section>`;
  }

  function sourcesSection() {
    return `<section class="event-section event-sources" id="event-sources">
      <div class="section-head"><div><p class="eyebrow">FONTI</p><h2>Dati verificati</h2>
        <p>Date e regole ufficiali vengono dal notice HoYoverse; costi, ricompense e dettagli sono incrociati con guide e wiki della community.</p></div></div>
      <ul class="event-source-list">
        <li><a href="https://dotgg.gg/petit-planet/season-of-snowfall-travel-pass-release-details/" target="_blank" rel="noopener noreferrer">HoYoverse / Travel Pass release details</a><span>Date, requisiti, inviti e conversione finale.</span></li>
        <li><a href="https://game8.co/games/Petit-Planet/archives/641229" target="_blank" rel="noopener noreferrer">Game8 - Season of Snowfall Guide</a><span>Ricompense delle tappe e creature stagionali.</span></li>
        <li><a href="https://petitplanet.wiki/Season_of_Snowfall" target="_blank" rel="noopener noreferrer">Petit Planet Wiki</a><span>Dettagli dei vicini e della zona H84.</span></li>
        <li><a href="https://outputlag.com/guides/petit-planet-season-of-snowfall-winter-event/" target="_blank" rel="noopener noreferrer">OutputLag - Winter Event Guide</a><span>Calendario interno, neve e consigli pratici.</span></li>
      </ul>
    </section>`;
  }

  function eventView() {
    return `${hero()}
      <nav class="event-jump" aria-label="Sezioni evento">
        <button type="button" data-event-jump="event-neighbors">Vicini</button>
        <button type="button" data-event-jump="event-how">Come iniziare</button>
        <button type="button" data-event-jump="event-keepsakes">Keepsake</button>
        <button type="button" data-event-jump="event-zone">Zona H84</button>
        <button type="button" data-event-jump="event-daily">Routine</button>
        <button type="button" data-event-jump="event-snow">Neve</button>
        <button type="button" data-event-jump="event-calendar">Calendario</button>
      </nav>
      ${neighborsSection()}
      ${howToSection()}
      ${keepsakeSection()}
      ${zoneSection()}
      ${dailySection()}
      ${snowSection()}
      ${timelineSection()}
      ${sourcesSection()}`;
  }

  document.addEventListener("click", (clickEvent) => {
    const jump = clickEvent.target.closest("[data-event-jump]");
    if (!jump) return;
    const target = document.getElementById(jump.dataset.eventJump);
    if (!target) return;
    clickEvent.preventDefault();
    target.scrollIntoView({ behavior: motionAllowed() ? "smooth" : "auto", block: "start" });
    target.setAttribute("tabindex", "-1");
    target.focus({ preventScroll: true });
  });

  window.eventView = eventView;
})();
