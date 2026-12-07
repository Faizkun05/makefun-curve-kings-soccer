// Game modes around the match engine: the 16-club Curve Cup bracket, the 8-club
// Mini League table, the penalty shootout, and full-time challenge evaluation.
import { TEAMS, PITCH, teamOverall } from './data.js';
import { clamp, dist, angleTo, makeRng, randRange } from './util.js';
import { createMatch, shootBall, spawnConfetti, PHASE } from './engine.js';

export const CUP_ROUNDS = ['Round of 16', 'Quarter-final', 'Semi-final', 'Final'];

export function createCup(userTeam, rngSeed = 11) {
  const rng = makeRng(rngSeed + Date.now() % 100000);
  const others = TEAMS.map((_, i) => i).filter((i) => i !== userTeam);
  for (let i = others.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [others[i], others[j]] = [others[j], others[i]];
  }
  const alive = [userTeam, ...others];
  return { userTeam, round: 0, alive, results: [[], [], [], []], champion: null, eliminated: false };
}

/** The user's next cup tie: always the first pairing, opponents drawn from the alive list. */
export function cupUserTie(cup) {
  if (cup.champion !== null || cup.eliminated) return null;
  const opponent = cup.alive.find((i) => i !== cup.userTeam);
  return { home: cup.userTeam, away: opponent, round: cup.round };
}

function simulateScore(rng, homeIdx, awayIdx) {
  const diff = teamOverall(TEAMS[homeIdx]) - teamOverall(TEAMS[awayIdx]);
  const goals = (base) => {
    let g = 0;
    let p = base;
    while (rng() < p && g < 5) { g++; p *= 0.52; }
    return g;
  };
  let hs = goals(clamp(0.62 + diff * 0.018, 0.3, 0.85));
  let as = goals(clamp(0.55 - diff * 0.018, 0.25, 0.8));
  if (hs === as) { if (rng() < 0.5 + diff * 0.01) hs++; else as++; }
  return [hs, as];
}

/** Record the user's cup result and simulate the rest of the round. */
export function advanceCup(cup, userHome, userAway, hs, as, userWon) {
  const rng = makeRng(1000 + cup.round * 131 + hs * 17 + as);
  const roundResults = [{ home: userHome, away: userAway, hs, as, winner: userWon ? userHome : userAway, user: true }];
  const rest = cup.alive.filter((i) => i !== userHome && i !== userAway);
  const winners = [userWon ? userHome : userAway];
  for (let i = 0; i + 1 < rest.length; i += 2) {
    const [a, b] = simulateScore(rng, rest[i], rest[i + 1]);
    const winner = a > b ? rest[i] : rest[i + 1];
    roundResults.push({ home: rest[i], away: rest[i + 1], hs: a, as: b, winner, user: false });
    winners.push(winner);
  }
  cup.results[cup.round] = roundResults;
  if (!userWon) cup.eliminated = true;
  if (cup.round === 3) cup.champion = winners[0];
  else { cup.alive = winners; cup.round++; }
  return cup;
}

export function createLeague(userTeam) {
  const others = TEAMS.map((_, i) => i).filter((i) => i !== userTeam)
    .sort((a, b) => teamOverall(TEAMS[b]) - teamOverall(TEAMS[a]))
    .slice(0, 7);
  const teams = [userTeam, ...others];
  // Circle-method round robin: 7 rounds, 4 fixtures each, user plays every club once.
  const fixtures = [];
  const ring = teams.slice(1);
  for (let round = 0; round < 7; round++) {
    const order = [teams[0], ...ring];
    const roundFixtures = [];
    for (let i = 0; i < 4; i++) {
      const home = round % 2 === 0 ? order[i] : order[7 - i];
      const away = round % 2 === 0 ? order[7 - i] : order[i];
      roundFixtures.push({ home, away, hs: null, as: null });
    }
    fixtures.push(roundFixtures);
    ring.push(ring.shift());
  }
  const table = {};
  for (const idx of teams) table[idx] = { team: idx, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 };
  return { userTeam, teams, fixtures, round: 0, table, champion: null };
}

export function leagueUserFixture(league) {
  if (league.round >= 7) return null;
  return league.fixtures[league.round].find((f) => f.home === league.userTeam || f.away === league.userTeam);
}

function applyResult(league, home, away, hs, as) {
  const h = league.table[home], a = league.table[away];
  h.p++; a.p++; h.gf += hs; h.ga += as; a.gf += as; a.ga += hs;
  if (hs > as) { h.w++; a.l++; h.pts += 3; }
  else if (as > hs) { a.w++; h.l++; a.pts += 3; }
  else { h.d++; a.d++; h.pts++; a.pts++; }
}

export function advanceLeague(league, hs, as) {
  const rng = makeRng(500 + league.round * 77 + hs * 13 + as);
  for (const fixture of league.fixtures[league.round]) {
    if (fixture.home === league.userTeam || fixture.away === league.userTeam) {
      fixture.hs = fixture.home === league.userTeam ? hs : as;
      fixture.as = fixture.home === league.userTeam ? as : hs;
    } else {
      [fixture.hs, fixture.as] = simulateScore(rng, fixture.home, fixture.away);
      if (rng() < 0.24) fixture.as = fixture.hs; // draws happen in a league
    }
    applyResult(league, fixture.home, fixture.away, fixture.hs, fixture.as);
  }
  league.round++;
  if (league.round >= 7) league.champion = leagueStandings(league)[0].team;
  return league;
}

export function leagueStandings(league) {
  return Object.values(league.table).sort((a, b) =>
    b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf || teamOverall(TEAMS[b.team]) - teamOverall(TEAMS[a.team]));
}

/** A shootout staged on a real match pitch: shooter, keeper, both squads watching. */
export function createShootout(cfg) {
  const match = createMatch({ ...cfg, durationMin: 3, seed: 23 });
  match.clock = 90;
  match.half = 2;
  match.phase = PHASE.PLAY;
  match.banner = { title: 'PENALTY SHOOTOUT', sub: 'Five kicks each · aim, charge, release, bend it' };
  const shootout = {
    cfg, match, kicks: [], turn: 0, round: 1, state: 'banner', t: 0,
    aimY: PITCH.cy, power: 0, winner: null, guessY: null, message: '',
    score: [0, 0],
  };
  stageShootoutKick(shootout);
  return shootout;
}

function stageShootoutKick(shootout) {
  const match = shootout.match;
  const attacking = shootout.turn;
  const dir = 1; // always attack the right-hand goal for a readable scene
  const spotX = PITCH.right - 118;
  match.teams[0].dir = 1;
  match.teams[1].dir = -1;
  for (const team of match.teams) {
    team.players.forEach((p, i) => {
      if (p.isKeeper && p.team !== attacking) {
        p.x = PITCH.right - 8; p.y = PITCH.cy; p.facing = Math.PI;
      } else if (i === 9 && p.team === attacking) {
        p.x = spotX - 48; p.y = PITCH.cy + 30; p.facing = 0;
      } else {
        // Both squads arm in arm on the halfway line, as shootouts demand.
        p.x = PITCH.cx + (p.team === 0 ? -26 : 26);
        p.y = PITCH.cy - 150 + i * 30;
        p.facing = 0;
      }
      p.vx = 0; p.vy = 0; p.dive = 0; p.celebrate = 0;
    });
  }
  Object.assign(match.ball, {
    x: spotX, y: PITCH.cy, z: 0, vx: 0, vy: 0, vz: 0, spin: 0,
    owner: null, receiver: null, isShot: false, curve: 0, trail: [], lastTouch: attacking,
  });
  match.activeIdx = attacking === 0 ? 9 : 0;
  shootout.spotX = spotX;
  shootout.power = 0;
  shootout.guessY = null;
  shootout.t = 0;
}

function shootoutDecided(shootout) {
  const taken = [0, 0];
  for (const kick of shootout.kicks) taken[kick.team]++;
  const [a, b] = shootout.score;
  if (taken[0] >= 5 && taken[1] >= 5) {
    if (taken[0] === taken[1] && a !== b) return a > b ? 0 : 1;
    return null;
  }
  const remainA = 5 - taken[0], remainB = 5 - taken[1];
  if (a > b + remainB) return 0;
  if (b > a + remainA) return 1;
  return null;
}

export function stepShootout(shootout, dt, input) {
  const match = shootout.match;
  match.elapsed += dt;
  shootout.t += dt;
  match.commentaryT = Math.max(0, match.commentaryT - dt);
  for (const particle of match.particles) {
    particle.life -= dt; particle.x += particle.vx * dt; particle.y += particle.vy * dt;
    particle.vy += 330 * dt; particle.rot += dt * 7;
  }
  match.particles = match.particles.filter((p) => p.life > 0);
  const keeper = match.teams[1 - shootout.turn].players[0];
  const taker = match.teams[shootout.turn].players[9];
  const ball = match.ball;

  if (shootout.state === 'banner') {
    if (shootout.t > 1.8) { shootout.state = 'aim'; shootout.t = 0; match.banner = null; }
    return;
  }
  if (shootout.state === 'aim') {
    keeper.y = PITCH.cy + Math.sin(match.elapsed * 2.6) * 15;
    if (shootout.turn === 0) {
      shootout.aimY = clamp(input.aimY, PITCH.cy - PITCH.goalHalf - 34, PITCH.cy + PITCH.goalHalf + 34);
      if (input.shootHeld) shootout.power = clamp(shootout.power + dt / 0.8, 0, 1);
      if (input.shootReleased && shootout.power > 0.05) {
        shootBall(match, taker, angleTo(ball.x, ball.y, PITCH.right, shootout.aimY), 0.35 + shootout.power * 0.62, input.aftertouch * 0.6);
        const skill = match.difficulty.aiSkill;
        shootout.guessY = match.rng() < skill * 0.46
          ? shootout.aimY + randRange(match.rng, -24, 24)
          : PITCH.cy + [ -42, -15, 0, 15, 42 ][Math.floor(match.rng() * 5)];
        shootout.state = 'flight'; shootout.t = 0;
      }
    } else if (shootout.t > 1.25) {
      const skill = match.difficulty.aiSkill;
      const side = match.rng() < 0.5 ? -1 : 1;
      const miss = match.rng() < (1 - skill) * 0.14;
      const aimY = PITCH.cy + side * (miss ? 74 : randRange(match.rng, 26, 45 + skill * 7));
      shootBall(match, taker, angleTo(ball.x, ball.y, PITCH.right, aimY), randRange(match.rng, 0.62, 0.96), randRange(match.rng, -0.45, 0.45));
      shootout.state = 'flight'; shootout.t = 0;
    }
    return;
  }
  if (shootout.state === 'flight') {
    if (ball.isShot && ball.shotTeam === 0 && input.aftertouch) {
      ball.spin = clamp(ball.spin + input.aftertouch * dt * 2.6, -1.6, 1.6);
      ball.curve += Math.abs(input.aftertouch) * dt * 1.15;
    }
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > 1 && ball.spin !== 0) {
      ball.vx += (-ball.vy / speed) * ball.spin * 340 * dt;
      ball.vy += (ball.vx / speed) * ball.spin * 340 * dt;
      ball.curve += Math.abs(ball.spin) * dt * 0.35;
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    if (ball.z > 0 || ball.vz > 0) { ball.vz -= 620 * dt; ball.z = Math.max(0, ball.z + ball.vz * dt); }
    ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
    if (ball.trail.length > 26) ball.trail.shift();
    const targetY = shootout.turn === 0
      ? shootout.guessY
      : clamp(input.aimY, PITCH.cy - PITCH.goalHalf, PITCH.cy + PITCH.goalHalf);
    keeper.y += clamp(targetY - keeper.y, -600 * dt, 600 * dt);
    keeper.dive = 1;
    keeper.diveDir = Math.sign(targetY - keeper.y) || 1;
    let outcome = null;
    if (dist(keeper.x, keeper.y, ball.x, ball.y) < 42 && ball.z < 72) outcome = 'saved';
    else if (ball.x > PITCH.right + 4) {
      outcome = Math.abs(ball.y - PITCH.cy) < PITCH.goalHalf && ball.z < 64 ? 'goal' : 'missed';
    } else if (shootout.t > 2.4) outcome = 'missed';
    if (!outcome) return;
    const scored = outcome === 'goal';
    shootout.kicks.push({ team: shootout.turn, scored, curve: ball.curve > 0.55, outcome });
    if (scored) {
      shootout.score[shootout.turn]++;
      match.teams[shootout.turn].score = shootout.score[shootout.turn];
      taker.celebrate = 1.6;
      spawnConfetti(match, ball.x, ball.y, match.teams[shootout.turn].data);
    }
    shootout.message = outcome === 'goal'
      ? (ball.curve > 0.55 ? 'Bent into the corner! Unstoppable!' : 'Buried it!')
      : outcome === 'saved' ? 'Saved! The keeper read it!' : 'Wide of the post!';
    match.banner = {
      title: outcome === 'goal' ? 'SCORED' : outcome === 'saved' ? 'SAVED' : 'MISSED',
      sub: `${match.teams[0].data.short} ${shootout.score[0]}–${shootout.score[1]} ${match.teams[1].data.short} · ${shootout.message}`,
    };
    match.events.push({ type: outcome === 'goal' ? 'goal' : outcome === 'saved' ? 'save' : 'ooh', team: shootout.turn });
    ball.isShot = false;
    shootout.state = 'result';
    shootout.t = 0;
    return;
  }
  if (shootout.state === 'result' && shootout.t > 1.7) {
    const winner = shootoutDecided(shootout);
    if (winner !== null) {
      shootout.winner = winner;
      shootout.state = 'finished';
      match.banner = {
        title: winner === 0 ? 'SHOOTOUT WON!' : 'SHOOTOUT LOST',
        sub: `${match.teams[0].data.name} ${shootout.score[0]}–${shootout.score[1]} ${match.teams[1].data.name}`,
      };
      match.events.push({ type: 'whistle', count: 3 });
      return;
    }
    shootout.turn = 1 - shootout.turn;
    if (shootout.turn === 0) shootout.round++;
    match.banner = {
      title: shootout.round > 5 ? 'SUDDEN DEATH' : `ROUND ${shootout.round}`,
      sub: shootout.turn === 0 ? 'Your kick — aim, charge, bend it' : 'Their kick — move the mouse to dive',
    };
    stageShootoutKick(shootout);
    shootout.state = 'banner';
    shootout.t = 0;
  }
}

/** Which match-kind challenges fired, from the finished match and its goal log. */
export function evaluateMatchChallenges(match) {
  const fired = new Set();
  const user = match.teams[0], opp = match.teams[1];
  const won = user.score > opp.score;
  if (won && opp.score === 0) fired.add('cleanSheetWin');
  if (user.score - opp.score >= 4) fired.add('winBy4');
  if (user.score >= 3) fired.add('hatTrick');
  if (user.score >= 5) fired.add('fiveGoals');
  let worstDeficit = 0, lateWinner = false;
  for (const goal of match.goalLog) {
    worstDeficit = Math.max(worstDeficit, goal.score[1] - goal.score[0]);
    if (goal.team === 0 && goal.minute >= 85 && goal.score[0] === goal.score[1] + 1 && won) lateWinner = true;
  }
  if (won && worstDeficit >= 2) fired.add('comeback2');
  if (lateWinner) fired.add('lateWinner');
  if (user.stats.passesDone >= 40) fired.add('passes40');
  const poss = user.stats.possession + opp.stats.possession;
  if (poss > 0 && user.stats.possession / poss >= 0.65) fired.add('possession65');
  if (user.stats.onTarget >= 8) fired.add('onTarget8');
  if (user.stats.saves >= 6) fired.add('saves6');
  if (user.stats.tackles >= 10) fired.add('tackles10');
  if (won && match.stadium.weather === 'rain') fired.add('rainWin');
  if (won && match.stadium.weather === 'snow') fired.add('snowWin');
  if (won && match.cfg.difficulty === 2) fired.add('legendWin');
  if (won && match.cfg.difficulty === 3) fired.add('curveKingWin');
  return fired;
}
