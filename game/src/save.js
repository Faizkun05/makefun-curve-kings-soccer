// Lifetime progress: stats, medals, challenges, cup and league state, kept in localStorage.
import { MEDALS, CHALLENGES } from './data.js';

const SAVE_KEY = 'curveKingsSaveV1';

export function freshStats() {
  return {
    matches: 0, wins: 0, draws: 0, losses: 0, goals: 0, conceded: 0, curveGoals: 0,
    assists: 0, passes: 0, shots: 0, onTarget: 0, cleanSheets: 0, tackles: 0, saves: 0,
    penaltiesScored: 0, penaltiesSaved: 0, cupWins: 0, cupSemis: 0, leagueTitles: 0,
    comebacks: 0, hatTricks: 0, surges: 0, surgeGoals: 0, freeKickGoals: 0,
    shootoutWins: 0, challengesDone: 0, medalsEarned: 0, winStreak: 0, bestWinStreak: 0,
  };
}

export function loadSave() {
  const base = {
    stats: freshStats(), medals: [], challenges: [],
    settings: { difficulty: 1, durationMin: 3, sound: true, team: 0, opponent: 8, stadium: 0 },
    cup: null, league: null,
  };
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    return {
      ...base, ...parsed,
      stats: { ...freshStats(), ...(parsed.stats || {}) },
      settings: { ...base.settings, ...(parsed.settings || {}) },
    };
  } catch { return base; }
}

export function storeSave(save) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* private mode: play on */ }
}

/** Recompute medal and stat-challenge unlocks; returns the names newly earned. */
export function refreshUnlocks(save) {
  const earned = [];
  for (const medal of MEDALS) {
    if (!save.medals.includes(medal.id) && (save.stats[medal.stat] || 0) >= medal.target) {
      save.medals.push(medal.id);
      earned.push(`Medal: ${medal.name}`);
    }
  }
  save.stats.medalsEarned = save.medals.length;
  for (const challenge of CHALLENGES) {
    if (challenge.kind !== 'stat' || save.challenges.includes(challenge.id)) continue;
    if ((save.stats[challenge.stat] || 0) >= challenge.target) {
      save.challenges.push(challenge.id);
      earned.push(`Challenge: ${challenge.name}`);
    }
  }
  save.stats.challengesDone = save.challenges.length;
  return earned;
}

/** Mark match-kind challenges whose check id fired at full time. */
export function awardMatchChallenges(save, firedChecks) {
  const earned = [];
  for (const challenge of CHALLENGES) {
    if (challenge.kind !== 'match' || save.challenges.includes(challenge.id)) continue;
    if (firedChecks.has(challenge.check)) {
      save.challenges.push(challenge.id);
      earned.push(`Challenge: ${challenge.name}`);
    }
  }
  save.stats.challengesDone = save.challenges.length;
  return earned;
}
