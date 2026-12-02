"use strict";

const assert = require("node:assert/strict");
const Cup = require("../src/cup-builder/cup-rules");

const ordinary = Object.freeze({ released: true, shadow: false, mega: false, legendary: false, mythical: false, minimumCp: 10 });
const make = (id, dex, types, extra) => Object.freeze({ ...ordinary, id, dex, types: Object.freeze(types), ...extra });
const charizard = make("charizard", 6, ["fire", "flying"]);
const shadow = make("charizard_shadow", 6, ["fire", "flying"], { shadow: true });
const mega = make("charizard_mega_x", 6, ["fire", "dragon"], { mega: true, minimumCp: 1600 });
const marowak = make("marowak", 105, ["ground"]);
const alola = make("marowak_alolan", 105, ["fire", "ghost"]);
const mew = make("mew", 151, ["psychic"], { mythical: true });
const mewtwo = make("mewtwo", 150, ["psychic"], { legendary: true });
const unreleased = make("wishiwashi", 746, ["water"], { released: false });
const roster = Object.freeze([charizard, shadow, mega, marowak, alola, mew, mewtwo, unreleased]);
const form = id => ({ kind: "form", id });
const species = dex => ({ kind: "species", id: `dex:${dex}` });
const evaluate = (p, rules, build) => Cup.evaluatePokemonEligibility(p, rules, {}, build);
const codes = (p, rules, build) => evaluate(p, rules, build).reasonCodes;

const defaults = Cup.normalizeCupRules();
assert.equal(defaults.valid, true);
assert.equal(defaults.rules.schemaVersion, 1);
assert.equal(defaults.rules.cpCap, 1500);
assert.deepEqual([defaults.rules.rosterSize, defaults.rules.battleSize], [3, 3]);
assert.equal(Cup.normalizeCupRules("{}").valid, true);
assert.equal(Cup.validateCupRules('{"schemaVersion":2}').issues[0].code, "UNSUPPORTED_SCHEMA");
assert.equal(Cup.validateCupRules("{bad").issues[0].code, "INVALID_JSON");
for (const input of [null, [], { schemaVersion: "1" }, { allowedTypes: ["light"] }, { excludedTypes: "fire" },
  { typingMode: "both" }, { format: { toString: 1 } }, { description: 4 }, { allowMega: "false" },
  { cpCap: "1500" }, { cpCap: 9 }, { cpCap: 499.5 }, { bannedPokemon: [{ kind: "species", id: "charizard" }] },
  { format: "open-3", rosterSize: 6 }, { format: "custom", rosterSize: 2, battleSize: 3 }]) {
  assert.equal(Cup.validateCupRules(input).valid, false, JSON.stringify(input));
}
assert.deepEqual(Cup.normalizeCupRules({ allowedTypes: ["Fire", "fire"] }).rules.allowedTypes, ["fire"]);
assert.deepEqual(Cup.getEligiblePokemon(roster, {}).map(p => p.id),
  ["charizard", "charizard_shadow", "marowak", "marowak_alolan", "mew", "mewtwo"]);
assert.deepEqual(Cup.getEligiblePokemon(roster, { allowedTypes: ["fire"] }).map(p => p.id),
  ["charizard", "charizard_shadow", "marowak_alolan"]);
assert.deepEqual(Cup.getEligiblePokemon(roster, { allowedTypes: ["fire", "ground"] }).map(p => p.id),
  ["charizard", "charizard_shadow", "marowak", "marowak_alolan"]);
assert.equal(evaluate(charizard, { allowedTypes: ["fire", "flying"], typingMode: "all" }).eligible, true);
assert.deepEqual(codes(alola, { allowedTypes: ["fire", "flying"], typingMode: "all" }), ["REQUIRED_TYPE"]);
assert.deepEqual(Cup.getEligiblePokemon(roster, { allowedTypes: ["water"] }), []);
assert.deepEqual(codes(unreleased, {}), ["UNRELEASED"]);
assert.deepEqual(codes(shadow, { allowShadow: false }), ["SHADOW_BANNED"]);
assert.deepEqual(codes(mewtwo, { allowLegendary: false }), ["LEGENDARY_BANNED"]);
assert.deepEqual(codes(mew, { allowMythical: false }), ["MYTHICAL_BANNED"]);
assert.deepEqual(codes(mega, { allowMega: true }), ["CP_CAP"]);
assert.deepEqual(codes(mega, { allowedPokemon: [form(mega.id)], cpCap: null }), ["MEGA_BANNED"]);
assert.equal(evaluate(mega, { allowMega: true, cpCap: null }).eligible, true);
assert.deepEqual(codes(mega, { allowMega: true, cpCap: 2000 }, { cp: 1599 }), ["IMPOSSIBLE_CP"]);
assert.deepEqual(codes(charizard, {}, { cp: 1501 }), ["CP_CAP"]);
assert.deepEqual(codes(charizard, {}, { cp: null }), ["UNKNOWN_CP"]);
assert.equal(evaluate(charizard, {}, { cp: 1500 }).eligible, true);
assert.deepEqual(codes(charizard, { bannedPokemon: [species(6)], allowedPokemon: [form(charizard.id)] }), ["EXPLICIT_BAN"]);
assert.deepEqual(codes(shadow, { bannedPokemon: [species(6)] }), ["EXPLICIT_BAN"]);
assert.equal(evaluate(shadow, { bannedPokemon: [form(charizard.id)] }).eligible, true);
assert.equal(evaluate(alola, { allowedPokemon: [species(105)], allowedTypes: ["flying"] }).eligible, true);
assert.deepEqual(codes(alola, { allowedPokemon: [form(alola.id)], excludedTypes: ["ghost"] }), ["EXCLUDED_TYPE"]);
assert.deepEqual(evaluate(mega, { allowMega: true, cpCap: 2500 }).identity,
  { formId: "charizard_mega_x", speciesId: "dex:6", dex: 6 });
assert.deepEqual(codes({ ...ordinary, id: "unknown", types: ["water"] }, {}), ["UNKNOWN_IDENTITY"]);
assert.deepEqual(codes({ id: "known", dex: 10, types: ["bug"] }, { allowLegendary: false, allowMythical: false }),
  ["UNKNOWN_RELEASE", "UNKNOWN_MEGA", "UNKNOWN_LEGENDARY", "UNKNOWN_MYTHICAL", "UNKNOWN_CP"]);
assert.deepEqual(codes({ ...charizard, types: [] }, {}), ["UNKNOWN_TYPES"]);
assert.equal(Cup.createCupEligibility({ bannedPokemon: [form("unknown")] }, { hasTarget: () => false }).issues[0].code, "UNKNOWN_TARGET");

const context = { resolvePokemon: id => roster.find(p => p.id === id) };
const member = p => ({ pokemonId: p.id, cp: 1499 });
const team = { roster: [charizard, shadow, alola].map(member), battleSelection: [0, 1, 2] };
assert.deepEqual(Cup.validateTeamComposition(team, {}, context).issues.map(i => i.code), ["DUPLICATE_SPECIES"]);
assert.equal(Cup.validateTeamComposition(team, { allowDuplicateSpecies: true }, context).valid, true);
assert.equal(Cup.validateTeamComposition({ roster: [marowak, alola, mew].map(member), battleSelection: [0, 1, 2] }, {}, context).valid, false);
assert.deepEqual(Cup.validateTeamComposition({ ...team, battleSelection: [0, 0, 5] }, { allowDuplicateSpecies: true }, context).issues.map(i => i.code),
  ["INVALID_SELECTION"]);
assert.deepEqual(Cup.validateTeamComposition({ ...team, battleSelection: [0] }, { format: "show-6-pick-3", allowDuplicateSpecies: true }, context).issues.map(i => i.code),
  ["ROSTER_SIZE", "BATTLE_SIZE"]);
assert.equal(Cup.validateTeamComposition({ roster: [{ pokemonId: charizard.id }], battleSelection: [0] },
  { format: "custom", rosterSize: 1, battleSize: 1 }, context).members[0].reasonCodes[0], "UNKNOWN_CP");
const rules = Object.freeze({ allowedTypes: Object.freeze(["fire"]), bannedPokemon: Object.freeze([Object.freeze(form(mega.id))]) });
const first = Cup.getEligiblePokemon(roster, rules);
assert.deepEqual(first, Cup.getEligiblePokemon(roster, rules));
assert.equal(first[0], roster[0]);
assert.deepEqual(rules.allowedTypes, ["fire"]);

console.log("Custom Cup rules and roster validation tests passed.");
