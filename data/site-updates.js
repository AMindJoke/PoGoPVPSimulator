(function (root, factory) {
  const updates = factory();
  if (typeof module === "object" && module.exports) module.exports = updates;
  if (root) root.BATTLE_SITE_UPDATES = updates;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  // Newest releases first. Keep older entries; Home shows only the latest three.
  return [
    {
      id: "20261202-custom-cup-movesets",
      date: "2026-12-02",
      category: "Custom Cup",
      title: "Build and share a more precise cup meta",
      changes: [
        "Paste a list of opponents, review the matches and undo your last change. Save or duplicate cups to reuse them later.",
        "Share your rules and meta by link. You can now test different movesets for the same opponent in one cup."
      ]
    },
    {
      id: "20261202-custom-cup-team-building",
      date: "2026-12-02",
      category: "Team Builder",
      title: "Build your team for a Custom Cup",
      changes: [
        "Pick your cup's opponents, then use Find next member to fill an open slot with a Pokémon that meets the rules.",
        "Compare two versions of your team against the same field, or adjust shields and starting energy when testing against a specific team."
      ]
    },
    {
      id: "20261202-custom-cup-team-comparison",
      date: "2026-12-02",
      category: "Team Builder",
      title: "Choose your three for a Custom Cup",
      changes: [
        "In a 1500 CP cup, open Against a Team and enter the Pokémon your opponent is bringing.",
        "See who to lead with, who to switch to and who to save for last. Use trio sets your three battle picks."
      ]
    },
    {
      id: "20261202-custom-cup-replacements",
      date: "2026-12-02",
      category: "Team Builder",
      title: "Find a replacement for your cup team",
      changes: [
        "After running your cup matchups, pick a team member to swap. Team Builder tests eligible candidates against your selected opponents.",
        "Each suggestion shows which opponents gain a winning answer and where the swap would cost you your only answer."
      ]
    },
    {
      id: "20261202-custom-cup-coverage",
      date: "2026-12-02",
      category: "Team Builder",
      title: "Find the gaps in your cup team",
      changes: [
        "Start with the current Great League meta filtered by your cup rules, then add or remove any opponents you want.",
        "Above the matchup matrix, filter to opponents with zero or one winning answer and see who on your team wins the most matchups."
      ]
    },
    {
      id: "20261202-custom-cup-meta",
      date: "2026-12-02",
      category: "Team Builder",
      title: "Test your team against a custom cup meta",
      changes: [
        "Pick the Pokémon you expect to face, or add all eligible search results at once.",
        "Run the matchup matrix in Team Builder to see how each eligible member handles the opponents you selected."
      ]
    },
    {
      id: "20261202-custom-cup-builder",
      date: "2026-12-02",
      category: "Team Builder",
      title: "Build a team for your own cup",
      changes: [
        "Set a CP cap, choose allowed types and add bans or exceptions. Cup Builder shows which Pokémon can enter and why. Your latest valid draft is saved in this browser.",
        "Apply the cup in Team Builder to check your lineup and filter the Pokémon picker."
      ]
    },
    {
      id: "20261202-daydream-destinations",
      date: "2026-12-02",
      category: "Battle & Meta",
      title: "Daydream Destinations is live",
      changes: [
        "Battle now uses the new season's move stats and move pools. Try Abomasnow with Chilling Water or Clefable with Mystical Fire.",
        "Great League rankings, role rankings and key matchups have been recalculated with the new balance."
      ]
    },
    {
      id: "20261115-wild-area-moves",
      date: "2026-11-15",
      category: "Battle & Meta",
      title: "Magnet Bomb is available for Magnezone",
      changes: [
        "Pick Magnet Bomb on regular or Shadow Magnezone. Carkol now has Tackle and Toxtricity has Swift.",
        "Try Mega Clefable with Moonblast+ ahead of its November 28 debut. Kingambit's Kowtow Cleave is still a preview."
      ]
    },
    {
      id: "20261104-pokemon-and-moves",
      date: "2026-11-04",
      category: "Battle & Meta",
      title: "More Pokemon and new Mega attacks",
      changes: [
        "Minior now starts in Meteor Form and reveals its Core below half HP. More recently released Pokemon and Shadow forms are available in Battle and the rankings.",
        "Mega Chandelure has Ominous Wind+ and Mega Sableye has Night Shade+. You can also try the upcoming Kowtow Cleave on Kingambit and Magnet Bomb on Magnezone."
      ]
    },
    {
      id: "20261023-dragon-fairy-damage",
      date: "2026-10-23",
      category: "Battle & Meta",
      title: "Corrected Dragon damage against Fairy Pokemon",
      changes: [
        "Dragon attacks were dealing too much damage to Fairy Pokemon. For example, Rank 1 Altaria now deals 1 damage per Dragon Breath to Rank 1 Azumarill, instead of 2.",
        "The type chart has been checked, and Great League rankings and key matchups have been recalculated."
      ]
    },
    {
      id: "20261020-houndoom-variants",
      date: "2026-10-20",
      category: "Battle & Meta",
      title: "Two Houndoom movesets in the rankings",
      changes: [
        "Houndoom now starts with Trailblaze. You can also find its Flamethrower set in the rankings, for both regular and Shadow Houndoom.",
        "Great League rankings and key wins/losses have been recalculated with the latest battle changes."
      ]
    },
    {
      id: "20261020-shield-cycle",
      date: "2026-10-20",
      category: "Battle",
      title: "Better timing against Always shields",
      changes: [
        "Battle now checks whether throwing a lethal Charged Move sooner is better than building more energy against Always shields.",
        "This fixes a Quagsire Shadow alternative that lost to Houndoom Shadow by delaying Aqua Tail too long."
      ]
    },
    {
      id: "20261019-battle-rankings",
      date: "2026-10-19",
      category: "Battle & Meta",
      title: "Battle decisions and rankings updated",
      changes: [
        "Battle checks more Charged Move options before choosing when to throw or use a shield.",
        "The Great League rankings and key wins/losses have been recalculated with these changes."
      ]
    },
    {
      id: "20261014-smart-shields",
      date: "2026-10-14",
      category: "Battle",
      title: "Fewer wasted Charged Moves",
      changes: [
        "With Smart Shield, Pok\u00e9mon are less likely to keep using a weak move just to draw a shield.",
        "For example, Florges can go for Moonblast against Kingdra instead of repeatedly using Chilling Water."
      ]
    },
    {
      id: "20261014-mega-pokemon",
      date: "2026-10-14",
      category: "Mega Pok\u00e9mon",
      title: "Mega Pok\u00e9mon are now in Battle",
      changes: [
        "Choose Mega Pok\u00e9mon alongside regular Pok\u00e9mon in Great, Ultra or Master League.",
        "Mega Level uses the in-game icons, and all three Charged Moves are shown together on the energy bar."
      ]
    }
  ];
});
