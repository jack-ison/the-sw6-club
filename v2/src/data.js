import { APP_CONFIG } from "./config.js";
import { normalizeMatchKey } from "./scoring.js";

const STORAGE_KEYS = {
  draft: "sw6:v2:draft",
  mockSession: "sw6:v2:mock-session"
};

const mockFixtures = [
  {
    id: 1,
    opponent: "Everton",
    competition: "Premier League",
    kickoffUtc: "2026-03-21T17:30:00.000Z",
    status: "scheduled",
    lastUpdatedAt: "2026-03-15T12:00:00.000Z"
  }
];

const mockLeaderboard = [
  { rank: 1, displayName: "Pav", points: 17, countryFlag: "🇬🇧", hasPredicted: true },
  { rank: 2, displayName: "Alf", points: 13, countryFlag: "🇬🇧", hasPredicted: true },
  { rank: 3, displayName: "The Shed Diaries", points: 11, countryFlag: "🇬🇧", hasPredicted: true }
];

const mockPastGames = [
  {
    fixture: { opponent: "PSG", competition: "Champions League", kickoffUtc: "2026-03-18T20:00:00.000Z" },
    prediction: { opponentGoals: 1, chelseaScorers: ["Cole Palmer"], firstChelseaScorer: "Cole Palmer" },
    result: { opponentGoals: 1, chelseaGoals: 1, chelseaScorers: ["Cole Palmer"], firstChelseaScorer: "Cole Palmer" },
    points: 11
  }
];

export async function getAuthUser() {
  const raw = localStorage.getItem(STORAGE_KEYS.mockSession);
  return raw ? JSON.parse(raw) : null;
}

export async function signInMock(email) {
  const user = { id: crypto.randomUUID(), email };
  localStorage.setItem(STORAGE_KEYS.mockSession, JSON.stringify(user));
  return user;
}

export async function signOut() {
  localStorage.removeItem(STORAGE_KEYS.mockSession);
}

export async function fetchNextFixture() {
  return mockFixtures[0];
}

export async function fetchSavedPrediction(userId, fixture) {
  if (!userId || !fixture) return null;
  const key = predictionKey(userId, fixture);
  const raw = localStorage.getItem(key);
  return raw ? JSON.parse(raw) : null;
}

export async function savePrediction(userId, fixture, prediction) {
  if (!userId) throw new Error("Sign in before saving a prediction.");
  if (!fixture) throw new Error("No active fixture is available.");

  const saved = {
    ...prediction,
    fixtureId: fixture.id,
    matchKey: normalizeMatchKey(fixture),
    submittedAt: new Date().toISOString()
  };

  localStorage.setItem(predictionKey(userId, fixture), JSON.stringify(saved));
  return saved;
}

export function loadDraft(fixture) {
  if (!fixture) return null;
  const raw = localStorage.getItem(`${STORAGE_KEYS.draft}:${normalizeMatchKey(fixture)}`);
  return raw ? JSON.parse(raw) : null;
}

export function saveDraft(fixture, draft) {
  if (!fixture) return;
  localStorage.setItem(`${STORAGE_KEYS.draft}:${normalizeMatchKey(fixture)}`, JSON.stringify(draft));
}

export async function fetchGlobalLeaderboard() {
  return mockLeaderboard;
}

export async function fetchPastGames() {
  return mockPastGames;
}

export async function fetchAdminResults() {
  return mockPastGames.map((game, index) => ({ id: index + 1, ...game }));
}

export function getLockTime(fixture) {
  return new Date(new Date(fixture.kickoffUtc).getTime() - APP_CONFIG.predictionLockMinutes * 60 * 1000);
}

function predictionKey(userId, fixture) {
  return `sw6:v2:prediction:${userId}:${normalizeMatchKey(fixture)}`;
}
