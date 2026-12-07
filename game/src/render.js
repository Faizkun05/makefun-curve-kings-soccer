// Match rendering: floodlit stadium, animated crowd, striped pitch with full markings,
// netted goals, patterned kits with numbers, the bending ball trail, weather and HUD.
import { PITCH, VIEW } from './data.js';
import { clamp, makeRng } from './util.js';
import { PHASE, matchMinute, possessionShare } from './engine.js';

let pitchCache = null;
let pitchCacheKey = '';

function rounded(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function drawCrest(ctx, team, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  const s = size;
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.55);
  ctx.lineTo(s * 0.46, -s * 0.38);
  ctx.lineTo(s * 0.46, s * 0.08);
  ctx.quadraticCurveTo(s * 0.46, s * 0.42, 0, s * 0.58);
  ctx.quadraticCurveTo(-s * 0.46, s * 0.42, -s * 0.46, s * 0.08);
  ctx.lineTo(-s * 0.46, -s * 0.38);
  ctx.closePath();
  ctx.fillStyle = team.shirt;
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = team.shirt2;
  if (team.pattern === 'stripes') { for (let i = -2; i < 3; i++) ctx.fillRect(i * s * 0.22 - s * 0.06, -s * 0.6, s * 0.12, s * 1.2); }
  else if (team.pattern === 'hoops') { for (let i = -2; i < 3; i++) ctx.fillRect(-s * 0.5, i * s * 0.24 - s * 0.06, s, s * 0.12); }
  else if (team.pattern === 'sash') { ctx.save(); ctx.rotate(-0.6); ctx.fillRect(-s * 0.7, -s * 0.11, s * 1.4, s * 0.22); ctx.restore(); }
  else if (team.pattern === 'halves') ctx.fillRect(0, -s * 0.6, s * 0.5, s * 1.2);
  else if (team.pattern === 'chevron') { ctx.beginPath(); ctx.moveTo(-s * 0.5, s * 0.05); ctx.lineTo(0, -s * 0.28); ctx.lineTo(s * 0.5, s * 0.05); ctx.lineTo(s * 0.5, s * 0.26); ctx.lineTo(0, -s * 0.07); ctx.lineTo(-s * 0.5, s * 0.26); ctx.closePath(); ctx.fill(); }
  ctx.restore();
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = Math.max(1.4, size * 0.05);
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.55); ctx.lineTo(s * 0.46, -s * 0.38); ctx.lineTo(s * 0.46, s * 0.08);
  ctx.quadraticCurveTo(s * 0.46, s * 0.42, 0, s * 0.58);
  ctx.quadraticCurveTo(-s * 0.46, s * 0.42, -s * 0.46, s * 0.08);
  ctx.lineTo(-s * 0.46, -s * 0.38); ctx.closePath(); ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = `900 ${Math.max(8, s * 0.34)}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.65)'; ctx.shadowBlur = 3;
  ctx.fillText(team.short, 0, s * 0.02);
  ctx.restore();
}

function buildPitchLayer(stadium) {
  const canvas = document.createElement('canvas');
  canvas.width = VIEW.width; canvas.height = VIEW.height;
  const ctx = canvas.getContext('2d');
  const rng = makeRng(stadium.name.length * 977 + stadium.capacity.length);
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, stadium.sky[0]);
  sky.addColorStop(1, stadium.sky[1]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Stands: tiered crowd dots on all four sides, denser behind the goals.
  const crowdBand = (x, y, w, h, density) => {
    ctx.fillStyle = 'rgba(8,10,20,0.55)';
    ctx.fillRect(x, y, w, h);
    const n = Math.floor(w * h * density);
    for (let i = 0; i < n; i++) {
      ctx.fillStyle = stadium.crowd[Math.floor(rng() * stadium.crowd.length)];
      ctx.globalAlpha = 0.55 + rng() * 0.45;
      const px = x + rng() * w, py = y + rng() * h;
      ctx.beginPath(); ctx.arc(px, py, 2.1 + rng() * 1.5, 0, 6.29); ctx.fill();
      if (rng() < 0.3) { ctx.fillRect(px - 2.4, py + 2.4, 4.8, 3.4); }
    }
    ctx.globalAlpha = 1;
  };
  crowdBand(0, 34, VIEW.width, 62, 0.055);
  crowdBand(0, VIEW.height - 52, VIEW.width, 52, 0.05);
  crowdBand(0, 96, 62, VIEW.height - 148, 0.06);
  crowdBand(VIEW.width - 62, 96, 62, VIEW.height - 148, 0.06);

  if (stadium.night) {
    for (const fx of [70, VIEW.width - 70]) {
      const glow = ctx.createRadialGradient(fx, 60, 4, fx, 60, 330);
      glow.addColorStop(0, 'rgba(255,246,200,0.5)');
      glow.addColorStop(1, 'rgba(255,246,200,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      ctx.fillStyle = '#fff8d6';
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
        ctx.beginPath(); ctx.arc(fx - 18 + c * 12, 42 + r * 12, 4.4, 0, 6.29); ctx.fill();
      }
    }
  }

  // Advertising boards.
  const board = (x, y, w, h, text, i) => {
    ctx.fillStyle = ['#102a5c', '#7a1224', '#0c3b24', '#3b0764'][i % 4];
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 15px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, x + w / 2, y + h / 2 + 1);
  };
  stadium.boards.forEach((text, i) => board(PITCH.x - 34 + i * ((PITCH.w + 68) / 4), PITCH.y - 26, (PITCH.w + 68) / 4 - 4, 22, text, i));
  stadium.boards.forEach((text, i) => board(PITCH.x - 34 + i * ((PITCH.w + 68) / 4), PITCH.bottom + 6, (PITCH.w + 68) / 4 - 4, 22, stadium.boards[(i + 2) % 4], i + 1));

  // Mown stripes and a soft vignette of light on the grass.
  const stripes = 14;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = stadium.pitch[i % 2];
    ctx.fillRect(PITCH.x - 38 + (i * (PITCH.w + 76)) / stripes, PITCH.y - 4, (PITCH.w + 76) / stripes + 1, PITCH.h + 8);
  }
  const light = ctx.createRadialGradient(PITCH.cx, PITCH.cy, 120, PITCH.cx, PITCH.cy, 760);
  light.addColorStop(0, 'rgba(255,255,220,0.13)');
  light.addColorStop(1, 'rgba(0,0,0,0.16)');
  ctx.fillStyle = light;
  ctx.fillRect(PITCH.x - 38, PITCH.y - 4, PITCH.w + 76, PITCH.h + 8);
  // Grass speckle.
  ctx.globalAlpha = 0.16;
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = rng() < 0.5 ? '#0b3d1e' : '#b7f0c2';
    ctx.fillRect(PITCH.x - 34 + rng() * (PITCH.w + 68), PITCH.y + rng() * PITCH.h, 2, 2);
  }
  ctx.globalAlpha = 1;
  if (stadium.weather === 'snow') {
    ctx.fillStyle = 'rgba(255,255,255,0.34)';
    for (let i = 0; i < 46; i++) {
      ctx.beginPath();
      ctx.ellipse(PITCH.x + rng() * PITCH.w, PITCH.y + rng() * PITCH.h, 26 + rng() * 60, 9 + rng() * 18, rng() * 3, 0, 6.29);
      ctx.fill();
    }
  }

  // Line markings.
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  ctx.beginPath(); ctx.moveTo(PITCH.cx, PITCH.y); ctx.lineTo(PITCH.cx, PITCH.bottom); ctx.stroke();
  ctx.beginPath(); ctx.arc(PITCH.cx, PITCH.cy, 76, 0, 6.29); ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(PITCH.cx, PITCH.cy, 4, 0, 6.29); ctx.fill();
  for (const side of [0, 1]) {
    const gx = side === 0 ? PITCH.x : PITCH.right;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(gx, gx + dir * 150), PITCH.cy - 150, 150, 300);
    ctx.strokeRect(Math.min(gx, gx + dir * 62), PITCH.cy - 82, 62, 164);
    ctx.beginPath(); ctx.arc(gx + dir * 108, PITCH.cy, 4, 0, 6.29); ctx.fill();
    ctx.beginPath();
    ctx.arc(gx + dir * 108, PITCH.cy, 62, dir > 0 ? -0.95 : Math.PI - 0.95, dir > 0 ? 0.95 : Math.PI + 0.95, dir < 0);
    ctx.stroke();
    for (const cy of [PITCH.y, PITCH.bottom]) {
      ctx.beginPath();
      ctx.arc(gx, cy, 13, 0, 6.29);
      ctx.stroke();
    }
  }
  return canvas;
}

function drawGoal(ctx, side, ripple) {
  const gx = side === 0 ? PITCH.x : PITCH.right;
  const dir = side === 0 ? -1 : 1;
  const top = PITCH.cy - PITCH.goalHalf, bottom = PITCH.cy + PITCH.goalHalf;
  ctx.save();
  ctx.fillStyle = 'rgba(240,248,255,0.20)';
  ctx.fillRect(Math.min(gx, gx + dir * PITCH.goalDepth), top, PITCH.goalDepth, PITCH.goalHalf * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 6; i++) {
    const y = top + (i * PITCH.goalHalf * 2) / 6 + Math.sin(ripple * 9 + i) * ripple * 2.2;
    ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx + dir * PITCH.goalDepth, y); ctx.stroke();
  }
  for (let i = 0; i <= 3; i++) {
    const x = gx + (dir * PITCH.goalDepth * i) / 3;
    ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bottom); ctx.stroke();
  }
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(gx, top); ctx.lineTo(gx, bottom);
  ctx.moveTo(gx, top); ctx.lineTo(gx + dir * PITCH.goalDepth, top + 7);
  ctx.moveTo(gx, bottom); ctx.lineTo(gx + dir * PITCH.goalDepth, bottom - 7);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  for (const py of [top, bottom]) { ctx.beginPath(); ctx.arc(gx, py, 4.6, 0, 6.29); ctx.fill(); }
  ctx.restore();
}

function kitPattern(ctx, team, w, h) {
  ctx.fillStyle = team.shirt;
  rounded(ctx, -w / 2, -h / 2, w, h, 6); ctx.fill();
  ctx.save();
  rounded(ctx, -w / 2, -h / 2, w, h, 6); ctx.clip();
  ctx.fillStyle = team.shirt2;
  if (team.pattern === 'stripes') { for (let i = -2; i < 3; i++) ctx.fillRect(i * 7 - 2, -h / 2, 4, h); }
  else if (team.pattern === 'hoops') { for (let i = -2; i < 3; i++) ctx.fillRect(-w / 2, i * 7 - 2, w, 4); }
  else if (team.pattern === 'sash') { ctx.save(); ctx.rotate(-0.65); ctx.fillRect(-w, -3, w * 2, 6); ctx.restore(); }
  else if (team.pattern === 'halves') ctx.fillRect(0, -h / 2, w / 2, h);
  else if (team.pattern === 'chevron') {
    ctx.beginPath(); ctx.moveTo(-w / 2, 3); ctx.lineTo(0, -h / 2 + 2); ctx.lineTo(w / 2, 3);
    ctx.lineTo(w / 2, 8); ctx.lineTo(0, -h / 2 + 8); ctx.lineTo(-w / 2, 8); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

export function drawPlayer(ctx, match, p, isActive) {
  const team = match.teams[p.team].data;
  const keeperKit = p.isKeeper
    ? { ...team, shirt: '#ffd94d', shirt2: '#141126', pattern: 'plain', shorts: '#141126' }
    : team;
  const bounce = p.celebrate > 0 ? Math.abs(Math.sin(match.elapsed * 9 + p.idx)) * 7 : 0;
  const run = clamp(p.speedNow / 240, 0, 1.25);
  const legSwing = Math.sin(p.runPhase) * 8 * run;
  ctx.save();
  ctx.translate(p.x, p.y);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.beginPath(); ctx.ellipse(2, 13, 13, 5, 0, 0, 6.29); ctx.fill();
  if (isActive) {
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, 12, 17, 7.5, 0, 0, 6.29); ctx.stroke();
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.moveTo(0, -34 + Math.sin(match.elapsed * 6) * 2.5);
    ctx.lineTo(-7, -44 + Math.sin(match.elapsed * 6) * 2.5);
    ctx.lineTo(7, -44 + Math.sin(match.elapsed * 6) * 2.5);
    ctx.closePath(); ctx.fill();
    // Stamina arc.
    ctx.strokeStyle = p.stamina > 0.3 ? '#7CFC9A' : '#ff7a59';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 12, 20, Math.PI * 0.15, Math.PI * (0.15 + 0.7 * p.stamina)); ctx.stroke();
  }
  ctx.translate(0, -bounce);
  if (p.dive > 0) ctx.rotate(p.diveDir * 1.15 * Math.min(1, p.dive));
  const lean = clamp(p.speedNow / 900, 0, 0.24) * Math.cos(p.facing);
  ctx.rotate(lean * 0.5);
  // Legs and boots.
  ctx.strokeStyle = p.skin;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  const kick = p.kickAnim > 0 ? Math.sin(p.kickAnim * Math.PI) * 13 : 0;
  ctx.beginPath(); ctx.moveTo(-4, 4); ctx.lineTo(-5 + legSwing * 0.7, 14); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(4, 4); ctx.lineTo(5 - legSwing * 0.7 + kick * Math.cos(p.facing), 14 - kick * 0.35); ctx.stroke();
  ctx.fillStyle = keeperKit.socks || team.socks;
  ctx.fillRect(-8 + legSwing * 0.7, 11, 6, 4);
  ctx.fillRect(2 - legSwing * 0.7 + kick * Math.cos(p.facing), 11 - kick * 0.35, 6, 4);
  // Shorts.
  ctx.fillStyle = keeperKit.shorts;
  rounded(ctx, -8, -1, 16, 9, 3); ctx.fill();
  // Arms: up in celebration, swinging when running, gloves for the keeper.
  ctx.strokeStyle = keeperKit.shirt;
  ctx.lineWidth = 5;
  const armSwing = Math.sin(p.runPhase) * 5 * run;
  if (p.celebrate > 0) {
    ctx.beginPath(); ctx.moveTo(-8, -11); ctx.lineTo(-15, -25); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(8, -11); ctx.lineTo(15, -25); ctx.stroke();
  } else if (p.dive > 0) {
    ctx.beginPath(); ctx.moveTo(-8, -11); ctx.lineTo(-19, -16); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(8, -11); ctx.lineTo(19, -16); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.moveTo(-8, -11); ctx.lineTo(-12, -2 + armSwing * 0.5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(8, -11); ctx.lineTo(12, -2 - armSwing * 0.5); ctx.stroke();
  }
  if (p.isKeeper) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(-13, p.celebrate > 0 ? -26 : -2, 4, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(13, p.celebrate > 0 ? -26 : -2, 4, 0, 6.29); ctx.fill();
  }
  // Torso with the club pattern and shirt number.
  ctx.save();
  ctx.translate(0, -8);
  kitPattern(ctx, keeperKit, 19, 17);
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.font = '900 10px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 2;
  ctx.fillText(String(p.number), 0, 1);
  ctx.restore();
  // Head and hair.
  ctx.fillStyle = p.skin;
  ctx.beginPath(); ctx.arc(0, -21, 6.4, 0, 6.29); ctx.fill();
  ctx.fillStyle = p.hair;
  ctx.beginPath(); ctx.arc(0, -23.4, 6.2, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  ctx.fillRect(-6.2, -24.5, 12.4, 3.4);
  ctx.restore();
}

export function drawBall(ctx, match) {
  const ball = match.ball;
  // The aftertouch trail: a glowing ribbon that visibly bends.
  if (ball.trail.length > 2 && Math.hypot(ball.vx, ball.vy) > 190) {
    for (let i = 1; i < ball.trail.length; i++) {
      const t = i / ball.trail.length;
      ctx.strokeStyle = ball.isShot ? `rgba(255,217,77,${t * 0.75})` : `rgba(255,255,255,${t * 0.4})`;
      ctx.lineWidth = 1 + t * (ball.isShot ? 6 : 3);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ball.trail[i - 1].x, ball.trail[i - 1].y - ball.trail[i - 1].z * 0.55);
      ctx.lineTo(ball.trail[i].x, ball.trail[i].y - ball.trail[i].z * 0.55);
      ctx.stroke();
    }
  }
  const lift = ball.z * 0.55;
  ctx.fillStyle = 'rgba(0,0,0,0.36)';
  ctx.beginPath();
  ctx.ellipse(ball.x + 3 + ball.z * 0.12, ball.y + 5, Math.max(4, 9 - ball.z * 0.03), Math.max(2, 4 - ball.z * 0.015), 0, 0, 6.29);
  ctx.fill();
  const r = 8 + ball.z * 0.035;
  const grad = ctx.createRadialGradient(ball.x - r * 0.35, ball.y - lift - r * 0.4, 1, ball.x, ball.y - lift, r);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.75, '#eef2f5');
  grad.addColorStop(1, '#b9c4cc');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(ball.x, ball.y - lift, r, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(20,26,38,0.55)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#141a26';
  const spinA = match.elapsed * (2 + Math.abs(ball.spin) * 7);
  for (let i = 0; i < 5; i++) {
    const a = spinA + (i * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(a) * r * 0.58, ball.y - lift + Math.sin(a) * r * 0.58, r * 0.2, 0, 6.29);
    ctx.fill();
  }
  ctx.beginPath(); ctx.arc(ball.x, ball.y - lift, r * 0.3, 0, 6.29); ctx.fill();
}

function drawWeather(ctx, match) {
  const weather = match.stadium.weather;
  if (weather !== 'rain' && weather !== 'snow') return;
  const rng = makeRng(weather === 'rain' ? 41 : 97);
  ctx.save();
  if (weather === 'rain') {
    ctx.strokeStyle = 'rgba(190,220,255,0.5)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 150; i++) {
      const x = (rng() * VIEW.width + match.elapsed * 260) % VIEW.width;
      const y = (rng() * VIEW.height + match.elapsed * 640) % VIEW.height;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 15); ctx.stroke();
    }
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 170; i++) {
      const x = (rng() * VIEW.width + Math.sin(match.elapsed + i) * 22 + match.elapsed * 34) % VIEW.width;
      const y = (rng() * VIEW.height + match.elapsed * 92) % VIEW.height;
      ctx.beginPath(); ctx.arc(x, y, 1.6 + rng() * 2.2, 0, 6.29); ctx.fill();
    }
  }
  ctx.restore();
}

function drawHud(ctx, match, input) {
  const [home, away] = match.teams;
  // Scoreboard.
  ctx.save();
  const w = 470, x = VIEW.width / 2 - w / 2, y = 8;
  ctx.fillStyle = 'rgba(7,11,24,0.88)';
  rounded(ctx, x, y, w, 52, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,77,0.75)';
  ctx.lineWidth = 2; ctx.stroke();
  drawCrest(ctx, home.data, x + 40, y + 26, 34);
  drawCrest(ctx, away.data, x + w - 40, y + 26, 34);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '900 21px system-ui, sans-serif';
  ctx.fillText(home.data.short, x + 96, y + 27);
  ctx.fillText(away.data.short, x + w - 96, y + 27);
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillText(`${home.score} – ${away.score}`, VIEW.width / 2 - 34, y + 27);
  ctx.fillStyle = '#ffd94d';
  ctx.font = '900 24px system-ui, sans-serif';
  ctx.fillText(`${matchMinute(match)}'`, VIEW.width / 2 + 62, y + 27);
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText(match.half === 1 ? '1ST HALF' : '2ND HALF', VIEW.width / 2 + 62, y + 46);
  ctx.restore();

  // Crowd momentum meter, top left.
  ctx.save();
  const mx = 76, my = 66;
  ctx.fillStyle = 'rgba(7,11,24,0.82)';
  rounded(ctx, mx - 8, my - 8, 252, 46, 10); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = '900 12px system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(match.surgeT > 0 ? 'CROWD SURGE!' : 'CROWD MOMENTUM', mx, my + 4);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  rounded(ctx, mx, my + 15, 236, 12, 6); ctx.fill();
  const grad = ctx.createLinearGradient(mx, 0, mx + 236, 0);
  grad.addColorStop(0, '#19c2b8'); grad.addColorStop(0.65, '#ffd94d'); grad.addColorStop(1, '#ff7a59');
  ctx.fillStyle = grad;
  if (match.momentum > 1) { rounded(ctx, mx, my + 15, 236 * clamp(match.momentum / 100, 0, 1), 12, 6); ctx.fill(); }
  if (match.surgeT > 0) {
    ctx.fillStyle = '#ffd94d';
    ctx.font = '900 15px system-ui, sans-serif';
    ctx.fillText(`${Math.ceil(match.surgeT)}s`, mx + 196, my + 4);
  }
  ctx.restore();

  // Mini stats, top right.
  ctx.save();
  ctx.fillStyle = 'rgba(7,11,24,0.78)';
  rounded(ctx, VIEW.width - 322, 66, 246, 46, 10); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = '700 12.5px system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(`Shots ${home.stats.shots}–${away.stats.shots}   Possession ${possessionShare(match, 0)}%`, VIEW.width - 308, 82);
  ctx.fillText(`Passes ${home.stats.passesDone}/${home.stats.passes}   ${match.stadium.name}`, VIEW.width - 308, 100);
  ctx.restore();

  // Commentary ticker and controls.
  ctx.save();
  if (match.commentaryT > 0 && match.commentary) {
    ctx.fillStyle = 'rgba(7,11,24,0.85)';
    const text = match.commentary;
    ctx.font = '700 16px system-ui, sans-serif';
    const tw = ctx.measureText(text).width + 36;
    rounded(ctx, VIEW.width / 2 - tw / 2, VIEW.height - 76, tw, 32, 16); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, VIEW.width / 2, VIEW.height - 59);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  ctx.font = '600 12.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 4;
  ctx.fillText('WASD move · Mouse aim · RMB/J pass · E through · Hold LMB/K shoot, release, then A/D BEND IT · Space switch/tackle · Shift sprint · P pause · M mute', VIEW.width / 2, VIEW.height - 16);
  ctx.restore();

  // Aim arrow and shot charge while the user has the ball.
  const ball = match.ball;
  const active = match.teams[0].players[match.activeIdx];
  if (match.phase === PHASE.PLAY && ball.owner === active && input) {
    ctx.save();
    ctx.strokeStyle = match.charging ? '#ff7a59' : 'rgba(255,217,77,0.85)';
    ctx.lineWidth = match.charging ? 4 : 2.5;
    ctx.setLineDash([8, 7]);
    ctx.beginPath(); ctx.moveTo(ball.x, ball.y); ctx.lineTo(input.aimX, input.aimY); ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath(); ctx.arc(input.aimX, input.aimY, 9, 0, 6.29); ctx.stroke();
    if (match.charging) {
      ctx.fillStyle = 'rgba(7,11,24,0.85)';
      rounded(ctx, active.x - 34, active.y - 58, 68, 13, 6); ctx.fill();
      ctx.fillStyle = match.charge > 0.82 ? '#ff4757' : '#ffd94d';
      rounded(ctx, active.x - 31, active.y - 55, 62 * match.charge, 7, 4); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = '900 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('POWER', active.x, active.y - 66);
    }
    ctx.restore();
  }
  if (match.phase === PHASE.PLAY && ball.isShot && ball.shotTeam === 0) {
    ctx.save();
    ctx.fillStyle = 'rgba(7,11,24,0.88)';
    rounded(ctx, VIEW.width / 2 - 150, 122, 300, 38, 19); ctx.fill();
    ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ffd94d';
    ctx.font = '900 19px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('◀ A · BEND IT · D ▶', VIEW.width / 2, 142);
    ctx.restore();
  }
  if (match.phase === PHASE.PENALTY && match.penalty && match.penalty.team === 0 && match.penalty.state === 'aim') {
    ctx.save();
    ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(input ? input.aimX : PITCH.cx, clamp(input ? input.aimY : PITCH.cy, PITCH.cy - 86, PITCH.cy + 86), 13, 0, 6.29); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = '900 16px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('Hold LMB to charge, release to strike — then A/D to bend it', VIEW.width / 2, 140);
    ctx.restore();
  }
}

function drawBanner(ctx, match) {
  if (!match.banner) return;
  ctx.save();
  const title = match.banner.title;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '900 64px system-ui, sans-serif';
  const tw = Math.max(ctx.measureText(title).width, 420) + 90;
  ctx.fillStyle = 'rgba(7,11,24,0.78)';
  rounded(ctx, VIEW.width / 2 - tw / 2, 258, tw, 128, 20); ctx.fill();
  ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = title.includes('GOAL') ? '#ffd94d' : '#ffffff';
  ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 8;
  ctx.fillText(title, VIEW.width / 2, 306);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillText(match.banner.sub || '', VIEW.width / 2, 352);
  ctx.restore();
}

export function drawMatch(ctx, match, input) {
  const key = match.stadium.name;
  if (pitchCacheKey !== key) { pitchCache = buildPitchLayer(match.stadium); pitchCacheKey = key; }
  ctx.save();
  if (match.shake > 0) {
    ctx.translate((Math.random() - 0.5) * match.shake, (Math.random() - 0.5) * match.shake);
  }
  ctx.drawImage(pitchCache, 0, 0);
  const ripple = match.phase === PHASE.GOAL ? Math.max(0, match.phaseT - 1.8) : 0;
  drawGoal(ctx, 0, ripple);
  drawGoal(ctx, 1, ripple);
  // Flags wave harder during a surge or goal celebration.
  const excitement = match.surgeT > 0 || match.phase === PHASE.GOAL ? 1 : 0.35;
  for (let i = 0; i < 26; i++) {
    const x = 90 + i * 44;
    const wave = Math.sin(match.elapsed * (4 + excitement * 6) + i * 0.8) * (3 + excitement * 6);
    ctx.fillStyle = match.teams[i % 2].data.shirt;
    ctx.beginPath();
    ctx.moveTo(x, 76);
    ctx.lineTo(x + 24, 76 + wave * 0.4);
    ctx.lineTo(x + 24, 90 + wave);
    ctx.lineTo(x, 90);
    ctx.closePath(); ctx.fill();
  }
  const sorted = [...match.teams[0].players, ...match.teams[1].players].sort((a, b) => a.y - b.y);
  for (const p of sorted) {
    drawPlayer(ctx, match, p, p.team === 0 && p.idx === match.activeIdx && match.phase === PHASE.PLAY);
  }
  drawBall(ctx, match);
  for (const particle of match.particles) {
    ctx.save();
    ctx.translate(particle.x, particle.y);
    ctx.rotate(particle.rot);
    ctx.globalAlpha = clamp(particle.life, 0, 1);
    ctx.fillStyle = particle.color;
    ctx.fillRect(-particle.size / 2, -particle.size / 4, particle.size, particle.size / 2);
    ctx.restore();
  }
  drawWeather(ctx, match);
  ctx.restore();
  drawHud(ctx, match, input);
  drawBanner(ctx, match);
}
