import { APP_CONFIG } from "./config.js";
import { normalizeMatchKey, scorePrediction } from "./scoring.js";

const STORAGE_KEYS = {
  draft: "sw6:v2:draft"
};

const DEFAULT_SUPABASE_URL = "https://kderojinorznwtfkizxx.supabase.co";
const DEFAULT_SUPABASE_ANON_KEY = "sb_publishable_FQAcQUAtj31Ij3s0Zll6VQ_mLcucB69";

const fallbackFixtures = [
  {
    id: "fallback-everton-2026-03-21",
    opponent: "Everton",
    competition: "Premier League",
    kickoffUtc: "2026-03-21T17:30:00.000Z",
    status: "scheduled",
    lastUpdatedAt: "2026-03-15T12:00:00.000Z"
  }
];

let client = null;
let authSubscription = null;

export function getSupabaseClient() {
  if (client) return client;

  const config = window.__SW6_CONFIG__ || {};
  const url = config.supabaseUrl || DEFAULT_SUPABASE_URL;
  const key = config.supabaseAnonKey || DEFAULT_SUPABASE_ANON_KEY;

  if (!window.supabase?.createClient || !url || !key) {
    return null;
  }

  client = window.supabase.createClient(url, key);
  return client;
}

export async function getAuthUser() {
  const supabase = getSupabaseClient();
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getUser();
  if (error) return null;
  return data?.user || null;
}

export function subscribeToAuthChanges(callback) {
  const supabase = getSupabaseClient();
  if (!supabase || authSubscription) return;
  const { data } = supabase.auth.onAuthStateChange(async () => {
    await callback();
  });
  authSubscription = data?.subscription || null;
}

export async function signInMock() {
  window.location.href = `../login.html?redirect=${encodeURIComponent("/v2/#predict")}`;
}

export async function signOut() {
  const supabase = getSupabaseClient();
  if (supabase) {
    await supabase.auth.signOut();
  }
}

export async function fetchNextFixture() {
  const supabase = getSupabaseClient();
  if (!supabase) return fallbackFixtures[0];

  const { data, error } = await supabase
    .from("fixtures")
    .select("id, league_id, kickoff, opponent, competition, created_at, results(fixture_id, saved_at)")
    .gt("kickoff", new Date().toISOString())
    .order("kickoff", { ascending: true })
    .limit(20);

  if (error || !Array.isArray(data)) {
    return fallbackFixtures[0];
  }

  const row = data.find((fixture) => !fixture.results || fixture.results.length === 0) || data[0];
  return row ? mapFixture(row) : fallbackFixtures[0];
}

export async function fetchSavedPrediction(userId, fixture) {
  const supabase = getSupabaseClient();
  if (!supabase || !userId || !fixture || isFallbackFixture(fixture)) return null;

  const { data, error } = await supabase
    .from("predictions")
    .select("fixture_id, user_id, chelsea_goals, opponent_goals, first_scorer, predicted_scorers, submitted_at")
    .eq("user_id", userId)
    .eq("fixture_id", fixture.id)
    .maybeSingle();

  if (error || !data) return null;
  return mapPrediction(data);
}

export async function savePrediction(userId, fixture, prediction) {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("Connection unavailable. Try again in a moment.");
  if (!userId) throw new Error("Sign in before saving a prediction.");
  if (!fixture || isFallbackFixture(fixture)) throw new Error("The live fixture is not ready yet.");

  const chelseaScorers = Array.isArray(prediction.chelseaScorers) ? prediction.chelseaScorers : [];
  const chelseaGoals = chelseaScorers.length;
  const firstScorer = chelseaGoals > 0 ? prediction.firstChelseaScorer || chelseaScorers[0] || "Unknown" : "None";
  const submittedAt = new Date().toISOString();

  const payload = {
    fixture_id: fixture.id,
    user_id: userId,
    chelsea_goals: chelseaGoals,
    opponent_goals: Number(prediction.opponentGoals || 0),
    first_scorer: firstScorer,
    predicted_scorers: compactScorers(chelseaScorers),
    submitted_at: submittedAt
  };

  const { data, error } = await supabase
    .from("predictions")
    .upsert(payload, { onConflict: "fixture_id,user_id" })
    .select("fixture_id, user_id, chelsea_goals, opponent_goals, first_scorer, predicted_scorers, submitted_at")
    .single();

  if (error) throw new Error(error.message);
  return mapPrediction(data || payload);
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
  const supabase = getSupabaseClient();
  if (!supabase) return [];

  const { data, error } = await supabase.rpc("get_overall_leaderboard", { p_limit: 15 });
  if (error || !Array.isArray(data)) return [];

  return data.map((row, index) => ({
    rank: index + 1,
    userId: row.user_id,
    displayName: row.display_name || "Player",
    avatarUrl: row.avatar_url || "",
    countryFlag: countryCodeToFlag(row.country_code || "GB"),
    points: Number(row.points || 0),
    hasPredicted: Number(row.points || 0) > 0
  }));
}

export async function fetchPastGames(userId) {
  const supabase = getSupabaseClient();
  if (!supabase || !userId) return [];

  const { data: fixtures, error: fixturesError } = await supabase
    .from("fixtures")
    .select("id, league_id, kickoff, opponent, competition, created_at, results(chelsea_goals, opponent_goals, first_scorer, chelsea_scorers, saved_at)")
    .order("kickoff", { ascending: false })
    .limit(30);

  if (fixturesError || !Array.isArray(fixtures)) return [];

  const completed = fixtures.filter((fixture) => Array.isArray(fixture.results) && fixture.results.length > 0);
  if (!completed.length) return [];

  const fixtureIds = completed.map((fixture) => fixture.id);
  const { data: predictions } = await supabase
    .from("predictions")
    .select("fixture_id, user_id, chelsea_goals, opponent_goals, first_scorer, predicted_scorers, submitted_at")
    .eq("user_id", userId)
    .in("fixture_id", fixtureIds);

  const predictionByFixtureId = new Map((predictions || []).map((prediction) => [prediction.fixture_id, prediction]));

  return completed.map((fixtureRow) => {
    const fixture = mapFixture(fixtureRow);
    const result = mapResult(fixtureRow.results?.[0]);
    const prediction = mapPrediction(predictionByFixtureId.get(fixtureRow.id));
    const scored = scorePrediction({ prediction, result });
    return { fixture, prediction, result, points: scored.total, parts: scored.parts };
  });
}

export async function fetchAdminResults() {
  const supabase = getSupabaseClient();
  if (!supabase) return [];

  const { data, error } = await supabase.rpc("admin_list_result_fixtures");
  if (error || !Array.isArray(data)) return [];

  return data.map((row) => ({
    id: row.id,
    fixture: mapFixture(row),
    result: row.saved_at
      ? {
          chelseaGoals: Number(row.chelsea_goals || 0),
          opponentGoals: Number(row.opponent_goals || 0),
          firstChelseaScorer: normalizeFirstScorer(row.first_scorer),
          chelseaScorers: expandScorers(row.chelsea_scorers || row.first_scorer || ""),
          savedAt: row.saved_at
        }
      : null
  }));
}

export function getLockTime(fixture) {
  return new Date(new Date(fixture.kickoffUtc).getTime() - APP_CONFIG.predictionLockMinutes * 60 * 1000);
}

function mapFixture(row) {
  return {
    id: row.id,
    leagueId: row.league_id,
    opponent: row.opponent || "Opponent",
    competition: row.competition || "Competition",
    kickoffUtc: row.kickoff || row.kickoffUtc,
    createdAt: row.created_at || null,
    lastUpdatedAt: row.saved_at || row.created_at || null
  };
}

function mapPrediction(row) {
  if (!row) return null;
  return {
    fixtureId: row.fixture_id,
    opponentGoals: Number(row.opponent_goals || 0),
    chelseaScorers: expandScorers(row.predicted_scorers || row.first_scorer || ""),
    firstChelseaScorer: normalizeFirstScorer(row.first_scorer),
    submittedAt: row.submitted_at || null
  };
}

function mapResult(row) {
  if (!row) return null;
  return {
    opponentGoals: Number(row.opponent_goals || 0),
    chelseaGoals: Number(row.chelsea_goals || 0),
    chelseaScorers: expandScorers(row.chelsea_scorers || row.first_scorer || ""),
    firstChelseaScorer: normalizeFirstScorer(row.first_scorer),
    savedAt: row.saved_at || null
  };
}

function compactScorers(scorers) {
  const counts = new Map();
  for (const scorer of scorers) {
    const name = String(scorer || "").trim();
    if (!name) continue;
    counts.set(name, (counts.get(name) || 0) + 1);
  }
  return [...counts.entries()].map(([name, count]) => (count > 1 ? `${name} x${count}` : name)).join(", ");
}

function expandScorers(value) {
  return String(value || "")
    .split(",")
    .flatMap((token) => {
      const trimmed = token.trim();
      if (!trimmed || ["none", "unknown"].includes(trimmed.toLowerCase())) return [];
      const match = trimmed.match(/^(.*?)\s*x(\d+)$/i);
      if (!match) return [trimmed];
      return Array.from({ length: Math.max(Number(match[2] || 1), 1) }, () => match[1].trim());
    });
}

function normalizeFirstScorer(value) {
  const normalized = String(value || "").trim();
  return ["", "none", "unknown"].includes(normalized.toLowerCase()) ? "" : normalized;
}

function countryCodeToFlag(code) {
  const clean = String(code || "GB").trim().toUpperCase();
  if (clean.length !== 2) return "";
  return clean.replace(/./g, (char) => String.fromCodePoint(127397 + char.charCodeAt(0)));
}

function isFallbackFixture(fixture) {
  return String(fixture?.id || "").startsWith("fallback-");
}
