"use strict";


// Real in-game destination art, keyed by the exact islet name used in FIELD_REFERENCE.
// Gameta serves the destination photos through its public image proxy; encounter islets
// use the community wiki because they are not exposed in Gameta's zone payloads.
window.FIELD_ISLET_ART = {
  "Ashen Ore Islet": "/pp/9e6f4dd6c7b6d242.webp",
  "Night Bamboo Islet": "/pp/60630f940567407b.webp",
  "Garlic Garden Islet": "/pp/811bd0aa8a70ff07.webp",
  "Nightcamp Islet": "/pp/daaae7e85957681c.webp",
  "Lakeheart Islet": "/pp/1f104197cc0f621a.webp",
  "Seaside Islet": "/pp/cce33c23a084bc16.webp",
  "Autumnbreeze Islet": "/pp/0f9b85f39ac5a11d.webp",
  "Twin Beach Islet": "/pp/40ddbfda4768a84f.webp",
  "Garden Islet": "/pp/8bab8715916c6c04.webp",
  "Waterwheel Islet": "/pp/32ab3605f7993164.webp",
  "Cabin Islet": "/pp/1a70b49780cfdb8b.webp",
  "Reef Islet": "/pp/a24590381640343b.webp",
  "Snowmine Islet": "/pp/6d6cedb601b38d53.webp",
  "Snowberry Islet": "/pp/4bc90d0e8574f0ec.webp",
  "Snowspring Islet": "/pp/fa763db3b61d6b8c.webp",
  "Islet of Paths": "/pp/adeaceb9fe8bc5b1.webp",
  "Countryside Islet": "/pp/a5a8bbd1e552940f.webp",
  "Little Pond Islet": "/pp/51c1679685fd313a.webp",
  "Pinespring Islet": "/pp/dad6747ef9f8b46e.webp",
  "Beach Islet": "/pp/2a7e2838fd13a68a.webp",
  "Snowtide Islet": "/pp/7cb6a1a2c5c9be8c.webp",
  "Snowy Boardwalk Islet": "/pp/e764e44cd1b3ca30.webp",
  "Snowfield Islet": "/pp/51460c63b89559db.webp",
  "Lobster Islet": "/pp/50c0e49d623ba3ae.webp",
  "Orevale Islet": "/pp/eb392a64f82d0da3.webp",
  "Nightshore Islet": "/pp/f741427f9ecb41dc.webp",
  "Orchard Islet": "/pp/ef87ecbd933272af.webp",
  "Harborside Islet": "/pp/20935016de4e0622.webp",
  "Fence Islet": "/pp/416d78f8f11b892e.webp",
  "Cascade Islet": "/pp/61e1e97ea51cc73b.webp",
  "Cactus Islet": "/pp/6dfe4d016557049a.webp",
  "Night Market Islet": "/pp/d4fc793a1d08776b.webp",
  "Blue Cave Islet": "/pp/8c5a33a434d3bdac.webp",
  "Evenbuzz Islet": "/pp/5b4cd436ae067464.webp",
  "Claypot Islet": "/pp/f6a0b95353b9bc3e.webp",
  "Little Jar Islet": "/pp/c738c2922df000e3.webp",
  "Encounter: Cloudslumber Islet": "wiki:Encounter_Cloudslumber_Islet_Preview.png",
  "Encounter: Duskshore Islet": "wiki:Encounter_Duskshore_Islet_Preview.png",
  "Encounter: Home of Yesteryear Islet": "wiki:Encounter_Home_of_Yesteryear_Islet_Preview.png",
  "Encounter: Improv Reel Islet": "wiki:Encounter_Improv_Reel_Islet_Preview.png",
  "Encounter: Fruit-Laden Islet": "wiki:Encounter_Fruit-Laden_Islet_Preview.png",
  "Encounter: Mineral Maze Islet": "wiki:Encounter_Mineral_Maze_Islet_Preview.png",
  "Encounter: Patrol Crossing Islet": "wiki:Encounter_Patrol_Crossing_Islet_Preview.png",
  "Encounter: Treelodge Islet": "wiki:Encounter_Treelodge_Islet_Preview.png"
};

// Full character art, keyed by neighbor slug.
window.FIELD_NEIGHBOR_ART = {
  glenn: "https://cdn.petitplanet.wiki/thumb/Glenn_Render.png/640px-Glenn_Render.png",
  elsasani: "https://cdn.petitplanet.wiki/thumb/Elsasani_Render.png/640px-Elsasani_Render.png",
  mors: "https://cdn.petitplanet.wiki/thumb/Mors_Render.png/640px-Mors_Render.png",
  manna: "https://cdn.petitplanet.wiki/thumb/Manna_Splash_Art.png/640px-Manna_Splash_Art.png",
  medowlyn: "https://cdn.petitplanet.wiki/thumb/Medowlyn_Splash_Art.png/640px-Medowlyn_Splash_Art.png",
  trixie: "https://cdn.petitplanet.wiki/thumb/Trixie_Splash_Art.png/640px-Trixie_Splash_Art.png",
  kookoo: "https://cdn.petitplanet.wiki/NPC_Kookoo.png",
  frostia: "https://cdn.petitplanet.wiki/thumb/Frostia_Splash_Art.png/640px-Frostia_Splash_Art.png",
  mobai: "https://cdn.petitplanet.wiki/thumb/Mobai_Render.png/640px-Mobai_Render.png",
  rebella: "https://cdn.petitplanet.wiki/thumb/Rebella_Splash_Art.png/640px-Rebella_Splash_Art.png",
  isaki: "https://cdn.petitplanet.wiki/thumb/Isaki_Splash_Art.png/640px-Isaki_Splash_Art.png",
  yunguo: "https://cdn.petitplanet.wiki/thumb/Yunguo_Splash_Art.png/640px-Yunguo_Splash_Art.png",
  dorjelang: "https://cdn.petitplanet.wiki/thumb/Dorjelang_Splash_Art.png/640px-Dorjelang_Splash_Art.png",
  msafiri: "https://cdn.petitplanet.wiki/thumb/Msafiri_Splash_Art.png/640px-Msafiri_Splash_Art.png",
  nerina: "https://cdn.petitplanet.wiki/thumb/Nerina_Splash_Art.png/640px-Nerina_Splash_Art.png",
  harpeno: "https://cdn.petitplanet.wiki/thumb/Harpeno_Splash_Art.png/640px-Harpeno_Splash_Art.png",
  tika: "https://cdn.petitplanet.wiki/thumb/Tika_Splash_Art.png/640px-Tika_Splash_Art.png",
  heyu: "https://cdn.petitplanet.wiki/thumb/Heyu_Splash_Art.png/640px-Heyu_Splash_Art.png"
};
