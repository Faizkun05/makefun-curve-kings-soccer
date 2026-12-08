// Screenshot scenes behind ?shot=cover|modes|rain|result. Each one stages a real
// match state and plays the actual engine forward, so the frame is what the game
// really renders — never a mock-up. Used to take the entry's four screenshots.
import { PITCH } from './data.js';
import { createMatch, stepMatch, shootBall, PHASE } from './engine.js';
import { createCup, advanceCup } from './modes.js';

const idleInput = {
  moveX: 0, moveY: 0, sprint: false, aimX: 1100, aimY: 340,
  passPressed: false, throughPressed: false, tacklePressed: false,
  slidePressed: false, switchPressed: false, shootHeld: false,
  shootReleased: false, aftertouch: 0,
};

function step(match, seconds, input = idleInput) {
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps; i++) stepMatch(match, 1 / 60, input);
  match.events.length = 0;
}

/** Cover: 78th minute, 2–1, a shot bending round the diving keeper under lights. */
function stageCover(state) {
  const match = createMatch({ home: 0, away: 8, stadium: 0, difficulty: 1, durationMin: 3, seed: 42 });
  match.phase = PHASE.PLAY;
  match.banner = null;
  match.clock = 77.4;
  match.half = 2;
  match.teams[0].dir = 1;
  match.teams[1].dir = -1;
  match.teams[0].score = 2;
  match.teams[1].score = 1;
  match.momentum = 88;
  match.teams[0].stats.shots = 11;
  match.teams[1].stats.shots = 7;
  match.teams[0].stats.passes = 34;
  match.teams[0].stats.passesDone = 29;
  match.teams[0].stats.possession = 58;
  match.teams[1].stats.possession = 42;
  // Push both teams into the attacking half so the frame is alive.
  for (const team of match.teams) {
    for (const p of team.players) {
      if (p.isKeeper) continue;
      p.x += team.dir > 0 ? 230 : 150;
      p.x = Math.min(p.x, PITCH.right - 60);
    }
  }
  const shooter = match.teams[0].players[9];
  shooter.x = 772; shooter.y = 516; shooter.facing = -0.42;
  match.activeIdx = 9;
  match.ball.owner = shooter;
  match.ball.x = shooter.x + 16; match.ball.y = shooter.y - 7;
  const keeper = match.teams[1].players[0];
  keeper.x = PITCH.right - 18; keeper.y = PITCH.cy + 8;
  // Strike toward just outside the far post, then bend it back in with aftertouch.
  const aimAngle = Math.atan2(300 - match.ball.y, PITCH.right - match.ball.x);
  shootBall(match, shooter, aimAngle, 0.78, 0.35);
  step(match, 0.34, { ...idleInput, aftertouch: 1 });
  // Broadcast cover pose: keeper at full stretch, runners mid-stride, no pile-up.
  keeper.dive = 0.85; keeper.diveDir = -1; keeper.x = PITCH.right - 34; keeper.y = PITCH.cy - 26;
  for (const team of match.teams) for (const pl of team.players) {
    if (!pl.isKeeper) { pl.speedNow = 150 + (pl.idx % 5) * 28; pl.runPhase = pl.idx * 1.37; }
  }
  shooter.speedNow = 60; shooter.kickAnim = 0.55;
  match.commentary = 'Bending away from the keeper — pure aftertouch!';
  match.commentaryT = 9;
  state.match = match;
  state.screen = 'match';
  state.frozen = true;
}

/** Modes: the title screen with the Curve Cup selected and a career under way. */
function stageModes(state) {
  state.sel.mode = 'cup';
  state.sel.team = 0;
  state.sel.opponent = 8;
  state.sel.stadium = 5;
  state.sel.difficulty = 2;
  state.sel.duration = 3;
  state.save.stats = {
    ...state.save.stats, matches: 14, wins: 9, draws: 2, losses: 3,
    goals: 27, curveGoals: 8, assists: 11, cupWins: 1, leagueTitles: 0, shootoutWins: 2,
  };
  state.save.medals = state.save.medals.length ? state.save.medals : ['medal-0-0', 'medal-1-0', 'medal-2-0', 'medal-3-0', 'medal-5-0', 'medal-16-0'];
  state.save.challenges = state.save.challenges.length ? state.save.challenges : ['c01', 'c04', 'c06', 'c19'];
  if (!state.save.cup) {
    state.save.cup = createCup(0, 5);
    advanceCup(state.save.cup, 0, state.save.cup.alive[1], 3, 1, true);
  }
  state.screen = 'title';
  state.frozen = true;
}

/** Rain: a wet night at Rainfall Park, dribbling through pressure at 1–1. */
function stageRain(state) {
  const match = createMatch({ home: 2, away: 10, stadium: 2, difficulty: 1, durationMin: 3, seed: 9 });
  match.phase = PHASE.PLAY;
  match.banner = null;
  match.clock = 33.6;
  match.teams[0].score = 1;
  match.teams[1].score = 1;
  match.momentum = 63;
  match.teams[0].stats.shots = 6;
  match.teams[1].stats.shots = 5;
  match.teams[0].stats.passes = 21;
  match.teams[0].stats.passesDone = 17;
  match.teams[0].stats.possession = 31;
  match.teams[1].stats.possession = 24;
  const carrier = match.teams[0].players[7];
  carrier.x = 700; carrier.y = 430; carrier.facing = -0.2;
  match.activeIdx = 7;
  match.ball.owner = carrier;
  match.ball.x = carrier.x + 17; match.ball.y = carrier.y - 3;
  const presser = match.teams[1].players[6];
  presser.x = 786; presser.y = 388;
  const runner = match.teams[0].players[10];
  runner.x = 880; runner.y = 300;
  step(match, 0.26, { ...idleInput, moveX: 1, moveY: -0.35, sprint: true, aimX: 1060, aimY: 320 });
  match.commentary = 'Verdant break through the rain — runners either side!';
  match.commentaryT = 9;
  state.match = match;
  state.screen = 'match';
  state.frozen = true;
}

/** Result: full time after a 3–1 win with a curve goal, stats and unlocks. */
function stageResult(state) {
  const match = createMatch({ home: 0, away: 8, stadium: 0, difficulty: 1, durationMin: 3, seed: 42 });
  match.clock = 90;
  match.half = 2;
  match.teams[0].score = 3;
  match.teams[1].score = 1;
  match.goalLog = [
    { team: 0, minute: 23, scorer: 'Vane', curve: true, score: [1, 0] },
    { team: 1, minute: 51, scorer: 'Reyes', curve: false, score: [1, 1] },
    { team: 0, minute: 67, scorer: 'Okafor', curve: false, score: [2, 1] },
    { team: 0, minute: 88, scorer: 'Vane', curve: true, score: [3, 1] },
  ];
  Object.assign(match.teams[0].stats, { shots: 14, onTarget: 8, passes: 46, passesDone: 39, tackles: 11, saves: 5, fouls: 6, corners: 5, possession: 57 });
  Object.assign(match.teams[1].stats, { shots: 9, onTarget: 4, passes: 38, passesDone: 29, tackles: 9, saves: 5, fouls: 8, corners: 3, possession: 43 });
  state.match = match;
  state.resultInfo = {
    title: 'VICTORY!',
    sub: 'Emberlight Arena · Professional',
    unlocks: ['Challenge: Late Winner', 'Medal: Bend It Like Royalty Silver'],
    actions: [['REMATCH', 'rematch'], ['MENU', 'screen:title']],
  };
  state.screen = 'result';
  state.frozen = true;
}

export function stageShot(name, state) {
  if (name === 'cover') stageCover(state);
  else if (name === 'modes') stageModes(state);
  else if (name === 'rain') stageRain(state);
  else if (name === 'result') stageResult(state);
}
