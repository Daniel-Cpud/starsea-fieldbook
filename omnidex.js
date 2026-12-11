"use strict";

const shelves = [
  ["fish", "Fish", "critter.41001"], ["bug", "Bugs", "critter.44052"],
  ["shore", "Shore creatures", "critter.43001"], ["crop", "Crops", "crop.30220"],
  ["flowers", "Flowers", "forage.50195"], ["forage", "Materials & forage", "forage.30161"],
  ["recipe", "Recipes", "recipe.111101"], ["furniture", "Furniture", "furniture.1101"],
  ["clothing", "Clothing", "clothing.60204"], ["neighbor", "Neighbors", "neighbor.3"],
  ["other", "Other finds", "planetoid.hexia"]
];
const creatureShelves = new Set(["creatures", "fish", "bug", "shore"]);
const catchFilters = { region: "", habitat: "", season: "", time: "", weather: "" };
let dexLayout = "cards";
const habitatNames = {
  InlandRiver: "River", Sea: "Coastal waters", IntertidalZone: "Intertidal shore", Air: "Aerial",
  Trees: "Trees", Meadow: "Meadow", Highlake: "Mountain lake", Lowlake: "Lowland lake",
  Falldown: "Waterfall downstream", Crop: "Near crops", Ore: "Near ore"
};

function dexFact(entry, label) {
  return entry.extra?.find((detail) => detail.label === label)?.value;
}

function dexHabitat(entry) {
  return habitatNames[entry.habitat] || human(entry.habitat);
}

function dexShelf(entry) {
  if (entry.kind === "critter") return entry.category === "critter" ? "shore" : entry.category;
  if (entry.kind === "crop" || (entry.kind === "forage" && dexFact(entry, "Crop"))) return "crop";
  if (entry.kind === "forage" && dexFact(entry, "Type") === "Flower") return "flowers";
  return ["forage", "recipe", "furniture", "clothing", "neighbor"].includes(entry.kind) ? entry.kind : "other";
}

function dexScope() {
  if (!state.kind) return entries;
  if (state.kind === "creatures") return entries.filter((entry) => entry.kind === "critter");
  return entries.filter((entry) => dexShelf(entry) === state.kind);
}

function dexOptions(label, id, options, current) {
  return `<label class="dex-select">${label}<select id="${id}">${gardenOptions(options, current)}</select></label>`;
}

function dexCatchControls(scope) {
  const regions = [["","Any location"],["planetoid.hexia","Hexia home planet"],["planetoid.tafa","Taffeh home planet"],
    ["planetoid.starsea","Starsea voyages"],["islet-only","Islet-only creatures"]];
  const habitats = [...new Set(scope.map(dexHabitat).filter(Boolean))].sort();
  return `<fieldset class="dex-conditions">
    <legend>Catch conditions</legend>
    ${dexOptions("Location", "dex-region", regions, catchFilters.region)}
    ${dexOptions("Habitat", "dex-habitat", [["","Any habitat"], ...habitats.map((name) => [name,name])], catchFilters.habitat)}
    ${dexOptions("Season", "dex-season", [["","Any season"], ...["spring","summer","autumn","winter"].map((key) => [key,human(key)])], catchFilters.season)}
    ${dexOptions("In-game time", "dex-time", [["","Any time"],["day","Daytime"],["night","Nighttime"]], catchFilters.time)}
    ${dexOptions("Weather", "dex-weather", [["","Any weather"],["clear","Clear"],["rain","Rain"],["snow","Snow"]], catchFilters.weather)}
  </fieldset>`;
}

function dexMatches(entry) {
  if (!creatureShelves.has(state.kind)) return true;
  const { region, habitat, season, time, weather } = catchFilters;
  const hour = time === "day" ? 12 : 0;
  return (!habitat || dexHabitat(entry) === habitat) && (entry.spawn || []).some((rule) => {
    const biomes = (rule.biomes || []).map((ref) => ref.id);
    const inRegion = !region || (region === "islet-only"
      ? biomes.length === 1 && biomes[0] === "planetoid.starsea" : biomes.includes(region));
    const atHour = !time || !rule.hours?.length || rule.hours.some(([start,end]) =>
      start <= end ? hour >= start && hour < end : hour >= start || hour < end);
    return inRegion && atHour && (!season || !rule.seasons?.length || rule.seasons.includes(season))
      && (!weather || !rule.weather?.length || rule.weather.includes(weather));
  });
}

function dexSummary(entry) {
  const rules = entry.spawn || [];
  const rule = rules.length === 1 ? rules[0] : null;
  const hours = rule?.hours?.map(([start,end]) => {
    const format = (hour) => String(hour).padStart(2,"0") + ":00";
    return `${format(start)}–${format(end)}`;
  }).join(", ");
  const period = rule?.hours?.[0]?.[0] === 6 ? "Daytime" : rule?.hours?.[0]?.[0] === 18 ? "Nighttime" : "";
  return {
    habitat: dexHabitat(entry), location: dexFact(entry,"Distribution"),
    time: hours ? [period,hours].filter(Boolean).join(" · ") : (rule ? "All day" : "See entry"),
    season: rule?.seasons?.map(human).join(" / ") || (rule ? "All year" : "See entry"),
    weather: rule?.weather?.map(human).join(" / ") || "Any weather"
  };
}

function dexCards(rows) {
  if (dexLayout !== "table" || !creatureShelves.has(state.kind)) return `<div class="cards">${rows.map((entry) => card(entry)).join("")}</div>`;
  return `<div class="dex-table-scroll"><table class="dex-table"><thead><tr><th>Creature</th><th>Habitat</th><th>Time</th><th>Season &amp; weather</th><th>Sell price</th></tr></thead>
  <tbody>${rows.map((entry) => {
    const facts = dexSummary(entry);
    return `<tr><th scope="row"><button class="dex-creature-link" data-open="${escape(entry.id)}"><span class="mini-art mint">${imageFor(entry)}</span>
      <span>${escape(nameOf(entry))}<small>${escape(facts.location)}</small></span></button></th>
      <td>${escape(facts.habitat)}</td><td>${escape(facts.time)}</td><td>${escape(facts.season)}<small>${escape(facts.weather)}</small></td>
      <td>${Number.isFinite(entry.sellPrice) ? fmt(entry.sellPrice) + " Dough" : "Unrecorded"}</td></tr>`;
  }).join("")}</tbody></table></div>`;
}

function resetCatchFilters() {
  for (const key of Object.keys(catchFilters)) catchFilters[key] = "";
}

function dexFilterChanged(input) {
  const key = input.id.slice(4);
  if (!input.id.startsWith("dex-") || !Object.hasOwn(catchFilters, key)) return;
  catchFilters[key] = input.value;
  state.page = 1;
  renderResults(true);
}
