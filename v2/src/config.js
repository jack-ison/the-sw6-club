export const ADMIN_EMAILS = new Set(["jackwilliamison@gmail.com"]);

export const APP_CONFIG = {
  predictionLockMinutes: 90,
  globalLeagueName: "Global League",
  chelseaName: "Chelsea",
  featureFlags: {
    collectables: false,
    concourse: false
  }
};

export const SCORING_RULES = {
  exactScore: 5,
  correctResult: 2,
  correctChelseaGoals: 1,
  correctOpponentGoals: 1,
  correctChelseaGoalscorer: 1,
  correctFirstChelseaScorer: 2,
  perfectBonus: 1
};

export const CHELSEA_SCORERS = {
  Forwards: ["Cole Palmer", "Joao Pedro", "Pedro Neto", "Liam Delap", "Jamie Gittens", "Estevao Willian", "Alejandro Garnacho", "Mykhailo Mudryk", "Marc Guiu"],
  Midfielders: ["Enzo Fernandez", "Moises Caicedo", "Romeo Lavia", "Andrey Santos", "Dario Essugo"],
  Defenders: ["Reece James", "Marc Cucurella", "Malo Gusto", "Levi Colwill", "Trevoh Chalobah", "Tosin Adarabioyo", "Benoit Badiashile", "Wesley Fofana", "Josh Acheampong", "Jorrel Hato", "Mamadou Sarr"]
};
