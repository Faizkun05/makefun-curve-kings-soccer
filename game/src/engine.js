// Match engine: ball physics with aftertouch curve, dribbling, passing, shooting,
// tackles and fouls, throw-ins, corners, free kicks, penalties, halves, the clock,
// crowd momentum and the Crowd Surge. Rendering and menus live elsewhere.
import { PITCH, TEAMS, STADIUMS, DIFFICULTIES, FORMATIONS, ROLE_NAMES, SURNAMES } from './data.js';
import { clamp, dist, angleTo, angleDiff, makeRng, randRange } from './util.js';
import { aiControl, goalkeeperControl } from './ai.js';

export const PHASE = {
  KICKOFF: 'kickoff', PLAY: 'play', GOAL: 'goal', RESTART: 'restart',
  PENALTY: 'penalty', HALFTIME: 'halftime', FULLTIME: 'fulltime',
};

function makePlayers(teamIdx, data, dir, rng) {
  const formation = FORMATIONS[data.form] || FORMATIONS['4-4-2'];
  return formation.map(([fx, fy], i) => {
    const homeX = dir > 0 ? PITCH.x + fx * PITCH.w : PITCH.right - fx * PITCH.w;
    const homeY = PITCH.y + fy * PITCH.h;
    return {
      team: teamIdx, idx: i, role: ROLE_NAMES[i], number: i + 1,
      name: SURNAMES[(teamIdx * 11 + i + Math.floor(rng() * 3)) % SURNAMES.length],
      x: homeX, y: homeY, vx: 0, vy: 0, homeFx: fx, homeFy: fy,
      facing: dir > 0 ? 0 : Math.PI, runPhase: rng() * 6.28, speedNow: 0,
      stamina: 1, stumble: 0, kickAnim: 0, celebrate: 0, dive: 0, diveDir: 0,
      decideAt: rng() * 0.3, intent: null, tackleCool: 0, isKeeper: i === 0,
      skin: ['#f2c79b', '#c68642', '#8d5524', '#ffdbac', '#a0663a'][(i + teamIdx * 2) % 5],
      hair: ['#201612', '#4a2c14', '#0c0c0c', '#7a4a21', '#d9d9d9', '#b3122e'][(i * 2 + teamIdx) % 6],
    };
  });
}

function freshTeamStats() {
  return { shots: 0, onTarget: 0, passes: 0, passesDone: 0, fouls: 0, corners: 0, tackles: 0, saves: 0, possession: 0 };
}

export function createMatch(cfg) {
  const rng = makeRng(cfg.seed || 7);
  const home = TEAMS[cfg.home], away = TEAMS[cfg.away];
  const match = {
    cfg, rng,
    stadium: STADIUMS[cfg.stadium], difficulty: DIFFICULTIES[cfg.difficulty],
    teams: [
      { data: home, dir: 1, score: 0, players: makePlayers(0, home, 1, rng), stats: freshTeamStats() },
      { data: away, dir: -1, score: 0, players: makePlayers(1, away, -1, rng), stats: freshTeamStats() },
    ],
    ball: { x: PITCH.cx, y: PITCH.cy, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, owner: null, lastTouch: 0, receiver: null, isShot: false, shotTeam: -1, shooter: null, curve: 0, fromFreeKick: false, trail: [], dead: false },
    phase: PHASE.KICKOFF, phaseT: 0, clock: 0, half: 1, elapsed: 0,
    banner: null, commentary: 'Welcome to the match!', commentaryT: 4,
    activeIdx: 9, charge: 0, charging: false,
    momentum: 35, surgeT: 0, events: [], particles: [], goalLog: [],
    lastPass: null, restart: null, penalty: null, scorer: null,
    kickoffTeam: 0, shake: 0, slowmo: 0, finished: false,
    userStats: { curveGoals: 0, assists: 0, freeKickGoals: 0, surgeGoals: 0, surges: 0 },
  };
  resetKickoff(match, 0, true);
  return match;
}

export function emit(match, type, data = {}) { match.events.push({ type, ...data }); }

export function say(match, text) { match.commentary = text; match.commentaryT = 4.5; }

export function formationHome(match, player) {
  const dir = match.teams[player.team].dir;
  const ballShift = clamp((match.ball.x - PITCH.cx) / PITCH.w, -0.5, 0.5);
  const fx = clamp(player.homeFx + ballShift * 0.34 * dir, 0.02, 0.97);
  const x = dir > 0 ? PITCH.x + fx * PITCH.w : PITCH.right - fx * PITCH.w;
  const y = PITCH.y + player.homeFy * PITCH.h + clamp((match.ball.y - PITCH.cy) * 0.16, -46, 46);
  return { x, y };
}

export function resetKickoff(match, teamIdx, first = false) {
  for (const team of match.teams) {
    for (const p of team.players) {
      const dir = team.dir;
      p.x = dir > 0 ? PITCH.x + p.homeFx * PITCH.w : PITCH.right - p.homeFx * PITCH.w;
      p.y = PITCH.y + p.homeFy * PITCH.h;
      if (p.idx === 9 && teamIdx === team.players[0].team) { p.x = PITCH.cx - dir * 14; p.y = PITCH.cy; }
      if (p.idx === 10 && teamIdx === team.players[0].team) { p.x = PITCH.cx - dir * 40; p.y = PITCH.cy + 34; }
      p.vx = 0; p.vy = 0; p.stumble = 0; p.celebrate = 0; p.dive = 0;
      p.facing = dir > 0 ? 0 : Math.PI;
    }
  }
  const taker = match.teams[teamIdx].players[9];
  Object.assign(match.ball, { x: PITCH.cx, y: PITCH.cy, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, owner: taker, receiver: null, isShot: false, curve: 0, fromFreeKick: false, trail: [], dead: false, lastTouch: teamIdx });
  match.activeIdx = teamIdx === 0 ? 9 : nearestUserPlayer(match);
  match.phase = PHASE.KICKOFF;
  match.phaseT = first ? 1.6 : 1.2;
  match.banner = first
    ? { title: `${match.teams[0].data.name} v ${match.teams[1].data.name}`, sub: `${match.stadium.name} · ${match.stadium.capacity} in attendance` }
    : { title: 'KICK OFF', sub: `${match.teams[teamIdx].data.name} restart` };
  match.charging = false; match.charge = 0;
}

export function nearestUserPlayer(match, excludeKeeper = true) {
  let best = 9, bestD = Infinity;
  for (const p of match.teams[0].players) {
    if (excludeKeeper && p.isKeeper) continue;
    const d = dist(p.x, p.y, match.ball.x, match.ball.y);
    if (d < bestD) { bestD = d; best = p.idx; }
  }
  return best;
}

function playerSpeed(match, p, sprinting) {
  const team = match.teams[p.team].data;
  let speed = 196 + (team.spd - 80) * 1.5 + (p.idx >= 9 ? 12 : 0);
  if (p.team === 1) speed *= match.difficulty.aiSpeed;
  if (match.ball.owner === p) speed *= 0.92;
  if (sprinting && p.stamina > 0.05) speed *= 1.34;
  if (match.stadium.weather === 'snow') speed *= 0.93;
  if (p.team === 0 && match.surgeT > 0) speed *= 1.08;
  if (p.stumble > 0) speed *= 0.35;
  return speed;
}

function movePlayer(match, p, dx, dy, speedScale, dt, sprinting = false) {
  const len = Math.hypot(dx, dy);
  const speed = playerSpeed(match, p, sprinting) * speedScale;
  let tx = 0, ty = 0;
  if (len > 0.01) { tx = (dx / len) * speed; ty = (dy / len) * speed; }
  const accel = p.isKeeper ? 9 : 7.5;
  p.vx += (tx - p.vx) * Math.min(1, accel * dt);
  p.vy += (ty - p.vy) * Math.min(1, accel * dt);
  p.x = clamp(p.x + p.vx * dt, PITCH.x - 34, PITCH.right + 34);
  p.y = clamp(p.y + p.vy * dt, PITCH.y - 30, PITCH.bottom + 30);
  p.speedNow = Math.hypot(p.vx, p.vy);
  if (p.speedNow > 24) {
    p.facing = Math.atan2(p.vy, p.vx);
    p.runPhase += dt * p.speedNow * 0.055;
  }
  if (sprinting && p.speedNow > 200) p.stamina = clamp(p.stamina - dt * 0.16, 0, 1);
  else p.stamina = clamp(p.stamina + dt * 0.045, 0, 1);
  p.stumble = Math.max(0, p.stumble - dt);
  p.kickAnim = Math.max(0, p.kickAnim - dt * 3.2);
  p.tackleCool = Math.max(0, p.tackleCool - dt);
  p.dive = Math.max(0, p.dive - dt * 1.6);
  p.celebrate = Math.max(0, p.celebrate - dt);
}

/** Short pass to the teammate best aligned with the aim; through=true leads him into space. */
export function passBall(match, from, aimAngle, through = false, forcedTarget = null) {
  const team = match.teams[from.team];
  let target = forcedTarget;
  if (!target) {
    let bestScore = -Infinity;
    for (const mate of team.players) {
      if (mate === from || mate.isKeeper) continue;
      const d = dist(from.x, from.y, mate.x, mate.y);
      if (d < 36) continue;
      const align = Math.cos(angleDiff(angleTo(from.x, from.y, mate.x, mate.y), aimAngle));
      const score = align * 2.2 - d / 900 + (through ? (mate.x - from.x) * team.dir / 700 : 0);
      if (score > bestScore) { bestScore = score; target = mate; }
    }
  }
  if (!target) return false;
  const lead = through ? 0.55 : 0.28;
  const tx = target.x + target.vx * lead + (through ? team.dir * 74 : 0);
  const ty = clamp(target.y + target.vy * lead, PITCH.y + 16, PITCH.bottom - 16);
  const d = dist(match.ball.x, match.ball.y, tx, ty);
  const speed = clamp(d * 1.85, 270, through ? 640 : 545);
  const a = angleTo(match.ball.x, match.ball.y, tx, ty);
  Object.assign(match.ball, {
    vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, vz: through ? 26 : 8,
    owner: null, receiver: target, isShot: false, spin: 0, curve: 0, lastTouch: from.team, fromFreeKick: false,
  });
  from.kickAnim = 1;
  from.facing = a;
  team.stats.passes++;
  match.lastPass = { team: from.team, from: from.idx, to: target.idx, at: match.elapsed };
  emit(match, 'pass', { team: from.team });
  if (from.team === 0) match.momentum = clamp(match.momentum + 1.2, 0, 100);
  return true;
}

/** A shot: power sets pace and height; spin (aftertouch) bends it in flight. */
export function shootBall(match, from, aimAngle, power, initialSpin = 0) {
  const team = match.teams[from.team];
  const surgeBoost = from.team === 0 && match.surgeT > 0 ? 1.15 : 1;
  const speed = (405 + power * 485) * surgeBoost;
  Object.assign(match.ball, {
    vx: Math.cos(aimAngle) * speed, vy: Math.sin(aimAngle) * speed,
    vz: 60 + power * power * 330, z: Math.max(match.ball.z, 2),
    owner: null, receiver: null, isShot: true, shotTeam: from.team, shooter: from,
    spin: initialSpin, curve: Math.abs(initialSpin) * 0.4, lastTouch: from.team,
  });
  from.kickAnim = 1;
  from.facing = aimAngle;
  // The defending keeper commits to a read of the shot as struck; aftertouch
  // applied in flight bends the ball away from that read and wrong-foots him.
  const defendingKeeper = match.teams[1 - from.team].players[0];
  const keeperSkill = defendingKeeper.team === 1 ? match.difficulty.aiSkill : 0.8;
  const goalLineX = team.dir > 0 ? PITCH.right : PITCH.x;
  const flightT = (goalLineX - match.ball.x) / (match.ball.vx || 1);
  defendingKeeper.readTargetY = flightT > 0
    ? match.ball.y + match.ball.vy * flightT + initialSpin * flightT * flightT * 90
      + randRange(match.rng, -1, 1) * (1 - keeperSkill) * 150
    : PITCH.cy;
  team.stats.shots++;
  const goalX = team.dir > 0 ? PITCH.right : PITCH.x;
  const t = (goalX - match.ball.x) / (match.ball.vx || 1);
  if (t > 0) {
    const yAtGoal = match.ball.y + match.ball.vy * t;
    if (Math.abs(yAtGoal - PITCH.cy) < PITCH.goalHalf + 26) team.stats.onTarget++;
  }
  emit(match, 'shoot', { team: from.team, power });
  if (from.team === 0) match.momentum = clamp(match.momentum + 5, 0, 100);
  say(match, from.team === 0 ? `${from.name} lets fly!` : `${from.name} shoots for ${team.data.short}!`);
}

function clearBall(match, from) {
  const team = match.teams[from.team];
  const a = angleTo(from.x, from.y, PITCH.cx + team.dir * 320, PITCH.cy + randRange(match.rng, -190, 190));
  Object.assign(match.ball, {
    vx: Math.cos(a) * 640, vy: Math.sin(a) * 640, vz: 190, owner: null, receiver: null,
    isShot: false, spin: 0, curve: 0, lastTouch: from.team, fromFreeKick: false,
  });
  from.kickAnim = 1;
  emit(match, 'clear', { team: from.team });
}

/** Tackle or slide: win the ball clean, or foul. Returns true if possession changed. */
export function attemptTackle(match, p, slide = false) {
  const ball = match.ball;
  if (p.tackleCool > 0 || match.phase !== PHASE.PLAY) return false;
  p.tackleCool = slide ? 1.15 : 0.7;
  p.kickAnim = 1;
  const owner = ball.owner;
  const reach = slide ? 52 : 38;
  const d = dist(p.x, p.y, ball.x, ball.y);
  const lunge = slide ? 300 : 190;
  const a = angleTo(p.x, p.y, ball.x, ball.y);
  p.vx += Math.cos(a) * lunge; p.vy += Math.sin(a) * lunge;
  emit(match, 'tackle', { team: p.team, slide });
  if (!owner || owner.team === p.team) {
    if (!owner && d < reach + 16 && ball.z < 26) { gainPossession(match, p); return true; }
    if (slide) p.stumble = Math.max(p.stumble, 0.55);
    return false;
  }
  const behind = Math.cos(angleDiff(angleTo(owner.x, owner.y, p.x, p.y), owner.facing)) < -0.25;
  const skill = p.team === 1 ? match.difficulty.aiSkill : 0.78;
  const winChance = clamp((slide ? 0.62 : 0.74) * skill + (behind ? -0.22 : 0.08) - Math.max(0, d - 24) / 90, 0.05, 0.93);
  if (d <= reach && match.rng() < winChance) {
    owner.stumble = 0.5;
    gainPossession(match, p);
    match.teams[p.team].stats.tackles++;
    say(match, `${p.name} wins it back for ${match.teams[p.team].data.short}!`);
    if (p.team === 0) match.momentum = clamp(match.momentum + 3.5, 0, 100);
    return true;
  }
  const foulChance = slide ? (behind ? 0.42 : 0.2) : (behind ? 0.26 : 0.07);
  if (d <= reach + 22 && match.rng() < foulChance) {
    commitFoul(match, p, owner);
    return false;
  }
  p.stumble = Math.max(p.stumble, slide ? 0.8 : 0.4);
  return false;
}

function commitFoul(match, offender, victim) {
  const team = match.teams[offender.team];
  team.stats.fouls++;
  emit(match, 'foul', { team: offender.team });
  const attackDir = match.teams[victim.team].dir;
  const goalX = attackDir > 0 ? PITCH.right : PITCH.x;
  const inBox = Math.abs(match.ball.x - goalX) < 150 && Math.abs(match.ball.y - PITCH.cy) < 150;
  if (inBox) {
    startPenalty(match, victim.team, offender);
    return;
  }
  say(match, `Foul by ${offender.name}. Free kick ${match.teams[victim.team].data.short}.`);
  beginRestart(match, {
    kind: 'freekick', team: victim.team, x: match.ball.x, y: match.ball.y,
    title: 'FREE KICK', sub: `${match.teams[victim.team].data.name} · bend it round the wall`,
  });
}

export function gainPossession(match, p) {
  const ball = match.ball;
  const wasPass = ball.receiver === p && match.lastPass && match.lastPass.team === p.team;
  if (wasPass) match.teams[p.team].stats.passesDone++;
  Object.assign(ball, { owner: p, receiver: null, isShot: false, spin: 0, vx: 0, vy: 0, vz: 0, z: 0, lastTouch: p.team });
  if (p.team === 0 && !p.isKeeper) match.activeIdx = p.idx;
}

function beginRestart(match, restart) {
  match.restart = restart;
  match.phase = PHASE.RESTART;
  match.phaseT = 1.5;
  match.banner = { title: restart.title, sub: restart.sub };
  match.ball.owner = null; match.ball.receiver = null; match.ball.isShot = false;
  match.ball.vx = 0; match.ball.vy = 0; match.ball.vz = 0; match.ball.z = 0;
  match.ball.x = clamp(restart.x, PITCH.x + 8, PITCH.right - 8);
  match.ball.y = clamp(restart.y, PITCH.y + 8, PITCH.bottom - 8);
  match.charging = false; match.charge = 0;
}

function finishRestart(match) {
  const r = match.restart;
  const team = match.teams[r.team];
  let taker = null, bestD = Infinity;
  for (const p of team.players) {
    if (p.isKeeper && r.kind !== 'goalkick') continue;
    const d = dist(p.x, p.y, match.ball.x, match.ball.y);
    if (d < bestD) { bestD = d; taker = p; }
  }
  taker.x = match.ball.x - team.dir * 18;
  taker.y = match.ball.y;
  taker.facing = team.dir > 0 ? 0 : Math.PI;
  gainPossession(match, taker);
  match.ball.fromFreeKick = r.kind === 'freekick';
  if (r.kind === 'corner') team.stats.corners++;
  // Push opponents back from the restart spot.
  for (const p of match.teams[1 - r.team].players) {
    const d = dist(p.x, p.y, match.ball.x, match.ball.y);
    if (d < 86 && !p.isKeeper) {
      const a = angleTo(match.ball.x, match.ball.y, p.x, p.y);
      p.x = match.ball.x + Math.cos(a) * 88;
      p.y = clamp(match.ball.y + Math.sin(a) * 88, PITCH.y + 14, PITCH.bottom - 14);
    }
  }
  if (r.kind === 'freekick') buildWall(match, r);
  match.phase = PHASE.PLAY;
  match.banner = null;
  match.restart = null;
}

function buildWall(match, r) {
  const defendTeam = match.teams[1 - r.team];
  const goalX = match.teams[r.team].dir > 0 ? PITCH.right : PITCH.x;
  if (Math.abs(match.ball.x - goalX) > 330) return;
  const wall = defendTeam.players.filter((p) => !p.isKeeper)
    .sort((a, b) => dist(a.x, a.y, match.ball.x, match.ball.y) - dist(b.x, b.y, match.ball.x, match.ball.y))
    .slice(0, 3);
  const a = angleTo(match.ball.x, match.ball.y, goalX, PITCH.cy);
  wall.forEach((p, i) => {
    p.x = match.ball.x + Math.cos(a) * 92;
    p.y = match.ball.y + Math.sin(a) * 92 + (i - 1) * 24;
    p.facing = a + Math.PI;
  });
}

function startPenalty(match, attackingTeam, offender) {
  const dir = match.teams[attackingTeam].dir;
  const goalX = dir > 0 ? PITCH.right : PITCH.x;
  const spotX = goalX - dir * 118;
  match.phase = PHASE.PENALTY;
  match.phaseT = 2.0;
  match.banner = { title: 'PENALTY!', sub: `${match.teams[attackingTeam].data.name} · ${offender.name} brings him down in the box` };
  match.penalty = { team: attackingTeam, spotX, spotY: PITCH.cy, state: 'walkup', t: 0, aimY: PITCH.cy, power: 0 };
  match.ball.owner = null; match.ball.receiver = null; match.ball.isShot = false;
  match.ball.x = spotX; match.ball.y = PITCH.cy; match.ball.vx = 0; match.ball.vy = 0; match.ball.z = 0;
  emit(match, 'penalty', { team: attackingTeam });
  say(match, 'Penalty! The referee points to the spot.');
}

function scoreGoal(match, scoringTeam) {
  const team = match.teams[scoringTeam];
  team.score++;
  const scorer = match.ball.shooter;
  match.scorer = scorer;
  const isCurve = match.ball.curve > 0.55;
  const isFreeKick = match.ball.fromFreeKick;
  const assist = match.lastPass && match.lastPass.team === scoringTeam && scorer && match.lastPass.to === scorer.idx && match.elapsed - match.lastPass.at < 7;
  match.goalLog.push({
    team: scoringTeam, minute: Math.max(1, Math.round(match.clock)),
    scorer: scorer ? scorer.name : 'Own goal', curve: isCurve, freeKick: isFreeKick,
    score: [match.teams[0].score, match.teams[1].score],
  });
  if (scoringTeam === 0) {
    if (isCurve) match.userStats.curveGoals++;
    if (isFreeKick) match.userStats.freeKickGoals++;
    if (assist) match.userStats.assists++;
    if (match.surgeT > 0) match.userStats.surgeGoals++;
    match.momentum = clamp(match.momentum + 26, 0, 100);
  } else {
    match.momentum = clamp(match.momentum - 22, 0, 100);
  }
  match.phase = PHASE.GOAL;
  match.phaseT = 3.0;
  match.banner = {
    title: scoringTeam === 0 ? 'GOAL!' : 'GOAL',
    sub: `${scorer ? scorer.name : ''}${isCurve ? ' · AFTERTOUCH CURVE!' : ''} · ${match.teams[0].data.short} ${match.teams[0].score}–${match.teams[1].score} ${match.teams[1].data.short}`,
  };
  if (scorer) scorer.celebrate = 2.8;
  for (const p of team.players) if (!p.isKeeper) p.celebrate = Math.max(p.celebrate, 1.6);
  match.shake = scoringTeam === 0 ? 7 : 3;
  match.slowmo = 0.55;
  spawnConfetti(match, match.ball.x, match.ball.y, team.data);
  emit(match, 'goal', { team: scoringTeam, curve: isCurve });
  say(match, isCurve ? 'It bends away from the keeper and in! Pure aftertouch!' : `Goal for ${team.data.name}!`);
  match.ball.isShot = false;
}

export function spawnConfetti(match, x, y, teamData) {
  const colors = [teamData.shirt, teamData.shirt2, '#ffd94d', '#ffffff'];
  for (let i = 0; i < 90; i++) {
    match.particles.push({
      x, y, vx: randRange(match.rng, -190, 190), vy: randRange(match.rng, -260, -40),
      life: randRange(match.rng, 0.9, 2.0), color: colors[i % colors.length],
      size: randRange(match.rng, 2.5, 5.5), rot: match.rng() * 6.28,
    });
  }
}

/** Ball flight: friction, bounce, aftertouch spin bending the path, wind in the Gale Arena. */
function stepBall(match, dt, input) {
  const ball = match.ball;
  if (ball.owner) {
    const o = ball.owner;
    const dribbleDist = 17 + Math.min(10, o.speedNow * 0.03);
    ball.x = o.x + Math.cos(o.facing) * dribbleDist;
    ball.y = o.y + Math.sin(o.facing) * dribbleDist;
    ball.z = 0; ball.vx = o.vx; ball.vy = o.vy;
    ball.trail.length = 0;
    return;
  }
  // Aftertouch: while your shot flies, A/D (or Q/E) bends it. This is the signature mechanic.
  if (ball.isShot && ball.shotTeam === 0 && input && input.aftertouch) {
    ball.spin = clamp(ball.spin + input.aftertouch * dt * 2.6, -1.6, 1.6);
    ball.curve += Math.abs(input.aftertouch) * dt * 1.15;
  }
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 1 && ball.spin !== 0) {
    const bend = ball.spin * (ball.isShot ? 340 : 120);
    ball.vx += (-ball.vy / speed) * bend * dt;
    ball.vy += (ball.vx / speed) * bend * dt;
    if (ball.isShot) ball.curve += Math.abs(ball.spin) * dt * 0.35;
  }
  if (match.stadium.weather === 'wind' && ball.z > 18) ball.vy += 26 * dt;
  const friction = ball.z > 2 ? 0.12 : match.stadium.weather === 'rain' ? 0.55 : match.stadium.weather === 'snow' ? 1.25 : 0.85;
  const drag = Math.exp(-friction * dt);
  ball.vx *= drag; ball.vy *= drag;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (ball.z > 0 || ball.vz > 0) {
    ball.vz -= 620 * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      if (ball.vz < -130) { ball.vz = -ball.vz * 0.42; emit(match, 'bounce'); }
      else ball.vz = 0;
    }
  }
  ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
  if (ball.trail.length > 26) ball.trail.shift();
  if (speed < 26 && !ball.isShot) { ball.receiver = null; }
}

function checkBallEvents(match) {
  const ball = match.ball;
  if (match.phase !== PHASE.PLAY && match.phase !== PHASE.PENALTY) return;
  // Goals: cross either goal line inside the posts, under the bar.
  for (const side of [0, 1]) {
    const goalX = side === 0 ? PITCH.x : PITCH.right;
    const crossed = side === 0 ? ball.x < goalX - 4 : ball.x > goalX + 4;
    if (!crossed) continue;
    const inMouth = Math.abs(ball.y - PITCH.cy) < PITCH.goalHalf;
    if (inMouth && ball.z < 64) {
      // The team attacking this goal scores; an own goal credits the other side.
      const scoring = match.teams[0].dir > 0 ? (side === 1 ? 0 : 1) : (side === 0 ? 0 : 1);
      ball.x = side === 0 ? goalX - 18 : goalX + 18;
      ball.vx *= 0.25; ball.vy *= 0.25;
      emit(match, 'net');
      scoreGoal(match, scoring);
      return;
    }
    if (inMouth && ball.z >= 64) {
      emit(match, 'overbar');
      say(match, 'Over the bar! Too much height on it.');
    }
    // Post or bar deflection.
    const nearPost = Math.abs(Math.abs(ball.y - PITCH.cy) - PITCH.goalHalf) < 9 && ball.z < 70;
    if (nearPost && !ball.dead) {
      ball.vx = -ball.vx * 0.55;
      ball.vy += (ball.y < PITCH.cy ? -1 : 1) * 130;
      ball.spin *= 0.4;
      ball.dead = true;
      emit(match, 'post');
      say(match, 'Off the post! So close!');
      return;
    }
    // Behind for a corner or goal kick.
    const attackingTeam = match.teams[0].dir > 0 ? (side === 1 ? 0 : 1) : (side === 0 ? 0 : 1);
    if (ball.lastTouch !== attackingTeam) {
      const cornerY = ball.y < PITCH.cy ? PITCH.y + 14 : PITCH.bottom - 14;
      say(match, `Corner to ${match.teams[attackingTeam].data.short}.`);
      beginRestart(match, { kind: 'corner', team: attackingTeam, x: side === 0 ? PITCH.x + 14 : PITCH.right - 14, y: cornerY, title: 'CORNER', sub: `${match.teams[attackingTeam].data.name} · whip it in with curve` });
    } else {
      say(match, 'Goal kick.');
      beginRestart(match, { kind: 'goalkick', team: 1 - attackingTeam, x: side === 0 ? PITCH.x + 66 : PITCH.right - 66, y: PITCH.cy, title: 'GOAL KICK', sub: match.teams[1 - attackingTeam].data.name });
    }
    return;
  }
  // Throw-in off either touchline.
  if (ball.y < PITCH.y - 6 || ball.y > PITCH.bottom + 6) {
    const team = 1 - ball.lastTouch;
    say(match, `Throw-in ${match.teams[team].data.short}.`);
    beginRestart(match, {
      kind: 'throwin', team,
      x: clamp(ball.x, PITCH.x + 30, PITCH.right - 30),
      y: ball.y < PITCH.cy ? PITCH.y + 12 : PITCH.bottom - 12,
      title: 'THROW-IN', sub: match.teams[team].data.name,
    });
  }
}

function checkPickupsAndBlocks(match) {
  const ball = match.ball;
  if (ball.owner || match.phase !== PHASE.PLAY) return;
  const speed = Math.hypot(ball.vx, ball.vy);
  for (const team of match.teams) {
    for (const p of team.players) {
      const d = dist(p.x, p.y, ball.x, ball.y);
      if (p.isKeeper && ball.isShot && ball.shotTeam !== p.team) {
        const reach = p.dive > 0 ? 45 : 31;
        if (d < reach && ball.z < 54) {
          team.stats.saves++;
          emit(match, 'save', { team: p.team });
          say(match, p.team === 0 ? 'What a save from your keeper!' : 'Saved! The keeper read it all the way.');
          if (speed > 620 || match.rng() < 0.45) {
            // Parried away for a possible rebound or corner.
            const a = angleTo(ball.x, ball.y, ball.x + team.dir * 260, ball.y + (ball.y < PITCH.cy ? -220 : 220));
            ball.vx = Math.cos(a) * 430; ball.vy = Math.sin(a) * 430; ball.vz = 120;
            ball.isShot = false; ball.receiver = null; ball.lastTouch = p.team; ball.spin = 0;
            p.dive = 1; p.diveDir = Math.sign(ball.y - p.y) || 1;
          } else {
            gainPossession(match, p);
          }
          return;
        }
        continue;
      }
      const controlRadius = ball.receiver === p ? 23 : 15;
      if (d < controlRadius && ball.z < 30) {
        if (ball.isShot && ball.shotTeam !== p.team) {
          // Blocked by a defender's body.
          emit(match, 'block', { team: p.team });
          say(match, 'Blocked! The defender throws himself in the way.');
          ball.vx = -ball.vx * 0.32 + randRange(match.rng, -90, 90);
          ball.vy = -ball.vy * 0.32 + randRange(match.rng, -140, 140);
          ball.isShot = false; ball.lastTouch = p.team; ball.spin = 0;
          return;
        }
        if (speed < 420 || ball.receiver === p) {
          if (ball.receiver && ball.receiver !== p && ball.receiver.team !== p.team) {
            say(match, `${p.name} intercepts!`);
            if (p.team === 0) match.momentum = clamp(match.momentum + 3, 0, 100);
          }
          gainPossession(match, p);
          return;
        }
        // Too hot to control: it bounces off him.
        ball.vx *= 0.45; ball.vy *= 0.45; ball.lastTouch = p.team; ball.receiver = null;
        return;
      }
    }
  }
}

function executeAiAction(match, p, action) {
  if (!action) return;
  if (action.kind === 'pass') passBall(match, p, action.angle, action.through);
  else if (action.kind === 'cross') passBall(match, p, action.angle, false,
    match.teams[p.team].players.filter((m) => m.idx >= 9).sort((a, b) => Math.abs(a.y - PITCH.cy) - Math.abs(b.y - PITCH.cy))[0]);
  else if (action.kind === 'shoot') shootBall(match, p, action.angle, action.power, randRange(match.rng, -0.25, 0.25));
  else if (action.kind === 'tackle') attemptTackle(match, p, action.slide);
  else if (action.kind === 'distribute') {
    if (match.rng() < 0.55) passBall(match, p, angleTo(p.x, p.y, PITCH.cx, p.y + randRange(match.rng, -150, 150)), false);
    else clearBall(match, p);
  }
}

function userControl(match, input, dt) {
  const ball = match.ball;
  const active = match.teams[0].players[match.activeIdx];
  if (input.switchPressed && ball.owner !== active) {
    match.activeIdx = nearestUserPlayer(match);
  }
  const me = match.teams[0].players[match.activeIdx];
  movePlayer(match, me, input.moveX, input.moveY, 1, dt, input.sprint);
  const keeper = match.teams[0].players[0];
  if (ball.owner === keeper && (input.passPressed || input.throughPressed)) {
    passBall(match, keeper, Math.atan2(input.aimY - ball.y, input.aimX - ball.x), input.throughPressed);
    return;
  }
  if (ball.owner === me) {
    const aim = Math.atan2(input.aimY - ball.y, input.aimX - ball.x);
    if (input.passPressed) passBall(match, me, aim, false);
    else if (input.throughPressed) passBall(match, me, aim, true);
    else if (input.shootHeld) {
      match.charging = true;
      match.charge = clamp(match.charge + dt / 0.85, 0, 1);
    } else if (input.shootReleased && match.charging) {
      shootBall(match, me, aim, 0.25 + match.charge * 0.75, input.aftertouch * 0.55);
      match.charging = false; match.charge = 0;
    }
    if (!input.shootHeld && !input.shootReleased) { match.charging = false; match.charge = 0; }
  } else {
    match.charging = false; match.charge = 0;
    if (input.tacklePressed) attemptTackle(match, me, false);
    else if (input.slidePressed) attemptTackle(match, me, true);
  }
}

function stepPenalty(match, dt, input) {
  const pen = match.penalty;
  const ball = match.ball;
  pen.t += dt;
  const takerTeam = match.teams[pen.team];
  const taker = takerTeam.players[9];
  const keeper = match.teams[1 - pen.team].players[0];
  const dir = takerTeam.dir;
  const goalX = dir > 0 ? PITCH.right : PITCH.x;
  taker.x = pen.spotX - dir * 46; taker.y = pen.spotY + 26; taker.facing = dir > 0 ? 0 : Math.PI;
  keeper.x = goalX - dir * 8;
  if (pen.state === 'walkup') {
    keeper.y = PITCH.cy + Math.sin(match.elapsed * 2.4) * 16;
    if (pen.t > 1.7) { pen.state = 'aim'; pen.t = 0; match.banner = null; say(match, pen.team === 0 ? 'Aim with the mouse, hold and release to strike. Bend it!' : `${taker.name} steps up...`); }
    return;
  }
  if (pen.state === 'aim') {
    if (pen.team === 0) {
      pen.aimY = clamp(input.aimY, PITCH.cy - PITCH.goalHalf - 30, PITCH.cy + PITCH.goalHalf + 30);
      if (input.shootHeld) pen.power = clamp(pen.power + dt / 0.8, 0, 1);
      if (input.shootReleased && pen.power > 0.05) {
        const angle = angleTo(ball.x, ball.y, goalX, pen.aimY);
        shootBall(match, taker, angle, 0.35 + pen.power * 0.6, input.aftertouch * 0.6);
        keeper.readError = Math.random() < 0.5 ? -1 : 1;
        pen.state = 'flight'; pen.t = 0;
      }
    } else {
      // AI taker after a short run-up; the user keeper dives with A/D or the mouse side.
      if (pen.t > 1.15) {
        const skill = match.difficulty.aiSkill;
        const side = match.rng() < 0.5 ? -1 : 1;
        const aimY = PITCH.cy + side * randRange(match.rng, 26, 44 + skill * 8);
        const angle = angleTo(ball.x, ball.y, goalX, aimY);
        shootBall(match, taker, angle, randRange(match.rng, 0.6, 0.95), randRange(match.rng, -0.4, 0.4));
        pen.state = 'flight'; pen.t = 0;
        pen.userDiveY = clamp(input.aimY, PITCH.cy - PITCH.goalHalf, PITCH.cy + PITCH.goalHalf);
      }
    }
    return;
  }
  if (pen.state === 'flight') {
    stepBall(match, dt, input);
    // Keeper dive toward the read line.
    const t = (goalX - ball.x) / (ball.vx || 1);
    let targetY;
    if (pen.team === 0) {
      const skill = match.difficulty.aiSkill;
      const read = match.rng() < skill * 0.5;
      targetY = read ? ball.y + ball.vy * Math.max(0, t) : PITCH.cy + (pen.guessY ?? (pen.guessY = PITCH.cy + (match.rng() < 0.5 ? -40 : 40)));
    } else {
      targetY = pen.userDiveY ?? PITCH.cy;
    }
    keeper.y += clamp(targetY - keeper.y, -560 * dt, 560 * dt);
    keeper.dive = 1; keeper.diveDir = Math.sign(targetY - keeper.y) || 1;
    if (dist(keeper.x, keeper.y, ball.x, ball.y) < 40 && ball.z < 72) {
      match.teams[1 - pen.team].stats.saves++;
      emit(match, 'save', { team: 1 - pen.team });
      say(match, 'Saved! The keeper guesses right!');
      ball.vx = -ball.vx * 0.3; ball.vy += (ball.y < PITCH.cy ? -240 : 240); ball.isShot = false;
      pen.state = 'done'; pen.t = 0;
      return;
    }
    const crossed = dir > 0 ? ball.x > PITCH.right + 4 : ball.x < PITCH.x - 4;
    if (crossed) {
      if (Math.abs(ball.y - PITCH.cy) < PITCH.goalHalf && ball.z < 64) {
        emit(match, 'net');
        if (pen.team === 0) match.userStats.penaltiesScored = (match.userStats.penaltiesScored || 0) + 1;
        scoreGoal(match, pen.team);
        match.penalty = null;
        return;
      }
      say(match, 'Wide! He drags the penalty past the post.');
      pen.state = 'done'; pen.t = 0;
      return;
    }
    if (pen.t > 2.2) { pen.state = 'done'; pen.t = 0; }
    return;
  }
  if (pen.state === 'done' && pen.t > 1.4) {
    match.penalty = null;
    beginRestart(match, { kind: 'goalkick', team: 1 - pen.team, x: goalX - dir * 66, y: PITCH.cy, title: 'GOAL KICK', sub: match.teams[1 - pen.team].data.name });
  }
}

/** Advance the whole match one tick. Input is the user's keyboard/mouse state. */
export function stepMatch(match, dt, input) {
  match.elapsed += dt;
  match.commentaryT = Math.max(0, match.commentaryT - dt);
  match.shake = Math.max(0, match.shake - dt * 14);
  for (const particle of match.particles) {
    particle.life -= dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += 330 * dt;
    particle.rot += dt * 7;
  }
  match.particles = match.particles.filter((p) => p.life > 0);

  if (match.phase === PHASE.PLAY || match.phase === PHASE.GOAL) {
    const minutesPerSecond = 90 / (match.cfg.durationMin * 60);
    match.clock += dt * minutesPerSecond;
  }
  if (match.surgeT > 0) {
    match.surgeT -= dt;
    match.momentum = clamp(match.surgeT / 15 * 100, 0, 100);
    if (match.surgeT <= 0) match.momentum = 30;
  } else if (match.momentum >= 100 && match.phase === PHASE.PLAY) {
    match.surgeT = 15;
    match.userStats.surges++;
    emit(match, 'surge');
    say(match, 'CROWD SURGE! The stadium lifts your team — faster legs, fiercer shots!');
    spawnConfetti(match, PITCH.cx, PITCH.y + 40, match.teams[0].data);
  }

  const ball = match.ball;
  if (ball.owner) match.teams[ball.owner.team].stats.possession += dt;

  switch (match.phase) {
    case PHASE.KICKOFF:
    case PHASE.RESTART:
    case PHASE.GOAL:
    case PHASE.HALFTIME: {
      match.phaseT -= dt;
      // Players drift back toward shape while the banner shows.
      for (const team of match.teams) {
        for (const p of team.players) {
          if (match.phase === PHASE.GOAL && p.celebrate > 0) {
            movePlayer(match, p, Math.cos(p.idx * 2.4), Math.sin(p.idx * 2.4) - 0.4, 0.55, dt);
          } else {
            const home = formationHome(match, p);
            movePlayer(match, p, home.x - p.x, home.y - p.y, dist(p.x, p.y, home.x, home.y) > 60 ? 0.8 : 0.25, dt);
          }
        }
      }
      if (match.phase === PHASE.GOAL) stepBall(match, dt, input);
      if (match.phaseT <= 0) {
        if (match.phase === PHASE.GOAL) {
          const conceding = 1 - match.goalLog[match.goalLog.length - 1].team;
          if (checkClockEnd(match)) break;
          resetKickoff(match, conceding);
        } else if (match.phase === PHASE.RESTART) finishRestart(match);
        else if (match.phase === PHASE.HALFTIME) resetKickoff(match, 1 - match.kickoffTeam);
        else { match.phase = PHASE.PLAY; match.banner = null; emit(match, 'whistle', { count: 1 }); }
      }
      break;
    }
    case PHASE.PENALTY:
      stepPenalty(match, dt, input);
      for (const team of match.teams) {
        for (const p of team.players) {
          if (p.idx === 9 && p.team === (match.penalty ? match.penalty.team : -1)) continue;
          if (p.isKeeper) continue;
          const home = formationHome(match, p);
          movePlayer(match, p, home.x - p.x, home.y - p.y, 0.4, dt);
        }
      }
      break;
    case PHASE.PLAY: {
      userControl(match, input, dt);
      for (const team of match.teams) {
        for (const p of team.players) {
          if (p.team === 0 && p.idx === match.activeIdx) continue;
          const intent = aiControl(match, p, dt);
          movePlayer(match, p, intent.x - p.x, intent.y - p.y, intent.speed, dt, intent.speed > 1);
          if (intent.action && (ball.owner === p || intent.action.kind === 'tackle')) executeAiAction(match, p, intent.action);
        }
      }
      // Gentle separation so players do not stack into one blob.
      const all = [...match.teams[0].players, ...match.teams[1].players];
      for (let i = 0; i < all.length; i++) {
        for (let j = i + 1; j < all.length; j++) {
          const a = all[i], b = all[j];
          const dx = b.x - a.x, dy = b.y - a.y;
          const d = Math.hypot(dx, dy);
          if (d > 0.01 && d < 20) {
            const push = (20 - d) * 0.32;
            a.x -= (dx / d) * push; a.y -= (dy / d) * push;
            b.x += (dx / d) * push; b.y += (dy / d) * push;
          }
        }
      }
      stepBall(match, dt, input);
      checkPickupsAndBlocks(match);
      checkBallEvents(match);
      if (match.phase === PHASE.PLAY) checkClockEnd(match);
      break;
    }
    case PHASE.FULLTIME:
      break;
  }
}

function checkClockEnd(match) {
  if (match.half === 1 && match.clock >= 45) {
    match.half = 2;
    match.teams[0].dir = -1;
    match.teams[1].dir = 1;
    match.phase = PHASE.HALFTIME;
    match.phaseT = 3.2;
    match.banner = { title: 'HALF TIME', sub: `${match.teams[0].data.short} ${match.teams[0].score}–${match.teams[1].score} ${match.teams[1].data.short} · teams switch ends` };
    emit(match, 'whistle', { count: 2 });
    say(match, 'Half time. A breath, a team talk, then we go again.');
    return true;
  }
  if (match.half === 2 && match.clock >= 90) {
    match.clock = 90;
    match.phase = PHASE.FULLTIME;
    match.finished = true;
    match.banner = { title: 'FULL TIME', sub: `${match.teams[0].data.name} ${match.teams[0].score}–${match.teams[1].score} ${match.teams[1].data.name}` };
    emit(match, 'whistle', { count: 3 });
    emit(match, 'fulltime');
    say(match, 'Full time!');
    return true;
  }
  return false;
}

export function matchMinute(match) {
  return Math.min(90, Math.floor(match.clock) + (match.clock > 0 ? 1 : 0));
}

export function possessionShare(match, teamIdx) {
  const a = match.teams[0].stats.possession, b = match.teams[1].stats.possession;
  if (a + b < 0.1) return 50;
  return Math.round((teamIdx === 0 ? a : b) / (a + b) * 100);
}
