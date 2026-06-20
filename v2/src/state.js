export const state = {
  route: "predict",
  user: null,
  profile: null,
  isAdmin: false,
  nextFixture: null,
  predictionDraft: createEmptyPrediction(),
  savedPrediction: null,
  leaderboard: [],
  pastGames: [],
  adminResults: [],
  ui: {
    busy: false,
    notice: "",
    error: ""
  }
};

export function createEmptyPrediction() {
  return {
    fixtureId: null,
    opponentGoals: 0,
    chelseaScorers: [],
    firstChelseaScorer: "",
    submittedAt: null
  };
}

export function setRoute(route) {
  state.route = route;
  window.history.replaceState(null, "", `#${route}`);
}

export function hydrateRoute() {
  const hash = window.location.hash.replace("#", "").trim().toLowerCase();
  if (["predict", "leaderboard", "past-games", "account"].includes(hash)) {
    state.route = hash;
  }
}
