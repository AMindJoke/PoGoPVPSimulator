(function (root) {
  "use strict";

  // This descriptor points at the canonical files already loaded by PogoPvp.html.
  // A preview is exposed only after data/seasons/next-season.js supplies a complete,
  // enabled descriptor; no announced value is guessed here.
  const next = root.BATTLE_DECEMBER_2026_BALANCE?.enabled
    ? root.BATTLE_DECEMBER_2026_BALANCE : root.BATTLE_NEXT_SEASON;
  root.BATTLE_SEASON_CATALOG = Object.freeze({
    schemaVersion: 1,
    current: Object.freeze({
      id: "december-2026",
      label: "Daydream Destinations",
      dataVersion: "december-2026-live-1",
      rankingVersion: "great-league-december-2026-live-v52-1",
      moveOverrides: root.BATTLE_DECEMBER_2026_BALANCE?.moveOverrides,
      pokemonMoveOverrides: root.BATTLE_DECEMBER_2026_BALANCE?.pokemonMoveOverrides
    }),
    next: next?.enabled ? Object.freeze({
      ...next,
      generated: next.generated || (next.generatedGlobals
        && root[next.generatedGlobals.rankings] && root[next.generatedGlobals.rankingDetails] ? {
        rankings: root[next.generatedGlobals.rankings],
        rankingDetails: root[next.generatedGlobals.rankingDetails],
        defaultMovesets: root[next.generatedGlobals.defaultMovesets]
      } : null)
    }) : null
  });
})(typeof globalThis !== "undefined" ? globalThis : this);
