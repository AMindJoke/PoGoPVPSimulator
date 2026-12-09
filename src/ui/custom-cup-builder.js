(function (root) {
  "use strict";
  const DRAFT_KEY = "pvpeak-custom-cup-draft-v1";
  const LIBRARY_KEY = "pvpeak-custom-cup-library-v1";
  const SHARE_KEY = "cup";
  const SHARE_LIMIT = 50000;
  const regionalNames = { alola: "alolan", galar: "galarian", hisui: "hisuian", paldea: "paldean" };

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
          <button type="button" class="secondary" data-cup-share>Copy cup link</button>
          <button type="button" class="secondary cup-mobile-jump" data-cup-jump-preview>Choose meta Pokémon</button>
        </div>
        <p data-cup-share-status role="status" hidden></p>
        <label data-cup-share-field hidden>Cup link<input data-cup-share-url type="text" readonly></label>
      </header>
      <section class="cup-panel cup-shared" aria-labelledby="cupSharedTitle" data-cup-shared hidden>
        <h3 id="cupSharedTitle" tabindex="-1">Shared cup</h3>
        <p data-cup-shared-description></p>
        <p data-cup-shared-rules></p>
        <details data-cup-shared-meta hidden>
          <summary>Selected opponents</summary>
          <p data-cup-shared-opponents></p>
        </details>
        <div class="cup-team-actions">
          <button type="button" data-cup-open-shared>Open shared cup</button>
          <button type="button" class="secondary" data-cup-save-shared>Save to library</button>
          <button type="button" class="secondary" data-cup-dismiss-shared>Dismiss</button>
        </div>
        <p data-cup-shared-status role="status"></p>
      </section>
      <details class="cup-panel cup-library">
        <summary>
          <span>Saved cups <small data-cup-library-count></small></span>
          <small data-cup-current></small>
        </summary>
        <div class="cup-library-body">
          <label>Saved cups<select data-cup-library-list aria-label="Saved cups"></select></label>
          <div class="cup-team-actions">
            <button type="button" class="secondary" data-cup-load>Open cup</button>
            <button type="button" class="secondary" data-cup-save>Save this cup</button>
            <button type="button" class="secondary" data-cup-duplicate>Duplicate cup</button>
            <button type="button" class="secondary" data-cup-new>New cup</button>
          </div>
          <p data-cup-save-state></p>
          <p data-cup-library-status role="status"></p>
        </div>
      </details>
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

        <section class="cup-panel cup-meta-panel" aria-labelledby="cupMetaHeading">
          <div class="cup-preview-heading">
            <h3 id="cupMetaHeading" tabindex="-1" data-cup-preview-heading>Cup meta</h3>
            <div class="cup-team-actions">
              <button type="button" class="secondary" data-cup-import-toggle aria-expanded="false" aria-controls="cupImportPanel">Paste Pokémon list</button>
              <button type="button" class="secondary cup-mobile-jump" data-cup-jump-rules>Back to rules</button>
            </div>
          </div>
          <div class="cup-import" id="cupImportPanel" data-cup-import hidden>
            <div class="cup-import-body">
              <label>Pokémon list<textarea data-cup-import-text rows="3" maxlength="12000" placeholder="Azumarill, Galarian Corsola, Shadow Machamp"></textarea></label>
              <div class="cup-team-actions">
                <button type="button" class="secondary" data-cup-import-review>Review list</button>
                <button type="button" data-cup-import-add hidden>Add to meta</button>
              </div>
              <p data-cup-import-status role="status"></p>
              <ul class="cup-list cup-import-results" data-cup-import-results aria-label="Import preview" hidden></ul>
            </div>
          </div>
          <ul data-cup-errors role="alert" hidden></ul>
          <div class="cup-meta-tabs" role="group" aria-label="Cup meta view">
            <button type="button" class="secondary" data-cup-browse aria-pressed="true" aria-controls="cupMetaResults">Pokémon</button>
            <button type="button" class="secondary" data-cup-show-meta aria-pressed="false" aria-controls="cupMetaResults">In meta (0)</button>
          </div>
          <section class="cup-ranking" data-cup-ranking aria-labelledby="cupRankingHeading" hidden>
            <h4 id="cupRankingHeading">Cup ranking</h4>
            <div class="cup-ranking-actions">
              <label>Shields<select data-cup-ranking-shields><option value="0">0–0</option><option value="1" selected>1–1</option><option value="2">2–2</option></select></label>
              <button type="button" data-cup-generate-ranking aria-describedby="cupRankingStatus">Generate ranking</button>
              <button type="button" class="secondary" data-cup-cancel-ranking hidden>Cancel</button>
              <button type="button" class="secondary" data-cup-view-ranking aria-controls="cupRankingResults" hidden>View ranking</button>
            </div>
            <p class="cup-ranking-help">Default movesets are included automatically. Compare up to ${escape(options.rankingLimit || "")} active movesets.</p>
            <progress data-cup-ranking-progress aria-label="Ranking progress" hidden></progress>
            <p id="cupRankingStatus" data-cup-ranking-status role="status"></p>
          </section>
          <div id="cupMetaResults" class="cup-meta-results">
            <div class="cup-fields cup-meta-filters">
              <label>Search Pokémon<input type="search" data-cup-query placeholder="Name or form"></label>
              <label data-cup-filter-field><span id="cupPreviewFilterLabel">Show</span><select data-cup-filter aria-labelledby="cupPreviewFilterLabel"><option value="eligible">Eligible Pokémon</option><option value="excluded">Excluded Pokémon</option><option value="all">All Pokémon</option></select></label>
            </div>
            <p data-cup-count role="status"></p>
            <div class="cup-meta-controls">
              <button type="button" class="secondary" data-cup-add-all>Add eligible results (0)</button>
              <button type="button" class="secondary" data-cup-seed-meta>Add current Great League meta</button>
            </div>
            <button type="button" class="secondary" data-cup-clear-meta hidden>Clear meta</button>
            <p data-cup-meta-hint role="status"></p>
            <section class="cup-movesets" data-cup-movesets aria-label="Meta movesets" hidden></section>
            <ul class="cup-list cup-preview-list" data-cup-preview aria-label="Cup meta Pokémon"></ul>
            <p data-cup-empty hidden></p>
            <button type="button" class="secondary" data-cup-more hidden>Show more</button>
          </div>
        </section>
      </div>
      <section id="cupRankingResults" class="cup-panel cup-ranking-results" aria-labelledby="cupRankingResultsHeading" hidden>
        <h3 id="cupRankingResultsHeading" tabindex="-1">Cup ranking results</h3>
        <div class="cup-ranking-table-scroll" data-cup-ranking-table role="region" aria-label="Ranked Pokémon and movesets" tabindex="0"></div>
      </section>
      <footer class="cup-action-bar">
        <div class="cup-action-meta">
          <strong id="cupActiveMeta" role="status" tabindex="-1">0 in meta</strong>
          <button type="button" class="secondary" data-cup-undo aria-label="Undo last meta change" hidden>Undo</button>
        </div>
        <button type="button" data-cup-use aria-describedby="cupActiveMeta cupTeamLimit">Use in Team Builder</button>
        <p id="cupTeamLimit" role="status" hidden></p>
      </footer>`;

    const get = selector => workspace.querySelector(selector);
    const rankingPanel = get("[data-cup-ranking]");
    const rankingShields = get("[data-cup-ranking-shields]");
    const rankingButton = get("[data-cup-generate-ranking]");
    const rankingCancel = get("[data-cup-cancel-ranking]");
    const rankingStatus = get("[data-cup-ranking-status]");
    const rankingProgress = get("[data-cup-ranking-progress]");
    const rankingResults = get("#cupRankingResults");
    const rankingTable = get("[data-cup-ranking-table]");
    const viewRanking = get("[data-cup-view-ranking]");
    let rankingRun = null;
    let rankingKey = "";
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
    const metaMovesets = new Map();
    const movesetEditor = get("[data-cup-movesets]");
    const metaBuildChecks = new Map();
    const addAll = get("[data-cup-add-all]");
    const seedMeta = get("[data-cup-seed-meta]");
    const metaHint = get("[data-cup-meta-hint]");
    const browseTab = get("[data-cup-browse]");
    const metaTab = get("[data-cup-show-meta]");
    const queries = { browse: "", meta: "" };
    const undo = get("[data-cup-undo]");
    const importText = get("[data-cup-import-text]");
    const importResults = get("[data-cup-import-results]");
    const importAdd = get("[data-cup-import-add]");
    const libraryList = get("[data-cup-library-list]");
    const libraryStatus = get("[data-cup-library-status]");
    const shareButton = get("[data-cup-share]");
    const shareStatus = get("[data-cup-share-status]");
    const shareField = get("[data-cup-share-field]");
    const sharedPanel = get("[data-cup-shared]");
    const savedCups = new Map();
    let activeCupId = null;
    let activeCupSaved = true;
    let draftGeneration = 0;
    let previousMeta = null;
    let importRows = [];
    let importMatches;
    let regionalMatches;
    let activeShareToken = null;
    let sharedDraft = null;
    let view = "browse";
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
      if (savedCups.has(draft?.savedCupId)) activeCupId = draft.savedCupId;
      writeDraftToEditor(draft);
    }

    function writeDraftToEditor(draft) {
      const { valid, rules } = api.normalizeCupRules(draft);
      if (!valid) return;
      metaIds.clear();
      metaMovesets.clear();
      if (Array.isArray(draft.metaPokemonIds)) {
        draft.metaPokemonIds.filter(id => entries.has(id)).forEach(id => metaIds.add(id));
      }
      for (const [id, settings] of readMetaMovesets(draft)) {
        if (metaIds.has(id)) metaMovesets.set(id, settings);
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
        targets.clear();
        for (const target of rules[name]) {
          const entry = entries.get(target.id);
          const label = target.kind === "species" ? `#${target.id.slice(4)} · all forms`
            : entry ? displayName(entry) : target.id;
          targets.set(`${target.kind}:${target.id}`, { target, label });
        }
      }
      renderExceptions();
    }

    function draftSnapshot() {
      const { valid, rules } = api.normalizeCupRules(readRules());
      const movesets = [...metaMovesets].filter(([id]) => metaIds.has(id));
      return valid ? { ...rules, metaPokemonIds: [...metaIds],
        ...(movesets.length ? { metaMovesets: Object.fromEntries(movesets) } : {}) } : null;
    }

    function readMetaMovesets(draft) {
      const validMove = id => typeof id === "string" && /^[A-Z0-9_]+$/.test(id);
      return Object.entries(draft.metaMovesets || {}).flatMap(([id, settings]) => {
        if (!/^[a-z0-9_]+$/.test(id) || !Array.isArray(settings?.custom)) return [];
        const custom = settings.custom.slice(0, 2).filter(set => validMove(set?.fast) &&
          Array.isArray(set.charged) && set.charged.length >= 1 && set.charged.length <= 3 &&
          set.charged.every(validMove) && new Set(set.charged).size === set.charged.length)
          .map(({ fast, charged }) => ({ fast, charged }));
        return custom.length ? [[id, { includeDefault: settings.includeDefault !== false, custom }]] : [];
      });
    }

    function encodeCupLink(draft) {
      const bytes = new TextEncoder().encode(JSON.stringify(draft));
      if (bytes.length > SHARE_LIMIT) throw new Error("This cup is too large to share as a link.");
      const token = root.btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join(""))
        .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
      const url = new URL(options.shareUrl());
      url.hash = new URLSearchParams({ [SHARE_KEY]: `v1.${token}` }).toString();
      if (url.hash.length > SHARE_LIMIT) throw new Error("This cup is too large to share as a link.");
      return url.toString();
    }

    function decodeCupToken(token) {
      if (token.length > SHARE_LIMIT || !/^v1\.[A-Za-z0-9_-]+$/.test(token)) throw new Error("Invalid cup link");
      const base64 = token.slice(3).replace(/-/g, "+").replace(/_/g, "/");
      const bytes = Uint8Array.from(root.atob(base64), char => char.charCodeAt(0));
      const draft = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
      const { valid, rules } = api.normalizeCupRules(draft);
      if (!valid || rules.name.length > 80 || rules.description.length > 400 ||
          !Array.isArray(draft.metaPokemonIds) || draft.metaPokemonIds.some(id => typeof id !== "string" || !/^[a-z0-9_]+$/.test(id))) {
        throw new Error("Invalid cup link");
      }
      const movesets = readMetaMovesets(draft).filter(([id]) => draft.metaPokemonIds.includes(id));
      return { ...rules, metaPokemonIds: [...new Set(draft.metaPokemonIds)],
        ...(movesets.length ? { metaMovesets: Object.fromEntries(movesets) } : {}) };
    }

    function showSharedCup() {
      const hash = new URLSearchParams(root.location.hash.slice(1));
      const token = hash.get(SHARE_KEY);
      if (token === activeShareToken) return;
      activeShareToken = token;
      sharedDraft = null;
      sharedPanel.hidden = token === null;
      if (token === null) return;
      const title = get("#cupSharedTitle");
      const description = get("[data-cup-shared-description]");
      const rulesSummary = get("[data-cup-shared-rules]");
      const metaPreview = get("[data-cup-shared-meta]");
      rulesSummary.textContent = "";
      metaPreview.open = false;
      metaPreview.hidden = true;
      get("[data-cup-shared-status]").textContent = "";
      try {
        sharedDraft = decodeCupToken(token);
        title.textContent = sharedDraft.name || "Shared cup";
        const format = api.FORMATS[sharedDraft.format];
        const unavailable = sharedDraft.metaPokemonIds.filter(id => !entries.has(id)).length;
        const limits = sharedDraft.cpCap === null ? "No CP cap" : `CP ≤ ${sharedDraft.cpCap}`;
        const selected = sharedDraft.metaPokemonIds.length;
        description.textContent = `${format.label} · ${limits} · ${selected} selected ${selected === 1 ? "opponent" : "opponents"}` +
          (unavailable ? ` · ${unavailable} unavailable in this season` : "");
        const { allowedTypes, excludedTypes, typingMode, allowedPokemon, bannedPokemon } = sharedDraft;
        const disabled = toggles.filter(([key]) => !sharedDraft[key]).map(([, label]) => label);
        const filters = [
          allowedTypes.length ? `${typingMode === "all" ? "All" : "Any"} of: ${allowedTypes.map(typeLabel).join(", ")}` : "Any type",
          excludedTypes.length ? `Excluded types: ${excludedTypes.map(typeLabel).join(", ")}` : "",
          disabled.length ? `Not allowed: ${disabled.join(", ")}` : "",
          allowedPokemon.length ? `${allowedPokemon.length} allow rules` : "",
          bannedPokemon.length ? `${bannedPokemon.length} ban rules` : ""
        ];
        rulesSummary.textContent = filters.filter(Boolean).join(" · ");
        const names = sharedDraft.metaPokemonIds.map(id => entries.get(id)).filter(Boolean).map(displayName);
        metaPreview.hidden = !names.length;
        get("[data-cup-shared-opponents]").textContent = names.join(", ");
      } catch (_) {
        title.textContent = "Could not open this cup link";
        description.textContent = "Check that the entire link was copied.";
      }
      get("[data-cup-open-shared]").hidden = !sharedDraft;
      get("[data-cup-save-shared]").hidden = !sharedDraft;
    }

    function dismissSharedCup() {
      const url = new URL(root.location.href);
      const hash = new URLSearchParams(url.hash.slice(1));
      hash.delete(SHARE_KEY);
      url.hash = hash.toString();
      root.history.replaceState(root.history.state, "", url);
      showSharedCup();
    }

    async function copyCupLink() {
      const generation = draftGeneration;
      const draft = draftSnapshot();
      shareField.hidden = true;
      shareStatus.hidden = false;
      if (!draft || !api.createCupEligibility(draft, context).valid) {
        shareStatus.textContent = "Fix the cup rules before sharing.";
        return;
      }
      let link;
      try { link = encodeCupLink(draft); }
      catch (_) { shareStatus.textContent = "This cup is too large to share as a link."; return; }
      let copied = false;
      try { copied = await options.copyText(link); } catch (_) {}
      if (generation !== draftGeneration) return;
      shareStatus.textContent = copied ? "Cup link copied." : "Select and copy the cup link below.";
      if (copied) return;
      const input = get("[data-cup-share-url]");
      input.value = link;
      shareField.hidden = false;
      input.select();
    }

    function saveDraft() {
      const draft = draftSnapshot();
      if (!draft) return;
      if (activeCupId) {
        activeCupSaved = persistLibrary(activeCupId, draft);
        renderLibrary();
      }
      try { root.localStorage.setItem(DRAFT_KEY, JSON.stringify({ ...draft, savedCupId: activeCupId })); } catch (_) {}
    }

    function restoreLibrary() {
      try {
        const library = JSON.parse(root.localStorage.getItem(LIBRARY_KEY) || "[]");
        if (!Array.isArray(library)) return;
        for (const item of library) {
          if (typeof item?.id === "string" && Array.isArray(item.draft?.metaPokemonIds) && api.normalizeCupRules(item.draft).valid) {
            savedCups.set(item.id, item.draft);
          }
        }
      } catch (_) {}
    }

    function persistLibrary(id, draft) {
      restoreLibrary();
      const previous = savedCups.get(id);
      savedCups.set(id, draft);
      try {
        root.localStorage.setItem(LIBRARY_KEY, JSON.stringify([...savedCups].map(([id, draft]) => ({ id, draft }))));
        return true;
      } catch (_) {
        if (previous) savedCups.set(id, previous);
        else savedCups.delete(id);
        libraryStatus.textContent = "Could not save your cups in this browser.";
        return false;
      }
    }

    function newCupId() {
      return root.crypto?.randomUUID?.() || `cup-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    }

    function saveSharedCup() {
      if (!sharedDraft) return;
      restoreLibrary();
      const snapshot = JSON.stringify(sharedDraft);
      const alreadySaved = [...savedCups.values()].some(draft => JSON.stringify(draft) === snapshot);
      const status = get("[data-cup-shared-status]");
      if (!alreadySaved && !persistLibrary(newCupId(), sharedDraft)) {
        status.textContent = "Could not save this cup in the browser.";
        return;
      }
      renderLibrary();
      status.textContent = alreadySaved ? "This cup is already in your library." : "Cup added to your library.";
    }

    function renderLibrary() {
      const selection = libraryList.value || activeCupId;
      libraryList.innerHTML = '<option value="">Choose a saved cup</option>' +
        [...savedCups].map(([id, draft]) => `<option value="${escape(id)}">${escape(draft.name || "Untitled cup")}</option>`).join("");
      libraryList.value = savedCups.has(selection) ? selection : "";
      get("[data-cup-library-count]").textContent = String(savedCups.size);
      const currentName = field("name").value.trim() || "Untitled cup";
      const current = get("[data-cup-current]");
      current.textContent = activeCupId ? currentName : "Current draft";
      current.title = current.textContent;
      get("[data-cup-save-state]").textContent = !activeCupId ? "Save this draft to keep it in your library."
        : !compiled?.valid ? "Fix the rules to resume saving changes."
        : activeCupSaved ? "Changes are saved in this browser as you edit."
        : "Saving failed. Changes are still open in this tab.";
      get("[data-cup-load]").disabled = !libraryList.value || libraryList.value === activeCupId;
      get("[data-cup-save]").hidden = Boolean(activeCupId);
      get("[data-cup-save]").disabled = !compiled?.valid;
      get("[data-cup-duplicate]").disabled = !compiled?.valid;
    }

    function switchDraft(draft, id) {
      draftGeneration++;
      activeCupId = id;
      activeCupSaved = true;
      previousMeta = null;
      importRows = [];
      importText.value = "";
      setImportOpen(false);
      movesetEditor.hidden = true;
      shareField.hidden = shareStatus.hidden = true;
      queries.browse = queries.meta = "";
      statusFilter.value = "eligible";
      picker.value = "";
      renderPicker();
      writeDraftToEditor(draft);
      refreshRules();
      showView("browse");
      saveDraft();
      libraryList.value = id || "";
      renderLibrary();
    }

    function canSwitchDraft() {
      const draft = draftSnapshot();
      if (draft && ((activeCupId && activeCupSaved) ||
          JSON.stringify(draft) === JSON.stringify({ ...api.normalizeCupRules().rules, metaPokemonIds: [] }))) return true;
      return typeof root.confirm === "function" && root.confirm("Replace the current draft? Save this cup first if you want to keep it.");
    }

    function saveNewCup(copy = false) {
      const draft = draftSnapshot();
      if (!draft || !compiled.valid) return;
      const name = draft.name || "Untitled cup";
      draft.name = copy ? `${name.slice(0, 75)} copy` : name;
      const id = newCupId();
      if (!persistLibrary(id, draft)) return;
      if (copy) {
        draftGeneration++;
        previousMeta = null;
        announceMeta("");
        renderPreview();
      }
      activeCupId = id;
      field("name").value = draft.name;
      saveDraft();
      libraryList.value = id;
      renderLibrary();
      libraryStatus.textContent = copy ? "Cup duplicated. You’re editing the copy." : "Cup saved. Changes are saved here as you edit.";
      libraryList.focus();
    }

    function findMatches(list, query, resolve) {
      const normalized = normalizeSearch(query);
      if (!normalized) return list;
      return list.map(item => ({ item, score: searchScore(resolve(item), normalized) }))
        .filter(row => row.score < 100).sort((a, b) => a.score - b.score).map(row => row.item);
    }

    function normalizeImportName(name) {
      return normalizeSearch(name)
        .replace(/\bdi (alola|galar|hisui|paldea)\b/g, (_, region) => regionalNames[region])
        .replace(/\bombra\b/g, "shadow").trim();
    }

    function prepareImportMatches() {
      importMatches = new Map();
      regionalMatches = new Map();
      const add = (index, name, entry) => {
        const key = normalizeImportName(name);
        if (!key) return;
        if (!index.has(key)) index.set(key, new Set());
        index.get(key).add(entry);
      };
      for (const entry of pokemon) {
        add(importMatches, entry.name, entry);
        add(importMatches, entry.id, entry);
        add(importMatches, displayName(entry), entry);
        const base = entry.name.split(" (")[0];
        const qualifiers = [...entry.name.matchAll(/\(([^)]+)\)/g)].map(match => match[1]);
        if (qualifiers.length) {
          add(importMatches, `${qualifiers.join(" ")} ${base}`, entry);
          if (qualifiers.length > 1) add(importMatches, `${qualifiers.slice().reverse().join(" ")} ${base}`, entry);
        }
        if (qualifiers.length === 1 && Object.values(regionalNames).includes(normalizeSearch(qualifiers[0]))) {
          add(regionalMatches, base, entry);
        }
      }
    }

    function reviewImport() {
      if (!importMatches) prepareImportMatches();
      importRows = importText.value.split(/[\r\n,;\t]+/).map(line => line.replace(/^\s*(?:[-*•]\s+|\d+[.)]\s+)/, "").trim())
        .filter(Boolean).map(label => {
          const name = normalizeImportName(label);
          const exact = [...(importMatches.get(name) || [])];
          const options = [...new Set([...exact, ...(regionalMatches.get(name) || [])])];
          return { label, options, entry: options.length === 1 ? options[0] : null };
        });
      renderImport();
    }

    function renderImport() {
      const seen = new Set(metaIds);
      let ready = 0;
      importResults.innerHTML = importRows.map(({ label, options, entry }, index) => {
        const reason = entry && compiled.valid && !seen.has(entry.id) ? eligibilityReason(entry, compiled) : "";
        let status;
        if (!entry) status = options.length ? "Choose a form" : "No match";
        else if (!compiled.valid) status = "Fix the cup rules first";
        else if (seen.has(entry.id)) status = "Already selected or repeated";
        else if (reason) { status = reason; seen.add(entry.id); }
        else { status = "Ready to add"; seen.add(entry.id); ready++; }
        const picker = options.length > 1 ? `<select data-cup-import-choice="${index}" aria-label="Form for ${escape(label)}">
          <option value="">Choose a form</option>${options.map(option => `<option value="${escape(option.id)}"${option === entry ? " selected" : ""}>${escape(displayName(option))}</option>`).join("")}</select>` : "";
        return `<li><div class="cup-pokemon-copy"><strong>${escape(entry && options.length === 1 ? displayName(entry) : label)}</strong><small>${escape(status)}</small></div>${picker}</li>`;
      }).join("");
      importResults.hidden = !importRows.length;
      importAdd.hidden = !ready;
      importAdd.textContent = `Add ${ready} to meta`;
      get("[data-cup-import-status]").textContent = importRows.length ? `${ready} of ${importRows.length} ready to add.` : "";
    }

    function addImport() {
      const eligibility = api.createCupEligibility(readRules(), context);
      if (!eligibility.valid) { refreshRules(); return; }
      const additions = importRows.map(row => row.entry)
        .filter(entry => entry && !eligibilityReason(entry, eligibility));
      const next = new Set([...metaIds, ...additions.map(entry => entry.id)]);
      const count = next.size - metaIds.size;
      if (!count) { renderImport(); return; }
      commitMeta(next);
      announceMeta(`Added ${count} from the pasted list.`);
      // Keep unmatched rows visible so users can correct or resolve them.
      if (importAdd.hidden) get("[data-cup-import-review]").focus();
    }

    function eligibilityReason(entry, eligibility) {
      const result = eligibility.evaluate(entry);
      if (!result.eligible) return result.explanations.join(" ");
      return eligibility === compiled ? opponentBuildReason(entry, compiled) : options.opponentBuildReason(entry, eligibility);
    }

    function movesetLabel(set) {
      return [set.fast, ...set.charged].filter(Boolean).map(options.moveName).join(" / ");
    }

    function editMetaMovesets(entry) {
      const moves = options.movesForOpponent(entry);
      const settings = metaMovesets.get(entry.id) || { includeDefault: true, custom: [] };
      const key = set => JSON.stringify([set.fast, ...[...set.charged].sort()]);
      const choices = (ids, selected) => ids.map(id =>
        `<option value="${escape(id)}"${id === selected ? " selected" : ""}>${escape(options.moveName(id))}</option>`).join("");
      movesetEditor.hidden = false;
      movesetEditor.innerHTML = `
        <div class="cup-preview-heading"><h4 tabindex="-1">${escape(displayName(entry))} movesets</h4>
          <button type="button" class="secondary" data-close-movesets>Done</button></div>
        ${settings.custom.length
          ? `<label class="cup-option"><input type="checkbox" data-default-moveset${settings.includeDefault ? " checked" : ""}> Use default moveset</label>`
          : "<p><strong>Default moveset in use</strong></p>"}
        <p>${escape(movesetLabel(moves.defaultSet))}</p>
        <ul class="cup-list">${settings.custom.map((set, index) => `<li><span>${escape(movesetLabel(set))}</span>
          <button class="secondary" type="button" data-remove-moveset="${index}" aria-label="Remove custom moveset ${index + 1}">Remove</button></li>`).join("")}</ul>
        ${settings.custom.length < 2 ? `<details class="cup-add-moveset">
          <summary>Add alternative moveset</summary>
          <form aria-label="Add custom moveset">
          <div class="cup-fields"><label>Fast move<select name="fast" aria-label="Fast move">${choices(moves.fast, moves.defaultSet.fast)}</select></label>
          ${Array.from({ length: moves.chargedCount }, (_, index) =>
            `<label>Charged move ${index + 1}<select name="charged" aria-label="Charged move ${index + 1}">${choices(moves.charged, moves.defaultSet.charged[index])}</select></label>`).join("")}</div>
          <button type="submit" class="secondary">Add moveset</button>
          </form>
        </details>` : ""}<p data-moveset-status role="status"></p>`;
      const finish = () => {
        movesetEditor.hidden = true;
        get(`[data-cup-edit-movesets="${entry.id}"]`)?.focus();
      };
      const update = () => {
        if (settings.custom.length) metaMovesets.set(entry.id, settings);
        else metaMovesets.delete(entry.id);
        saveDraft();
        renderPreview();
        editMetaMovesets(entry);
        movesetEditor.querySelector("h4").focus({ preventScroll: true });
      };
      get("[data-close-movesets]").onclick = finish;
      const defaultToggle = get("[data-default-moveset]");
      if (defaultToggle) defaultToggle.onchange = event => {
          settings.includeDefault = event.target.checked;
          update();
        };
      movesetEditor.querySelectorAll("[data-remove-moveset]").forEach(button => {
        button.onclick = () => {
          settings.custom.splice(Number(button.dataset.removeMoveset), 1);
          if (!settings.custom.length) settings.includeDefault = true;
          update();
        };
      });
      const editorForm = movesetEditor.querySelector("form");
      if (editorForm) editorForm.onsubmit = event => {
        event.preventDefault();
        const fields = new FormData(editorForm);
        const set = { fast: fields.get("fast"), charged: fields.getAll("charged") };
        const status = get("[data-moveset-status]");
        if (new Set(set.charged).size !== set.charged.length) { status.textContent = "Choose different charged moves."; return; }
        if ([moves.defaultSet, ...settings.custom].some(saved => key(saved) === key(set))) {
          status.textContent = "This moveset is already listed.";
          return;
        }
        settings.custom.push(set);
        update();
      };
    }

    function pokemonRow(entry, subtitle, trailing = "", resultText = "", eligible = false, movesetLabels = []) {
      return `<li><img width="40" height="40" alt="" data-cup-sprite="${escape(entry.id)}">
        <div class="cup-pokemon-copy"><strong>${escape(displayName(entry))}</strong>
        ${subtitle === null ? `<span class="cup-pokemon-types">${entry.types.map(type =>
          `<span role="img" aria-label="${typeLabel(type)}" title="${typeLabel(type)}"><span aria-hidden="true">${renderTypeIcon(type)}</span></span>`).join("")}</span>`
          : `<small>${escape(subtitle)}</small>`}${movesetLabels.map(label => `<small class="cup-meta-moveset">${escape(label)}</small>`).join("")}${resultText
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
      const reviewing = view === "meta";
      const selectedRows = rows.filter(row => metaIds.has(row.entry.id));
      const usable = selectedRows.filter(({ entry, result }) => result.eligible && !opponentBuildReason(entry, compiled)).length;
      const unavailable = selectedRows.length - usable;
      syncRanking(reviewing, usable);
      const available = reviewing ? selectedRows : rows.filter(row => statusFilter.value === "all" ||
        row.result.eligible === (statusFilter.value === "eligible"));
      const matches = findMatches(available, queryInput.value, row => row.entry);
      get("[data-cup-filter-field]").hidden = reviewing;
      get(".cup-meta-controls").hidden = reviewing;
      addAll.hidden = statusFilter.value === "excluded";
      metaHint.hidden = !metaHint.textContent;
      const newOpponents = reviewing || addAll.hidden ? [] : matches
        .filter(({ entry, result }) => result.eligible && !metaIds.has(entry.id) && !opponentBuildReason(entry, compiled))
        .map(({ entry }) => entry.id);
      addAll.disabled = !newOpponents.length;
      addAll.textContent = `Add eligible results (${newOpponents.length})`;
      addAll.onclick = () => {
        if (!newOpponents.length) return;
        commitMeta(new Set([...metaIds, ...newOpponents]));
        announceMeta(`Added ${newOpponents.length} ${newOpponents.length === 1 ? "opponent" : "opponents"} to the meta.`);
        metaTab.focus({ preventScroll: true });
      };
      const status = get("[data-cup-count]");
      status.hidden = compiled.valid && reviewing && !unavailable && !queryInput.value.trim();
      if (compiled.valid) {
        const total = reviewing ? `${usable} in meta${unavailable ? ` · ${unavailable} no longer eligible` : ""}`
          : `${eligibleCount} of ${pokemon.length} forms eligible`;
        status.textContent = queryInput.value.trim()
          ? `${matches.length} ${matches.length === 1 ? "match" : "matches"} · ${total}` : total;
      }
      empty.hidden = !compiled.valid || matches.length > 0;
      empty.textContent = reviewing && !metaIds.size ? "Add Pokémon from the Pokémon tab to build your meta."
        : queryInput.value.trim() ? "No Pokémon match this search."
        : statusFilter.value === "excluded" ? "No Pokémon are excluded." : "No Pokémon meet these rules.";
      browseTab.setAttribute("aria-pressed", String(!reviewing));
      metaTab.setAttribute("aria-pressed", String(reviewing));
      metaTab.textContent = `In meta (${metaIds.size})`;
      undo.hidden = previousMeta === null;
      get("[data-cup-clear-meta]").hidden = !reviewing || !metaIds.size || !compiled.valid;
      const count = get("#cupActiveMeta");
      const countLabel = compiled.valid ? `${usable} in meta` : "Meta pending";
      if (count.textContent !== countLabel) count.textContent = countLabel;
      preview.innerHTML = matches.slice(0, limit).map(({ entry, result }) => {
        const selected = metaIds.has(entry.id);
        const reason = result.eligible ? opponentBuildReason(entry, compiled) : "";
        const action = selected || (result.eligible && !reason)
          ? `<button type="button" class="secondary cup-meta-toggle${selected ? " is-in-meta" : ""}" data-cup-meta-toggle="${escape(entry.id)}"
              aria-label="${selected ? "Remove" : "Add"} ${escape(displayName(entry))} ${selected ? "from" : "to"} meta" title="${selected ? "Remove from meta" : "Add to meta"}"><span aria-hidden="true">${selected ? reviewing ? "×" : "✓" : "+"}</span></button>`
          : "";
        const resultText = result.eligible ? reason || (statusFilter.value === "all" ? "Eligible" : "")
          : result.explanations.join(" ");
        const canEditMoves = reviewing && selected && result.eligible && !reason && typeof options.movesForOpponent === "function";
        const edit = canEditMoves
          ? `<button type="button" class="secondary" data-cup-edit-movesets="${escape(entry.id)}" aria-label="Edit movesets for ${escape(displayName(entry))}">Edit moves</button>`
          : "";
        const labels = [];
        if (canEditMoves) {
          const settings = metaMovesets.get(entry.id);
          if (settings?.includeDefault !== false) labels.push(`Default · ${movesetLabel(options.movesForOpponent(entry).defaultSet)}`);
          settings?.custom.forEach((set, index) => labels.push(`Custom ${index + 1} · ${movesetLabel(set)}`));
        }
        return pokemonRow(entry, null, edit ? `<div class="cup-meta-row-actions">${edit}${action}</div>` : action, resultText, result.eligible && !reason, labels);
      }).join("");
      setSprites(preview);
      more.hidden = limit >= matches.length;
      if (restoreMoreFocus && more.hidden) queryInput.focus();
    }

    function commitMeta(next, remember = true) {
      previousMeta = remember ? new Set(metaIds) : null;
      metaIds.clear();
      next.forEach(id => metaIds.add(id));
      saveDraft();
      renderPreview();
      if (importRows.length) renderImport();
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
      shareButton.disabled = !compiled.valid;
      seedMeta.disabled = !compiled.valid || loadingCurrentMeta;
      useInTeamBuilder.disabled = !compiled.valid || tooLarge;
      teamLimit.textContent = !compiled.valid ? "Fix the cup rules before applying them."
        : tooLarge ? `Team Builder supports up to ${options.teamSize} roster members.` : "";
      teamLimit.hidden = !teamLimit.textContent;
      limit = pageSize;
      renderPreview();
      renderImport();
      renderLibrary();
    }

    function opponentBuildReason(entry, rules) {
      if (!metaBuildChecks.has(entry.id)) {
        metaBuildChecks.set(entry.id, options.opponentBuildReason(entry, rules));
      }
      return metaBuildChecks.get(entry.id);
    }

    function announceMeta(message) {
      metaHint.hidden = !message;
      metaHint.textContent = message;
    }

    function showView(next) {
      view = next;
      movesetEditor.hidden = true;
      queryInput.value = queries[view];
      limit = pageSize;
      announceMeta("");
      renderPreview();
      get("[data-cup-preview]").scrollTop = 0;
    }

    seedMeta.hidden = typeof options.loadCurrentMeta !== "function";
    seedMeta.onclick = async () => {
      const generation = draftGeneration;
      loadingCurrentMeta = true;
      seedMeta.disabled = true;
      announceMeta("Loading the current Great League meta…");
      try {
        const ids = await options.loadCurrentMeta();
        if (generation !== draftGeneration) return;
        const eligibility = api.createCupEligibility(readRules(), context);
        if (!eligibility.valid) {
          announceMeta("Fix the cup rules and try again.");
          return;
        }
        let eligible = 0;
        const next = new Set(metaIds);
        const source = new Map(ids.map(id => context.resolvePokemon(id)).filter(Boolean).map(entry => [entry.id, entry]));
        for (const entry of source.values()) {
          if (!eligibility.evaluate(entry).eligible || options.opponentBuildReason(entry, eligibility)) continue;
          eligible++;
          next.add(entry.id);
        }
        const count = next.size - metaIds.size;
        if (count) {
          commitMeta(next);
          queries.meta = "";
          showView("meta");
          metaTab.focus({ preventScroll: true });
        }
        announceMeta(count
          ? `Added ${count} from the current Great League meta.`
          : eligible ? "All eligible Great League meta opponents are already selected."
          : "No opponents from the current Great League meta match these rules.");
      } catch (_) {
        if (generation === draftGeneration) announceMeta("Could not load the current Great League meta. Try again.");
      } finally {
        loadingCurrentMeta = false;
        seedMeta.disabled = !compiled.valid;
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
    for (const input of [queryInput, statusFilter]) input.addEventListener("input", () => {
      queries[view] = queryInput.value;
      announceMeta("");
      limit = pageSize;
      renderPreview();
      get("[data-cup-preview]").scrollTop = 0;
    });
    get("[data-cup-jump-preview]").onclick = () => get("[data-cup-preview-heading]").focus();
    get("[data-cup-jump-rules]").onclick = () => get("[data-cup-rules-heading]").focus();
    browseTab.onclick = () => { if (view !== "browse") showView("browse"); };
    metaTab.onclick = () => { if (view !== "meta") showView("meta"); };
    undo.onclick = () => {
      if (!previousMeta) return;
      commitMeta(previousMeta, false);
      announceMeta("Previous meta restored.");
      get("#cupActiveMeta").focus({ preventScroll: true });
    };
    get("[data-cup-clear-meta]").onclick = () => {
      if (!metaIds.size) return;
      commitMeta(new Set());
      announceMeta("Meta cleared.");
      undo.focus({ preventScroll: true });
    };
    function setImportOpen(open) {
      get("[data-cup-import]").hidden = !open;
      get("[data-cup-import-toggle]").setAttribute("aria-expanded", String(open));
      if (open) importText.focus();
    }

    get("[data-cup-import-toggle]").onclick = () => setImportOpen(get("[data-cup-import]").hidden);
    importText.oninput = () => { importRows = []; renderImport(); };
    get("[data-cup-import-review]").onclick = reviewImport;
    importAdd.onclick = addImport;
    importResults.onchange = event => {
      const select = event.target.closest("[data-cup-import-choice]");
      if (!select) return;
      const { cupImportChoice: index } = select.dataset;
      const row = importRows[index];
      row.entry = row.options.find(entry => entry.id === select.value) || null;
      renderImport();
      get(`[data-cup-import-choice="${index}"]`).focus({ preventScroll: true });
    };
    libraryList.onchange = () => { get("[data-cup-load]").disabled = !libraryList.value || libraryList.value === activeCupId; };
    shareButton.onclick = copyCupLink;
    get("[data-cup-save-shared]").onclick = saveSharedCup;
    get("[data-cup-open-shared]").onclick = () => {
      if (!sharedDraft || !canSwitchDraft()) return;
      switchDraft(sharedDraft, null);
      dismissSharedCup();
      get("[data-cup-rules-heading]").focus();
    };
    get("[data-cup-dismiss-shared]").onclick = () => {
      dismissSharedCup();
      shareButton.focus();
    };
    get(".cup-library").ontoggle = event => {
      if (!event.currentTarget.open) return;
      restoreLibrary();
      renderLibrary();
    };
    get("[data-cup-save]").onclick = () => saveNewCup();
    get("[data-cup-duplicate]").onclick = () => saveNewCup(true);
    get("[data-cup-new]").onclick = () => {
      if (!canSwitchDraft()) return;
      switchDraft({}, null);
      libraryStatus.textContent = "New cup ready.";
      field("name").focus();
    };
    get("[data-cup-load]").onclick = () => {
      const id = libraryList.value;
      if (!savedCups.has(id) || id === activeCupId || !canSwitchDraft()) return;
      switchDraft(savedCups.get(id), id);
      libraryStatus.textContent = `Opened ${field("name").value || "Untitled cup"}.`;
      libraryList.focus();
    };
    get("[data-cup-preview]").addEventListener("click", event => {
      const edit = event.target.closest("[data-cup-edit-movesets]");
      if (edit) {
        editMetaMovesets(entries.get(edit.dataset.cupEditMovesets));
        movesetEditor.querySelector("h4").focus();
        return;
      }
      const button = event.target.closest("[data-cup-meta-toggle]");
      if (!button) return;
      const id = button.dataset.cupMetaToggle;
      movesetEditor.hidden = true;
      const index = [...button.closest("ul").children].indexOf(button.closest("li"));
      const next = new Set(metaIds);
      if (!next.delete(id)) next.add(id);
      commitMeta(next);
      const rows = get("[data-cup-preview]").children;
      (get(`[data-cup-meta-toggle="${id}"]`) || rows[Math.min(index, rows.length - 1)]?.querySelector("button") || metaTab).focus({ preventScroll: true });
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
        options.onUseInTeamBuilder(eligibility, opponents, metaIds.size - opponents.length, metaMovesets);
      }
    });

    function syncRanking(reviewing, usable) {
      rankingPanel.hidden = !reviewing || typeof options.rankMeta !== "function";
      const key = JSON.stringify([draftSnapshot(), rankingShields.value]);
      if (key !== rankingKey) {
        rankingRun?.abort();
        rankingRun = null;
        rankingKey = key;
        rankingTable.replaceChildren();
        rankingStatus.textContent = "";
        delete rankingStatus.dataset.error;
      }
      const unsupported = compiled.rules?.cpCap !== 1500;
      rankingButton.disabled = !compiled.valid || unsupported || !usable || Boolean(rankingRun);
      rankingCancel.hidden = !rankingRun;
      rankingProgress.hidden = !rankingRun;
      rankingResults.hidden = !reviewing || !rankingTable.hasChildNodes() || Boolean(rankingRun);
      viewRanking.hidden = rankingResults.hidden;
      rankingButton.textContent = rankingRun ? "Generating…" : "Generate ranking";
      if (unsupported) rankingStatus.textContent = "Ranking is available for 1500 CP cups.";
      else if (!usable) rankingStatus.textContent = "Add Pokémon to your meta to generate a ranking.";
    }

    rankingShields.addEventListener("change", () => renderPreview());
    rankingCancel.addEventListener("click", () => rankingRun?.abort());
    function showRankingResults() {
      get("#cupRankingResultsHeading").focus({ preventScroll: true });
      rankingResults.scrollIntoView({ block: "start" });
    }
    viewRanking.addEventListener("click", showRankingResults);
    rankingButton.addEventListener("click", async () => {
      const run = new AbortController();
      rankingRun = run;
      rankingButton.disabled = true;
      rankingButton.textContent = "Generating…";
      rankingCancel.hidden = false;
      rankingProgress.removeAttribute("value");
      rankingProgress.hidden = false;
      rankingResults.hidden = true;
      rankingTable.replaceChildren();
      viewRanking.hidden = true;
      delete rankingStatus.dataset.error;
      rankingStatus.textContent = "Preparing matchups…";
      try {
        const opponents = [...metaIds].filter(id => {
          const entry = entries.get(id);
          return compiled.evaluate(entry).eligible && !opponentBuildReason(entry, compiled);
        });
        const snapshot = { opponents, movesets: new Map(metaMovesets) };
        const shields = Number(rankingShields.value);
        const results = await options.rankMeta(snapshot, shields, {
          signal: run.signal,
          onProgress: (done, total) => {
            if (rankingRun !== run) return;
            rankingProgress.max = total;
            rankingProgress.value = done;
            rankingStatus.textContent = `Comparing matchups · ${Math.floor(done / total * 100)}% (${done.toLocaleString()} of ${total.toLocaleString()})`;
          }
        });
        if (rankingRun !== run || run.signal.aborted) return;
        rankingTable.innerHTML = `<table>
          <caption>${shields}–${shields} shields · Even energy · Average battle rating</caption>
          <thead><tr><th scope="col">#</th><th scope="col">Pokémon and moves</th><th scope="col">Rating</th></tr></thead>
          <tbody>${results.map((row, i) => `<tr><td>${i + 1}</td><th scope="row">
            <div class="cup-ranking-pokemon">
              <img width="40" height="40" alt="" data-cup-sprite="${escape(row.pokemonId)}">
              <div><strong>${escape(row.name)}</strong><small>${escape(row.moves.join(" · "))}</small></div>
            </div></th>
            <td><strong>${row.rating}</strong><small>${row.wins}W · ${row.losses}L · ${row.draws}D</small></td>
          </tr>`).join("")}</tbody>
        </table>`;
        setSprites(rankingTable);
        rankingResults.hidden = view !== "meta";
        viewRanking.hidden = rankingResults.hidden;
        rankingStatus.textContent = `Ranking ready · ${results.length} movesets`;
        const bounds = rankingPanel.getBoundingClientRect();
        const focus = document.activeElement;
        if (!rankingResults.hidden && bounds.bottom > 0 && bounds.top < window.innerHeight &&
            (focus === document.body || rankingPanel.contains(focus))) showRankingResults();
      } catch (error) {
        if (rankingRun === run) {
          if (!run.signal.aborted) rankingStatus.dataset.error = "";
          rankingStatus.textContent = run.signal.aborted ? "Ranking canceled." : error?.message || "The ranking could not be generated.";
        }
      } finally {
        if (rankingRun === run) {
          rankingRun = null;
          rankingButton.disabled = false;
          rankingButton.textContent = "Generate ranking";
          rankingCancel.hidden = true;
          rankingProgress.hidden = true;
        }
      }
    });

    restoreLibrary();
    restoreDraft();
    refreshRules();
    showSharedCup();

    // Future consumers receive the same catalog and compiled rule semantics.
    return Object.freeze({ getRules: () => {
        const { valid, rules, issues } = api.createCupEligibility(readRules(), context);
        return { valid, rules, issues };
      },
      createEligibility: () => api.createCupEligibility(readRules(), context),
      showSharedCup });
  }

  root.PvPeakCustomCupBuilder = Object.freeze({ create });
})(typeof globalThis !== "undefined" ? globalThis : this);
