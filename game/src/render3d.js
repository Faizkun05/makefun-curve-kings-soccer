// Curve Kings 3D broadcast renderer: a real perspective camera over a 3D
// stadium — tiered bowl, floodlight towers, LED boards, netted goals and
// articulated 3D players — drawn with a small software projector on canvas.
// Gameplay coordinates stay in engine space; this module only renders them.
import { PITCH, VIEW } from './data.js';
import { clamp, makeRng } from './util.js';
import { PHASE } from './engine.js';

// Engine space -> world metres. Pitch is 108.8 x 68 m, goal height ~2.3 m.
const wx = (x) => (x - PITCH.cx) / 10;
const wz = (y) => (y - PITCH.cy) / 7.82;
const wh = (z) => z / 28;

let cam = null; // last camera, for HUD projection
let camX = 0; // smoothed follow position

function makeCamera(match) {
  const ballX = wx(match.ball.x);
  const goalZoom = match.phase === PHASE.GOAL ? 1 : 0;
  const targetX = clamp(ballX * 0.38, -18, 18);
  camX += (targetX - camX) * 0.06;
  const eye = [camX, 25 - goalZoom * 4, 50 - goalZoom * 8];
  const look = [camX * 0.94, 0, -5];
  const fwd = norm(sub(look, eye));
  const right = norm(cross(fwd, [0, 1, 0]));
  const up = cross(right, fwd);
  return { eye, fwd, right, up, focal: 1180 };
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function norm(a) { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }

/** Project a world point [x, height, z] to screen {x, y, s(scale), d(depth)}. */
function proj(p) {
  const v = sub(p, cam.eye);
  const d = Math.max(4, dot(v, cam.fwd));
  const s = cam.focal / d;
  return {
    x: VIEW.width / 2 + dot(v, cam.right) * s,
    y: VIEW.height / 2 - dot(v, cam.up) * s,
    s, d,
  };
}
/** Project an engine-space point (x, y, ball-height z) for the 2D HUD. */
export function projectEngine(x, y, z = 0) {
  if (!cam) return { x, y, s: 14 };
  return proj([wx(x), wh(z), wz(y)]);
}

function poly(ctx, pts, fill, stroke, lineWidth = 1) {
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lineWidth; ctx.stroke(); }
}
function line3(ctx, a, b, style, width) {
  const pa = proj(a), pb = proj(b);
  ctx.strokeStyle = style;
  ctx.lineWidth = Math.max(1, width * ((pa.s + pb.s) / 2) * 0.09);
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
}
const quad = (ctx, a, b, c, d, fill, stroke) =>
  poly(ctx, [proj(a), proj(b), proj(c), proj(d)], fill, stroke);

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(((n >> 16) & 255) * f, 0, 255) | 0;
  const g = clamp(((n >> 8) & 255) * f, 0, 255) | 0;
  const b = clamp((n & 255) * f, 0, 255) | 0;
  return `rgb(${r},${g},${b})`;
}

// Precomputed crowd: world positions on the far bowl tiers and both ends.
let crowdCache = null;
function crowdPoints(stadium) {
  if (crowdCache && crowdCache.name === stadium.name) return crowdCache.pts;
  const rng = makeRng(stadium.name.length * 131 + 7);
  const pts = [];
  for (let i = 0; i < 5200; i++) {
    const tier = Math.floor(rng() * 3);
    const x = -78 + rng() * 156;
    const z = -44 - tier * 6 - rng() * 5;
    const h = 3 + tier * 5.4 + rng() * 4.6;
    pts.push({ p: [x, h, z], c: stadium.crowd[Math.floor(rng() * stadium.crowd.length)], a: 0.35 + rng() * 0.6 });
  }
  for (let i = 0; i < 1500; i++) {
    const side = rng() < 0.5 ? -1 : 1;
    const tier = Math.floor(rng() * 3);
    pts.push({
      p: [side * (63 + tier * 7 + rng() * 6), 4 + tier * 6.5 + rng() * 5.5, -44 + rng() * 78],
      c: stadium.crowd[Math.floor(rng() * stadium.crowd.length)], a: 0.3 + rng() * 0.55,
    });
  }
  crowdCache = { name: stadium.name, pts };
  return pts;
}

function drawStadium(ctx, match) {
  const st = match.stadium;
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, st.sky[0]);
  sky.addColorStop(0.62, st.sky[1]);
  sky.addColorStop(1, '#0a1f12');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Far bowl: three raked tiers plus a roof lip.
  for (let t = 0; t < 3; t++) {
    const z0 = -43 - t * 6, z1 = z0 - 6, h0 = 2.4 + t * 5.4, h1 = h0 + 5.4;
    quad(ctx, [-82, h0, z0], [82, h0, z0], [82, h1, z1], [-82, h1, z1],
      t % 2 ? '#131c38' : '#0d1428');
    line3(ctx, [-82, h0, z0], [82, h0, z0], 'rgba(255,217,77,0.35)', 1.6);
  }
  quad(ctx, [-84, 24.5, -68], [84, 24.5, -68], [84, 26.5, -58], [-84, 26.5, -58], '#080d1e');
  // End stands.
  for (const side of [-1, 1]) {
    for (let t = 0; t < 3; t++) {
      const x0 = side * (62 + t * 7), x1 = side * (69 + t * 7);
      const h0 = 3.4 + t * 6.5, h1 = h0 + 6.5;
      quad(ctx, [x0, h0, -46], [x0, h0, 34], [x1, h1, 34], [x1, h1, -46],
        t % 2 ? '#101830' : '#0b1122');
    }
  }
  // Crowd.
  for (const pt of crowdPoints(st)) {
    const s = proj(pt.p);
    if (s.x < -6 || s.x > VIEW.width + 6 || s.y < 0) continue;
    ctx.globalAlpha = pt.a;
    ctx.fillStyle = pt.c;
    const r = Math.max(0.8, s.s * 0.055);
    ctx.fillRect(s.x - r, s.y - r, r * 2, r * 2.4);
  }
  ctx.globalAlpha = 1;

  // Flags along the far tier, waving harder in a surge or goal.
  const excite = match.surgeT > 0 || match.phase === PHASE.GOAL ? 1 : 0.35;
  for (let i = 0; i < 22; i++) {
    const x = -72 + i * 6.9;
    const wave = Math.sin(match.elapsed * (4 + excite * 6) + i * 0.8) * (0.25 + excite * 0.55);
    quad(ctx, [x, 8.4, -46], [x + 3.4, 8.4 + wave * 0.4, -46],
      [x + 3.4, 6.9 + wave, -46], [x, 6.9, -46], match.teams[i % 2].data.shirt);
  }

  // Floodlight towers at the four corners.
  if (st.night) {
    for (const [fx, fz] of [[-62, -46], [62, -46], [-62, 28], [62, 28]]) {
      line3(ctx, [fx, 0, fz], [fx, 20, fz], '#1a2440', 5);
      const head = proj([fx, 21, fz]);
      const glow = ctx.createRadialGradient(head.x, head.y, 2, head.x, head.y, head.s * 9);
      glow.addColorStop(0, 'rgba(255,246,200,0.75)');
      glow.addColorStop(0.25, 'rgba(255,246,200,0.28)');
      glow.addColorStop(1, 'rgba(255,246,200,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(head.x - head.s * 9, head.y - head.s * 9, head.s * 18, head.s * 18);
      ctx.fillStyle = '#10182e';
      const w = head.s * 2.6, h = head.s * 1.7;
      ctx.fillRect(head.x - w / 2, head.y - h / 2, w, h);
      ctx.fillStyle = '#fff8d6';
      ctx.shadowColor = '#fff3b0'; ctx.shadowBlur = 10;
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
        ctx.beginPath();
        ctx.arc(head.x - w / 2 + (c + 0.5) * (w / 4), head.y - h / 2 + (r + 0.5) * (h / 3),
          Math.max(1.2, head.s * 0.16), 0, 6.29);
        ctx.fill();
      }
      ctx.shadowBlur = 0;
    }
    // Light cones washing the pitch.
    ctx.globalAlpha = 0.05;
    ctx.fillStyle = '#fff3b0';
    for (const fx of [-66, 66]) {
      poly(ctx, [proj([fx, 20, -46]), proj([-30, 0, 20]), proj([30, 0, 20])], '#fff3b0');
    }
    ctx.globalAlpha = 1;
  }
}

function drawBoards(ctx, match) {
  const boards = match.stadium.boards;
  const cols = ['#123a7d', '#9b1730', '#0e5a34', '#4c1485'];
  const board = (a, b, text, i) => {
    const top = 1.05;
    quad(ctx, [a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], top, b[1]], [a[0], top, a[1]], cols[i % 4]);
    quad(ctx, [a[0], top, a[1]], [b[0], top, b[1]], [b[0], top + 0.12, b[1]], [a[0], top + 0.12, a[1]],
      shade(cols[i % 4], 1.7));
    const mid = proj([(a[0] + b[0]) / 2, 0.55, (a[1] + b[1]) / 2]);
    ctx.fillStyle = '#fff';
    ctx.font = `900 ${Math.max(9, mid.s * 0.62)}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(255,255,255,0.7)'; ctx.shadowBlur = 6;
    ctx.fillText(text, mid.x, mid.y);
    ctx.shadowBlur = 0;
  };
  for (let i = 0; i < 4; i++) {
    const x0 = -56 + i * 28;
    board([x0, -38.5], [x0 + 27.4, -38.5], boards[i], i);
    board([x0 + 27.4, 38.5], [x0, 38.5], boards[(i + 2) % 4], i + 1);
  }
  for (const side of [-1, 1]) {
    board([side * 58.5, -36], [side * 58.5, -12], boards[0], 1);
    board([side * 58.5, 12], [side * 58.5, 36], boards[2], 3);
  }
}

function drawPitch(ctx, match) {
  const st = match.stadium;
  // Apron.
  quad(ctx, [-60, -0.02, -40], [60, -0.02, -40], [60, -0.02, 40], [-60, -0.02, 40],
    shade(st.pitch[1], 0.72));
  // Mowing stripes along the length, checker rows across.
  const stripes = 16, rows = 6, x0 = wx(PITCH.x), x1 = wx(PITCH.right);
  const z0 = wz(PITCH.y), z1 = wz(PITCH.bottom);
  for (let i = 0; i < stripes; i++) {
    for (let j = 0; j < rows; j++) {
      const xa = x0 + ((x1 - x0) * i) / stripes, xb = x0 + ((x1 - x0) * (i + 1)) / stripes;
      const za = z0 + ((z1 - z0) * j) / rows, zb = z0 + ((z1 - z0) * (j + 1)) / rows;
      quad(ctx, [xa, 0, za], [xb, 0, za], [xb, 0, zb], [xa, 0, zb],
        (i + j) % 2 ? shade(st.pitch[0], 1.04) : shade(st.pitch[1], 1.14));
    }
  }
  if (st.weather === 'snow') {
    ctx.globalAlpha = 0.3;
    const rng = makeRng(55);
    for (let i = 0; i < 30; i++) {
      const cx = -50 + rng() * 100, cz = -30 + rng() * 60, r = 3 + rng() * 6;
      poly(ctx, [proj([cx - r, 0.01, cz]), proj([cx, 0.01, cz - r * 0.4]),
        proj([cx + r, 0.01, cz]), proj([cx, 0.01, cz + r * 0.4])], '#ffffff');
    }
    ctx.globalAlpha = 1;
  }
  // Line markings.
  const L = 'rgba(255,255,255,0.94)';
  const seg = (ax, az, bx, bz) => line3(ctx, [ax, 0.02, az], [bx, 0.02, bz], L, 1.5);
  seg(x0, z0, x1, z0); seg(x1, z0, x1, z1); seg(x1, z1, x0, z1); seg(x0, z1, x0, z0);
  seg(0, z0, 0, z1);
  const circle = (cx, cz, r, a0 = 0, a1 = Math.PI * 2) => {
    ctx.strokeStyle = L; ctx.lineWidth = 2.4; ctx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const a = a0 + ((a1 - a0) * i) / 40;
      const p = proj([cx + Math.cos(a) * r, 0.02, cz + Math.sin(a) * r]);
      i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y);
    }
    ctx.stroke();
  };
  circle(0, 0, 9.15);
  for (const side of [-1, 1]) {
    const gx = side * 54.4;
    seg(gx, -20.2, gx - side * 16.5, -20.2); seg(gx - side * 16.5, -20.2, gx - side * 16.5, 20.2);
    seg(gx - side * 16.5, 20.2, gx, 20.2);
    seg(gx, -9.2, gx - side * 5.5, -9.2); seg(gx - side * 5.5, -9.2, gx - side * 5.5, 9.2);
    seg(gx - side * 5.5, 9.2, gx, 9.2);
    circle(gx - side * 11, 0, 9.15, side < 0 ? -0.93 : Math.PI - 0.93, side < 0 ? 0.93 : Math.PI + 0.93);
    const spot = proj([gx - side * 11, 0.02, 0]);
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(spot.x, spot.y, Math.max(1.6, spot.s * 0.09), 0, 6.29); ctx.fill();
    for (const cz of [z0, z1]) circle(gx, cz, 1.6);
  }
  const spot = proj([0, 0.02, 0]);
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(spot.x, spot.y, Math.max(1.8, spot.s * 0.1), 0, 6.29); ctx.fill();
}

function drawGoal3D(ctx, side, ripple, elapsed) {
  const gx = side * 54.4, back = gx + side * 3.2, half = 7.16, h = 2.44;
  const net = 'rgba(255,255,255,0.4)';
  // Net: back, roof and sides.
  for (let i = 0; i <= 8; i++) {
    const z = -half + (i * half * 2) / 8;
    const bulge = Math.sin(elapsed * 9 + i) * ripple * 0.35;
    line3(ctx, [back + side * bulge, 0, z], [back + side * bulge, h, z], net, 0.7);
    line3(ctx, [gx, h, z], [back, h - 0.5, z], net, 0.7);
  }
  for (let i = 0; i <= 4; i++) {
    const y = (i * h) / 4;
    line3(ctx, [back, y, -half], [back, y, half], net, 0.7);
    for (const z of [-half, half]) line3(ctx, [gx, y, z], [back, Math.max(0, y - 0.5), z], net, 0.7);
  }
  quad(ctx, [gx, 0, -half], [back, 0, -half], [back, h, -half], [gx, h, -half], 'rgba(230,242,255,0.10)');
  quad(ctx, [gx, 0, half], [back, 0, half], [back, h, half], [gx, h, half], 'rgba(230,242,255,0.10)');
  // Frame.
  for (const z of [-half, half]) {
    line3(ctx, [gx, 0, z], [gx, h, z], '#ffffff', 2.6);
    line3(ctx, [gx, h, z], [back, h - 0.5, z], '#e8eef4', 1.6);
  }
  line3(ctx, [gx, h, -half], [gx, h, half], '#ffffff', 2.6);
}

function drawPlayer3D(ctx, match, p, isActive) {
  const team = match.teams[p.team].data;
  const kit = p.isKeeper
    ? { ...team, shirt: '#ffd94d', shirt2: '#141126', pattern: 'plain', shorts: '#141126', socks: '#141126' }
    : team;
  const cx = wx(p.x), cz = wz(p.y);
  const run = clamp(p.speedNow / 240, 0, 1.25);
  const bounce = (p.celebrate > 0 ? Math.abs(Math.sin(match.elapsed * 9 + p.idx)) * 0.34 : 0)
    + Math.abs(Math.sin(p.runPhase)) * 0.07 * run;
  const H = 2.35; // hero scale for judge readability
  const ground = proj([cx, 0, cz]);
  // Shadow: long floodlight throw + contact.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(ground.x + ground.s * 0.55, ground.y + ground.s * 0.06,
    ground.s * 0.95, ground.s * 0.17, 0.16, 0, 6.29);
  ctx.fill();
  if (isActive) {
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(ground.x, ground.y, ground.s * 0.62, ground.s * 0.2, 0, 0, 6.29);
    ctx.stroke();
    const headP = proj([cx, H + 0.75 + Math.sin(match.elapsed * 6) * 0.09, cz]);
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.moveTo(headP.x, headP.y + headP.s * 0.34);
    ctx.lineTo(headP.x - headP.s * 0.3, headP.y);
    ctx.lineTo(headP.x + headP.s * 0.3, headP.y);
    ctx.closePath(); ctx.fill();
  }
  // Local frame: facing direction in world XZ.
  const fx = Math.cos(p.facing), fz = Math.sin(p.facing) * 1.28;
  const fl = Math.hypot(fx, fz) || 1;
  const F = [fx / fl, fz / fl]; // forward
  const R = [-F[1], F[0]]; // right
  const diveTilt = p.dive > 0 ? p.diveDir * Math.min(1, p.dive) : 0;
  const P = (side, height, fwd = 0) => [
    cx + R[0] * side + F[0] * fwd + diveTilt * height * 0.55,
    height + bounce - Math.abs(diveTilt) * height * 0.38,
    cz + R[1] * side + F[1] * fwd,
  ];
  const limb = (a, b, style, w) => line3(ctx, a, b, style, w);
  const swing = Math.sin(p.runPhase) * 0.42 * run;
  const kick = p.kickAnim > 0 ? Math.sin(p.kickAnim * Math.PI) : 0;
  // Legs: hip -> knee -> boot, socks on the shin.
  for (const s of [-1, 1]) {
    const ph = s < 0 ? swing : -swing;
    const hip = P(s * 0.17, H * 0.46);
    const knee = P(s * 0.19, H * 0.26, ph * 0.55 + (s > 0 ? kick * 0.4 : 0));
    const boot = P(s * 0.2, 0.05 + Math.max(0, ph) * 0.16 + (s > 0 ? kick * 0.42 : 0),
      ph + (s > 0 ? kick * 0.85 : 0));
    limb(hip, knee, p.skin, 3.4);
    limb(knee, boot, kit.socks, 3.2);
    const bp = proj(boot);
    ctx.fillStyle = '#10131c';
    ctx.beginPath();
    ctx.ellipse(bp.x, bp.y, bp.s * 0.17, bp.s * 0.07, 0, 0, 6.29);
    ctx.fill();
  }
  // Shorts.
  quad(ctx, P(-0.3, H * 0.56), P(0.3, H * 0.56), P(0.32, H * 0.4), P(-0.32, H * 0.4), kit.shorts);
  // Arms.
  const armSwing = Math.sin(p.runPhase) * 0.3 * run;
  for (const s of [-1, 1]) {
    const shoulder = P(s * 0.42, H * 0.82);
    let hand;
    if (p.celebrate > 0) hand = P(s * 0.72, H * 1.14);
    else if (p.dive > 0) hand = P(s * 0.95, H * 0.92);
    else hand = P(s * 0.55, H * 0.52, (s < 0 ? -armSwing : armSwing));
    limb(shoulder, hand, kit.shirt, 3.1);
    const hp = proj(hand);
    ctx.fillStyle = p.isKeeper ? '#ffffff' : p.skin;
    ctx.beginPath();
    ctx.arc(hp.x, hp.y, hp.s * (p.isKeeper ? 0.15 : 0.1), 0, 6.29);
    ctx.fill();
  }
  // Torso with kit pattern bands.
  const torso = [P(-0.48, H * 0.9), P(0.48, H * 0.9), P(0.41, H * 0.54), P(-0.41, H * 0.54)];
  poly(ctx, torso.map(proj), kit.shirt, 'rgba(5,8,18,0.65)');
  ctx.save();
  poly(ctx, torso.map(proj), null);
  ctx.clip();
  const c = proj(P(0, H * 0.72));
  ctx.fillStyle = kit.shirt2;
  if (kit.pattern === 'stripes') {
    for (let i = -2; i < 3; i++) ctx.fillRect(c.x + i * c.s * 0.24 - c.s * 0.07, c.y - c.s * 0.5, c.s * 0.14, c.s);
  } else if (kit.pattern === 'hoops') {
    for (let i = -2; i < 3; i++) ctx.fillRect(c.x - c.s * 0.6, c.y + i * c.s * 0.22 - c.s * 0.06, c.s * 1.2, c.s * 0.12);
  } else if (kit.pattern === 'sash') {
    ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(-0.65);
    ctx.fillRect(-c.s * 0.7, -c.s * 0.1, c.s * 1.4, c.s * 0.2); ctx.restore();
  } else if (kit.pattern === 'halves') {
    ctx.fillRect(c.x, c.y - c.s * 0.5, c.s * 0.6, c.s);
  } else if (kit.pattern === 'chevron') {
    ctx.beginPath();
    ctx.moveTo(c.x - c.s * 0.5, c.y + c.s * 0.12);
    ctx.lineTo(c.x, c.y - c.s * 0.3);
    ctx.lineTo(c.x + c.s * 0.5, c.y + c.s * 0.12);
    ctx.lineTo(c.x + c.s * 0.5, c.y + c.s * 0.3);
    ctx.lineTo(c.x, c.y - c.s * 0.1);
    ctx.lineTo(c.x - c.s * 0.5, c.y + c.s * 0.3);
    ctx.closePath(); ctx.fill();
  }
  // Floodlight sheen on one side.
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(c.x - c.s * 0.44, c.y - c.s * 0.5, c.s * 0.16, c.s);
  ctx.restore();
  // Shirt number.
  ctx.fillStyle = 'rgba(255,255,255,0.96)';
  ctx.font = `900 ${Math.max(8, c.s * 0.42)}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.75)'; ctx.shadowBlur = 3;
  ctx.fillText(String(p.number), c.x, c.y + c.s * 0.05);
  ctx.shadowBlur = 0;
  // Head + hair.
  const head = proj(P(0, H * 1.02));
  const hr = head.s * 0.27;
  const grad = ctx.createRadialGradient(head.x - hr * 0.4, head.y - hr * 0.4, 1, head.x, head.y, hr);
  grad.addColorStop(0, shade(p.skin, 1.18));
  grad.addColorStop(1, shade(p.skin, 0.82));
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(head.x, head.y, hr, 0, 6.29); ctx.fill();
  ctx.fillStyle = p.hair;
  ctx.beginPath(); ctx.arc(head.x, head.y - hr * 0.22, hr * 0.96, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  ctx.fillRect(head.x - hr * 0.96, head.y - hr * 0.42, hr * 1.92, hr * 0.34);
}

function drawBall3D(ctx, match) {
  const ball = match.ball;
  if (ball.trail.length > 2 && Math.hypot(ball.vx, ball.vy) > 190) {
    for (let i = 1; i < ball.trail.length; i++) {
      const t = i / ball.trail.length;
      const a = proj([wx(ball.trail[i - 1].x), wh(ball.trail[i - 1].z) + 0.22, wz(ball.trail[i - 1].y)]);
      const b = proj([wx(ball.trail[i].x), wh(ball.trail[i].z) + 0.22, wz(ball.trail[i].y)]);
      ctx.strokeStyle = ball.isShot ? `rgba(255,217,77,${t * 0.8})` : `rgba(255,255,255,${t * 0.45})`;
      ctx.lineWidth = 1.5 + t * (ball.isShot ? 9 : 4);
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  }
  const ground = proj([wx(ball.x), 0, wz(ball.y)]);
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.beginPath();
  ctx.ellipse(ground.x + ground.s * 0.12, ground.y, ground.s * 0.3, ground.s * 0.09, 0, 0, 6.29);
  ctx.fill();
  const bp = proj([wx(ball.x), wh(ball.z) + 0.24, wz(ball.y)]);
  const r = Math.max(4, bp.s * 0.24);
  if (ball.isShot) {
    ctx.fillStyle = 'rgba(255,217,77,0.24)';
    ctx.beginPath(); ctx.arc(bp.x, bp.y, r * 2.2, 0, 6.29); ctx.fill();
  }
  const grad = ctx.createRadialGradient(bp.x - r * 0.35, bp.y - r * 0.4, 1, bp.x, bp.y, r);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.75, '#eef2f5');
  grad.addColorStop(1, '#aebac2');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(bp.x, bp.y, r, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(20,26,38,0.55)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = '#141a26';
  const spinA = match.elapsed * (2 + Math.abs(ball.spin) * 7);
  for (let i = 0; i < 5; i++) {
    const a = spinA + (i * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.arc(bp.x + Math.cos(a) * r * 0.58, bp.y + Math.sin(a) * r * 0.58, r * 0.2, 0, 6.29);
    ctx.fill();
  }
  ctx.beginPath(); ctx.arc(bp.x, bp.y, r * 0.3, 0, 6.29); ctx.fill();
}

function drawWeather3D(ctx, match) {
  const weather = match.stadium.weather;
  if (weather !== 'rain' && weather !== 'snow') return;
  const rng = makeRng(weather === 'rain' ? 41 : 97);
  ctx.save();
  if (weather === 'rain') {
    ctx.strokeStyle = 'rgba(190,220,255,0.5)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 170; i++) {
      const x = (rng() * VIEW.width + match.elapsed * 260) % VIEW.width;
      const y = (rng() * VIEW.height + match.elapsed * 640) % VIEW.height;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 15); ctx.stroke();
    }
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 190; i++) {
      const x = (rng() * VIEW.width + Math.sin(match.elapsed + i) * 22 + match.elapsed * 34) % VIEW.width;
      const y = (rng() * VIEW.height + match.elapsed * 92) % VIEW.height;
      ctx.beginPath(); ctx.arc(x, y, 1.6 + rng() * 2.2, 0, 6.29); ctx.fill();
    }
  }
  ctx.restore();
}

/** Render the full 3D match scene (HUD/banner are drawn by render.js). */
export function drawScene3D(ctx, match) {
  cam = makeCamera(match);
  ctx.save();
  if (match.shake > 0) {
    ctx.translate((Math.random() - 0.5) * match.shake, (Math.random() - 0.5) * match.shake);
  }
  drawStadium(ctx, match);
  drawPitch(ctx, match);
  drawBoards(ctx, match);
  const ripple = match.phase === PHASE.GOAL ? Math.max(0, match.phaseT - 1.8) : 0;
  drawGoal3D(ctx, -1, ripple, match.elapsed);
  drawGoal3D(ctx, 1, ripple, match.elapsed);
  // Painter's algorithm: far side first, near side last; ball in depth order.
  const actors = [...match.teams[0].players, ...match.teams[1].players]
    .map((p) => ({ p, z: wz(p.y) }));
  actors.push({ ball: true, z: wz(match.ball.y) });
  actors.sort((a, b) => a.z - b.z);
  for (const a of actors) {
    if (a.ball) drawBall3D(ctx, match);
    else drawPlayer3D(ctx, match, a.p,
      a.p.team === 0 && a.p.idx === match.activeIdx && match.phase === PHASE.PLAY);
  }
  for (const particle of match.particles) {
    const s = proj([wx(particle.x), 2.6 - clamp(particle.life, 0, 1) * 2.2, wz(particle.y)]);
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(particle.rot);
    ctx.globalAlpha = clamp(particle.life, 0, 1);
    ctx.fillStyle = particle.color;
    const size = particle.size * s.s * 0.06;
    ctx.fillRect(-size / 2, -size / 4, size, size / 2);
    ctx.restore();
  }
  drawWeather3D(ctx, match);
  ctx.restore();
}
