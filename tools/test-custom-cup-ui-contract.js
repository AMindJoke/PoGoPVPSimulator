"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const read = file => fs.readFileSync(path.resolve(__dirname, "..", file), "utf8");
const html = read("PogoPvp.html");
const styles = read("src/ui/custom-cup-builder.css");
const controller = read("src/ui/custom-cup-builder.js");
const worker = read("sw.js");

assert.match(html, /data-view-target="custom-cup"/);
assert.match(html, /data-more-target="custom-cup"/);
assert.match(html, /id="customCupView"[^>]+aria-label="Custom Cup Builder"/);
assert.match(html, /const supportedAppViews = new Set\(\[[^\n]*"custom-cup"/);
assert.match(html, /if \(next === "custom-cup"\) openCustomCupBuilder\(\);/);
assert.match(html, /const pokemon = allPokemon\.filter[\s\S]*?getMetadata:[\s\S]*?setPokemonImage,[\s\S]*?searchScore: pokemonSearchScore/);
assert.match(styles, /body\[data-view="custom-cup"\] #customCupView \{ display: grid; \}/);
assert.match(styles, /@media \(max-width: 900px\)[\s\S]*#customCupView [^\n]+min-height: 44px/);
for (const asset of ["src/cup-builder/cup-rules.js", "src/ui/custom-cup-builder.js", "src/ui/custom-cup-builder.css"]) {
  const url = html.match(new RegExp(`"${asset.replaceAll(".", "\\.")}\\?v=[^"]+"`))?.[0];
  assert.ok(url, `Missing versioned asset ${asset}`);
  assert.ok(worker.includes(`"./${url.slice(1)}`), `Missing offline asset ${asset}`);
}
for (const label of ["CP cap", "Roster size", "Battle selection size", "Allowed types", "Excluded types",
  "Search Pokémon to allow or ban", "Search Pokémon", "Excluded Pokémon", "Cup meta", "In meta"]) {
  assert.ok(controller.includes(label), `Missing label ${label}`);
}
assert.match(controller, /data-cup-count role="status"/);
assert.match(controller, /data-cup-errors role="alert"/);
assert.match(controller, /data-cup-browse aria-pressed="true" aria-controls="cupMetaResults"/);
assert.match(controller, /id="cupActiveMeta" role="status"/);
assert.match(controller, /class="cup-action-meta">\s*<strong[^>]+id="cupActiveMeta"[^>]*>[^<]+<\/strong>\s*<button[^>]+data-cup-undo/);
assert.match(controller, /createCupEligibility\(readRules\(\), context\)/);
assert.match(controller, /const DRAFT_KEY = "pvpeak-custom-cup-draft-v1"/);
assert.doesNotMatch(controller, /simulateBattle|fetch\(/);
new vm.Script(controller);

console.log("Custom Cup workspace, accessibility hooks and offline assets passed.");
