"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const http = require("node:http");
const path = require("node:path");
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
    const page = await session.newPage();
    await page.addInitScript(() => {
      localStorage.setItem("pvpeak-team-builder-v1", JSON.stringify({
        league: "great",
        team: [
          { pokemonId: "azumarill", dex: 184, name: "Azumarill", fastMoveId: "BUBBLE", chargedMoveIds: ["ICE_BEAM"], build: { cp: 1499 } },
          { pokemonId: "lanturn", dex: 171, name: "Lanturn", fastMoveId: "SPARK", chargedMoveIds: ["SURF"], build: { cp: 1499 } },
          { pokemonId: "quagsire", dex: 195, name: "Quagsire", fastMoveId: "MUD_SHOT", chargedMoveIds: ["STONE_EDGE"] }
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
    const status = cup.locator("[data-cup-count]");
    assert.match(await status.innerText(), /^[1-9]\d* of \d+ forms eligible$/);
    await cup.getByLabel("Battle format", { exact: true }).selectOption("show-6-pick-3");
    assert.equal(await cup.getByLabel("Roster size", { exact: true }).inputValue(), "6");
    const waterType = cup.getByRole("group", { name: "Allowed types", exact: true }).getByRole("checkbox", { name: "Water", exact: true });
    const fairyType = cup.getByRole("group", { name: "Excluded types", exact: true }).getByRole("checkbox", { name: "Fairy", exact: true });
    await waterType.check();
    const waterChip = waterType.locator("+ .cup-type-chip");
    assert.equal(await waterChip.locator("svg").count(), 1);
    assert.equal(await waterChip.getByText("✓").isVisible(), true);
    const preview = cup.getByRole("list", { name: "Pokémon eligibility" });
    const search = cup.getByLabel("Search preview");
    await search.fill("azumarill");
    await preview.getByText("Azumarill", { exact: true }).waitFor();
    await fairyType.focus();
    await fairyType.press("Space");
    const fairyMark = fairyType.locator("+ .cup-type-chip").getByText("×");
    assert.equal(await fairyType.isChecked(), true);
    assert.equal(await fairyMark.isVisible(), true);
    await cup.getByLabel("Show", { exact: true }).selectOption("excluded");
    await preview.getByText(/Has an excluded type/).first().waitFor();
    await fairyType.uncheck();
    assert.equal(await fairyMark.isVisible(), false);
    await cup.getByLabel("Search Pokémon to allow or ban").fill("azumarill");
    await cup.getByRole("button", { name: "Ban Azumarill", exact: true }).click();
    await cup.getByLabel("Show", { exact: true }).selectOption("excluded");
    await preview.getByText(/Explicitly banned by this cup/).first().waitFor();
    assert.ok(await cup.getByRole("list", { name: "Pokémon search results" }).locator("img").count());
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true);
    await cup.getByLabel("CP cap", { exact: true }).fill("9");
    await cup.getByRole("alert").getByText(/Enter a whole CP cap/).waitFor();
    const apply = cup.getByRole("button", { name: "Use in Team Builder" });
    assert.equal(await apply.isDisabled(), true);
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
    await panel.getByText(/Explicitly banned by this cup/).waitFor();
    assert.equal(await panel.getByRole("button", { name: "Battle pick for Azumarill" }).isDisabled(), true);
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
    assert.equal(await cup.getByRole("group", { name: "Allowed types", exact: true }).getByRole("checkbox", { name: "Water", exact: true }).isChecked(), true);
    await cup.getByRole("button", { name: "Remove ban rule for Azumarill" }).waitFor();
    assert.deepEqual(errors, []);
    console.log(`${width} px: navigation, picker filter, exclusions, battle picks, draft after reload and width passed.`);
  } finally {
    await session.close();
  }
}

async function main() {
  await new Promise((resolve, reject) => server.once("error", reject).listen(0, "127.0.0.1", resolve));
  let browser;
  try {
    browser = await chromium.launch({ channel: "msedge", headless: true });
    const origin = `http://127.0.0.1:${server.address().port}`;
    for (const width of [360, 390, 901, 1440]) await checkWorkspace(browser, origin, width);
  } finally {
    await browser?.close();
    server.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
