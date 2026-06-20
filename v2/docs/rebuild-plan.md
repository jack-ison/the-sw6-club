# The SW6 Club V2 Rebuild Plan

## Product Goal

V2 should be boringly reliable on matchday: users can sign up, predict the next Chelsea match, refresh the page, and still see their saved prediction. After the admin enters the result, the Global League leaderboard updates from one clear scoring source of truth.

## V2 Rules

1. One real Chelsea match equals one canonical match key.
2. One saved prediction per user per canonical match.
3. One admin result per canonical match.
4. One Global League leaderboard.
5. Admin controls are never sent to non-admin users in the final implementation.
6. Prediction and scoring flows must work before collectables or forum features return.

## Build Order

### Phase 1: Foundation

- Clean app shell.
- Predict view.
- Global leaderboard view.
- Past games view.
- Account view.
- Admin result panel placeholder.

This is now scaffolded in `/v2` using dependency-free browser modules.

### Phase 2: Real Supabase Wiring

Replace the mock data layer in `/v2/src/data.js` with a small Supabase adapter:

- `getAuthUser()`
- `fetchNextFixture()`
- `fetchSavedPrediction()`
- `savePrediction()`
- `fetchGlobalLeaderboard()`
- `fetchPastGames()`
- `fetchAdminResults()`

Keep every database call behind those functions. Views should never talk directly to Supabase.

### Phase 3: Canonical Database

Create a simplified schema or views for:

- `fixtures`
- `predictions`
- `results`
- `profiles`
- `global_leaderboard`

Use canonical match keys everywhere:

```text
kickoff_date + normalized_opponent + normalized_competition
```

### Phase 4: Admin Result Control

Admin can:

- See every fixture that needs a result.
- Enter Chelsea goals, opponent goals, all Chelsea scorers, first Chelsea scorer.
- Edit/delete previous result entries.
- Recalculate the leaderboard automatically.

### Phase 5: Add Fun Back

Only after prediction/scoring is stable:

- Collectables.
- The Concourse.
- Private leagues.
- Rich match history.

## Non-Negotiable Test Checklist

Before V2 replaces production:

- Signed-out users can preview but cannot submit.
- Signed-in users can save a prediction.
- Prediction is still present after refresh.
- Updating prediction updates the UI immediately.
- Admin can save a result.
- Leaderboard points update correctly.
- Last-game breakdown matches the saved result.
- Non-admin users cannot see admin UI.
- Production build metadata matches the deployed commit.
