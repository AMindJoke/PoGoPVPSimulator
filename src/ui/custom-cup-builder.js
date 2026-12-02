(function (root) {
  "use strict";
  const DRAFT_KEY = "pvpeak-custom-cup-draft-v1";

  function create(workspace, options) {
    const api = root.PvPeakCupRules;
    const { pokemon, context, escapeHtml: escape, displayName, setPokemonImage, searchScore, normalizeSearch, renderTypeIcon } = options;
    const pageSize = 32;
    const pickerSize = 12;
    const optionsHtml = Object.entries(api.FORMATS).map(([id, format]) =>
      `<option value="${id}">${escape(format.label)}</option>`).join("");
    const typeLabel = type => type[0].toUpperCase() + type.slice(1);
    const typeFilters = (name, label, mark) => `<fieldset class="cup-type-filter"><legend>${label}</legend>
      <div>${api.TYPES.map(type => `<label class="cup-type-option">
        <input type="checkbox" name="${name}" value="${type}">
        <span class="cup-type-chip">
          <span aria-hidden="true">${renderTypeIcon(type)}</span>
          <span>${typeLabel(type)}</span>
          <span class="cup-type-mark" aria-hidden="true">${mark}</span>
        </span>
      </label>`).join("")}</div></fieldset>`;
    const toggles = [
      ["allowShadow", "Shadow", true], ["allowMega", "Mega / Primal", false],
      ["allowLegendary", "Legendary", true], ["allowMythical", "Mythical", true]
    ];

    workspace.innerHTML = `
      <header class="cup-heading">
        <h2 id="customCupHeading">Custom Cup Builder</h2>
        <p>Set the rules and see which Pokémon can enter your cup.</p>
        <div class="cup-team-actions">
          <button type="button" data-cup-use aria-describedby="cupTeamLimit">Use in Team Builder</button>
          <p id="cupTeamLimit" role="status" hidden></p>
        </div>
      </header>
      <div class="cup-layout">
        <form class="cup-panel" aria-label="Cup rules">
          <h3>Format</h3>
          <div class="cup-fields">
            <label>Cup name<input name="name" type="text" maxlength="80"></label>
            <label><span id="cupFormatLabel">Battle format</span><select name="format" aria-labelledby="cupFormatLabel">${optionsHtml}</select></label>
            <label class="cup-full">Description<textarea name="description" rows="2" maxlength="400"></textarea></label>
            <label>CP cap<input name="cpCap" type="number" min="10" step="1" value="1500"></label>
            <label class="cup-option"><input type="checkbox" name="unlimited">No CP cap</label>
            <label>Roster size<input name="rosterSize" type="number" min="1" step="1" value="3" disabled></label>
            <label>Battle selection size<input name="battleSize" type="number" min="1" step="1" value="3" disabled></label>
          </div>
          <label class="cup-option"><input type="checkbox" name="allowDuplicateSpecies">Allow repeat species on a roster</label>
          <h3>Eligibility</h3>
          <div class="cup-category-options">${toggles.map(([name, label, checked]) =>
            `<label class="cup-option"><input type="checkbox" name="${name}"${checked ? " checked" : ""}>${label}</label>`).join("")}</div>
          <label class="cup-type-mode"><span id="cupTypingModeLabel">Allowed types must match</span>
            <select name="typingMode" aria-labelledby="cupTypingModeLabel"><option value="any">Any selected type</option><option value="all">All selected types</option></select>
          </label>
          ${typeFilters("allowedTypes", "Allowed types", "✓")}
          ${typeFilters("excludedTypes", "Excluded types", "×")}
          <h3>Pokémon exceptions</h3>
          <p>Allow waives the allowed-type check. Bans, excluded types, category toggles and CP still apply.</p>
          <div class="cup-fields">
            <label>Search Pokémon to allow or ban<input type="search" data-cup-picker placeholder="Name or form"></label>
            <label><span id="cupExceptionScopeLabel">Apply to</span><select data-cup-scope aria-labelledby="cupExceptionScopeLabel"><option value="form">This form</option><option value="species">Whole species</option></select></label>
          </div>
          <ul class="cup-list cup-picker-list" data-cup-options aria-label="Pokémon search results" hidden></ul>
          <div data-cup-exceptions aria-label="Selected Pokémon exceptions"></div>
        </form>

        <section class="cup-panel" aria-label="Eligibility preview">
          <h3>Eligibility preview</h3>
          <p data-cup-count role="status"></p>
          <ul data-cup-errors role="alert" hidden></ul>
          <div class="cup-fields">
            <label>Search preview<input type="search" data-cup-query placeholder="Pokémon name"></label>
            <label><span id="cupPreviewFilterLabel">Show</span><select data-cup-filter aria-labelledby="cupPreviewFilterLabel"><option value="eligible">Eligible Pokémon</option><option value="excluded">Excluded Pokémon</option><option value="all">All Pokémon</option></select></label>
          </div>
          <ul class="cup-list cup-preview-list" data-cup-preview aria-label="Pokémon eligibility"></ul>
          <p data-cup-empty hidden></p>
          <button type="button" class="secondary" data-cup-more hidden>Show more</button>
        </section>
      </div>`;

    const get = selector => workspace.querySelector(selector);
    const form = get("form");
    const field = name => form.elements.namedItem(name);
    const picker = get("[data-cup-picker]");
    const pickerResults = get("[data-cup-options]");
    const queryInput = get("[data-cup-query]");
    const statusFilter = get("[data-cup-filter]");
    const more = get("[data-cup-more]");
    const useInTeamBuilder = get("[data-cup-use]");
    const teamLimit = get("#cupTeamLimit");
    const entries = new Map(pokemon.map(entry => [entry.id, entry]));
    const exceptions = { allowedPokemon: new Map(), bannedPokemon: new Map() };
    let compiled;
    let rows = [];
    let limit = pageSize;
    let renderRequest = null;

    function readRules() {
      const integer = name => field(name).valueAsNumber;
      const checkedTypes = name => [...form.querySelectorAll(`input[name="${name}"]:checked`)].map(input => input.value);
      return {
        schemaVersion: api.SCHEMA_VERSION,
        name: field("name").value, description: field("description").value,
        format: field("format").value, cpCap: field("unlimited").checked ? null : integer("cpCap"),
        rosterSize: integer("rosterSize"), battleSize: integer("battleSize"),
        typingMode: field("typingMode").value, allowedTypes: checkedTypes("allowedTypes"), excludedTypes: checkedTypes("excludedTypes"),
        ...Object.fromEntries([...toggles.map(([name]) => name), "allowDuplicateSpecies"].map(name => [name, field(name).checked])),
        ...Object.fromEntries(Object.entries(exceptions).map(([key, targets]) => [key, [...targets.values()].map(item => item.target)]))
      };
    }

    function restoreDraft() {
      let saved;
      try { saved = root.localStorage.getItem(DRAFT_KEY); } catch (_) { return; }
      if (!saved) return;
      const { valid, rules } = api.normalizeCupRules(saved);
      if (!valid) return;
      for (const name of ["name", "description", "format", "rosterSize", "battleSize", "typingMode"]) {
        field(name).value = rules[name];
      }
      field("rosterSize").disabled = rules.format !== "custom";
      field("battleSize").disabled = rules.format !== "custom";
      field("cpCap").value = rules.cpCap ?? 1500;
      field("cpCap").disabled = field("unlimited").checked = rules.cpCap === null;
      for (const name of [...toggles.map(([name]) => name), "allowDuplicateSpecies"]) field(name).checked = rules[name];
      for (const name of ["allowedTypes", "excludedTypes"]) {
        form.querySelectorAll(`input[name="${name}"]`).forEach(input => { input.checked = rules[name].includes(input.value); });
      }
      for (const [name, targets] of Object.entries(exceptions)) {
        for (const target of rules[name]) {
          const entry = entries.get(target.id);
          const label = target.kind === "species" ? `#${target.id.slice(4)} · all forms`
            : entry ? displayName(entry) : target.id;
          targets.set(`${target.kind}:${target.id}`, { target, label });
        }
      }
      renderExceptions();
    }

    function saveDraft() {
      const { valid, rules } = api.normalizeCupRules(readRules());
      if (!valid) return;
      try { root.localStorage.setItem(DRAFT_KEY, JSON.stringify(rules)); } catch (_) {}
    }

    function findMatches(list, query, resolve) {
      const normalized = normalizeSearch(query);
      if (!normalized) return list;
      return list.map(item => ({ item, score: searchScore(resolve(item), normalized) }))
        .filter(row => row.score < 100).sort((a, b) => a.score - b.score).map(row => row.item);
    }

    function pokemonRow(entry, subtitle, trailing = "") {
      return `<li><img width="40" height="40" alt="" data-cup-sprite="${escape(entry.id)}">
        <div class="cup-pokemon-copy"><strong>${escape(displayName(entry))}</strong>
        <small>${escape(subtitle)}</small></div>${trailing}</li>`;
    }

    function setSprites(container) {
      container.querySelectorAll("[data-cup-sprite]").forEach(img => {
        img.loading = "lazy";
        setPokemonImage(img, entries.get(img.dataset.cupSprite));
        img.alt = "";
      });
    }

    function renderPicker() {
      const query = picker.value;
      pickerResults.hidden = !normalizeSearch(query);
      if (pickerResults.hidden) { pickerResults.replaceChildren(); return; }
      const matches = findMatches(pokemon, query, entry => entry).slice(0, pickerSize);
      pickerResults.innerHTML = matches.map(entry => pokemonRow(entry, `#${entry.dex} · ${entry.id}`,
        `<div class="cup-pokemon-actions">
          <button type="button" class="secondary" data-cup-add="allowedPokemon" data-cup-id="${escape(entry.id)}" aria-label="Allow ${escape(displayName(entry))}">Allow</button>
          <button type="button" class="secondary" data-cup-add="bannedPokemon" data-cup-id="${escape(entry.id)}" aria-label="Ban ${escape(displayName(entry))}">Ban</button>
        </div>`)).join("") || "<li>No matching Pokémon.</li>";
      setSprites(pickerResults);
    }

    function renderExceptions() {
      get("[data-cup-exceptions]").innerHTML = Object.entries(exceptions).flatMap(([list, targets]) =>
        [...targets.entries()].map(([key, { label }]) =>
          `<button type="button" class="secondary cup-exception" data-cup-remove="${list}" data-cup-key="${escape(key)}"
            aria-label="Remove ${list === "allowedPokemon" ? "allow" : "ban"} rule for ${escape(label)}">
            ${list === "allowedPokemon" ? "Allow" : "Ban"} · ${escape(label)} <span aria-hidden="true">×</span></button>`)).join("");
    }

    function renderPreview(restoreMoreFocus = false) {
      const preview = get("[data-cup-preview]");
      const empty = get("[data-cup-empty]");
      const available = rows.filter(row => statusFilter.value === "all" ||
        row.result.eligible === (statusFilter.value === "eligible"));
      const matches = findMatches(available, queryInput.value, row => row.entry);
      empty.hidden = !compiled.valid || matches.length > 0;
      empty.textContent = queryInput.value.trim() ? "No Pokémon match this search."
        : statusFilter.value === "excluded" ? "No Pokémon are excluded." : "No Pokémon meet these rules.";
      preview.innerHTML = matches.slice(0, limit).map(({ entry, result }) => pokemonRow(entry,
        [`#${entry.dex}`, ...entry.types.map(typeLabel), result.eligible ? "Eligible" : result.explanations.join(" ")].join(" · "))).join("");
      setSprites(preview);
      more.hidden = limit >= matches.length;
      if (restoreMoreFocus && more.hidden) queryInput.focus();
    }

    function refreshRules() {
      compiled = api.createCupEligibility(readRules(), context);
      rows = compiled.valid ? pokemon.map(entry => ({ entry, result: compiled.evaluate(entry) })) : [];
      const validation = get("[data-cup-errors]");
      validation.hidden = compiled.valid;
      validation.innerHTML = compiled.issues.map(({ message }) => `<li>${escape(message)}</li>`).join("");
      field("cpCap").setAttribute("aria-invalid", String(compiled.issues.some(entry => entry.field === "cpCap")));
      get("[data-cup-count]").textContent = compiled.valid
        ? `${rows.filter(row => row.result.eligible).length} of ${pokemon.length} forms eligible`
        : "Fix the rules to see eligible Pokémon.";
      const tooLarge = compiled.rules?.rosterSize > options.teamSize;
      useInTeamBuilder.disabled = !compiled.valid || tooLarge;
      teamLimit.textContent = !compiled.valid ? "Fix the cup rules before applying them."
        : tooLarge ? `Team Builder supports up to ${options.teamSize} roster members.` : "";
      teamLimit.hidden = !teamLimit.textContent;
      limit = pageSize;
      renderPreview();
    }

    function scheduleRefresh() {
      if (renderRequest !== null) return;
      renderRequest = requestAnimationFrame(() => { renderRequest = null; refreshRules(); });
    }

    form.addEventListener("submit", event => event.preventDefault());
    form.addEventListener("input", event => {
      if (event.target === picker) { renderPicker(); return; }
      if (event.target === field("format")) {
        const preset = api.FORMATS[field("format").value];
        for (const name of ["rosterSize", "battleSize"]) {
          field(name).value = preset[name];
          field(name).disabled = field("format").value !== "custom";
        }
      }
      field("cpCap").disabled = field("unlimited").checked;
      saveDraft();
      if (event.target.name !== "name" && event.target.name !== "description") scheduleRefresh();
    });
    form.addEventListener("click", event => {
      const add = event.target.closest("[data-cup-add]");
      const remove = event.target.closest("[data-cup-remove]");
      if (add) {
        const entry = entries.get(add.dataset.cupId);
        const identity = api.identityOf(entry);
        if (!identity) return;
        const kind = get("[data-cup-scope]").value;
        const id = kind === "species" ? identity.speciesId : identity.formId;
        const label = kind === "species" ? `#${identity.dex} · all forms` : displayName(entry);
        exceptions[add.dataset.cupAdd].set(`${kind}:${id}`, { target: { kind, id }, label });
      } else if (remove) {
        exceptions[remove.dataset.cupRemove].delete(remove.dataset.cupKey);
        picker.focus();
      } else return;
      renderExceptions();
      saveDraft();
      scheduleRefresh();
    });
    for (const input of [queryInput, statusFilter]) input.addEventListener("input", () => { limit = pageSize; renderPreview(); });
    more.addEventListener("click", () => { limit += pageSize; renderPreview(true); });
    useInTeamBuilder.hidden = typeof options.onUseInTeamBuilder !== "function";
    useInTeamBuilder.addEventListener("click", () => {
      const eligibility = api.createCupEligibility(readRules(), context);
      if (eligibility.valid && eligibility.rules.rosterSize <= options.teamSize) {
        options.onUseInTeamBuilder(eligibility);
      }
    });
    restoreDraft();
    refreshRules();

    // Future consumers receive the same catalog and compiled rule semantics.
    return Object.freeze({ getRules: () => {
        const { valid, rules, issues } = api.createCupEligibility(readRules(), context);
        return { valid, rules, issues };
      },
      createEligibility: () => api.createCupEligibility(readRules(), context) });
  }

  root.PvPeakCustomCupBuilder = Object.freeze({ create });
})(typeof globalThis !== "undefined" ? globalThis : this);
