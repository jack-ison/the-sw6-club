import { SCORING_RULES } from "./config.js";

export function getResultType(homeGoals, awayGoals) {
  if (homeGoals > awayGoals) return "home";
  if (homeGoals < awayGoals) return "away";
  return "draw";
}

export function countMatchingScorers(predictedScorers, actualScorers) {
  const remaining = [...actualScorers].map(normalizeName);
  let matches = 0;

  for (const scorer of predictedScorers.map(normalizeName)) {
    const index = remaining.indexOf(scorer);
    if (index >= 0) {
      matches += 1;
      remaining.splice(index, 1);
    }
  }

  return matches;
}

export function scorePrediction({ prediction, result }) {
  if (!prediction || !result) {
    return { total: 0, parts: [] };
  }

  const predictedChelseaGoals = prediction.chelseaScorers.length;
  const predictedOpponentGoals = Number(prediction.opponentGoals || 0);
  const actualChelseaGoals = Number(result.chelseaGoals || 0);
  const actualOpponentGoals = Number(result.opponentGoals || 0);
  const parts = [];

  const add = (label, points) => {
    if (points > 0) parts.push({ label, points });
  };

  const predictedResult = getResultType(predictedChelseaGoals, predictedOpponentGoals);
  const actualResult = getResultType(actualChelseaGoals, actualOpponentGoals);

  const exactScore = predictedChelseaGoals === actualChelseaGoals && predictedOpponentGoals === actualOpponentGoals;

  add("Exact score", exactScore ? SCORING_RULES.exactScore : 0);
  add("Correct result", predictedResult === actualResult ? SCORING_RULES.correctResult : 0);

  if (!exactScore) {
    add("Chelsea goals", predictedChelseaGoals === actualChelseaGoals ? SCORING_RULES.correctChelseaGoals : 0);
    add("Opponent goals", predictedOpponentGoals === actualOpponentGoals ? SCORING_RULES.correctOpponentGoals : 0);
  }

  const scorerMatches = countMatchingScorers(prediction.chelseaScorers, result.chelseaScorers || []);
  add("Chelsea goalscorers", scorerMatches * SCORING_RULES.correctChelseaGoalscorer);

  const firstScorerMatch = normalizeName(prediction.firstChelseaScorer) && normalizeName(prediction.firstChelseaScorer) === normalizeName(result.firstChelseaScorer);
  add("First Chelsea scorer", firstScorerMatch ? SCORING_RULES.correctFirstChelseaScorer : 0);

  const perfect = predictedChelseaGoals === actualChelseaGoals && predictedOpponentGoals === actualOpponentGoals && scorerMatches === actualChelseaGoals && (!actualChelseaGoals || firstScorerMatch);
  add("Perfect prediction bonus", perfect ? SCORING_RULES.perfectBonus : 0);

  return {
    total: parts.reduce((sum, part) => sum + part.points, 0),
    parts
  };
}

export function normalizeMatchKey(fixture) {
  return [
    fixture?.kickoffUtc?.slice(0, 10) || "unknown-date",
    normalizeName(fixture?.opponent || "unknown-opponent"),
    normalizeName(fixture?.competition || "unknown-competition")
  ].join("::");
}

function normalizeName(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}
