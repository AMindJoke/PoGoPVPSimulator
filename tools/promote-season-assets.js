"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { createHash } = require("node:crypto");
const Promotion = require("../src/season/season-promotion");
const G = require("./build-great-league-meta-database");
const root = path.resolve(__dirname, "..");
function load(file, name) {
  const context = {};
  context.window = context;
  context.globalThis = context;
  vm.runInNewContext(fs.readFileSync(path.join(root, file), "utf8"), context);
  return context[name];
}
function json(file) { return JSON.parse(fs.readFileSync(path.join(root, file), "utf8")); }
function writeJson(file, value) {
  fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
  fs.writeFileSync(path.join(root, file), JSON.stringify(value, null, 2) + "\n");
}
function writeScript(file, name, value) {
  fs.writeFileSync(path.join(root, file), `window.${name} = ${JSON.stringify(value, null, 2)};\n`);
}
const next = process.argv.includes("--season=december-2026")
  ? load("data/seasons/december-2026-balance.js", "BATTLE_DECEMBER_2026_BALANCE")
  : load("data/seasons/next-season.js", "BATTLE_NEXT_SEASON");
if (!next?.enabled) throw new Error("An enabled, confirmed next season is required.");
const gm = G.generationData("").gameMaster;
const overlayPath = "data/mega-overlay-20261013.js";
const overlay = load(overlayPath, "BATTLE_MEGA_OVERLAY");
const validation = Promotion.validateFinalPreview(next, gm, {
  requireGenerated: true,
  additionalPokemon: overlay.pokemon
});
if (validation.errors.length) throw new Error(validation.errors.join("\n"));
const source = `data/seasons/${next.id}/`;
const ranking = json(source + "great-league-rankings.json");
const details = json(source + "great-league-ranking-details.json");
const movesets = json(source + "default-movesets.json");
const { metadata } = ranking;
const gameMasterHash = createHash("sha256").update(JSON.stringify(validation.resolvedGameMaster)).digest("hex");
if (ranking.metadata.seasonId !== next.id || ranking.metadata.dataVersion !== next.dataVersion ||
    metadata.failedSimulations !== 0 || metadata.completedSimulations !== metadata.cells ||
    metadata.gameMasterHash !== gameMasterHash || metadata.movesetHash !== G.movesetHash(movesets) ||
    details.sourceGameMasterHash !== gameMasterHash || details.sourceMovesetHash !== metadata.movesetHash ||
    details.sourceRankingGeneratedAt !== metadata.generatedAt ||
    ranking.entries.length !== Object.keys(details.entries).length) throw new Error("Season assets are not finalized and synchronized.");
if (!process.argv.includes("--apply")) {
  console.log(`Validated promotion of ${next.id}: ${ranking.entries.length} entries. Use --apply to write canonical assets.`);
} else {
  if (next.id !== "december-2026") {
    const baseGameMaster = load("battle-data.js", "BATTLE_GAMEMASTER");
    writeScript("battle-data.js", "BATTLE_GAMEMASTER", Promotion.resolvePreviewGameMaster(baseGameMaster, next));
  }
  writeScript("default-movesets.js", "BATTLE_DEFAULT_MOVESETS", movesets);
  writeJson("data/great-league-rankings.json", ranking);
  writeJson("data/rankings/great-league-full.json", ranking);
  writeScript("data/great-league-rankings.js", "GREAT_LEAGUE_RANKINGS", ranking);
  writeJson("data/great-league-ranking-details.json", details);
  writeScript("data/great-league-ranking-details.js", "GREAT_LEAGUE_RANKING_DETAILS", details);
  if (Array.isArray(metadata.opponentIds)) {
    const seed = json("data/great-league-meta.json");
    writeJson("data/great-league-meta.json", { ...seed, pokemon: metadata.opponentIds });
  }
  console.log(`Promoted canonical assets for ${next.id}. Update catalog, disable the preview and bump asset caches.`);
}
