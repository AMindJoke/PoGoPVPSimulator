# Custom Cup Builder

Open **Cup Builder** from the desktop navigation or the mobile **More** menu. The editor uses the active season's roster and the application's existing Pokémon search, sprites and CP formula. The latest valid draft is saved in this browser and restored after a reload.

Open **Saved cups** to name and save the current draft. The header shows the cup you are editing, and the panel shows its save status. Saved cups keep their rules and chosen opponents on this browser, and valid edits to an open saved cup are saved automatically. Use **Duplicate cup** to try changes on a copy or **New cup** to start with default rules.

**Copy cup link** includes the rules, selected meta and season. The recipient can review the rules and selected opponents, choose **Open shared cup** to load it as a draft, or use **Save to library** to keep it while continuing to edit their current draft. Links created on a local preview point to that local address.

## Rules schema

| Field | Type and default |
|---|---|
| `schemaVersion` | `1`. Omit for a new v1 draft. Other versions are rejected. |
| `name`, `description` | Optional text. |
| `cpCap` | Integer CP of at least 10. Defaults to 1500. Use `null` for no cap. |
| `format` | `open-3` (3/3), `show-6-pick-3` (6/3), or `custom`. Defaults to `open-3`. |
| `rosterSize`, `battleSize` | Preset roster and selection sizes, or positive custom sizes with selection no larger than the roster. Custom defaults to 6/3. |
| `allowedTypes`, `excludedTypes` | Lists of lowercase types. Both default to empty. |
| `typingMode` | `any` or `all` selected allowed types. Defaults to `any`. One excluded type is enough to reject an entry. |
| `allowShadow`, `allowLegendary`, `allowMythical` | Booleans. Default to true. |
| `allowMega` | Boolean covering Mega and Primal forms. Defaults to false. |
| `allowDuplicateSpecies` | Boolean. Defaults to false. |
| `allowedPokemon`, `bannedPokemon` | Lists of `{ kind: "form", id: "charizard_mega_x" }` or `{ kind: "species", id: "dex:6" }`. Both default to empty. |

## Eligibility order

The evaluator validates the rules and resolves the Pokémon's form ID and Pokédex number. Explicit bans take precedence. An explicit allowance waives only the allowed-type requirement. Unreleased forms, excluded types, disallowed categories and over-cap Pokémon still fail. The evaluator reports an exclusion when metadata needed by a rule is unavailable.

The Pokédex number groups forms for species exceptions and duplicate checks. Form exceptions apply to a single stable ID. A Shadow, regional or Mega form can have a different typing and eligibility result from the base form. The app reads release status and category tags from the active Game Master and its Mega overlay. Legendary and Mythical classification is shared across forms by Pokédex number.

Moveset aliases and records marked as duplicates are omitted from the picker. Roster validation resolves aliases with a known canonical form.

The preview checks theoretical minimum CP using the Game Master level floor where present. Roster validation checks the CP supplied by the caller for each member. Encounter availability, IV floors and recalculating a build from its level and IVs are outside the scope of Phase 1.

## Integration

`src/cup-builder/cup-rules.js` is available as a CommonJS module and as `PvPeakCupRules` in the browser. `createCupEligibility(rawRules, context)` compiles a rule set once. It exposes `evaluate(pokemon, build?)`, `getEligiblePokemon(list)` and `evaluateTeam(team)`. The adapter accepts `getMetadata(pokemon)`, `resolvePokemon(formId)` and `hasTarget({ kind, id })` callbacks. An evaluator without a metadata adapter expects `released`, `types`, `minimumCp` and the category flags on each Pokémon record.

Team validation takes `{ roster: [{ pokemonId, cp }], battleSelection: [0, 2, 4] }`. Selection indices are zero-based. The result includes roster and selection issues plus per-member eligibility. In Phase 1, formats describe roster and pick sizes for validation through the API.

## Analyze a custom meta in Team Builder

Under **Cup meta**, use **Pokémon** to find eligible opponents and tap **+** to add them. **Add eligible results** adds all eligible matches of the current search and filter, including forms beyond the displayed page. **In meta** opens the saved list so you can review or remove selections. If a rule change excludes a selection, the list shows its reason and the count beside **Use in Team Builder** reflects the opponents you can use. Select **Use in Team Builder**, set the shields and run **Analyze cup meta**. Open a matchup cell to inspect the battle.

In **In meta**, use **Movesets** to add up to two custom sets for an opponent. You can include the default set or turn it off. The coverage matrix and teammate searches evaluate each enabled set separately. The sets are included in saved cups and cup links.

**Paste Pokémon list** accepts names separated by newlines, commas, semicolons or tabs. Review unmatched entries, duplicates, exclusions and ambiguous forms before adding eligible matches. The import merges into the current selection. **Undo** beside the meta count restores the previous selection in the current editor session, including after a bulk add, removal or **Clear meta**.

**Add current Great League meta** adds only opponents from the site's current Great League field whose default builds pass the cup rules. It keeps existing opponents. Above the matrix, the coverage summary lets you filter to opponents with no winning answer or just one. It also shows which roster members won the most matchups. The summary uses completed opponent rows.

After completing the matrix, open **Find replacement** below it and choose a roster member. The search tries a shortlist of up to 80 eligible Great League ranked Pokémon against every opponent in your selected meta. Larger lists reduce the shortlist to keep the search manageable. Results name the opponents newly covered and the ones for which the swap would remove your only winning answer. Applying a suggestion updates the selected slot.

Use **Find next member** or **Find final member** with an incomplete roster. Both searches use the same eligible candidate pool and only the selected cup meta as opponents. After filling your roster, use **Team comparison** to compare two versions of your team against that same field. Team insights also show pairs with shared losses or complementary wins while you build.

Select **Use in Team Builder** to apply a snapshot of the draft to your current team. The cup panel shows each Pokémon's eligibility and CP, explains exclusions, and checks the roster and battle selection sizes. When everyone on the roster is expected to battle, eligible members are selected automatically. For other formats, pick the battlers in the cup panel.

You can also open the editor with **Custom Cup Builder** at the top of Team Builder. With a cup active, the Add and Replace pickers for both teams show Pokémon whose default Great League builds meet the rules. Turn off **Show only cup-eligible Pokémon** to see excluded results and their reasons.

## Plan against a specific team

For a 1500 CP cup with three battle picks, open **Against a Team** in Team Builder. Complete both rosters to the size set by the cup. Add the opposing Pokémon by hand or load a saved team. The comparison checks the rules against both rosters and their actual builds before analysis. The cup's meta list is optional for this mode.

Choose **Analyze** to compare the rosters. The default is one shield each and zero starting energy. You can adjust both for the matchup matrix and farm routes. The suggestions show a lead, switch and closer, and call out opponents with few or no winning answers. Lead, switch and closer are evaluated using the existing role-specific scenarios. **Use trio** updates the cup's battle picks. Matchup details can be opened in Battle.

The applied cup and its battle picks are kept for the current page session. **Edit cup** reopens the draft. Apply it again to use the updated rules, or use **Clear cup** to return to the standard meta. Team Builder supports up to six members and one Pokémon per species. The simulator uses Great League builds on both sides. A lower cup cap excludes builds above that cap. Battle picks check the required lineup size and coverage uses the full eligible roster. Cup rules, opponents and picks are not included in saved teams or shared links.
