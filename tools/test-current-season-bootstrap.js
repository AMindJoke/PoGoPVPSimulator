"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { createHash } = require("node:crypto");
const root = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(root, "PogoPvp.html"), "utf8");
const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map(match => match[1]);
const stop = scripts.findIndex(file => file.startsWith("src/season/season-context.js"));
assert.ok(stop >= 0);
async function main() {
for (const [search, stored] of [["", ""], ["", "twilight-trails"], ["", "december-2026"],
  ["?season=twilight-trails", "december-2026"], ["?season=december-2026", "twilight-trails"]]) {
  const loaded = [];
  const browser = { console, URLSearchParams, setTimeout, clearTimeout, location: { search }, localStorage: { getItem: () => stored } };
  browser.window = browser;
  browser.globalThis = browser;
  const context = vm.createContext(browser);
  function load(url) {
    const file = url.split("?")[0];
    loaded.push(file);
    vm.runInContext(fs.readFileSync(path.join(root, file), "utf8"), context, { filename: file });
  }
  browser.document = { createElement: () => ({ remove() {} }), head: { appendChild(script) {
    load(script.src);
    queueMicrotask(() => script.onload());
  } }, write(markup) {
    for (const match of markup.matchAll(/<script src="([^"]+)"/g)) load(match[1]);
  } };
  scripts.slice(0, stop + 1).forEach(load);
  await browser.PvPeakSeasonGeneratedLoader.load();
  const season = browser.PvPeakSeasonContext.create({ catalog: browser.BATTLE_SEASON_CATALOG,
    gameMaster: browser.BATTLE_GAMEMASTER, defaultMovesets: browser.BATTLE_DEFAULT_MOVESETS,
    rankings: browser.GREAT_LEAGUE_RANKINGS, rankingDetails: browser.GREAT_LEAGUE_RANKING_DETAILS,
    location: browser.location, storage: browser.localStorage,
    validation: { additionalPokemon: browser.BATTLE_MEGA_OVERLAY.pokemon } });
  assert.equal(season.errors.length, 0);
  assert.equal(season.previewAvailable, false);
  assert.equal(season.activeSeasonData.id, "december-2026");
  assert.equal(season.activeSeasonData.label, "Daydream Destinations");
  assert.equal(season.activeSeasonData.status, "current");
  assert.equal(season.activeSeasonData.rankings.entries.length, browser.GREAT_LEAGUE_RANKINGS.entries.length);
  assert.equal(season.activeSeasonData.rankings, browser.GREAT_LEAGUE_RANKINGS);
  assert.equal(season.activeSeasonData.rankings.metadata.scoreVersion, "resource-score-v5");
  assert.equal(season.activeSeasonData.gameMaster.moves.find(move => move.moveId === "BODY_SLAM").energy, 40);
  for (const [id, expected] of Object.entries({
    DIG: { energy: 45 }, CROSS_CHOP: { power: 60 }, HEAT_WAVE: { power: 85 },
    ROCK_SLIDE: { power: 70, energy: 40 }, MUD_BOMB: { power: 75, energy: 50 },
    PSYSTRIKE: { energy: 50 }, ROCK_THROW: { energyGain: 4 },
    SYNCHRONOISE: { power: 65, energy: 35 }, BRUTAL_SWING: { power: 60 },
    TRIPLE_AXEL: { energy: 40 }, BLEAKWIND_STORM: { power: 70 },
    SANDSEAR_STORM: { power: 70 }, WILDBOLT_STORM: { power: 70 }
  })) {
    const move = season.activeSeasonData.gameMaster.moves.find(move => move.moveId === id);
    for (const [key, value] of Object.entries(expected)) assert.equal(move[key], value, `${id} ${key}`);
  }
  const overlay = browser.PvPeakSeasonContext.applyPokemonMoveOverrides(browser.BATTLE_MEGA_OVERLAY, season.current.pokemonMoveOverrides);
  assert.ok(overlay.pokemon.find(p => p.speciesId === "clefable_mega").chargedMoves.includes("MYSTICAL_FIRE"));
  assert.ok(overlay.pokemon.find(p => p.speciesId === "starmie_mega").chargedMoves.includes("TRIPLE_AXEL"));
  assert.ok(season.activeSeasonData.gameMaster.pokemon.find(p => p.speciesId === "palossand_shadow").chargedMoves.includes("CHILLING_WATER"));
  assert.equal(createHash("sha256").update(JSON.stringify(season.activeSeasonData.gameMaster)).digest("hex"),
    season.activeSeasonData.rankings.metadata.gameMasterHash);
  assert.equal(season.activeSeasonData.defaultMovesets.houndoom.fast, "INCINERATE");
  assert.ok(!loaded.some(file => file.startsWith("data/seasons/twilight-trails/")), "Current must load canonical assets directly.");
}
console.log("Current season HTML bootstrap tests passed (5 URL/storage combinations).");
}
main().catch(error => { console.error(error); process.exitCode = 1; });
