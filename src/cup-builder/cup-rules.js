(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.PvPeakCupRules = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const SCHEMA_VERSION = 1;
  const TYPES = Object.freeze(["normal", "fire", "water", "electric", "grass", "ice", "fighting",
    "poison", "ground", "flying", "psychic", "bug", "rock", "ghost", "dragon", "dark", "steel", "fairy"]);
  const FORMATS = Object.freeze({
    "open-3": Object.freeze({ label: "Open 3v3", rosterSize: 3, battleSize: 3 }),
    "show-6-pick-3": Object.freeze({ label: "Show 6 Pick 3", rosterSize: 6, battleSize: 3 }),
    custom: Object.freeze({ label: "Custom roster", rosterSize: 6, battleSize: 3 })
  });
  const CATEGORY_FILTERS = [
    ["allowShadow", "shadow", "SHADOW_BANNED", "Shadow"],
    ["allowMega", "mega", "MEGA_BANNED", "Mega and Primal"],
    ["allowLegendary", "legendary", "LEGENDARY_BANNED", "Legendary"],
    ["allowMythical", "mythical", "MYTHICAL_BANNED", "Mythical"]
  ];
  const issue = (code, message, field) => ({ code, message, field });
  const record = value => value !== null && typeof value === "object" && !Array.isArray(value);
  const text = value => typeof value === "string" ? value.trim() : "";
  const positiveInteger = value => Number.isSafeInteger(value) && value > 0;
  const speciesKey = dex => `dex:${dex}`;
  const keyOf = ({ kind, id }) => `${kind}:${id}`;

  function normalizeCupRules(input = {}) {
    const issues = [];
    if (typeof input === "string") {
      try { input = JSON.parse(input); }
      catch (_) { return { valid: false, rules: null, issues: [issue("INVALID_JSON", "Cup rules must be valid JSON.")] }; }
    }
    if (!record(input)) {
      return { valid: false, rules: null, issues: [issue("INVALID_RULES", "Cup rules must be an object.")] };
    }
    const invalid = (field, message) => issues.push(issue("INVALID_FIELD", message, field));
    const schemaVersion = input.schemaVersion === undefined ? SCHEMA_VERSION : input.schemaVersion;
    if (schemaVersion !== SCHEMA_VERSION) issues.push(issue("UNSUPPORTED_SCHEMA", "Unsupported cup rules version.", "schemaVersion"));
    const readText = field => {
      if (input[field] !== undefined && typeof input[field] !== "string") invalid(field, "Enter text for " + field + ".");
      return text(input[field]);
    };
    const flag = (field, fallback) => {
      const value = input[field];
      if (value === undefined) return fallback;
      if (typeof value !== "boolean") invalid(field, `${field} must be true or false.`);
      return value === true;
    };
    const types = field => {
      const value = input[field] === undefined ? [] : input[field];
      if (!Array.isArray(value) || value.some(type => !TYPES.includes(text(type).toLowerCase()))) {
        invalid(field, "Choose valid Pokémon types.");
        return [];
      }
      return [...new Set(value.map(type => text(type).toLowerCase()))];
    };
    const targets = field => {
      const value = input[field] === undefined ? [] : input[field];
      if (!Array.isArray(value) || value.some(target => !record(target) ||
        !(target.kind === "form" && /^[a-z0-9_]+$/.test(text(target.id))
          || target.kind === "species" && /^dex:[1-9]\d*$/.test(text(target.id))))) {
        invalid(field, "Choose a valid species or form.");
        return [];
      }
      return [...new Map(value.map(target => [keyOf({ ...target, id: text(target.id) }),
        { kind: target.kind, id: text(target.id) }])).values()];
    };
    const cpCap = input.cpCap === undefined ? 1500 : input.cpCap;
    if (cpCap !== null && (!positiveInteger(cpCap) || cpCap < 10)) invalid("cpCap", "Enter a whole CP cap of at least 10, or choose No cap.");
    const format = input.format === undefined ? "open-3" : input.format;
    const knownFormat = typeof format === "string" && Object.hasOwn(FORMATS, format);
    const preset = knownFormat ? FORMATS[format] : FORMATS["open-3"];
    if (!knownFormat) invalid("format", "Choose a supported battle format.");
    const rosterSize = input.rosterSize === undefined ? preset.rosterSize : input.rosterSize;
    const battleSize = input.battleSize === undefined ? preset.battleSize : input.battleSize;
    if (!positiveInteger(rosterSize)) invalid("rosterSize", "Enter a positive roster size.");
    if (!positiveInteger(battleSize) || battleSize > rosterSize) invalid("battleSize", "Battle selection must fit inside the roster.");
    if (format !== "custom" && (rosterSize !== preset.rosterSize || battleSize !== preset.battleSize)) {
      invalid("format", "Use the preset sizes for this format, or choose Custom roster.");
    }
    const typingMode = input.typingMode === undefined ? "any" : input.typingMode;
    if (!["any", "all"].includes(typingMode)) invalid("typingMode", "Choose Any or All allowed types.");
    const rules = Object.freeze({
      schemaVersion, name: readText("name"), description: readText("description"),
      cpCap, format, rosterSize, battleSize, typingMode,
      allowedTypes: Object.freeze(types("allowedTypes")), excludedTypes: Object.freeze(types("excludedTypes")),
      allowShadow: flag("allowShadow", true), allowMega: flag("allowMega", false),
      allowLegendary: flag("allowLegendary", true), allowMythical: flag("allowMythical", true),
      allowDuplicateSpecies: flag("allowDuplicateSpecies", false),
      allowedPokemon: Object.freeze(targets("allowedPokemon").map(target => Object.freeze(target))),
      bannedPokemon: Object.freeze(targets("bannedPokemon").map(target => Object.freeze(target)))
    });
    return { valid: issues.length === 0, rules, issues };
  }

  function identityOf(pokemon) {
    const formId = text(pokemon?.id ?? pokemon?.speciesId);
    const dex = pokemon?.dex;
    return formId && positiveInteger(dex) ? { formId, speciesId: speciesKey(dex), dex } : null;
  }

  function result(identity, issues) {
    return { eligible: issues.length === 0, identity, issues, reasonCodes: issues.map(reason => reason.code),
      explanations: issues.map(reason => reason.message) };
  }

  // Compile once for roster scans. An explicit inclusion waives only the
  // allowed-type requirement. Explicit bans and all other safeguards still apply.
  function createCupEligibility(input, context = {}) {
    const normalized = normalizeCupRules(input);
    const { rules } = normalized;
    if (normalized.valid && context.hasTarget) {
      for (const field of ["allowedPokemon", "bannedPokemon"]) {
        for (const target of rules[field]) {
          if (!context.hasTarget(target)) {
            normalized.issues.push(issue("UNKNOWN_TARGET", `Pokémon rule target ${target.id} is unavailable.`, field));
          }
        }
      }
      normalized.valid = normalized.issues.length === 0;
    }
    const members = entries => new Set((entries || []).map(keyOf));
    const allowed = members(rules?.allowedPokemon);
    const banned = members(rules?.bannedPokemon);
    const has = (set, id) => set.has(`form:${id.formId}`) || set.has(`species:${id.speciesId}`);
    const excludedTypes = new Set(rules?.excludedTypes);

    function evaluate(pokemon, build = {}) {
      if (!normalized.valid) return result(null, [issue("INVALID_RULES", "Fix the cup rules to evaluate eligibility."), ...normalized.issues]);
      const identity = identityOf(pokemon);
      if (!identity) return result(null, [issue("UNKNOWN_IDENTITY", "Pokémon species or form could not be resolved.")]);
      if (has(banned, identity)) return result(identity, [issue("EXPLICIT_BAN", "Explicitly banned by this cup.")]);
      const included = has(allowed, identity);
      const issues = [];
      const add = (code, message) => issues.push(issue(code, message));
      const info = context.getMetadata ? context.getMetadata(pokemon) : pokemon;
      if (info?.released === false) add("UNRELEASED", "This form is not released.");
      else if (info?.released !== true) add("UNKNOWN_RELEASE", "Release status is unavailable.");
      for (const [flag, field, code, label] of CATEGORY_FILTERS) {
        if (rules[flag]) continue;
        if (info?.[field] === true) add(code, `${label} Pokémon are not allowed.`);
        else if (info?.[field] !== false) add(`UNKNOWN_${field.toUpperCase()}`, `${label} classification is unavailable.`);
      }
      const types = info?.types;
      if (!Array.isArray(types) || !types.length || types.some(type => !TYPES.includes(type))) {
        add("UNKNOWN_TYPES", "Typing is unavailable.");
      } else {
        if (types.some(type => excludedTypes.has(type))) add("EXCLUDED_TYPE", "Has an excluded type.");
        const matches = rules.typingMode === "all" ? "every" : "some";
        if (!included && rules.allowedTypes.length && !rules.allowedTypes[matches](type => types.includes(type))) {
          add("REQUIRED_TYPE", rules.typingMode === "all" ? "Missing one or more required types." : "Has none of the allowed types.");
        }
      }
      const hasBuild = build?.cp !== undefined || build === null;
      const cp = hasBuild ? build?.cp : info?.minimumCp;
      if ((hasBuild || rules.cpCap !== null) && (!positiveInteger(cp) || cp < 10)) {
        add("UNKNOWN_CP", hasBuild ? "Enter valid CP for this build." : "Minimum CP is unavailable.");
      } else if (rules.cpCap !== null && cp > rules.cpCap) {
        add("CP_CAP", hasBuild ? `Build exceeds ${rules.cpCap} CP.` : `No build reaches ${rules.cpCap} CP or below.`);
      }
      if (hasBuild && positiveInteger(cp) && positiveInteger(info?.minimumCp) && cp < info.minimumCp) {
        add("IMPOSSIBLE_CP", "Build is below this form’s minimum CP.");
      }
      return result(identity, issues);
    }

    function evaluateTeam(team) {
      if (!normalized.valid) return { valid: false, issues: normalized.issues, members: [] };
      if (!record(team) || !Array.isArray(team.roster) || !Array.isArray(team.battleSelection)) {
        return { valid: false, issues: [issue("INVALID_TEAM", "Supply a roster and a battle selection.")], members: [] };
      }
      const issues = [];
      const add = (code, message, field) => issues.push(issue(code, message, field));
      if (team.roster.length !== rules.rosterSize) add("ROSTER_SIZE", `Enter exactly ${rules.rosterSize} roster members.`, "roster");
      if (team.battleSelection.length !== rules.battleSize) add("BATTLE_SIZE", `Select exactly ${rules.battleSize} battlers.`, "battleSelection");
      const slots = new Set(team.battleSelection);
      if (slots.size !== team.battleSelection.length ||
        [...slots].some(index => !Number.isInteger(index) || index < 0 || index >= team.roster.length)) {
        add("INVALID_SELECTION", "Select distinct roster slots.", "battleSelection");
      }
      const species = new Set();
      const members = Array.from(team.roster, (member, index) => {
        const id = member?.pokemonId;
        const pokemon = context.resolvePokemon ? context.resolvePokemon(id) : member?.pokemon;
        const evaluation = evaluate(pokemon, { cp: member?.cp === undefined ? null : member.cp });
        if (!evaluation.eligible) add("ILLEGAL_MEMBER", `Roster slot ${index + 1} is ineligible.`, "roster");
        const speciesId = evaluation.identity?.speciesId;
        if (!rules.allowDuplicateSpecies && species.has(speciesId)) {
          add("DUPLICATE_SPECIES", `Roster slot ${index + 1} repeats a species.`, "roster");
        }
        if (speciesId) species.add(speciesId);
        return evaluation;
      });
      return { valid: issues.length === 0, issues, members };
    }

    return { ...normalized, evaluate, evaluateTeam,
      getEligiblePokemon: list => list.filter(pokemon => evaluate(pokemon).eligible) };
  }

  return Object.freeze({
    SCHEMA_VERSION, TYPES, FORMATS, identityOf, normalizeCupRules, validateCupRules: normalizeCupRules,
    createCupEligibility,
    evaluatePokemonEligibility: (pokemon, rules, context, build) => createCupEligibility(rules, context).evaluate(pokemon, build),
    getEligiblePokemon: (list, rules, context) => createCupEligibility(rules, context).getEligiblePokemon(list),
    validateTeamComposition: (team, rules, context) => createCupEligibility(rules, context).evaluateTeam(team)
  });
});
