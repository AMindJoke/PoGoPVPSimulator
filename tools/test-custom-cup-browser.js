"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const http = require("node:http");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require(path.join(process.env.USERPROFILE, ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright"));
const root = path.resolve(__dirname, "..");
const mime = { ".js": "text/javascript", ".css": "text/css", ".html": "text/html", ".json": "application/json" };
const server = http.createServer(async (request, response) => {
  const file = path.resolve(root, "." + decodeURIComponent(new URL(request.url, "http://127.0.0.1").pathname));
  const relative = path.relative(root, file);
  if (relative.startsWith("..") || path.isAbsolute(relative)) return response.writeHead(403).end();
  try {
    const bytes = await fs.readFile(file);
    response.writeHead(200, { "Content-Type": mime[path.extname(file)] || "application/octet-stream" }).end(bytes);
  } catch (_) {
    response.writeHead(404).end();
  }
});

async function checkWorkspace(browser, origin, width) {
  const session = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: "block" });
  try {
    await session.route("**/*", route => route.request().url().startsWith(origin) ? route.continue() : route.abort());
    await session.route("**/data/great-league-meta.json", route => route.fulfill({ json: {
      league: "great", cpCap: 1500, pokemon: ["azumarill", "blastoise", "lanturn", "lanturn", "umbreon", "missing_form"]
    } }));
    const page = await session.newPage();
    await page.addInitScript(() => {
      localStorage.setItem("pvpeak-team-builder-v1", JSON.stringify({
        league: "great",
        team: [
          { pokemonId: "azumarill", dex: 184, name: "Azumarill", fastMoveId: "BUBBLE", chargedMoveIds: ["ICE_BEAM", "PLAY_ROUGH"], build: { cp: 1499 } },
          { pokemonId: "lanturn", dex: 171, name: "Lanturn", fastMoveId: "SPARK", chargedMoveIds: ["SURF", "THUNDERBOLT"], build: { cp: 1499 } },
          { pokemonId: "quagsire", dex: 195, name: "Quagsire", fastMoveId: "MUD_SHOT", chargedMoveIds: ["STONE_EDGE", "AQUA_TAIL"] }
        ]
      }));
    });
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(origin + "/PogoPvp.html?view=home", { waitUntil: "domcontentloaded" });
    const cup = page.locator("#customCupView");
    assert.equal(await cup.innerHTML(), "");
    const mobile = width <= 900;
    const open = async () => {
      if (mobile) await page.locator('[data-mobile-target="more"]').click();
      await page.locator(mobile ? '[data-more-target="custom-cup"]' : '[data-view-target="custom-cup"]').click();
    };
    await open();
    assert.equal(await page.locator("body").getAttribute("data-view"), "custom-cup");
    await cup.getByRole("heading", { name: "Custom Cup Builder" }).waitFor();
    if (!mobile) {
      assert.ok(await cup.locator(".cup-meta-panel").evaluate(panel => panel.clientWidth > panel.parentElement.clientWidth * 0.45));
    }
    const status = cup.locator("[data-cup-count]");
    assert.match(await status.innerText(), /^[1-9]\d* of \d+ forms eligible$/);
    if (mobile) {
      await cup.getByRole("button", { name: "Choose meta Pokémon" }).click();
      assert.equal(await cup.locator("[data-cup-preview-heading]").evaluate(element => element === document.activeElement), true);
      await cup.getByRole("button", { name: "Back to rules" }).click();
      assert.equal(await cup.locator("[data-cup-rules-heading]").evaluate(element => element === document.activeElement), true);
    }
    await cup.getByLabel("Battle format", { exact: true }).selectOption("show-6-pick-3");
    assert.equal(await cup.getByLabel("Roster size", { exact: true }).inputValue(), "6");
    const allowedSummary = cup.locator("summary").filter({ hasText: "Allowed types" });
    const excludedSummary = cup.locator("summary").filter({ hasText: "Excluded types" });
    await allowedSummary.click();
    const waterType = cup.getByRole("group", { name: "Allowed types", exact: true }).getByRole("checkbox", { name: "Water", exact: true });
    await waterType.check();
    const waterChip = waterType.locator("+ .cup-type-chip");
    assert.equal(await waterChip.locator("svg").count(), 1);
    assert.equal(await waterChip.getByText("✓").isVisible(), true);
    await allowedSummary.getByText("Water", { exact: true }).waitFor();
    await allowedSummary.click();
    assert.equal(await waterType.isVisible(), false);
    await allowedSummary.getByText("Water", { exact: true }).waitFor();
    const preview = cup.getByRole("list", { name: "Cup meta Pokémon" });
    const search = cup.getByLabel("Search Pokémon", { exact: true });
    const browse = cup.getByRole("button", { name: "Pokémon", exact: true });
    const inMeta = cup.locator("[data-cup-show-meta]");
    const activeCount = cup.locator("#cupActiveMeta");
    await search.fill("azumarill");
    await preview.getByText("Azumarill", { exact: true }).waitFor();
    await preview.getByRole("button", { name: "Add Azumarill to meta", exact: true }).click();
    await activeCount.getByText("1 in meta", { exact: true }).waitFor();
    const azumarillRow = preview.locator("li").filter({ hasText: "Azumarill" });
    assert.equal(await azumarillRow.getByRole("img", { name: "Water", exact: true }).locator("svg").count(), 1);
    await azumarillRow.getByRole("button", { name: "Remove Azumarill from meta", exact: true }).getByText("✓").waitFor();
    assert.match(await status.innerText(), /^1 match · /);
    await excludedSummary.click();
    const fairyType = cup.getByRole("group", { name: "Excluded types", exact: true }).getByRole("checkbox", { name: "Fairy", exact: true });
    await fairyType.focus();
    await fairyType.press("Space");
    const fairyMark = fairyType.locator("+ .cup-type-chip").getByText("×");
    assert.equal(await fairyType.isChecked(), true);
    assert.equal(await fairyMark.isVisible(), true);
    await cup.getByLabel("Show", { exact: true }).selectOption("excluded");
    await preview.getByText(/Has an excluded type/).first().waitFor();
    await cup.getByRole("button", { name: "Clear excluded types" }).click();
    assert.equal(await fairyType.isChecked(), false);
    assert.equal(await fairyMark.isVisible(), false);
    await excludedSummary.getByText("None", { exact: true }).waitFor();
    await cup.getByLabel("Show", { exact: true }).selectOption("eligible");
    await search.fill("blastoise");
    await preview.getByRole("button", { name: "Add Blastoise to meta", exact: true }).click();
    await inMeta.click();
    assert.equal(await inMeta.getAttribute("aria-pressed"), "true");
    assert.equal(await cup.getByLabel("Show", { exact: true }).isVisible(), false);
    assert.equal(await preview.locator("li").count(), 2);
    await search.fill("azumarill");
    assert.equal(await preview.locator("li").count(), 1);
    await browse.click();
    assert.equal(await search.inputValue(), "blastoise");
    await inMeta.click();
    assert.equal(await search.inputValue(), "azumarill");
    await cup.getByLabel("Search Pokémon to allow or ban").fill("azumarill");
    await cup.getByRole("button", { name: "Ban Azumarill", exact: true }).click();
    await activeCount.getByText("1 in meta", { exact: true }).waitFor();
    await preview.getByText(/Explicitly banned by this cup/).first().waitFor();
    await browse.click();
    await search.fill("azumarill");
    await cup.getByLabel("Show", { exact: true }).selectOption("excluded");
    await preview.getByText(/Explicitly banned by this cup/).first().waitFor();
    assert.ok(await cup.getByRole("list", { name: "Pokémon search results" }).locator("img").count());
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true);
    await cup.getByLabel("CP cap", { exact: true }).fill("9");
    await cup.getByRole("alert").getByText(/Enter a whole CP cap/).waitFor();
    const apply = cup.getByRole("button", { name: "Use in Team Builder" });
    assert.equal(await apply.isDisabled(), true);
    if (mobile) {
      await page.evaluate(() => window.scrollTo(0, 0));
      const bar = await cup.locator(".cup-action-bar").boundingBox();
      const nav = await page.locator(".home-lab-bottom-nav").boundingBox();
      assert.ok(bar.y >= 0 && bar.y + bar.height <= nav.y + 1, "The cup action bar stays above the mobile navigation.");
    }
    await cup.getByLabel("CP cap", { exact: true }).fill("1500");
    await preview.getByText(/Explicitly banned by this cup/).first().waitFor();
    await page.locator(mobile ? '[data-mobile-target="home"]' : '[data-view-target="home"]').click();
    assert.equal(await cup.isVisible(), false);
    await page.locator(mobile ? '[data-mobile-target="team-builder"]' : '[data-view-target="team-builder"]').click();
    const shortcut = page.getByRole("button", { name: "Custom Cup Builder", exact: true });
    await shortcut.click();
    assert.equal(await search.inputValue(), "azumarill");
    const name = cup.getByLabel("Cup name", { exact: true });
    await name.fill("Water test");
    await cup.getByLabel("Battle format", { exact: true }).selectOption("custom");
    const rosterSize = cup.getByLabel("Roster size", { exact: true });
    await rosterSize.fill("7");
    await cup.getByRole("status").filter({ hasText: /supports up to 6/ }).waitFor();
    assert.equal(await apply.isDisabled(), true);
    await rosterSize.fill("3");
    await cup.getByLabel("Battle selection size", { exact: true }).fill("2");
    await apply.click();
    const panel = page.getByRole("region", { name: "Water test" });
    await panel.getByText("3/3 roster", { exact: false }).waitFor();
    await panel.getByText(/1 selected opponent no longer meets/).waitFor();
    assert.ok(await panel.evaluate(element => element.clientWidth > element.parentElement.clientWidth * 0.9));
    await panel.getByText("Roster eligibility and battle picks", { exact: true }).click();
    await panel.getByText(/Explicitly banned by this cup/).waitFor();
    assert.equal(await panel.getByRole("button", { name: "Battle pick for Azumarill" }).isDisabled(), true);
    await panel.getByRole("button", { name: "Analyze cup meta", exact: true }).click();
    const coverage = page.locator("#teamBuilderCoverageDesktop");
    const results = coverage.locator("tbody tr");
    await results.locator('[data-team-matchup-opponent="blastoise"]').first().waitFor({ state: "attached" });
    await page.locator("#teamBuilderAnalysisCount").getByText("2 / 2", { exact: true }).waitFor();
    assert.equal(await results.count(), 1);
    assert.equal(await results.locator('[data-team-matchup-slot="0"]').count(), 0);
    const addFourth = page.locator('#teamBuilderRoster [data-team-add="3"]');
    await addFourth.click();
    const picker = page.getByRole("dialog", { name: /Add Pokemon/ });
    const cupFilter = picker.getByRole("checkbox", { name: "Show only cup-eligible Pokémon" });
    const pickerSearch = picker.getByRole("searchbox", { name: "Search Pokemon" });
    assert.equal(await cupFilter.isChecked(), true);
    await pickerSearch.fill("umbreon");
    await picker.getByText(/No eligible Pokémon match/).waitFor();
    await cupFilter.uncheck();
    const umbreon = picker.getByRole("option", { name: /^Umbreon, Has none of the allowed types/ });
    assert.equal(await umbreon.isDisabled(), true);
    await pickerSearch.fill("azumarill");
    assert.equal(await picker.getByRole("option", { name: /^Azumarill, Explicitly banned/ }).isDisabled(), true);
    await pickerSearch.fill("blastoise");
    await cupFilter.check();
    assert.equal(await picker.locator('[data-pokemon-id="blastoise"]').isEnabled(), true);
    await picker.getByRole("button", { name: "Close Pokemon picker" }).click();
    const lanturn = panel.getByRole("button", { name: "Battle pick for Lanturn" });
    await lanturn.click();
    assert.equal(await lanturn.getAttribute("aria-pressed"), "true");
    await panel.getByRole("button", { name: "Battle pick for Quagsire" }).click();
    assert.equal(await panel.getByText("Ready for this cup.").count(), 0);
    await panel.getByRole("button", { name: "Edit cup" }).click();
    await cup.getByRole("button", { name: "Remove ban rule for Azumarill" }).click();
    await apply.click();
    await lanturn.click();
    await panel.getByRole("button", { name: "Battle pick for Quagsire" }).click();
    await panel.getByText("Ready for this cup.").waitFor();
    await panel.getByRole("button", { name: "Analyze cup meta", exact: true }).click();
    await page.locator("#teamBuilderAnalysisCount").getByText("6 / 6", { exact: true }).waitFor();
    assert.equal(await results.count(), 2);
    assert.equal(await results.locator('[data-team-matchup-opponent="azumarill"]').count(), 3);
    const summary = page.locator("#teamBuilderCupCoverageSummary");
    const answers = await results.evaluateAll(rows => rows.map(row => [...row.querySelectorAll("[data-team-matchup-slot]")]
      .filter(button => Number(button.getAttribute("aria-label").match(/battle rating (\d+)/)[1]) > 500).length));
    assert.equal(await summary.isVisible(), true);
    assert.match(await summary.locator("#teamBuilderCupCoverageWins").innerText(), /^\d of 2 opponents analyzed$/);
    for (const [bucket, label] of [[0, "No winning answer"], [1, "One winning answer"]]) {
      const count = answers.filter(total => total === bucket).length;
      const filter = summary.getByRole("button", { name: `${label} · ${count}`, exact: true });
      assert.equal(await filter.isEnabled(), count > 0);
      if (!count) continue;
      await filter.click();
      assert.equal(await results.count(), count);
      assert.equal(await filter.getAttribute("aria-pressed"), "true");
      await summary.getByRole("button", { name: "All opponents" }).click();
      assert.equal(await results.count(), 2);
    }
    const replacements = page.getByRole("region", { name: "Find replacement", exact: true });
    await replacements.waitFor();
    assert.equal(await replacements.evaluate(element => element.previousElementSibling.id), "teamBuilderCoverage");
    if (width === 390 || width === 1440) {
      await replacements.getByRole("button", { name: "Lanturn", exact: true }).click();
      await replacements.getByRole("button", { name: "Find replacements", exact: true }).click();
      const applyReplacement = replacements.getByRole("button", { name: "Use in slot 2", exact: true }).first();
      await applyReplacement.waitFor({ timeout: 60000 });
      await replacements.getByRole("button", { name: "Re-evaluate", exact: true }).waitFor({ timeout: 60000 });
      await replacements.getByText(/complete candidates compared with Lanturn across 2 cup opponents/).waitFor();
      const candidateId = await applyReplacement.getAttribute("data-team-apply-replacement");
      assert.equal(await page.evaluate(id => findPokemon(id).types.includes("water"), candidateId), true);
      assert.notEqual(candidateId, "lanturn");
      const resultCard = applyReplacement.locator("xpath=ancestor::article");
      assert.match(await resultCard.innerText(), /New winning answer|Lose the only answer|Same opponents covered/);
      await applyReplacement.click();
      const actual = await page.evaluate(() => JSON.parse(localStorage.getItem("pvpeak-team-builder-v1")).team[1].pokemonId);
      assert.equal(actual, candidateId);
    }
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true);
    await panel.getByRole("button", { name: "Clear cup" }).click();
    assert.equal(await panel.isVisible(), false);
    assert.equal(await shortcut.isVisible(), true);
    assert.equal(await page.locator("#teamBuilderRoster .team-slot:not(.is-empty)").count(), 3);
    await addFourth.click();
    assert.equal(await cupFilter.isVisible(), false);
    await pickerSearch.fill("umbreon");
    assert.equal(await picker.locator('[data-pokemon-id="umbreon"]').isEnabled(), true);
    await picker.getByRole("button", { name: "Close Pokemon picker" }).click();
    await shortcut.click();
    await cup.getByLabel("Search Pokémon to allow or ban").fill("azumarill");
    await cup.getByRole("button", { name: "Ban Azumarill", exact: true }).click();
    await page.reload({ waitUntil: "domcontentloaded" });
    await name.waitFor();
    assert.equal(await name.inputValue(), "Water test");
    assert.equal(await rosterSize.inputValue(), "3");
    assert.equal(await cup.getByLabel("Battle selection size", { exact: true }).inputValue(), "2");
    await allowedSummary.getByText("Water", { exact: true }).waitFor();
    await allowedSummary.click();
    assert.equal(await waterType.isChecked(), true);
    await inMeta.click();
    assert.equal(await preview.locator("li").count(), 2);
    await cup.getByRole("button", { name: "Remove ban rule for Azumarill" }).waitFor();
    const seedMeta = cup.getByRole("button", { name: "Add current Great League meta", exact: true });
    await browse.click();
    await seedMeta.click();
    await cup.getByRole("status").filter({ hasText: "Added 1 from the current Great League meta." }).waitFor();
    assert.equal(await preview.locator("li").count(), 3);
    await preview.getByRole("button", { name: "Remove Lanturn from meta", exact: true }).waitFor();
    await browse.click();
    await seedMeta.click();
    await cup.getByRole("status").filter({ hasText: "All eligible Great League meta opponents are already selected." }).waitFor();
    await inMeta.click();
    await preview.getByRole("button", { name: "Remove Lanturn from meta", exact: true }).click();
    const bulkAdd = cup.locator("[data-cup-add-all]");
    assert.equal(await bulkAdd.isVisible(), false);
    await browse.click();
    await cup.getByLabel("Show", { exact: true }).selectOption("eligible");
    await search.fill("umbreon");
    assert.equal(await bulkAdd.isDisabled(), true);
    await search.fill("azumarill");
    assert.equal(await bulkAdd.isDisabled(), true);
    await search.fill("");
    const newOpponents = Number((await bulkAdd.innerText()).match(/\((\d+)\)/)[1]);
    assert.ok(newOpponents > await preview.locator("li").count(), "Bulk add must cover results beyond the first page.");
    await bulkAdd.click();
    await cup.getByRole("status").filter({ hasText: `Added ${newOpponents} opponents to the meta.` }).waitFor();
    await cup.getByRole("button", { name: `In meta (${newOpponents + 2})`, exact: true }).waitFor();
    await activeCount.getByText(`${newOpponents + 1} in meta`, { exact: true }).waitFor();
    assert.equal(await bulkAdd.isDisabled(), true);
    const savedMeta = await page.evaluate(() => JSON.parse(localStorage.getItem("pvpeak-custom-cup-draft-v1")).metaPokemonIds);
    assert.equal(new Set(savedMeta).size, newOpponents + 2);
    assert.equal(savedMeta.includes("umbreon"), false);
    assert.deepEqual(errors, []);
    console.log(`${width} px: navigation, picker filter, exclusions, battle picks, draft after reload and width passed.`);
  } finally {
    await session.close();
  }
}

async function checkCupTeamComparison(browser, origin, width) {
  const session = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: "block" });
  try {
    await session.route("**/*", route => route.request().url().startsWith(origin) ? route.continue() : route.abort());
    const page = await session.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(origin + "/PogoPvp.html?view=custom-cup", { waitUntil: "domcontentloaded" });
    const cup = page.locator("#customCupView");
    const apply = cup.getByRole("button", { name: "Use in Team Builder" });
    await cup.getByLabel("Battle format", { exact: true }).selectOption("show-6-pick-3");
    await cup.locator("summary").filter({ hasText: "Allowed types" }).click();
    await cup.getByRole("checkbox", { name: "Water", exact: true }).check();
    const metaSearch = cup.getByLabel("Search Pokémon", { exact: true });
    for (const name of ["Azumarill", "Lapras"]) {
      await metaSearch.fill(name);
      await cup.getByRole("button", { name: `Add ${name} to meta`, exact: true }).click();
    }
    await apply.click();
    const againstTeam = page.getByRole("tab", { name: /^Against a team/i });
    const againstMeta = page.getByRole("tab", { name: /^Against the Meta/i });
    await againstTeam.click();
    const actions = page.locator("#teamWorkspaceActions");
    const status = actions.getByRole("status");
    const analyze = actions.locator("[data-analyze]");
    await status.getByText(/Opponent team · 0\/6 selected/).waitFor();
    assert.equal(await analyze.isDisabled(), true);
    const shields = page.locator("#teamOpponentShieldsA");
    assert.equal(await shields.inputValue(), "1");

    const picker = page.getByRole("dialog", { name: /Add Pokemon|Replace slot/ });
    const search = picker.getByRole("searchbox", { name: "Search Pokemon" });
    async function setMembers(roster, ids, offset = 0, mode = "add") {
      for (const [index, id] of ids.entries()) {
        const slot = index + offset;
        await page.locator(`#${roster} [data-team-${mode}="${slot}"]`).click();
        await search.fill(id);
        await picker.locator(`[data-pokemon-id="${id}"]`).click();
      }
    }
    await page.locator('#teamOpponentRoster [data-team-add="0"]').click();
    const filter = picker.getByRole("checkbox", { name: "Show only cup-eligible Pokémon" });
    assert.equal(await filter.isChecked(), true);
    await search.fill("umbreon");
    await picker.getByText(/No eligible Pokémon match/).waitFor();
    await filter.uncheck();
    assert.equal(await picker.locator('[data-pokemon-id="umbreon"]').isDisabled(), true);
    await picker.getByRole("button", { name: "Close Pokemon picker" }).click();

    await setMembers("teamBuilderRoster", ["azumarill", "lanturn"]);
    await againstMeta.click();
    await page.getByRole("button", { name: "Find next member", exact: true }).click();
    const ranking = page.locator("#teamBuilderFinalSlotRanking");
    const addNext = ranking.getByRole("button", { name: "Add to team", exact: true }).first();
    await addNext.waitFor({ timeout: 60000 });
    await page.locator("#teamBuilderFinalSlotResultsCopy").getByText(/compared across 2 cup opponents/).waitFor();
    assert.ok(await ranking.locator("article").evaluateAll(cards => cards.every(card =>
      [...card.querySelectorAll(".type-badge")].some(type => type.textContent.toLowerCase() === "water"))));
    const added = await addNext.getAttribute("data-team-add-final-slot");
    await addNext.click();
    await page.waitForFunction(() => document.getElementById("teamBuilderCount").textContent === "3 of 6 selected");
    const remaining = ["quagsire", "blastoise", "lapras", "swampert", "empoleon"]
      .filter(id => added !== id && !added.startsWith(id + "_"));
    await setMembers("teamBuilderRoster", remaining.slice(0, 3), 3);
    await page.locator("#teamBuilderComparisonSetBaseline").click();
    await setMembers("teamBuilderRoster", [remaining[3]], 5, "replace");
    const prepareComparison = page.locator("#teamBuilderComparisonPrepare");
    const coverageRating = page.locator("#teamBuilderComparisonKpis").getByText("Coverage rating", { exact: true });
    if (await prepareComparison.isEnabled()) await prepareComparison.click();
    else assert.equal(await coverageRating.isVisible(), true, await page.locator("#teamBuilderComparisonStatus").innerText());
    await coverageRating.waitFor();

    await againstTeam.click();
    await setMembers("teamOpponentRoster", ["feraligatr", "dewgong", "jellicent", "gastrodon", "araquanid", "tentacruel"]);
    await shields.selectOption("2");
    await page.locator("#teamOpponentEnergySummary").click();
    const startingEnergy = page.locator("#teamOpponentEnergyB");
    await startingEnergy.fill("8");
    await startingEnergy.press("Tab");
    assert.equal(await analyze.isEnabled(), true);
    await analyze.click();
    const suggested = page.getByRole("region", { name: "Suggested trios", exact: true });
    const useTrio = suggested.getByRole("button", { name: "Use trio", exact: true }).first();
    await useTrio.waitFor({ timeout: 90000 });
    assert.equal(await suggested.locator(".team-role-trio").first().locator(".team-role-lineup > [data-role-open]").count(), 3);
    await useTrio.click();
    await page.locator("#teamBuilderCupIssues").getByText(/3\/3 battle picks/).waitFor();
    await page.getByRole("region", { name: "Trio matchups", exact: true }).waitFor();
    await page.locator("#teamOpponentConditions").getByText(/energy 0 \/ 8/).waitFor({ state: "attached" });
    assert.equal(await page.locator("#teamOpponentTable button[data-opponent-battle]:enabled").count(), 36);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true);

    await page.getByRole("button", { name: "Edit cup", exact: true }).click();
    await cup.getByLabel("Search Pokémon to allow or ban").fill("feraligatr");
    await cup.getByRole("button", { name: "Ban Feraligatr", exact: true }).click();
    await apply.click();
    await againstTeam.click();
    await status.getByText(/Feraligatr: Explicitly banned by this cup/).waitFor();
    assert.equal(await analyze.isDisabled(), true);
    assert.equal(await suggested.isVisible(), false);
    await page.getByRole("button", { name: "Clear cup", exact: true }).click();
    await page.locator("#teamOpponentShieldsA").waitFor();
    assert.equal(await shields.inputValue(), "1");
    assert.equal(await analyze.isEnabled(), true);
    assert.deepEqual(errors, []);
    console.log(`${width} px: cup team rules, six-versus-six analysis and applying a suggested trio passed.`);
  } finally {
    await session.close();
  }
}

async function checkImportAndLibrary(browser, origin, width) {
  const session = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: "block" });
  try {
    await session.route("**/*", route => route.request().url().startsWith(origin) ? route.continue() : route.abort());
    const page = await session.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(origin + "/PogoPvp.html?view=custom-cup", { waitUntil: "domcontentloaded" });
    const cup = page.locator("#customCupView");
    const name = cup.getByLabel("Cup name", { exact: true });
    const count = cup.locator("#cupActiveMeta");
    await name.fill("Water roster");
    await cup.locator("summary").filter({ hasText: "Allowed types" }).click();
    await cup.getByRole("checkbox", { name: "Water", exact: true }).check();
    const search = cup.getByLabel("Search Pokémon", { exact: true });
    await search.fill("Lapras");
    await cup.getByRole("button", { name: "Add Lapras to meta", exact: true }).click();
    const paste = cup.getByRole("button", { name: "Paste Pokémon list", exact: true });
    assert.equal(await paste.getAttribute("aria-expanded"), "false");
    await paste.click();
    assert.equal(await paste.getAttribute("aria-expanded"), "true");
    await cup.getByLabel("Pokémon list", { exact: true }).fill("1. Azumarill\nAzumarill; Corsola, Lapras\tUmbreon\nUnknown creature");
    await cup.getByRole("button", { name: "Review list", exact: true }).click();
    const preview = cup.getByRole("list", { name: "Import preview" });
    assert.equal(await preview.getByText("Already selected or repeated").count(), 2);
    await preview.getByText("No match", { exact: true }).waitFor();
    await preview.getByText("Has none of the allowed types.").waitFor();
    const form = preview.getByRole("combobox", { name: "Form for Corsola", exact: true });
    await form.getByRole("option", { name: "Corsola (Galarian)", exact: true }).waitFor({ state: "attached" });
    await form.selectOption({ label: "Corsola" });
    await cup.getByRole("button", { name: "Add 2 to meta", exact: true }).click();
    await count.getByText("3 in meta", { exact: true }).waitFor();
    await cup.getByRole("button", { name: "Undo last meta change", exact: true }).click();
    await count.getByText("1 in meta", { exact: true }).waitFor();
    await cup.getByRole("button", { name: "Add 2 to meta", exact: true }).click();
    await count.getByText("3 in meta", { exact: true }).waitFor();
    await cup.locator(".cup-library summary").click();
    await cup.getByRole("button", { name: "Save this cup", exact: true }).click();
    await cup.getByText("Cup saved. Changes are saved here as you edit.", { exact: true }).waitFor();
    await cup.locator("[data-cup-current]").getByText("Water roster", { exact: true }).waitFor();
    await cup.locator("[data-cup-save-state]").getByText("Changes are saved in this browser as you edit.", { exact: true }).waitFor();
    await cup.getByRole("button", { name: "Duplicate cup", exact: true }).click();
    assert.equal(await name.inputValue(), "Water roster copy");
    await name.fill("Water alternate");
    await cup.getByRole("button", { name: "In meta (3)", exact: true }).click();
    await cup.getByRole("button", { name: "Clear meta", exact: true }).click();
    await count.getByText("0 in meta", { exact: true }).waitFor();
    const undo = cup.locator(".cup-action-bar").getByRole("button", { name: "Undo last meta change", exact: true });
    await undo.click();
    await count.getByText("3 in meta", { exact: true }).waitFor();
    assert.equal(await undo.isVisible(), false);
    await cup.getByRole("button", { name: "Remove Lapras from meta", exact: true }).click();
    await count.getByText("2 in meta", { exact: true }).waitFor();
    await page.reload({ waitUntil: "domcontentloaded" });
    await count.getByText("2 in meta", { exact: true }).waitFor();
    assert.equal(await name.inputValue(), "Water alternate");
    await cup.locator("[data-cup-current]").getByText("Water alternate", { exact: true }).waitFor();
    await cup.locator(".cup-library summary").click();
    await cup.getByRole("combobox", { name: "Saved cups", exact: true }).selectOption({ label: "Water roster" });
    await cup.getByRole("button", { name: "Open cup", exact: true }).click();
    assert.equal(await name.inputValue(), "Water roster");
    await count.getByText("3 in meta", { exact: true }).waitFor();
    await cup.getByRole("button", { name: "New cup", exact: true }).click();
    await count.getByText("0 in meta", { exact: true }).waitFor();
    assert.equal(await name.inputValue(), "");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true);
    assert.deepEqual(errors, []);
    console.log(`${width} px: paste, choose regional form, undo, save, duplicate and restore passed.`);
  } finally {
    await session.close();
  }
}

async function checkCupSharing(browser, origin) {
  const session = await browser.newContext({ serviceWorkers: "block" });
  try {
    await session.route("**/*", route => route.request().url().startsWith(origin) ? route.continue() : route.abort());
    await session.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", {
        value: { writeText: async value => { window.copiedCupUrl = value; } }
      });
    });
    const page = await session.newPage();
    const cupUrl = origin + "/PogoPvp.html?view=custom-cup";
    await page.goto(cupUrl, { waitUntil: "domcontentloaded" });
    const cup = page.locator("#customCupView");
    const name = cup.getByLabel("Cup name", { exact: true });
    await name.fill("Coppa Città");
    await cup.getByLabel("Battle format", { exact: true }).selectOption("show-6-pick-3");
    await cup.locator("summary").filter({ hasText: "Allowed types" }).click();
    await cup.getByRole("checkbox", { name: "Water", exact: true }).check();
    const search = cup.getByLabel("Search Pokémon", { exact: true });
    await search.fill("Lapras");
    await page.getByRole("button", { name: "Add Lapras to meta", exact: true }).click();
    await page.getByRole("button", { name: "Copy cup link", exact: true }).click();
    await page.getByText("Cup link copied.", { exact: true }).waitFor();
    const link = new URL(await page.evaluate(() => window.copiedCupUrl));
    assert.equal(link.searchParams.get("view"), "custom-cup");
    assert.ok(link.searchParams.get("season"));
    assert.match(link.hash, /^#cup=v1\./);

    await name.fill("My existing draft");
    await page.goto(link.href, { waitUntil: "domcontentloaded" });
    const shared = page.getByRole("region", { name: "Coppa Città", exact: true });
    await shared.getByText("Show 6 Pick 3 · CP ≤ 1500 · 1 selected opponent", { exact: true }).waitFor();
    await shared.getByText(/Any of: Water/).waitFor();
    await shared.getByText("Selected opponents", { exact: true }).click();
    await shared.getByText("Lapras", { exact: true }).waitFor();
    const saveShared = shared.getByRole("button", { name: "Save to library", exact: true });
    await saveShared.click();
    await shared.getByText("Cup added to your library.", { exact: true }).waitFor();
    await saveShared.click();
    await shared.getByText("This cup is already in your library.", { exact: true }).waitFor();
    assert.equal(await cup.locator("[data-cup-library-count]").innerText(), "1");
    assert.equal(await name.inputValue(), "My existing draft");
    page.once("dialog", dialog => dialog.accept());
    await shared.getByRole("button", { name: "Open shared cup", exact: true }).click();
    assert.equal(await name.inputValue(), "Coppa Città");
    assert.equal(await page.getByLabel("Roster size", { exact: true }).inputValue(), "6");
    await page.getByRole("button", { name: "In meta (1)", exact: true }).click();
    await page.getByRole("button", { name: "Remove Lapras from meta", exact: true }).waitFor();
    assert.equal(new URL(page.url()).hash, "");
    await page.goto(cupUrl + "#cup=v1.invalid", { waitUntil: "domcontentloaded" });
    await page.getByRole("heading", { name: "Could not open this cup link", exact: true }).waitFor();
    assert.equal(await name.inputValue(), "Coppa Città");
    console.log("Cup link copied and opened with rules, season and meta; the existing draft survived preview and invalid data.");
  } finally {
    await session.close();
  }
}

async function checkCupMovesets(browser, origin) {
  const session = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: "block" });
  try {
    await session.route("**/*", route => route.request().url().startsWith(origin) ? route.continue() : route.abort());
    const page = await session.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(origin + "/PogoPvp.html?view=custom-cup", { waitUntil: "domcontentloaded" });
    const cup = page.locator("#customCupView");
    const search = cup.getByLabel("Search Pokémon", { exact: true });
    await search.fill("Dunsparce");
    await cup.getByRole("button", { name: "Add Dunsparce to meta", exact: true }).click();
    await cup.getByRole("button", { name: "In meta (1)", exact: true }).click();
    const ranking = cup.getByRole("region", { name: "Cup ranking" });
    await ranking.getByRole("button", { name: "Generate ranking" }).click();
    await ranking.getByText("Add at least two eligible Pokémon or movesets to generate a ranking.").waitFor();
    const edit = cup.getByRole("button", { name: "Edit movesets for Dunsparce", exact: true });
    await cup.locator(".cup-meta-moveset").filter({ hasText: /^Default · .+ \/ .+/ }).waitFor();
    await edit.click();
    assert.deepEqual(errors, []);
    const editor = cup.locator("[data-cup-movesets]");
    await editor.waitFor({ timeout: 5000 });
    await editor.getByText("Default moveset in use", { exact: true }).waitFor();
    const fast = editor.getByLabel("Fast move", { exact: true });
    await fast.waitFor({ state: "hidden" });
    await editor.getByText("Add alternative moveset", { exact: true }).click();
    await page.setViewportSize({ width: 390, height: 900 });
    assert.equal(await fast.isVisible(), true);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true);
    const customFast = await fast.inputValue() === "ASTONISH" ? "ROLLOUT" : "ASTONISH";
    await fast.selectOption(customFast);
    await editor.getByRole("button", { name: "Add moveset", exact: true }).click();
    await editor.getByRole("button", { name: "Remove custom moveset 1", exact: true }).waitFor();
    await page.setViewportSize({ width: 1440, height: 900 });
    await editor.getByRole("button", { name: "Done", exact: true }).click();
    await page.reload({ waitUntil: "domcontentloaded" });
    await cup.getByRole("button", { name: "In meta (1)", exact: true }).click();
    await ranking.getByRole("button", { name: "Generate ranking" }).click();
    await ranking.getByText("Ranking ready · 2 movesets").waitFor();
    const rankingResults = cup.getByRole("region", { name: "Cup ranking results", exact: true });
    assert.deepEqual(await rankingResults.locator("tbody th strong").allTextContents(), ["Dunsparce", "Dunsparce"]);
    assert.notEqual(...await rankingResults.locator("tbody th small").allTextContents());
    await edit.click();
    await editor.getByRole("button", { name: "Remove custom moveset 1", exact: true }).waitFor();
    await cup.getByRole("button", { name: "Use in Team Builder", exact: true }).click();
    await page.locator('#teamBuilderRoster [data-team-add="0"]').click();
    const picker = page.getByRole("dialog", { name: /Add Pokemon/ });
    await picker.getByRole("searchbox", { name: "Search Pokemon" }).fill("azumarill");
    await picker.locator('[data-pokemon-id="azumarill"]').click();
    await page.getByRole("button", { name: "Find next member", exact: true }).click();
    await page.locator("#teamBuilderFinalSlotResultsCopy").getByText(/compared across 2 cup opponents/).waitFor({ timeout: 60000 });
    const coverage = page.locator("#teamBuilderCoverageDesktop tbody");
    assert.equal(await coverage.locator("tr").count(), 2);
    const openBattle = coverage.locator(`[data-team-matchup-opponent^="dunsparce:${customFast}:"]`);
    const [battle] = await Promise.all([page.waitForEvent("popup"), openBattle.click()]);
    await battle.waitForURL(/tbBattle=/);
    const token = new URL(battle.url()).searchParams.get("tbBattle");
    const payload = JSON.parse(Buffer.from(token, "base64url").toString("utf8"));
    assert.equal(payload.right.pokemonId, "dunsparce");
    assert.equal(payload.right.fastMoveId, customFast);
    assert.deepEqual(errors, []);
    console.log("Cup coverage and suggestions used both Dunsparce movesets, and Battle opened the correct custom set.");
  } finally {
    await session.close();
  }
}

async function checkCupRanking(browser, origin) {
  const session = await browser.newContext({ viewport: { width: 390, height: 900 }, serviceWorkers: "block" });
  try {
    const page = await session.newPage();
    await page.goto(`${origin}/PogoPvp.html?view=custom-cup`);
    const cup = page.locator("#customCupView");
    const search = cup.getByRole("searchbox", { name: "Search Pokémon", exact: true });
    for (const name of ["Azumarill", "Dunsparce", "Talonflame"]) {
      await search.fill(name);
      await cup.getByRole("button", { name: `Add ${name} to meta`, exact: true }).click();
    }
    await cup.getByRole("button", { name: "In meta (3)", exact: true }).click();
    assert.equal(await cup.locator(".cup-meta-moveset").filter({ hasText: /^Default · .+ \/ .+/ }).count(), 3);
    const ranking = cup.getByRole("region", { name: "Cup ranking" });
    const generate = ranking.getByRole("button", { name: "Generate ranking" });
    await generate.click();
    await ranking.getByText("Ranking ready · 3 movesets").waitFor();
    const rankingResults = cup.getByRole("region", { name: "Cup ranking results", exact: true });
    const scores = await rankingResults.locator("tbody tr").evaluateAll(rows => rows.map(row => ({
      name: row.querySelector("th strong").textContent,
      sprite: row.querySelector("img").dataset.cupSprite,
      rating: Number(row.querySelector("td:last-child strong").textContent),
      record: row.querySelector("td:last-child small").textContent.match(/\d+/g).map(Number)
    })));
    assert.deepEqual(scores.map(row => row.name).sort(), ["Azumarill", "Dunsparce", "Talonflame"]);
    assert.deepEqual(scores.map(row => row.sprite).sort(), ["azumarill", "dunsparce", "talonflame"]);
    assert.ok(scores.every((row, i) => row.record.reduce((a, b) => a + b) === 2 &&
      (!i || scores[i - 1].rating >= row.rating)));
    assert.equal(scores.reduce((sum, row) => sum + row.record[0] - row.record[1], 0), 0);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.setViewportSize({ width: 1440, height: 900 });
    const resultsBox = await rankingResults.boundingBox();
    const layoutBox = await cup.locator(".cup-layout").boundingBox();
    assert.ok(Math.abs(resultsBox.width - layoutBox.width) <= 1);
    await ranking.getByRole("button", { name: "View ranking", exact: true }).click();
    assert.equal(await page.evaluate(() => document.activeElement.id), "cupRankingResultsHeading");
    await page.setViewportSize({ width: 390, height: 900 });
    await ranking.getByRole("combobox", { name: "Shields" }).selectOption("2");
    await rankingResults.waitFor({ state: "hidden" });
    await generate.click();
    await rankingResults.getByText("2–2 shields · Even energy · Average battle rating").waitFor();
    await cup.getByRole("button", { name: "Remove Talonflame from meta", exact: true }).click();
    await rankingResults.waitFor({ state: "hidden" });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    console.log("Cup ranking compares only the selected meta and invalidates on shields or roster edits.");
  } finally { await session.close(); }
}

async function main() {
  await new Promise((resolve, reject) => server.once("error", reject).listen(0, "127.0.0.1", resolve));
  let browser;
  try {
    browser = await chromium.launch({ channel: "msedge", headless: true });
    const origin = `http://127.0.0.1:${server.address().port}`;
    await checkCupRanking(browser, origin);
    await checkCupMovesets(browser, origin);
    await checkCupSharing(browser, origin);
    for (const width of [360, 390, 901, 1440]) await checkWorkspace(browser, origin, width);
    for (const width of [390, 1440]) await checkCupTeamComparison(browser, origin, width);
    for (const width of [390, 1440]) await checkImportAndLibrary(browser, origin, width);
    const fileSession = await browser.newContext();
    try {
      await fileSession.route(/^https?:\/\//, route => route.abort());
      const page = await fileSession.newPage();
      const pageUrl = new URL(pathToFileURL(path.join(root, "PogoPvp.html")));
      pageUrl.searchParams.set("view", "custom-cup");
      await page.goto(pageUrl.href, { waitUntil: "domcontentloaded" });
      await page.getByRole("button", { name: "Add current Great League meta", exact: true }).click();
      await page.locator("[data-cup-meta-hint]").getByText(/Added [1-9]\d* from the current Great League meta/).waitFor();
      console.log("File preview loaded the current Great League opponents from its bundled ranking metadata.");
    } finally { await fileSession.close(); }
  } finally {
    await browser?.close();
    server.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
