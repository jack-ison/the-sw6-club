import { ADMIN_EMAILS, CHELSEA_SCORERS } from "./config.js";
import { state, createEmptyPrediction, hydrateRoute, setRoute } from "./state.js";
import { fetchAdminResults, fetchGlobalLeaderboard, fetchNextFixture, fetchPastGames, fetchSavedPrediction, getAuthUser, getLockTime, loadDraft, saveDraft, savePrediction, signInMock, signOut, subscribeToAuthChanges } from "./data.js";
import { scorePrediction } from "./scoring.js";

const app = document.querySelector("#app");
let countdownTimer = null;
let noticeTimer = null;

hydrateRoute();
boot();

async function boot() {
  await refreshSession();
  await loadCoreData();
  render();
  bindGlobalEvents();
  subscribeToAuthChanges(async () => {
    await refreshSession();
    await loadCoreData();
    render();
  });
}

async function refreshSession() {
  state.user = await getAuthUser();
  state.isAdmin = Boolean(state.user?.email && ADMIN_EMAILS.has(state.user.email.toLowerCase()));
}

async function loadCoreData() {
  state.nextFixture = await fetchNextFixture();
  const saved = await fetchSavedPrediction(state.user?.id, state.nextFixture);
  const draft = saved || loadDraft(state.nextFixture) || createEmptyPrediction();
  state.savedPrediction = saved;
  state.predictionDraft = { ...draft, fixtureId: state.nextFixture?.id || null };
  state.leaderboard = await fetchGlobalLeaderboard();
  state.pastGames = await fetchPastGames(state.user?.id);
  state.adminResults = state.isAdmin ? await fetchAdminResults() : [];
}

function render() {
  const isSignedIn = Boolean(state.user);
  app.innerHTML = `
    <header class="hero">
      <div>
        <p class="eyebrow">Unofficial Chelsea predictor</p>
        <h1>The SW6 Club <span>V2</span></h1>
        <p class="hero-copy">A cleaner, faster rebuild focused on one thing: predict the next Chelsea match and trust the table after full time.</p>
      </div>
      <div class="hero-card">
        <p class="eyebrow">Next deadline</p>
        <strong id="deadline-countdown">${formatDeadline()}</strong>
        <span>${state.nextFixture ? `Chelsea vs ${escapeHtml(state.nextFixture.opponent)}` : "Fixture unavailable"}</span>
      </div>
    </header>

    <nav class="topbar" aria-label="Main navigation">
      <div class="nav-pills">
        ${navButton("predict", "Predict")}
        ${isSignedIn ? navButton("leaderboard", "Leaderboard") : ""}
        ${isSignedIn ? navButton("past-games", "Past Games") : ""}
        ${isSignedIn ? navButton("account", "Account") : ""}
      </div>
      <div class="auth-actions">
        ${isSignedIn ? `<button class="soft-btn" data-action="sign-out">Sign out</button>` : `<button class="soft-btn" data-action="mock-sign-in">Sign in</button>`}
      </div>
    </nav>

    ${state.ui.notice ? `<div class="notice success">${escapeHtml(state.ui.notice)}</div>` : ""}
    ${state.ui.error ? `<div class="notice error">${escapeHtml(state.ui.error)}</div>` : ""}

    ${renderCurrentView()}
  `;

  startCountdown();
}

function renderCurrentView() {
  if (state.route === "leaderboard") return renderLeaderboardView();
  if (state.route === "past-games") return renderPastGamesView();
  if (state.route === "account") return renderAccountView();
  return renderPredictView();
}

function renderPredictView() {
  const fixture = state.nextFixture;
  if (!fixture) {
    return `<main class="panel"><h2>Next Chelsea Match Prediction</h2><p>We couldn't load the next fixture. Try refreshing in a moment.</p></main>`;
  }

  const chelseaGoals = state.predictionDraft.chelseaScorers.length;
  const savedLabel = state.savedPrediction ? "Prediction saved" : "Draft prediction";

  return `
    <main class="panel predict-layout">
      <section class="fixture-strip">
        <div>
          <p class="eyebrow">Next Chelsea Match Prediction</p>
          <h2>Chelsea vs ${escapeHtml(fixture.opponent)}</h2>
          <p>${formatDateTime(fixture.kickoffUtc)} · ${escapeHtml(fixture.competition)}</p>
        </div>
        <div class="lock-chip">Locks ${formatDateTime(getLockTime(fixture).toISOString())}</div>
      </section>

      ${!state.user ? renderSignedOutPrompt() : ""}

      <section class="prediction-card" aria-label="Prediction form">
        <div class="score-row">
          ${scoreBox(fixture.opponent, state.predictionDraft.opponentGoals, "opponent")}
          <span class="score-divider">:</span>
          ${scoreBox("Chelsea", chelseaGoals, "chelsea", true)}
        </div>

        <div class="scorer-section">
          <div class="section-head">
            <div>
              <h3>Chelsea goalscorers</h3>
              <p>${savedLabel}. Pick one chip per Chelsea goal. Tap a selected scorer again to remove them.</p>
            </div>
            <button class="text-btn" data-action="clear-scorers">Clear</button>
          </div>
          ${renderScorerGroups()}
        </div>

        <label class="field-label">
          First Chelsea goalscorer
          <select data-action="first-scorer">
            <option value="">${chelseaGoals ? "Select first scorer" : "No scorer if Chelsea score 0"}</option>
            ${uniqueScorers().map((name) => `<option value="${escapeAttr(name)}" ${state.predictionDraft.firstChelseaScorer === name ? "selected" : ""}>${escapeHtml(name)}</option>`).join("")}
          </select>
        </label>

        <button class="primary-btn" data-action="save-prediction">${state.user ? (state.savedPrediction ? "Update prediction" : "Submit prediction") : "Sign in to submit"}</button>
      </section>

      ${state.isAdmin ? renderAdminPanel() : ""}
    </main>
  `;
}

function renderSignedOutPrompt() {
  return `
    <section class="signed-out-card">
      <h3>Sign in to start playing.</h3>
      <p>You can try the predictor here, but you’ll need an account to submit before the lock.</p>
      <div class="button-row">
        <button class="primary-btn compact" data-action="mock-sign-in">Sign in</button>
      </div>
    </section>
  `;
}

function scoreBox(label, value, side, readonly = false) {
  return `
    <div class="score-box">
      <span>${escapeHtml(label)}</span>
      <div class="score-controls">
        ${readonly ? "" : `<button aria-label="Decrease ${escapeAttr(label)} goals" data-action="score-minus" data-side="${side}">−</button>`}
        <strong>${value}</strong>
        ${readonly ? "" : `<button aria-label="Increase ${escapeAttr(label)} goals" data-action="score-plus" data-side="${side}">+</button>`}
      </div>
    </div>
  `;
}

function renderScorerGroups() {
  return Object.entries(CHELSEA_SCORERS)
    .map(([position, players]) => `
      <div class="scorer-group">
        <h4>${escapeHtml(position)}</h4>
        <div class="scorer-grid">
          ${players.map((player) => scorerChip(player)).join("")}
        </div>
      </div>
    `)
    .join("");
}

function scorerChip(player) {
  const count = state.predictionDraft.chelseaScorers.filter((name) => name === player).length;
  return `<button class="scorer-chip ${count ? "selected" : ""}" data-action="toggle-scorer" data-player="${escapeAttr(player)}">${escapeHtml(player)}${count > 1 ? ` x${count}` : ""}</button>`;
}

function renderLeaderboardView() {
  return `
    <main class="panel">
      <p class="eyebrow">Global League</p>
      <h2>Leaderboard</h2>
      <p class="muted">One table. One score per real match. No duplicate fixture chaos.</p>
      <ol class="leaderboard-list">
        ${state.leaderboard.map((row) => `
          <li>
            <span class="rank">${row.rank}</span>
            <span>${row.countryFlag || ""} ${escapeHtml(row.displayName)} ${row.hasPredicted ? "✓" : ""}</span>
            <strong>${row.points} pts</strong>
          </li>`).join("")}
      </ol>
    </main>
  `;
}

function renderPastGamesView() {
  return `
    <main class="panel">
      <p class="eyebrow">Your history</p>
      <h2>Past Games</h2>
      <div class="game-list">
        ${state.pastGames.map((game) => {
          const scored = scorePrediction(game);
          return `<article class="game-card">
            <h3>Chelsea vs ${escapeHtml(game.fixture.opponent)}</h3>
            <p>${escapeHtml(game.fixture.competition)} · ${formatDateTime(game.fixture.kickoffUtc)}</p>
            <strong>${scored.total} pts</strong>
            <ul>${scored.parts.map((part) => `<li>${escapeHtml(part.label)}: ${part.points}</li>`).join("")}</ul>
          </article>`;
        }).join("")}
      </div>
    </main>
  `;
}

function renderAccountView() {
  return `
    <main class="panel">
      <p class="eyebrow">Account</p>
      <h2>${state.user ? escapeHtml(state.user.email) : "Signed out"}</h2>
      <p class="muted">V2 will keep profile edits simple: username, country, avatar.</p>
    </main>
  `;
}

function renderAdminPanel() {
  return `
    <section class="admin-panel">
      <p class="eyebrow">Admin only</p>
      <h2>Result Control Room</h2>
      <p>Edit saved results here. In the real V2 this writes one canonical result per real match.</p>
      <div class="game-list">
        ${state.adminResults.map((result) => `<article class="game-card"><h3>Chelsea vs ${escapeHtml(result.fixture.opponent)}</h3><p>${escapeHtml(result.fixture.competition)}</p><button class="soft-btn">Edit result</button></article>`).join("")}
      </div>
    </section>
  `;
}

function navButton(route, label) {
  return `<button class="nav-btn ${state.route === route ? "active" : ""}" data-route="${route}">${label}</button>`;
}

function bindGlobalEvents() {
  window.addEventListener("hashchange", () => {
    hydrateRoute();
    render();
  });

  app.addEventListener("click", async (event) => {
    const routeButton = event.target.closest("[data-route]");
    if (routeButton) {
      setRoute(routeButton.dataset.route);
      render();
      return;
    }

    const actionButton = event.target.closest("[data-action]");
    if (!actionButton) return;

    const { action } = actionButton.dataset;
    if (action === "mock-sign-in") return handleMockSignIn();
    if (action === "sign-out") return handleSignOut();
    if (action === "score-plus") return updateOpponentGoals(1);
    if (action === "score-minus") return updateOpponentGoals(-1);
    if (action === "toggle-scorer") return toggleScorer(actionButton.dataset.player);
    if (action === "clear-scorers") return clearScorers();
    if (action === "save-prediction") return handleSavePrediction();
  });

  app.addEventListener("change", (event) => {
    if (event.target?.dataset?.action === "first-scorer") {
      state.predictionDraft.firstChelseaScorer = event.target.value;
      persistDraftAndRender();
    }
  });
}

async function handleMockSignIn() {
  saveDraft(state.nextFixture, state.predictionDraft);
  await signInMock();
}

async function handleSignOut() {
  await signOut();
  state.user = null;
  state.isAdmin = false;
  state.route = "predict";
  state.ui.notice = "Signed out.";
  await loadCoreData();
  renderWithNoticeTimeout();
}

function updateOpponentGoals(delta) {
  state.predictionDraft.opponentGoals = Math.max(0, Number(state.predictionDraft.opponentGoals || 0) + delta);
  persistDraftAndRender();
}

function toggleScorer(player) {
  const scorers = state.predictionDraft.chelseaScorers;
  const index = scorers.indexOf(player);
  if (index >= 0) scorers.splice(index, 1);
  else scorers.push(player);

  if (!scorers.includes(state.predictionDraft.firstChelseaScorer)) {
    state.predictionDraft.firstChelseaScorer = scorers[0] || "";
  }

  persistDraftAndRender();
}

function clearScorers() {
  state.predictionDraft.chelseaScorers = [];
  state.predictionDraft.firstChelseaScorer = "";
  persistDraftAndRender();
}

async function handleSavePrediction() {
  if (!state.user) {
    saveDraft(state.nextFixture, state.predictionDraft);
    state.ui.notice = "Draft saved on this device. Sign in before the deadline to submit it.";
    renderWithNoticeTimeout();
    return;
  }

  try {
    const saved = await savePrediction(state.user.id, state.nextFixture, state.predictionDraft);
    state.savedPrediction = saved;
    state.predictionDraft = { ...saved };
    state.ui.notice = "Prediction saved.";
    renderWithNoticeTimeout();
  } catch (error) {
    state.ui.error = error.message;
    renderWithNoticeTimeout();
  }
}

function persistDraftAndRender() {
  saveDraft(state.nextFixture, state.predictionDraft);
  render();
}

function renderWithNoticeTimeout() {
  render();
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => {
    state.ui.notice = "";
    state.ui.error = "";
    render();
  }, 2500);
}

function startCountdown() {
  clearInterval(countdownTimer);
  countdownTimer = setInterval(() => {
    const el = document.querySelector("#deadline-countdown");
    if (el) el.textContent = formatDeadline();
  }, 1000);
}

function formatDeadline() {
  if (!state.nextFixture) return "Fixture loading";
  const ms = getLockTime(state.nextFixture).getTime() - Date.now();
  if (ms <= 0) return "Locked";
  const totalMinutes = Math.floor(ms / 60000);
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  return `${days}d ${hours}h ${minutes}m remaining`;
}

function uniqueScorers() {
  return [...new Set(state.predictionDraft.chelseaScorers)];
}

function formatDateTime(value) {
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/London" }).format(new Date(value));
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>'"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[char]));
}

function escapeAttr(value) {
  return escapeHtml(value).replace(/`/g, "&#96;");
}
