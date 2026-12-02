const assert = require("node:assert/strict");
const Analysis = require("../src/team-builder/team-builder-analysis.js");
assert.ok(Analysis.MAX_CACHE_ENTRIES >= 4000, "The cache must retain a practical replacement-candidate field without immediate churn.");

const member = (pokemonId, fastMoveId = "FAST") => ({
  pokemonId,
  fastMoveId,
  chargedMoveIds: ["CHARGE_1", "CHARGE_2"],
  build: { profile: "custom", ivAtk: 1, ivDef: 15, ivHp: 14, level: 24, cp: 1498 }
});

const input = {
  seasonIdentity: "live-a:gm-a",
  engineVersion: "engine-test",
  providerId: "great-league-current",
  shields: "1-1",
  team: [member("azumarill"), member("dunsparce"), null, null, null, null],
  opponentIds: ["clodsire", "gastrodon", "clodsire"],
  opponentSignatures: { clodsire: "clodsire-build-v1", gastrodon: "gastrodon-build-v1" }
};
const plan = Analysis.createPlan(input);
assert.equal(plan.length, 4, "The plan must contain one deterministic job per populated Team × unique Meta pair.");
assert.equal(new Set(plan.map(job => job.key)).size, 4);
assert.equal(Analysis.createPlan({ ...input, shields: "2-2" })[0].key === plan[0].key, false, "Shield state must invalidate the cache signature.");
assert.equal(Analysis.createPlan({ ...input, team: [member("azumarill", "OTHER_FAST")] })[0].key === plan[0].key, false, "Moveset changes must invalidate the cache signature.");
assert.equal(Analysis.createPlan({ ...input, opponentSignatures: { ...input.opponentSignatures, clodsire: "clodsire-build-v2" } })[0].key === plan[0].key, false, "Meta opponent build changes must invalidate the cache signature.");
assert.equal(Analysis.createPlan({ ...input, seasonIdentity: "preview-b:gm-b" })[0].key === plan[0].key, false, "Season data identity must invalidate every Team Builder matchup cache key.");

const storageData = new Map();
const storage = { getItem: key => storageData.get(key) || null, setItem: (key, value) => storageData.set(key, value) };
const cache = Analysis.createCache(storage);
assert.deepEqual(Analysis.planProgress(plan, cache), { total: 4, cached: 0, pending: 4 });
const normalized = Analysis.normalizeResult(plan[0], {
  score: 731,
  details: { winnerEdge: 171, aHp: 0.625, bHp: 0 },
  provenance: { currentEngineVersion: "engine-test" }
});
assert.deepEqual({ winner: normalized.winner, score: normalized.score, teamHpRatio: normalized.teamHpRatio, metaHpRatio: normalized.metaHpRatio }, { winner: "team", score: 731, teamHpRatio: 0.625, metaHpRatio: 0 });
assert.equal(Analysis.normalizeResult(plan[0], { score: 0 }).score, 0, "A decisive zero rating must not be normalized to neutral.");
cache.set(plan[0].key, normalized);
cache.persist();
const restored = Analysis.createCache(storage);
assert.deepEqual(restored.get(plan[0].key), normalized, "Compact matchup results must survive local cache restoration.");
assert.deepEqual(Analysis.planProgress(plan, restored), { total: 4, cached: 1, pending: 3 });
assert.equal(restored.delete(plan[0].key),true);
assert.equal(restored.has(plan[0].key),false,'A requested recheck must be able to evict just its matchup.');
restored.persist();
assert.equal(Analysis.createCache(storage).has(plan[0].key),false,'Removed entries must not return after reload.');
restored.set(plan[0].key,normalized);
assert.equal(Analysis.resultTone({ score: 501 }), "favorable");
assert.equal(Analysis.resultTone({ score: 500 }), "neutral", "Only a true 500 tie may use the neutral presentation.");
assert.equal(Analysis.resultTone({ score: 499 }), "unfavorable");
assert.equal(Analysis.resultTone({ score: 0 }), "unfavorable", "A zero rating must not fall back to the neutral default.");
assert.equal(Analysis.resultLabel({ score: 731 }), "Win", "Result labels must make matrix meaning accessible without color.");
assert.equal(Analysis.resultLabel({ score: 500 }), "Neutral");
assert.deepEqual(Analysis.resultPresentation({ score: 501 }), { tone: "favorable", tier: "slight" });
assert.deepEqual(Analysis.resultPresentation({ score: 650 }), { tone: "favorable", tier: "slight" });
assert.deepEqual(Analysis.resultPresentation({ score: 651 }), { tone: "favorable", tier: "clear" });
assert.deepEqual(Analysis.resultPresentation({ score: 750 }), { tone: "favorable", tier: "clear" });
assert.deepEqual(Analysis.resultPresentation({ score: 751 }), { tone: "favorable", tier: "dominant" });
assert.deepEqual(Analysis.resultPresentation({ score: 500 }), { tone: "neutral", tier: "neutral" });
assert.deepEqual(Analysis.resultPresentation({ score: 499 }), { tone: "unfavorable", tier: "slight" });
assert.deepEqual(Analysis.resultPresentation({ score: 350 }), { tone: "unfavorable", tier: "slight" });
assert.deepEqual(Analysis.resultPresentation({ score: 349 }), { tone: "unfavorable", tier: "clear" });
assert.deepEqual(Analysis.resultPresentation({ score: 251 }), { tone: "unfavorable", tier: "clear" });
assert.deepEqual(Analysis.resultPresentation({ score: 250 }), { tone: "unfavorable", tier: "dominant" });
const grouped = Analysis.groupResults(plan, restored);
assert.equal(grouped.length, 2, "Coverage results must group by unique meta opponent.");
assert.equal(grouped[0].cells.length, 6, "Every opponent row must preserve all six team slots.");
assert.deepEqual(grouped[0].activeSlots, [0, 1], "Coverage groups must identify populated slots so incomplete teams can be summarized safely.");
assert.deepEqual(grouped[0].cells[0], normalized);

const scoreGroup = (opponentId, scores) => ({ opponentId, cells: scores.map(score => score == null ? null : ({ score })) });
const critical = Analysis.summarizeOpponent(scoreGroup("critical", [200, 200, 200, 200, 200, 200]));
assert.deepEqual(
  { answers: critical.answerCount, close: critical.closeCount, losses: critical.hardLossCount, average: critical.averageScore, severity: critical.severity, label: critical.severityLabel },
  { answers: 0, close: 0, losses: 6, average: 200, severity: 86, label: "Critical" },
  "Threat severity must combine missing answers with the magnitude of simulated losses."
);
assert.equal(Analysis.summarizeOpponent(scoreGroup("pending", [700, null, 500, 500, 500, 500])), null, "Partial rows must not produce misleading insights.");
const coverageInsights = Analysis.analyzeCoverage([
  scoreGroup("balanced", [700, 650, 550, 500, 350, 300]),
  scoreGroup("covered", [800, 750, 700, 650, 590, 580]),
  scoreGroup("critical", [200, 200, 200, 200, 200, 200]),
  scoreGroup("solo", [499, 500, 300, 400, 501, 500]),
  scoreGroup("pending", [700, null, 500, 500, 500, 500])
]);
assert.equal(coverageInsights.completedOpponents, 4, "Only complete opponent rows may enter threat analysis.");
assert.equal(coverageInsights.noAnswerCount, 1);
assert.equal(coverageInsights.oneAnswerCount, 1);
assert.equal(coverageInsights.leadingWins, 2);
assert.deepEqual(coverageInsights.leadingSlots, [0, 1, 2, 4], "Keep all tied leaders in roster order.");
assert.deepEqual(Analysis.analyzeCoverage([scoreGroup("draw", [500, 500, 500, 500, 500, 500])]).leadingSlots, []);
assert.equal(coverageInsights.threats[0].opponentId, "critical", "The most severe simulated weakness must rank first.");
assert.equal(coverageInsights.bestCovered[0].opponentId, "covered", "The opponent with the most winning answers must rank first in best covered.");
assert.deepEqual(coverageInsights.bestCovered[0].answerSlots, [0, 1, 2, 3, 4, 5]);
const slightWinSummary = Analysis.summarizeOpponent(scoreGroup("slight-wins", [501, 520, 599, 500, 499, 300]));
assert.deepEqual(slightWinSummary.answerSlots, [0, 1, 2], "Every slight win above neutral must count as an answer.");
assert.equal(slightWinSummary.answerCount, 3, "Several slight wins must contribute individually to the answer count.");
const rankedThreatGroups = Analysis.rankThreatGroups([
  scoreGroup("comfortable", [800, 760, 720, 690, 650, 610]),
  scoreGroup("pending", [700, null, 500, 500, 500, 500]),
  scoreGroup("dangerous", [240, 280, 320, 350, 390, 420]),
  scoreGroup("mixed", [720, 580, 520, 470, 410, 330])
]);
assert.deepEqual(rankedThreatGroups.map(group => group.opponentId), ["dangerous", "mixed", "comfortable", "pending"], "Threat coverage must put the most troublesome complete opponent first and partial rows last.");
assert.equal(rankedThreatGroups[0].threatSummary.answerCount, 0);
const activeScoreGroup = (opponentId, scores, activeSlots) => ({ opponentId, cells: scores.map(score => score == null ? null : ({ score })), activeSlots });
const incompleteFour = Analysis.summarizeOpponent(activeScoreGroup("four", [700, 300, 650, 450, null, null], [0, 1, 2, 3]));
const incompleteFive = Analysis.summarizeOpponent(activeScoreGroup("five", [700, 300, 650, 450, 620, null], [0, 1, 2, 3, 4]));
const completeSix = Analysis.summarizeOpponent(activeScoreGroup("six", [700, 300, 650, 450, 620, 610], [0, 1, 2, 3, 4, 5]));
assert.deepEqual({ answers: incompleteFour.answerCount, size: incompleteFour.teamSize }, { answers: 2, size: 4 }, "Four-member teams must expose answers against the populated denominator.");
assert.deepEqual({ answers: incompleteFive.answerCount, size: incompleteFive.teamSize }, { answers: 3, size: 5 }, "Five-member teams must expose answers against the populated denominator.");
assert.deepEqual({ answers: completeSix.answerCount, size: completeSix.teamSize }, { answers: 4, size: 6 }, "Full teams must preserve six-member answer summaries.");
assert.equal(Analysis.summarizeOpponent(activeScoreGroup("active-pending", [700, null, 650, null, null, null], [0, 1, 2])), null, "A missing result for a populated slot must remain pending rather than becoming an incomplete-team summary.");
const answerFirstGroups = Analysis.rankThreatGroups([
  activeScoreGroup("one-less-severe", [700, 500, 500, 480, 450, null], [0, 1, 2, 3, 4]),
  activeScoreGroup("two-more-severe", [610, 600, 200, 200, 200, null], [0, 1, 2, 3, 4]),
  activeScoreGroup("one-more-severe", [620, 250, 300, 350, 410, null], [0, 1, 2, 3, 4])
]);
assert.deepEqual(answerFirstGroups.map(group => group.opponentId), ["one-more-severe", "one-less-severe", "two-more-severe"], "Threats must sort by answer count first and by severity within the same answer-count group.");

const coreInsights = Analysis.analyzeCores([
  scoreGroup("shared-a", [250, 300, 700, 650, 500, 450]),
  scoreGroup("shared-b", [350, 150, 680, 620, 480, 410]),
  scoreGroup("fragile", [700, 350, 300, 250, 450, 390]),
  scoreGroup("pending", [200, 200, 500, 500, null, 500])
]);
assert.equal(coreInsights.completedOpponents, 3, "Core analysis must ignore incomplete matchup rows.");
assert.deepEqual(coreInsights.weakCores[0].slots, [0, 1], "The pair sharing the most hard losses must rank as the weakest core.");
assert.equal(coreInsights.weakCores[0].sharedLossCount, 2);
assert.deepEqual(coreInsights.weakCores[0].opponents.map(item => item.opponentId), ["shared-b", "shared-a"], "Shared threats must rank by simulated loss severity.");
assert.deepEqual(coreInsights.strongCores[0].slots, [0, 2], "Strong cores must favor complementary meta coverage over a single member's wins.");
assert.equal(coreInsights.strongCores[0].coverageCount, 3);
assert.equal(coreInsights.strongCores[0].sharedWinCount, 0);
assert.deepEqual(coreInsights.strongCores[0].opponents.map(item => item.opponentId), ["shared-a", "shared-b", "fragile"], "Every covered opponent must remain available for the expanded core list.");
assert.equal(coreInsights.fragileAnswers.length, 1, "Only opponents with exactly one favorable answer are structurally fragile.");
assert.deepEqual(
  { opponent: coreInsights.fragileAnswers[0].opponentId, answer: coreInsights.fragileAnswers[0].answerSlot, backup: coreInsights.fragileAnswers[0].backupSlot, backupScore: coreInsights.fragileAnswers[0].backupScore },
  { opponent: "fragile", answer: 0, backup: 4, backupScore: 450 }
);

const replacementBaseline = { threatA: { score: 300 }, threatB: { score: 450 }, threatC: { score: 650 } };
const replacement = Analysis.scoreReplacementCandidate("candidate-a", replacementBaseline, {
  threatA: { score: 700 }, threatB: { score: 620 }, threatC: { score: 350 }
});
assert.deepEqual(
  { baseline: replacement.baselineAverage, candidate: replacement.candidateAverage, delta: replacement.averageDelta, gained: replacement.favorableGained, fixed: replacement.hardLossesFixed, newLosses: replacement.newHardLosses, score: replacement.replacementScore },
  { baseline: 467, candidate: 557, delta: 90, gained: 2, fixed: 1, newLosses: 1, score: 130 },
  "Replacement scoring must transparently reward simulated gains and penalize newly introduced hard losses."
);
assert.equal(Analysis.scoreReplacementCandidate("incomplete", replacementBaseline, { threatA: { score: 700 } }), null, "Incomplete candidate simulations must not enter the ranking.");
const replacementRanking = Analysis.rankReplacementCandidates({
  baselineByOpponent: replacementBaseline,
  candidates: {
    "candidate-a": { threatA: { score: 700 }, threatB: { score: 620 }, threatC: { score: 350 } },
    "candidate-b": { threatA: { score: 650 }, threatB: { score: 650 }, threatC: { score: 700 } },
    incomplete: { threatA: { score: 900 } }
  }
});
assert.deepEqual(replacementRanking.map(item => item.candidateId), ["candidate-b", "candidate-a"], "Candidates must rank by deterministic targeted improvement.");
const cupReplacements = Analysis.rankReplacementCandidates({
  baselineByOpponent: { gap: { score: 290 }, sole: { score: 680 }, covered: { score: 525 } },
  otherAnswersByOpponent: { gap: 0, sole: 0, covered: 1 },
  candidates: {
    risky: { gap: { score: 950 }, sole: { score: 500 }, covered: { score: 800 } },
    safe: { gap: { score: 501 }, sole: { score: 501 }, covered: { score: 450 } },
    partial: { gap: { score: 900 }, sole: { score: 900 } }
  }
});
assert.deepEqual(cupReplacements.map(item => item.candidateId), ["safe", "risky"]);
assert.deepEqual(cupReplacements[0].coverageGained, ["gap"]);
assert.deepEqual(cupReplacements[0].coverageLost, []);
assert.deepEqual(cupReplacements[1].coverageLost, ["sole"]);

const appendBaseline = [
  scoreGroup("zero-answer", [300, 350, 400, 450, 500]),
  scoreGroup("one-answer", [650, 350, 400, 450, 500]),
  scoreGroup("covered", [650, 620, 400, 450, 500])
];
const finalSlotCandidate = Analysis.evaluateCandidateForTeam({
  mode: "append",
  candidateId: "candidate-final",
  baselineGroups: appendBaseline,
  candidateByOpponent: {
    "zero-answer": { score: 620 },
    "one-answer": { score: 680 },
    covered: { score: 300 }
  }
});
assert.deepEqual(
  {
    zero: [finalSlotCandidate.zeroAnswerBefore, finalSlotCandidate.zeroAnswerAfter],
    one: [finalSlotCandidate.oneAnswerBefore, finalSlotCandidate.oneAnswerAfter],
    fixed: finalSlotCandidate.zeroToOne,
    reinforced: finalSlotCandidate.oneToTwo,
    newWeaknesses: finalSlotCandidate.newHardLosses
  },
  { zero: [1, 0], one: [1, 1], fixed: 1, reinforced: 1, newWeaknesses: 0 },
  "Adding a final member must score structural answer transitions without pretending that an extra member introduces losses."
);
assert.equal(Analysis.evaluateCandidateForTeam({ mode: "append", candidateId: "incomplete", baselineGroups: appendBaseline, candidateByOpponent: { covered: { score: 800 } } }), null);
const finalSlotRanking = Analysis.rankTeamCandidates({
  mode: "append",
  baselineGroups: appendBaseline,
  candidates: {
    "only-one-to-two": { "zero-answer": { score: 400 }, "one-answer": { score: 700 }, covered: { score: 800 } },
    "fixes-zero": { "zero-answer": { score: 501 }, "one-answer": { score: 400 }, covered: { score: 300 } }
  }
});
assert.deepEqual(finalSlotRanking.map(item => item.candidateId), ["fixes-zero", "only-one-to-two"], "A deterministic 0-to-1 repair must outrank broader but less structural gains.");
const scoreFirstRanking = Analysis.rankTeamCandidates({
  mode: "append",
  baselineGroups: appendBaseline,
  candidates: {
    "broad-high-score": { "zero-answer": { score: 400 }, "one-answer": { score: 1000 }, covered: { score: 1000 } },
    "structural-low-score": { "zero-answer": { score: 501 }, "one-answer": { score: 400 }, covered: { score: 300 } }
  }
});
assert.deepEqual(scoreFirstRanking.map(item => item.candidateId), ["broad-high-score", "structural-low-score"], "Final-slot candidates must be ordered by improvement points before structural tie-breakers.");
assert.deepEqual(
  Analysis.rankTeamCandidates({ mode: "append", baselineGroups: appendBaseline, candidates: Object.fromEntries(Object.entries({
    "only-one-to-two": { "zero-answer": { score: 400 }, "one-answer": { score: 700 }, covered: { score: 800 } },
    "fixes-zero": { "zero-answer": { score: 501 }, "one-answer": { score: 400 }, covered: { score: 300 } }
  }).reverse()) }).map(item => item.candidateId),
  finalSlotRanking.map(item => item.candidateId),
  "Candidate input order must not change the final ranking."
);

const comparisonA = [
  scoreGroup("gain", [300, 350, 450, 500, 550, 580]),
  scoreGroup("loss", [700, 650, 500, 450, 400, 350])
];
const comparisonB = [
  scoreGroup("gain", [700, 650, 600, 500, 550, 580]),
  scoreGroup("loss", [450, 430, 500, 450, 400, 350]),
  scoreGroup("incomplete", [700, null, 500, 500, 500, 500])
];
const comparison = Analysis.compareTeamCoverage(comparisonA, comparisonB);
assert.equal(comparison.comparableOpponents, 2, "Only opponents complete for both teams may enter comparison.");
assert.equal(comparison.gains[0].opponentId, "gain");
assert.equal(comparison.gains[0].answerDelta, 3);
assert.equal(comparison.losses[0].opponentId, "loss");
assert.deepEqual(
  comparison.deltas,
  { coverageRating: -40, averageRating: 32, favorableMatchups: 1, noAnswerCount: 1 },
  "Team comparison must expose deterministic aggregate deltas."
);
assert.equal(Analysis.summarizeTeamCoverage(comparisonA).favorableMatchups, 4);

const shortCup = { ...scoreGroup("cup-target", [null, 420, null, 650, null, null]), activeSlots: [1, 3] };
assert.equal(Analysis.compareTeamCoverage([shortCup], [shortCup]).teamA.coverageRating, 650);
assert.deepEqual(Analysis.analyzeCores([shortCup], 6, shortCup.activeSlots).strongCores[0].slots, [1, 3]);
assert.equal(Analysis.analyzeCores([shortCup], 6, shortCup.activeSlots).fragileAnswers[0].backupSlot, 1);

console.log("Team Builder analysis planning tests passed.");
