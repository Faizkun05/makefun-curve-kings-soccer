// Curve Kings entry point: screen flow, the fixed-step game loop, mode progression
// (quick match, Curve Cup, Mini League, shootout), career stats and sound cues.
import { TEAMS, STADIUMS } from './data.js';
import { createMatch, stepMatch, PHASE } from './engine.js';
import { drawMatch } from './render.js';
import {
  drawTitleScreen, drawCupScreen, drawLeagueScreen, drawChallengesScreen,
  drawMedalsScreen, drawHelpScreen, drawResultScreen, drawPauseOverlay,
} from './screens.js';
import {
  createCup, cupUserTie, advanceCup, CUP_ROUNDS,
  createLeague, leagueUserFixture, advanceLeague,
  createShootout, stepShootout, evaluateMatchChallenges,
} from './modes.js';
import { loadSave, storeSave, refreshUnlocks, awardMatchChallenges } from './save.js';
import { createInput } from './input.js';
import * as audio from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const input = createInput(canvas);

const save = loadSave();
const state = {
  screen: 'title', time: 0, save,
  sel: {
    mode: 'quick', team: save.settings.team, opponent: save.settings.opponent,
    stadium: save.settings.stadium, difficulty: save.settings.difficulty,
    duration: save.settings.durationMin,
  },
  match: null, shootout: null, paused: false, context: null,
  resultInfo: null, buttons: [], frozen: false, processed: false,
};
audio.setSoundEnabled(save.settings.sound);

function announce(text) { if (statusEl) statusEl.textContent = text; }

function persistSettings() {
  save.settings = {
    ...save.settings, team: state.sel.team, opponent: state.sel.opponent,
    stadium: state.sel.stadium, difficulty: state.sel.difficulty, durationMin: state.sel.duration,
  };
  storeSave(save);
}

function matchCfg(home, away) {
  return {
    home, away, stadium: state.sel.stadium, difficulty: state.sel.difficulty,
    durationMin: state.sel.duration, seed: 100 + home * 17 + away,
  };
}

function startMatch(context, home, away) {
  state.context = context;
  state.match = createMatch(matchCfg(home, away));
  state.shootout = null;
  state.screen = 'match';
  state.paused = false;
  state.processed = false;
  audio.stopMenuMusic();
  audio.setCrowdExcitement(0.35);
  announce(`${TEAMS[home].name} versus ${TEAMS[away].name} at ${STADIUMS[state.sel.stadium].name}. Kick off!`);
}

function startShootout(context, home, away) {
  state.context = context;
  state.shootout = createShootout(matchCfg(home, away));
  state.match = state.shootout.match;
  state.screen = 'shootout';
  state.paused = false;
  state.processed = false;
  audio.stopMenuMusic();
  audio.setCrowdExcitement(0.5);
  announce('Penalty shootout. Aim with the mouse, hold and release to strike, bend it with A and D.');
}

function playSelectedMode() {
  persistSettings();
  const mode = state.sel.mode;
  if (mode === 'challenges') { state.screen = 'challenges'; return; }
  if (mode === 'cup') {
    if (!save.cup || save.cup.champion !== null || save.cup.eliminated || save.cup.userTeam !== state.sel.team) {
      save.cup = createCup(state.sel.team);
      storeSave(save);
    }
    state.screen = 'cup';
    return;
  }
  if (mode === 'league') {
    if (!save.league || save.league.round >= 7 || save.league.userTeam !== state.sel.team) {
      save.league = createLeague(state.sel.team);
      storeSave(save);
    }
    state.screen = 'league';
    return;
  }
  if (mode === 'penalty') {
    startShootout({ mode: 'penalty' }, state.sel.team, state.sel.opponent);
    return;
  }
  startMatch({ mode: 'quick' }, state.sel.team, state.sel.opponent);
}

function playCupTie() {
  const tie = cupUserTie(save.cup);
  if (!tie) return;
  state.sel.stadium = (state.sel.stadium + save.cup.round) % STADIUMS.length;
  startMatch({ mode: 'cup', tie }, tie.home, tie.away);
}

function playLeagueRound() {
  const fixture = leagueUserFixture(save.league);
  if (!fixture) return;
  const opponent = fixture.home === save.league.userTeam ? fixture.away : fixture.home;
  startMatch({ mode: 'league', fixture }, save.league.userTeam, opponent);
}

/** Fold a finished match into career stats, challenges and mode progression. */
function processFullTime() {
  const match = state.match;
  const user = match.teams[0], opp = match.teams[1];
  const s = save.stats;
  s.matches++;
  s.goals += user.score;
  s.conceded += opp.score;
  s.curveGoals += match.userStats.curveGoals;
  s.freeKickGoals += match.userStats.freeKickGoals;
  s.assists += match.userStats.assists;
  s.surges += match.userStats.surges;
  s.surgeGoals += match.userStats.surgeGoals;
  s.penaltiesScored += match.userStats.penaltiesScored || 0;
  s.passes += user.stats.passesDone;
  s.shots += user.stats.shots;
  s.onTarget += user.stats.onTarget;
  s.tackles += user.stats.tackles;
  s.saves += user.stats.saves;
  if (opp.score === 0) s.cleanSheets++;
  if (user.score >= 3) s.hatTricks++;
  let trailed = false;
  for (const goal of match.goalLog) if (goal.score[1] > goal.score[0]) trailed = true;
  if (user.score > opp.score) {
    s.wins++;
    s.winStreak++;
    s.bestWinStreak = Math.max(s.bestWinStreak, s.winStreak);
    if (trailed) s.comebacks++;
  } else if (user.score === opp.score) { s.draws++; s.winStreak = 0; }
  else { s.losses++; s.winStreak = 0; }

  const unlocks = [
    ...awardMatchChallenges(save, evaluateMatchChallenges(match)),
    ...refreshUnlocks(save),
  ];

  const mode = state.context ? state.context.mode : 'quick';
  if (mode === 'cup') {
    if (user.score === opp.score) {
      state.resultInfo = {
        title: 'LEVEL AT FULL TIME', sub: 'The cup tie goes to penalties!',
        unlocks, actions: [['▶ PENALTY SHOOTOUT', 'cup-shootout'], ['MENU', 'screen:title']],
      };
    } else {
      const userWon = user.score > opp.score;
      const roundName = CUP_ROUNDS[save.cup.round];
      if (save.cup.round === 2) s.cupSemis++;
      advanceCup(save.cup, state.context.tie.home, state.context.tie.away, user.score, opp.score, userWon);
      if (save.cup.champion === save.cup.userTeam) s.cupWins++;
      unlocks.push(...refreshUnlocks(save));
      state.resultInfo = {
        title: save.cup.champion === save.cup.userTeam ? '🏆 CUP CHAMPIONS!' : userWon ? `${roundName.toUpperCase()} WON!` : 'KNOCKED OUT',
        sub: save.cup.champion !== null ? `${TEAMS[save.cup.champion].name} lift the Curve Cup` : userWon ? `Through to the ${CUP_ROUNDS[save.cup.round]}` : 'The cup run ends here',
        unlocks, actions: [['VIEW BRACKET', 'screen:cup'], ['MENU', 'screen:title']],
      };
    }
  } else if (mode === 'league') {
    advanceLeague(save.league, user.score, opp.score);
    if (save.league.champion === save.league.userTeam) s.leagueTitles++;
    unlocks.push(...refreshUnlocks(save));
    state.resultInfo = {
      title: save.league.champion === save.league.userTeam ? '🏆 LEAGUE CHAMPIONS!' : undefined,
      sub: save.league.round >= 7
        ? `${TEAMS[save.league.champion].name} win the Mini League`
        : `Round ${save.league.round} of 7 complete`,
      unlocks, actions: [['VIEW TABLE', 'screen:league'], ['MENU', 'screen:title']],
    };
  } else {
    state.resultInfo = { unlocks, actions: [['REMATCH', 'rematch'], ['MENU', 'screen:title']] };
  }
  storeSave(save);
  state.screen = 'result';
  audio.setCrowdExcitement(0.18);
  audio.startMenuMusic();
}

function processShootoutEnd() {
  const shootout = state.shootout;
  const s = save.stats;
  const userKicks = shootout.kicks.filter((k) => k.team === 0);
  const aiKicks = shootout.kicks.filter((k) => k.team === 1);
  s.penaltiesScored += userKicks.filter((k) => k.scored).length;
  s.curveGoals += userKicks.filter((k) => k.scored && k.curve).length;
  s.penaltiesSaved += aiKicks.filter((k) => k.outcome === 'saved').length;
  const userWon = shootout.winner === 0;
  if (userWon) s.shootoutWins++;
  const unlocks = refreshUnlocks(save);

  if (state.context && state.context.mode === 'cup-decider') {
    const match = state.context.match;
    const roundName = CUP_ROUNDS[save.cup.round];
    if (save.cup.round === 2) s.cupSemis++;
    advanceCup(save.cup, state.context.tie.home, state.context.tie.away,
      match.teams[0].score, match.teams[1].score, userWon);
    if (save.cup.champion === save.cup.userTeam) s.cupWins++;
    unlocks.push(...refreshUnlocks(save));
    state.match = match;
    state.resultInfo = {
      title: save.cup.champion === save.cup.userTeam ? '🏆 CUP CHAMPIONS!' : userWon ? `${roundName.toUpperCase()} WON ON PENS!` : 'OUT ON PENALTIES',
      sub: `Shootout ${shootout.score[0]}–${shootout.score[1]} · ${save.cup.champion !== null ? `${TEAMS[save.cup.champion].name} lift the Curve Cup` : userWon ? `Through to the ${CUP_ROUNDS[save.cup.round]}` : 'The cup run ends here'}`,
      unlocks, actions: [['VIEW BRACKET', 'screen:cup'], ['MENU', 'screen:title']],
    };
  } else {
    state.resultInfo = {
      title: userWon ? 'SHOOTOUT WON!' : 'SHOOTOUT LOST',
      sub: `Penalties ${shootout.score[0]}–${shootout.score[1]} at ${state.match.stadium.name}`,
      unlocks, actions: [['ANOTHER SHOOTOUT', 'rematch-shootout'], ['MENU', 'screen:title']],
    };
  }
  storeSave(save);
  state.screen = 'result';
  audio.setCrowdExcitement(0.18);
  audio.startMenuMusic();
}

function handleEvents(match) {
  for (const event of match.events.splice(0)) {
    if (event.type === 'whistle') audio.whistleBlast(event.count || 1);
    else if (event.type === 'shoot') audio.kickThump(event.power || 0.6);
    else if (event.type === 'pass') audio.passTick();
    else if (event.type === 'clear') audio.kickThump(0.7);
    else if (event.type === 'tackle') audio.tackleThud();
    else if (event.type === 'post') { audio.postPing(); audio.crowdOoh(); }
    else if (event.type === 'net') audio.netSwish();
    else if (event.type === 'goal') { if (event.team === 0) audio.goalRoar(); else audio.crowdOoh(); }
    else if (event.type === 'save' || event.type === 'block' || event.type === 'ooh') audio.crowdOoh();
    else if (event.type === 'foul' || event.type === 'penalty') audio.whistleBlast(1);
    else if (event.type === 'surge') audio.surgeSting();
  }
}

function cycle(key, delta, count) {
  state.sel[key] = (state.sel[key] + delta + count) % count;
  if (state.sel.team === state.sel.opponent) {
    if (key === 'team') state.sel.opponent = (state.sel.opponent + 1) % TEAMS.length;
    else state.sel.team = (state.sel.team + 1) % TEAMS.length;
  }
  persistSettings();
}

function handleAction(action) {
  audio.unlockAudio();
  audio.uiClick();
  if (action.startsWith('mode:')) { state.sel.mode = action.slice(5); return; }
  if (action.startsWith('screen:')) {
    state.screen = action.slice(7);
    state.paused = false;
    if (state.screen === 'title') { audio.setCrowdExcitement(0.1); audio.startMenuMusic(); }
    return;
  }
  switch (action) {
    case 'team-prev': cycle('team', -1, TEAMS.length); break;
    case 'team-next': cycle('team', 1, TEAMS.length); break;
    case 'opponent-prev': cycle('opponent', -1, TEAMS.length); break;
    case 'opponent-next': cycle('opponent', 1, TEAMS.length); break;
    case 'stadium-prev': cycle('stadium', -1, STADIUMS.length); break;
    case 'stadium-next': cycle('stadium', 1, STADIUMS.length); break;
    case 'difficulty-prev': cycle('difficulty', -1, 4); break;
    case 'difficulty-next': cycle('difficulty', 1, 4); break;
    case 'duration-prev': state.sel.duration = state.sel.duration <= 2 ? 4 : state.sel.duration - 1; persistSettings(); break;
    case 'duration-next': state.sel.duration = state.sel.duration >= 4 ? 2 : state.sel.duration + 1; persistSettings(); break;
    case 'sound':
      save.settings.sound = !save.settings.sound;
      audio.setSoundEnabled(save.settings.sound);
      storeSave(save);
      break;
    case 'play': playSelectedMode(); break;
    case 'continue-cup': state.sel.mode = 'cup'; state.screen = 'cup'; break;
    case 'continue-league': state.sel.mode = 'league'; state.screen = 'league'; break;
    case 'play-cup-tie': playCupTie(); break;
    case 'new-cup': save.cup = createCup(state.sel.team); storeSave(save); break;
    case 'play-league-round': playLeagueRound(); break;
    case 'new-league': save.league = createLeague(state.sel.team); storeSave(save); break;
    case 'cup-shootout':
      startShootout(
        { mode: 'cup-decider', tie: state.context.tie, match: state.match },
        state.context.tie.home, state.context.tie.away,
      );
      break;
    case 'rematch': startMatch({ mode: 'quick' }, state.sel.team, state.sel.opponent); break;
    case 'rematch-shootout': startShootout({ mode: 'penalty' }, state.sel.team, state.sel.opponent); break;
    case 'resume': state.paused = false; break;
    case 'quit-match':
      state.screen = 'title'; state.paused = false;
      audio.setCrowdExcitement(0.1); audio.startMenuMusic();
      break;
    default: break;
  }
}

function draw() {
  state.buttons = [];
  const mouse = { x: input.aimX, y: input.aimY };
  switch (state.screen) {
    case 'title': drawTitleScreen(ctx, state, state.buttons, mouse); break;
    case 'cup': drawCupScreen(ctx, state, state.buttons); break;
    case 'league': drawLeagueScreen(ctx, state, state.buttons); break;
    case 'challenges': drawChallengesScreen(ctx, state, state.buttons); break;
    case 'medals': drawMedalsScreen(ctx, state, state.buttons); break;
    case 'help': drawHelpScreen(ctx, state, state.buttons); break;
    case 'result': drawResultScreen(ctx, state, state.buttons); break;
    case 'match':
    case 'shootout':
      drawMatch(ctx, state.match, input);
      if (state.paused) drawPauseOverlay(ctx, state, state.buttons);
      break;
    default: drawTitleScreen(ctx, state, state.buttons, mouse);
  }
}

let lastTime = performance.now();
let accumulator = 0;
const STEP = 1 / 60;

function frame(now) {
  requestAnimationFrame(frame);
  const frameDt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  state.time += frameDt;
  input.poll();

  const click = input.takeClick();
  if (click) {
    audio.unlockAudio();
    if (state.screen !== 'match' && state.screen !== 'shootout' || state.paused) {
      const hit = [...state.buttons].reverse().find((b) =>
        click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h);
      if (hit) handleAction(hit.action);
    }
  }
  if (input.mutePressed) handleAction('sound');
  if (input.pausePressed && (state.screen === 'match' || state.screen === 'shootout')) {
    state.paused = !state.paused;
  }

  if (!state.paused && !state.frozen && (state.screen === 'match' || state.screen === 'shootout')) {
    const slowmo = state.match && state.match.slowmo > 0 ? 0.45 : 1;
    if (state.match) state.match.slowmo = Math.max(0, state.match.slowmo - frameDt);
    accumulator += frameDt * slowmo;
    let guard = 0;
    while (accumulator >= STEP && guard < 6) {
      if (state.screen === 'match') stepMatch(state.match, STEP, input);
      else stepShootout(state.shootout, STEP, input);
      accumulator -= STEP;
      guard++;
      // Edge presses belong to the first tick only.
      input.passPressed = false; input.throughPressed = false;
      input.tacklePressed = false; input.slidePressed = false;
      input.switchPressed = false; input.shootReleased = false;
    }
    handleEvents(state.match);
    const ball = state.match.ball;
    const attack = ball.owner && ball.owner.team === 0
      ? 0.3 + Math.max(0, (ball.x - 640) / 640) * 0.45
      : state.match.phase === PHASE.GOAL ? 0.9 : 0.3;
    audio.setCrowdExcitement(state.match.surgeT > 0 ? 0.85 : attack);
    if (state.screen === 'match' && state.match.phase === PHASE.FULLTIME && !state.processed) {
      state.processed = true;
      setTimeout(processFullTime, 1400);
    }
    if (state.screen === 'shootout' && state.shootout.state === 'finished' && !state.processed) {
      state.processed = true;
      setTimeout(processShootoutEnd, 1600);
    }
  }
  draw();
}

const shotName = new URLSearchParams(location.search).get('shot');
if (shotName) stageShot(shotName, state);
requestAnimationFrame(frame);
