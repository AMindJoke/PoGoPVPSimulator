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
    const typeFilters = (name, label, mark, settings = "") => `<details class="cup-type-filter">
      <summary><span id="cup-${name}">${label}</span><small data-cup-type-summary="${name}"></small></summary>
      <fieldset aria-labelledby="cup-${name}">
        <div class="cup-type-controls">${settings}<button type="button" class="secondary" data-cup-clear-types="${name}" aria-label="Clear ${label.toLowerCase()}">Clear</button></div>
        <div class="cup-type-grid">${api.TYPES.map(type => `<label class="cup-type-option">
        <input type="checkbox" name="${name}" value="${type}">
        <span class="cup-type-chip">
          <span aria-hidden="true">${renderTypeIcon(type)}</span>
          <span>${typeLabel(type)}</span>
          <span class="cup-type-mark" aria-hidden="true">${mark}</span>
        </span>
      </label>`).join("")}</div></fieldset></details>`;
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
          <button type="button" class="secondary cup-mobile-jump" data-cup-jump-preview>Check eligibility</button>
          <p id="cupTeamLimit" role="status" hidden></p>
        </div>
      </header>
      <div class="cup-layout">
        <form class="cup-panel" aria-label="Cup rules">
          <h3 tabindex="-1" data-cup-rules-heading>Format</h3>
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
          ${typeFilters("allowedTypes", "Allowed types", "✓", `<label class="cup-type-mode"><span id="cupTypingModeLabel">Allowed types must match</span>
            <select name="typingMode" aria-labelledby="cupTypingModeLabel"><option value="any">Any selected type</option><option value="all">All selected types</option></select>
          </label>`)}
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
          <div class="cup-preview-heading">
            <h3 tabindex="-1" data-cup-preview-heading>Eligibility preview</h3>
            <button type="button" class="secondary cup-mobile-jump" data-cup-jump-rules>Back to rules</button>
          </div>
          <p data-cup-count role="status"></p>
          <ul data-cup-errors role="alert" hidden></ul>
          <div class="cup-fields">
            <label>Search preview<input type="search" data-cup-query placeholder="Pokémon name"></label>
            <label><span id="cupPreviewFilterLabel">Show</span><select data-cup-filter aria-labelledby="cupPreviewFilterLabel"><option value="eligible">Eligible Pokémon</option><option value="meta">Meta opponents</option><option value="excluded">Excluded Pokémon</option><option value="all">All Pokémon</option></select></label>
          </div>
          <div class="cup-meta-controls">
            <button type="button" class="secondary" data-cup-show-meta>Meta opponents (0)</button>
            <button type="button" class="secondary" data-cup-seed-meta>Add current Great League meta</button>
            <button type="button" class="secondary" data-cup-add-all>Add all to meta</button>
            <p data-cup-meta-hint role="status">Add eligible Pokémon to the field your team will face.</p>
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
    const metaIds = new Set();
    const metaBuildChecks = new Map();
    const addAll = get("[data-cup-add-all]");
    const seedMeta = get("[data-cup-seed-meta]");
    const metaHint = get("[data-cup-meta-hint]");
    let loadingCurrentMeta = false;
    let compiled;
    let rows = [];
    let eligibleCount = 0;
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
      let draft;
      try { draft = JSON.parse(saved); } catch (_) { return; }
      const { valid, rules } = api.normalizeCupRules(draft);
      if (!valid) return;
      if (Array.isArray(draft.metaPokemonIds)) {
        draft.metaPokemonIds.filter(id => entries.has(id)).forEach(id => metaIds.add(id));
      }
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
      try { root.localStorage.setItem(DRAFT_KEY, JSON.stringify({ ...rules, metaPokemonIds: [...metaIds] })); } catch (_) {}
    }

    function findMatches(list, query, resolve) {
      const normalized = normalizeSearch(query);
      if (!normalized) return list;
      return list.map(item => ({ item, score: searchScore(resolve(item), normalized) }))
        .filter(row => row.score < 100).sort((a, b) => a.score - b.score).map(row => row.item);
    }

    function pokemonRow(entry, subtitle, trailing = "", resultText = "", eligible = false) {
      return `<li><img width="40" height="40" alt="" data-cup-sprite="${escape(entry.id)}">
        <div class="cup-pokemon-copy"><strong>${escape(displayName(entry))}</strong>
        <small>${escape(subtitle)}</small>${resultText
          ? `<span class="${eligible ? "cup-eligible-label" : "cup-exclusion-reason"}">${escape(resultText)}</span>` : ""}</div>${trailing}</li>`;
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
      pickerResults.innerHTML = matches.map(entry => pokemonRow(entry, `#${entry.dex} · ${entry.types.map(typeLabel).join(" / ")}`,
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
      const available = rows.filter(row => statusFilter.value === "meta" ? metaIds.has(row.entry.id) : statusFilter.value === "all" ||
        row.result.eligible === (statusFilter.value === "eligible"));
      const matches = findMatches(available, queryInput.value, row => row.entry);
      addAll.hidden = statusFilter.value === "meta" || statusFilter.value === "excluded";
      const newOpponents = addAll.hidden ? [] : matches
        .filter(({ entry, result }) => result.eligible && !metaIds.has(entry.id) && !opponentBuildReason(entry, compiled))
        .map(({ entry }) => entry.id);
      addAll.disabled = !newOpponents.length;
      addAll.textContent = `Add all to meta (${newOpponents.length})`;
      addAll.onclick = () => {
        newOpponents.forEach(id => metaIds.add(id));
        saveDraft();
        renderPreview();
        metaHint.textContent = `Added ${newOpponents.length} ${newOpponents.length === 1 ? "opponent" : "opponents"} to the meta.`;
        get("[data-cup-show-meta]").focus({ preventScroll: true });
      };
      if (compiled.valid) {
        const total = `${eligibleCount} of ${pokemon.length} forms eligible`;
        get("[data-cup-count]").textContent = queryInput.value.trim()
          ? `${matches.length} ${matches.length === 1 ? "match" : "matches"} · ${total}` : total;
      }
      empty.hidden = !compiled.valid || matches.length > 0;
      empty.textContent = statusFilter.value === "meta" && !metaIds.size ? "No meta opponents selected."
        : queryInput.value.trim() ? "No Pokémon match this search."
        : statusFilter.value === "excluded" ? "No Pokémon are excluded." : "No Pokémon meet these rules.";
      get("[data-cup-show-meta]").textContent = `Meta opponents (${metaIds.size})`;
      preview.innerHTML = matches.slice(0, limit).map(({ entry, result }) => {
        const selected = metaIds.has(entry.id);
        const reason = result.eligible ? opponentBuildReason(entry, compiled) : "";
        const action = selected || (result.eligible && !reason)
          ? `<button type="button" class="secondary cup-meta-toggle" data-cup-meta-toggle="${escape(entry.id)}"
              aria-label="${selected ? "Remove" : "Add"} ${escape(displayName(entry))} ${selected ? "from" : "to"} meta">${selected ? "Remove" : "Add to meta"}</button>`
          : "";
        const resultText = result.eligible ? reason || (statusFilter.value === "all" ? "Eligible" : "")
          : result.explanations.join(" ");
        return pokemonRow(entry, entry.types.map(typeLabel).join(" / "), action, resultText, result.eligible && !reason);
      }).join("");
      setSprites(preview);
      more.hidden = limit >= matches.length;
      if (restoreMoreFocus && more.hidden) queryInput.focus();
    }

    function refreshRules() {
      const currentRules = readRules();
      compiled = api.createCupEligibility(currentRules, context);
      rows = compiled.valid ? pokemon.map(entry => ({ entry, result: compiled.evaluate(entry) })) : [];
      eligibleCount = rows.filter(row => row.result.eligible).length;
      metaBuildChecks.clear();
      const validation = get("[data-cup-errors]");
      validation.hidden = compiled.valid;
      validation.innerHTML = compiled.issues.map(({ message }) => `<li>${escape(message)}</li>`).join("");
      field("cpCap").setAttribute("aria-invalid", String(compiled.issues.some(entry => entry.field === "cpCap")));
      if (!compiled.valid) get("[data-cup-count]").textContent = "Fix the rules to see eligible Pokémon.";
      for (const [name, empty] of [["allowedTypes", "Any type"], ["excludedTypes", "None"]]) {
        const types = currentRules[name];
        get(`[data-cup-type-summary="${name}"]`).textContent = types.map(typeLabel).join(", ") || empty;
        get(`[data-cup-clear-types="${name}"]`).disabled = types.length === 0;
      }
      const tooLarge = compiled.rules?.rosterSize > options.teamSize;
      seedMeta.disabled = !compiled.valid || loadingCurrentMeta;
      useInTeamBuilder.disabled = !compiled.valid || tooLarge;
      teamLimit.textContent = !compiled.valid ? "Fix the cup rules before applying them."
        : tooLarge ? `Team Builder supports up to ${options.teamSize} roster members.` : "";
      teamLimit.hidden = !teamLimit.textContent;
      limit = pageSize;
      renderPreview();
    }

    function opponentBuildReason(entry, rules) {
      if (!metaBuildChecks.has(entry.id)) {
        metaBuildChecks.set(entry.id, options.opponentBuildReason(entry, rules));
      }
      return metaBuildChecks.get(entry.id);
    }

    function showMeta() {
      statusFilter.value = "meta";
      queryInput.value = "";
      limit = pageSize;
      renderPreview();
    }

    seedMeta.hidden = typeof options.loadCurrentMeta !== "function";
    seedMeta.onclick = async () => {
      loadingCurrentMeta = true;
      seedMeta.disabled = true;
      metaHint.textContent = "Loading the current Great League meta…";
      try {
        const ids = await options.loadCurrentMeta();
        const eligibility = api.createCupEligibility(readRules(), context);
        if (!eligibility.valid) {
          metaHint.textContent = "Fix the cup rules and try again.";
          return;
        }
        let eligible = 0;
        const before = metaIds.size;
        const source = new Map(ids.map(id => context.resolvePokemon(id)).filter(Boolean).map(entry => [entry.id, entry]));
        for (const entry of source.values()) {
          if (!eligibility.evaluate(entry).eligible || options.opponentBuildReason(entry, eligibility)) continue;
          eligible++;
          metaIds.add(entry.id);
        }
        const count = metaIds.size - before;
        if (count) {
          saveDraft();
          showMeta();
          get("[data-cup-show-meta]").focus({ preventScroll: true });
        }
        metaHint.textContent = count
          ? `Added ${count} from the current Great League meta.`
          : eligible ? "All eligible Great League meta opponents are already selected."
          : "No opponents from the current Great League meta match these rules.";
      } catch (_) {
        metaHint.textContent = "Could not load the current Great League meta. Try again.";
      } finally {
        loadingCurrentMeta = false;
        seedMeta.disabled = !api.normalizeCupRules(readRules()).valid;
      }
    };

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
      const clearTypes = event.target.closest("[data-cup-clear-types]");
      if (clearTypes) {
        const group = clearTypes.closest("details");
        group.querySelectorAll('input[type="checkbox"]:checked').forEach(input => { input.checked = false; });
        group.querySelector("summary").focus();
        saveDraft();
        refreshRules();
        return;
      }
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
    get("[data-cup-jump-preview]").onclick = () => get("[data-cup-preview-heading]").focus();
    get("[data-cup-jump-rules]").onclick = () => get("[data-cup-rules-heading]").focus();
    get("[data-cup-show-meta]").onclick = showMeta;
    get("[data-cup-preview]").addEventListener("click", event => {
      const button = event.target.closest("[data-cup-meta-toggle]");
      if (!button) return;
      const id = button.dataset.cupMetaToggle;
      if (!metaIds.delete(id)) metaIds.add(id);
      saveDraft();
      renderPreview();
      (get(`[data-cup-meta-toggle="${id}"]`) || get("[data-cup-show-meta]")).focus({ preventScroll: true });
    });
    more.addEventListener("click", () => { limit += pageSize; renderPreview(true); });
    useInTeamBuilder.hidden = typeof options.onUseInTeamBuilder !== "function";
    useInTeamBuilder.addEventListener("click", () => {
      const eligibility = api.createCupEligibility(readRules(), context);
      if (eligibility.valid && eligibility.rules.rosterSize <= options.teamSize) {
        const opponents = [...metaIds].filter(id => {
          const entry = entries.get(id);
          return eligibility.evaluate(entry).eligible && !options.opponentBuildReason(entry, eligibility);
        });
        options.onUseInTeamBuilder(eligibility, opponents, metaIds.size - opponents.length);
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
