// Team AI: formation shape that shifts with the ball, collective pressing, marking,
// triangle passing, score-aware strategy, and a goalkeeper who reads the shot.
import { PITCH } from './data.js';
import { clamp, dist, angleTo, angleDiff, randRange } from './util.js';

function homeOf(match, p) {
  const dir = match.teams[p.team].dir;
  const ballShift = clamp((match.ball.x - PITCH.cx) / PITCH.w, -0.5, 0.5);
  const fx = clamp(p.homeFx + ballShift * 0.36 * dir, 0.02, 0.97);
  return {
    x: dir > 0 ? PITCH.x + fx * PITCH.w : PITCH.right - fx * PITCH.w,
    y: PITCH.y + p.homeFy * PITCH.h + clamp((match.ball.y - PITCH.cy) * 0.18, -52, 52),
  };
}

/** How urgently a team presses: trailing late means hunting in packs. */
export function pressingIntensity(match, teamIdx) {
  const diff = match.teams[teamIdx].score - match.teams[1 - teamIdx].score;
  let press = teamIdx === 1 ? match.difficulty.press : 0.92;
  if (diff < 0 && match.clock > 65) press += 0.45;
  if (diff > 0 && match.clock > 75) press -= 0.3;
  return clamp(press, 0.35, 1.7);
}

/** The goalkeeper: tracks the ball, narrows the angle, dives reading the shot line. */
export function goalkeeperControl(match, keeper, dt) {
  const dir = match.teams[keeper.team].dir;
  const goalX = dir > 0 ? PITCH.x : PITCH.right;
  const ball = match.ball;
  const ballComing = ball.isShot && ball.shotTeam !== keeper.team;
  if (ballComing) {
    const t = (goalX - ball.x) / (ball.vx || 1);
    if (t > 0 && t < 0.85) {
      // Read the shot: predict where it crosses, with error that shrinks by difficulty.
      const targetY = clamp(keeper.readTargetY ?? (ball.y + ball.vy * t), PITCH.cy - PITCH.goalHalf - 8, PITCH.cy + PITCH.goalHalf + 8);
      if (keeper.dive <= 0 && Math.abs(targetY - keeper.y) > 20) {
        keeper.dive = 1;
        keeper.diveDir = Math.sign(targetY - keeper.y);
      }
      return { x: goalX + dir * 16, y: targetY, speed: 1.72, action: null };
    }
  }
  if (ball.owner && ball.owner.team !== keeper.team) {
    const carrierDist = Math.abs(ball.owner.x - goalX);
    if (carrierDist < 190 && Math.abs(ball.owner.y - PITCH.cy) < 170) {
      return { x: ball.owner.x, y: ball.owner.y, speed: 1.35, action: carrierDist < 120 ? { kind: 'tackle', slide: false } : null };
    }
  }
  if (ball.owner === keeper) {
    return { x: keeper.x, y: keeper.y, speed: 0, action: { kind: 'distribute' } };
  }
  const depth = clamp(Math.abs(ball.x - goalX) / PITCH.w, 0, 1) * 54 + 14;
  const y = clamp(PITCH.cy + (ball.y - PITCH.cy) * 0.42, PITCH.cy - PITCH.goalHalf + 6, PITCH.cy + PITCH.goalHalf - 6);
  return { x: goalX + dir * depth, y, speed: 0.92, action: null };
}

// Sorted-by-distance-to-ball teammates, cached per tick so 22 players do not re-sort.
function matesByBallDistance(match, teamIdx) {
  if (!match._aiCache || match._aiCache.at !== match.elapsed) {
    match._aiCache = { at: match.elapsed, sorted: [null, null] };
  }
  if (!match._aiCache.sorted[teamIdx]) {
    match._aiCache.sorted[teamIdx] = match.teams[teamIdx].players
      .filter((m) => !m.isKeeper)
      .sort((a, b) => dist(a.x, a.y, match.ball.x, match.ball.y) - dist(b.x, b.y, match.ball.x, match.ball.y));
  }
  return match._aiCache.sorted[teamIdx];
}

function nearestOpponent(match, p) {
  let best = null, bestD = Infinity;
  for (const opp of match.teams[1 - p.team].players) {
    const d = dist(p.x, p.y, opp.x, opp.y);
    if (d < bestD) { bestD = d; best = opp; }
  }
  return { opp: best, d: bestD };
}

/** On the ball: dribble at space, pass under pressure, shoot in range, cross from wide. */
function carrierDecision(match, p) {
  const dir = match.teams[p.team].dir;
  const goalX = dir > 0 ? PITCH.right : PITCH.x;
  const skill = p.team === 1 ? match.difficulty.aiSkill : 0.78;
  const { d: pressure } = nearestOpponent(match, p);
  const distGoal = Math.abs(goalX - p.x);
  const central = Math.abs(p.y - PITCH.cy) < 190;
  if (p.isKeeper) return { kind: 'distribute' };
  if (distGoal < 340 && central && match.rng() < (distGoal < 230 ? 0.97 : 0.72 + skill * 0.28)) {
    const corner = PITCH.cy + (match.rng() < 0.5 ? -1 : 1) * randRange(match.rng, 32, 52);
    const err = (1 - skill) * randRange(match.rng, -70, 70);
    return { kind: 'shoot', angle: angleTo(p.x, p.y, goalX, corner + err), power: clamp(1.15 - distGoal / 420, 0.45, 0.95) };
  }
  if (distGoal < 190 && !central) {
    // Wide and close: whip a cross toward the penalty spot.
    return { kind: 'cross', angle: angleTo(p.x, p.y, goalX - dir * 130, PITCH.cy + randRange(match.rng, -40, 40)) };
  }
  if (pressure < 74 && match.rng() < 0.55 + skill * 0.4) {
    const through = match.rng() < 0.3;
    return { kind: 'pass', angle: angleTo(p.x, p.y, p.x + dir * 300, PITCH.cy + randRange(match.rng, -160, 160)), through };
  }
  if (pressure < 44 && match.rng() < 0.5) {
    return { kind: 'pass', angle: p.facing, through: false };
  }
  return null;
}

/**
 * One AI player's intent for this tick: where to run, how fast, and any ball action.
 * The engine executes actions; this file only decides, so it stays easy to tune.
 */
export function aiControl(match, p, dt) {
  const ball = match.ball;
  const dir = match.teams[p.team].dir;
  if (p.isKeeper) return goalkeeperControl(match, p, dt);

  if (ball.owner === p) {
    p.decideAt -= dt;
    if (p.decideAt <= 0) {
      p.decideAt = randRange(match.rng, 0.16, 0.42) * (p.team === 1 ? match.difficulty.aiReact * 2.2 : 1);
      const action = carrierDecision(match, p);
      if (action) return { x: p.x, y: p.y, speed: 0.4, action };
    }
    // Dribble toward goal, veering away from the nearest marker.
    const { opp, d } = nearestOpponent(match, p);
    let ty = PITCH.cy + clamp((p.y - PITCH.cy) * 0.55, -150, 150);
    if (opp && d < 96) ty += (p.y < opp.y ? -1 : 1) * 90;
    const goalX = dir > 0 ? PITCH.right : PITCH.x;
    return { x: goalX - dir * 150, y: clamp(ty, PITCH.y + 30, PITCH.bottom - 30), speed: 0.96, action: null };
  }

  if (ball.receiver === p) {
    return { x: ball.x + ball.vx * 0.22, y: ball.y + ball.vy * 0.22, speed: 1.02, action: null };
  }

  const ourBall = ball.owner && ball.owner.team === p.team;
  const loose = !ball.owner;
  const home = homeOf(match, p);

  if (loose && !ball.isShot) {
    // Closest two chase a loose ball; the rest hold shape.
    const mates = matesByBallDistance(match, p.team);
    if (mates[0] === p || mates[1] === p) {
      return { x: ball.x + ball.vx * 0.25, y: ball.y + ball.vy * 0.25, speed: 1.05, action: null };
    }
    return { x: home.x, y: home.y, speed: 0.72, action: null };
  }

  if (ourBall) {
    // Support: push up, stretch wide, offer the triangle. Forwards make runs in behind.
    const push = p.idx >= 9 ? 150 : p.idx >= 5 ? 92 : 34;
    const stretch = (p.homeFy - 0.5) * 120;
    return {
      x: clamp(home.x + dir * push, PITCH.x + 20, PITCH.right - 20),
      y: clamp(home.y + stretch * 0.4, PITCH.y + 24, PITCH.bottom - 24),
      speed: 0.82, action: null,
    };
  }

  // Defending: nearest presses the carrier, second contains, others mark goal-side.
  const carrier = ball.owner;
  const mates = matesByBallDistance(match, p.team);
  const press = pressingIntensity(match, p.team);
  if (carrier && mates[0] === p) {
    const d = dist(p.x, p.y, carrier.x, carrier.y);
    const action = d < 38 && p.tackleCool <= 0 && match.rng() < 0.05 * press
      ? { kind: 'tackle', slide: d > 30 && match.rng() < 0.22 } : null;
    return { x: carrier.x + carrier.vx * 0.18, y: carrier.y + carrier.vy * 0.18, speed: 1.04 * Math.min(1.12, press), action };
  }
  if (carrier && mates[1] === p && press > 0.8) {
    const goalX = dir > 0 ? PITCH.x : PITCH.right;
    return { x: (carrier.x + goalX) / 2, y: (carrier.y + PITCH.cy) / 2, speed: 0.95, action: null };
  }
  // Mark the nearest opponent goal-side, blended with home shape.
  let mark = null, markD = Infinity;
  for (const opp of match.teams[1 - p.team].players) {
    if (opp.isKeeper) continue;
    const d = dist(home.x, home.y, opp.x, opp.y);
    if (d < markD) { markD = d; mark = opp; }
  }
  if (mark && markD < 210) {
    const goalX = dir > 0 ? PITCH.x : PITCH.right;
    return {
      x: home.x * 0.45 + (mark.x + (goalX - mark.x) * 0.14) * 0.55,
      y: home.y * 0.45 + mark.y * 0.55,
      speed: 0.84, action: null,
    };
  }
  return { x: home.x, y: home.y, speed: 0.76, action: null };
}

/** Pick a dive zone for an AI keeper facing a penalty: reads the run-up sometimes. */
export function keeperPenaltyGuess(match, keeperTeam, aimY) {
  const skill = keeperTeam === 1 ? match.difficulty.aiSkill : 0.7;
  if (match.rng() < skill * 0.42) return aimY + randRange(match.rng, -26, 26);
  const zones = [PITCH.cy - 44, PITCH.cy - 16, PITCH.cy, PITCH.cy + 16, PITCH.cy + 44];
  return zones[Math.floor(match.rng() * zones.length)];
}

export function aiPenaltyAim(match) {
  const skill = match.difficulty.aiSkill;
  const side = match.rng() < 0.5 ? -1 : 1;
  const y = PITCH.cy + side * randRange(match.rng, 24, 48 + skill * 6);
  return { y, power: randRange(match.rng, 0.55, 0.92), miss: match.rng() < (1 - skill) * 0.16 };
}

export { angleDiff };
