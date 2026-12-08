// Menu screens: title and mode select, club/stadium pickers, Curve Cup bracket,
// Mini League table, 30 challenges, 60 medals, help and the full-time result.
import { TEAMS, STADIUMS, DIFFICULTIES, MODES, MEDALS, CHALLENGES, VIEW, teamOverall } from './data.js';
import { drawCrest } from './render.js';
import { CUP_ROUNDS, leagueStandings } from './modes.js';
import { possessionShare } from './engine.js';

function rounded(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }

export function menuBackdrop(ctx, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, '#070b1e');
  sky.addColorStop(0.55, '#14234d');
  sky.addColorStop(1, '#0c3b24');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Floodlight glows and a crowd silhouette band.
  for (const fx of [90, VIEW.width - 90]) {
    const glow = ctx.createRadialGradient(fx, 70, 6, fx, 70, 420);
    glow.addColorStop(0, 'rgba(255,246,200,0.55)');
    glow.addColorStop(1, 'rgba(255,246,200,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
  ctx.fillStyle = 'rgba(5,8,18,0.72)';
  ctx.fillRect(0, 128, VIEW.width, 54);
  const colors = ['#d7263d', '#f5b921', '#19c2b8', '#ffffff', '#6d28d9', '#1668b4'];
  let seed = 1234567;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 520; i++) {
    const x = rnd() * VIEW.width;
    const y = 134 + rnd() * 42 + Math.sin(time * 3 + i) * 1.6;
    ctx.fillStyle = colors[i % colors.length];
    ctx.globalAlpha = 0.75;
    ctx.beginPath(); ctx.arc(x, y, 3, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // A bending ball trail arcing across the title — the game's signature in one line.
  ctx.save();
  ctx.strokeStyle = 'rgba(255,217,77,0.9)';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.setLineDash([2, 16]);
  ctx.beginPath();
  ctx.moveTo(120, 560);
  ctx.quadraticCurveTo(560, 300, 1130, 470);
  ctx.stroke();
  ctx.setLineDash([]);
  const bx = 1130, by = 470;
  const grad = ctx.createRadialGradient(bx - 8, by - 9, 2, bx, by, 26);
  grad.addColorStop(0, '#fff'); grad.addColorStop(1, '#aebac2');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(bx, by, 25, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#141a26';
  for (let i = 0; i < 5; i++) {
    const a = time * 2 + (i * Math.PI * 2) / 5;
    ctx.beginPath(); ctx.arc(bx + Math.cos(a) * 15, by + Math.sin(a) * 15, 5, 0, 6.29); ctx.fill();
  }
  ctx.beginPath(); ctx.arc(bx, by, 8, 0, 6.29); ctx.fill();
  ctx.restore();
  // Floodlight beams sweeping the menu bowl.
  for (const fx of [90, VIEW.width - 90]) {
    const dir = fx < VIEW.width / 2 ? 1 : -1;
    const beam = ctx.createLinearGradient(fx, 60, VIEW.width / 2, VIEW.height);
    beam.addColorStop(0, 'rgba(255,246,200,0.16)');
    beam.addColorStop(1, 'rgba(255,246,200,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(fx - 26, 48); ctx.lineTo(fx + 26, 48);
    ctx.lineTo(VIEW.width / 2 + dir * 330, VIEW.height);
    ctx.lineTo(VIEW.width / 2 - dir * 430, VIEW.height);
    ctx.closePath(); ctx.fill();
  }
  // Checker pitch strip at the foot, lit like a broadcast wide shot.
  ctx.fillStyle = '#176331';
  ctx.fillRect(0, VIEW.height - 64, VIEW.width, 64);
  ctx.fillStyle = '#1e7a3c';
  for (let i = 0; i < 14; i += 2) ctx.fillRect(i * (VIEW.width / 14), VIEW.height - 64, VIEW.width / 14, 64);
  const footLight = ctx.createLinearGradient(0, VIEW.height - 64, 0, VIEW.height);
  footLight.addColorStop(0, 'rgba(0,0,0,0.28)');
  footLight.addColorStop(1, 'rgba(190,255,205,0.16)');
  ctx.fillStyle = footLight;
  ctx.fillRect(0, VIEW.height - 64, VIEW.width, 64);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, VIEW.height - 64); ctx.lineTo(VIEW.width, VIEW.height - 64); ctx.stroke();
  ctx.beginPath(); ctx.arc(VIEW.width / 2, VIEW.height - 64, 90, 0, Math.PI); ctx.stroke();
}

function button(ctx, buttons, x, y, w, h, label, action, opts = {}) {
  const hover = opts.hover;
  ctx.save();
  ctx.fillStyle = opts.primary ? '#ffd94d' : hover ? 'rgba(255,255,255,0.22)' : 'rgba(10,16,34,0.82)';
  rounded(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = opts.primary ? '#fff3c4' : 'rgba(255,217,77,0.65)';
  ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = opts.primary ? '#141126' : '#ffffff';
  ctx.font = `900 ${opts.font || 17}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ctx.restore();
  buttons.push({ x, y, w, h, action });
}

function panel(ctx, x, y, w, h, title) {
  ctx.save();
  ctx.fillStyle = 'rgba(7,11,24,0.86)';
  rounded(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,77,0.55)';
  ctx.lineWidth = 2; ctx.stroke();
  if (title) {
    ctx.fillStyle = '#ffd94d';
    ctx.font = '900 15px system-ui, sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(title, x + 18, y + 24);
  }
  ctx.restore();
}

function selector(ctx, buttons, x, y, w, label, value, action) {
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y);
  ctx.fillStyle = '#fff';
  ctx.font = '900 16px system-ui, sans-serif';
  ctx.fillText(value, x, y + 21);
  ctx.restore();
  button(ctx, buttons, x + w - 76, y - 8, 34, 34, '‹', `${action}-prev`, { font: 20 });
  button(ctx, buttons, x + w - 38, y - 8, 34, 34, '›', `${action}-next`, { font: 20 });
}

export function drawTitleScreen(ctx, state, buttons, mouse) {
  menuBackdrop(ctx, state.time);
  const save = state.save;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 84px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.65)'; ctx.shadowBlur = 14;
  ctx.fillText('CURVE KINGS', VIEW.width / 2, 92);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffd94d';
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.fillText('Bend every shot with aftertouch · 16 teams · 8 stadiums · 5 modes · 60 medals · 30 challenges', VIEW.width / 2, 126);
  ctx.restore();

  // Mode cards.
  MODES.forEach((mode, i) => {
    const x = 56 + i * 238, y = 206, w = 222, h = 148;
    const selected = state.sel.mode === mode.id;
    ctx.save();
    ctx.fillStyle = selected ? 'rgba(255,217,77,0.96)' : 'rgba(7,11,24,0.86)';
    rounded(ctx, x, y, w, h, 16); ctx.fill();
    ctx.strokeStyle = selected ? '#ffffff' : 'rgba(255,217,77,0.6)';
    ctx.lineWidth = selected ? 3.5 : 2; ctx.stroke();
    ctx.fillStyle = selected ? '#141126' : '#ffd94d';
    ctx.font = '900 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(mode.name.toUpperCase(), x + w / 2, y + 36);
    ctx.fillStyle = selected ? '#2b2350' : 'rgba(255,255,255,0.88)';
    ctx.font = '600 13.5px system-ui, sans-serif';
    wrapText(ctx, mode.blurb, x + w / 2, y + 66, w - 28, 18);
    ctx.restore();
    buttons.push({ x, y, w, h, action: `mode:${mode.id}` });
  });

  // Match setup panel.
  panel(ctx, 56, 382, 700, 238, 'MATCH SETUP');
  const team = TEAMS[state.sel.team], opponent = TEAMS[state.sel.opponent];
  drawCrest(ctx, team, 116, 452, 52);
  drawCrest(ctx, opponent, 452, 452, 52);
  selector(ctx, buttons, 152, 436, 238, 'YOUR CLUB', team.name, 'team');
  selector(ctx, buttons, 488, 436, 238, 'OPPONENT', opponent.name, 'opponent');
  ctx.save();
  ctx.fillStyle = '#ffd94d';
  ctx.font = '900 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('v', 404, 462);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText(`${team.form} · OVR ${teamOverall(team)} · ATK ${team.atk} DEF ${team.def} SPD ${team.spd}`, 250, 492);
  ctx.fillText(`${opponent.form} · OVR ${teamOverall(opponent)} · ATK ${opponent.atk} DEF ${opponent.def} SPD ${opponent.spd}`, 586, 492);
  ctx.restore();
  const stadium = STADIUMS[state.sel.stadium];
  selector(ctx, buttons, 84, 528, 300, 'STADIUM', `${stadium.name} · ${stadium.weather}`, 'stadium');
  selector(ctx, buttons, 420, 528, 300, 'DIFFICULTY', DIFFICULTIES[state.sel.difficulty].name, 'difficulty');
  selector(ctx, buttons, 84, 584, 300, 'MATCH LENGTH', `${state.sel.duration} minutes (90' clock)`, 'duration');
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${stadium.city} · capacity ${stadium.capacity}${stadium.night ? ' · under lights' : ''}`, 420, 606);
  ctx.restore();

  // Career panel and play button.
  panel(ctx, 788, 382, 436, 238, 'YOUR CAREER');
  const s = save.stats;
  ctx.save();
  ctx.fillStyle = '#fff';
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.textAlign = 'left';
  const lines = [
    `Matches ${s.matches} · Won ${s.wins} · Drawn ${s.draws} · Lost ${s.losses}`,
    `Goals ${s.goals} · Curve goals ${s.curveGoals} · Assists ${s.assists}`,
    `Medals ${save.medals.length}/60 · Challenges ${save.challenges.length}/30`,
    `Cup wins ${s.cupWins} · League titles ${s.leagueTitles} · Shootouts won ${s.shootoutWins}`,
  ];
  lines.forEach((line, i) => ctx.fillText(line, 812, 440 + i * 27));
  ctx.restore();
  button(ctx, buttons, 812, 552, 388, 52, state.sel.mode === 'challenges' ? 'VIEW CHALLENGES' : '▶  KICK OFF', 'play', { primary: true, font: 22 });

  button(ctx, buttons, 56, 636, 170, 42, 'CHALLENGES', 'screen:challenges');
  button(ctx, buttons, 240, 636, 170, 42, 'MEDALS & STATS', 'screen:medals');
  button(ctx, buttons, 424, 636, 170, 42, 'HOW TO PLAY', 'screen:help');
  button(ctx, buttons, 608, 636, 170, 42, save.settings.sound ? 'SOUND: ON' : 'SOUND: OFF', 'sound');
  if (save.cup && !save.cup.champion && !save.cup.eliminated) {
    button(ctx, buttons, 812, 636, 388, 42, `CONTINUE CUP · ${CUP_ROUNDS[save.cup.round].toUpperCase()}`, 'continue-cup');
  } else if (save.league && save.league.round < 7) {
    button(ctx, buttons, 812, 636, 388, 42, `CONTINUE LEAGUE · ROUND ${save.league.round + 1}/7`, 'continue-league');
  }
  void mouse;
}

function wrapText(ctx, text, cx, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, cx, yy);
      yy += lineHeight;
      line = word;
    } else line = test;
  }
  if (line) ctx.fillText(line, cx, yy);
}

function screenHeader(ctx, buttons, title, sub) {
  ctx.save();
  ctx.fillStyle = '#fff';
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 10;
  ctx.fillText(title, VIEW.width / 2, 74);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffd94d';
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillText(sub, VIEW.width / 2, 104);
  ctx.restore();
  button(ctx, buttons, 44, 36, 130, 44, '‹ MENU', 'screen:title');
}

export function drawCupScreen(ctx, state, buttons) {
  menuBackdrop(ctx, state.time);
  const cup = state.save.cup;
  screenHeader(ctx, buttons, 'CURVE CUP', '16 clubs · single elimination · draws settled by penalties');
  if (!cup) return;
  CUP_ROUNDS.forEach((roundName, round) => {
    const x = 48 + round * 306, w = 282;
    panel(ctx, x, 140, w, 470, roundName.toUpperCase());
    const results = cup.results[round];
    const ties = round === cup.round && !cup.champion && !cup.eliminated
      ? [{ home: cup.userTeam, away: cup.alive.find((i) => i !== cup.userTeam), hs: null, as: null, user: true },
         ...pairRest(cup.alive.filter((i) => i !== cup.userTeam && i !== cup.alive.find((j) => j !== cup.userTeam)))]
      : results;
    ties.forEach((tie, i) => {
      const y = 196 + i * (round === 0 ? 52 : round === 1 ? 96 : round === 2 ? 170 : 300);
      const isUser = tie.home === cup.userTeam || tie.away === cup.userTeam;
      ctx.save();
      ctx.fillStyle = isUser ? 'rgba(255,217,77,0.92)' : 'rgba(255,255,255,0.1)';
      rounded(ctx, x + 14, y - 20, w - 28, 44, 10); ctx.fill();
      ctx.fillStyle = isUser ? '#141126' : '#fff';
      ctx.font = '800 15px system-ui, sans-serif';
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(TEAMS[tie.home].short, x + 28, y - 8);
      ctx.fillText(TEAMS[tie.away].short, x + 28, y + 12);
      ctx.textAlign = 'right';
      ctx.fillText(tie.hs === null ? '–' : String(tie.hs), x + w - 28, y - 8);
      ctx.fillText(tie.as === null ? '–' : String(tie.as), x + w - 28, y + 12);
      ctx.restore();
    });
    if (round > cup.round && !cup.champion) {
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.font = '700 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('To be decided', x + w / 2, 380);
      ctx.restore();
    }
  });
  if (cup.champion !== null) {
    ctx.save();
    ctx.fillStyle = '#ffd94d';
    ctx.font = '900 30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`🏆 ${TEAMS[cup.champion].name} lift the Curve Cup!`, VIEW.width / 2, 646);
    ctx.restore();
    button(ctx, buttons, VIEW.width / 2 - 170, 664, 340, 44, 'START A NEW CUP', 'new-cup', { primary: true });
  } else if (cup.eliminated) {
    ctx.save();
    ctx.fillStyle = '#ff9d8a';
    ctx.font = '900 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Knocked out — the cup goes on without you.', VIEW.width / 2, 646);
    ctx.restore();
    button(ctx, buttons, VIEW.width / 2 - 170, 664, 340, 44, 'START A NEW CUP', 'new-cup', { primary: true });
  } else {
    button(ctx, buttons, VIEW.width / 2 - 220, 640, 440, 54, `▶ PLAY ${CUP_ROUNDS[cup.round].toUpperCase()}`, 'play-cup-tie', { primary: true, font: 20 });
  }
}

function pairRest(rest) {
  const ties = [];
  for (let i = 0; i + 1 < rest.length; i += 2) ties.push({ home: rest[i], away: rest[i + 1], hs: null, as: null });
  return ties;
}

export function drawLeagueScreen(ctx, state, buttons) {
  menuBackdrop(ctx, state.time);
  const league = state.save.league;
  screenHeader(ctx, buttons, 'MINI LEAGUE', '8 clubs · 7 rounds · 3 points for a win');
  if (!league) return;
  panel(ctx, 90, 140, 700, 480, 'LEAGUE TABLE');
  ctx.save();
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.textAlign = 'left';
  ctx.fillText('#  CLUB', 124, 196);
  ctx.textAlign = 'right';
  ['P', 'W', 'D', 'L', 'GF', 'GA', 'GD', 'PTS'].forEach((h, i) => ctx.fillText(h, 470 + i * 40, 196));
  leagueStandings(league).forEach((row, i) => {
    const y = 232 + i * 46;
    const isUser = row.team === league.userTeam;
    ctx.fillStyle = isUser ? 'rgba(255,217,77,0.92)' : i === 0 ? 'rgba(124,252,154,0.22)' : 'rgba(255,255,255,0.07)';
    rounded(ctx, 112, y - 19, 656, 40, 9); ctx.fill();
    drawCrest(ctx, TEAMS[row.team], 146, y + 1, 26);
    ctx.fillStyle = isUser ? '#141126' : '#fff';
    ctx.font = '800 16px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}.  ${TEAMS[row.team].name}`, 172, y + 2);
    ctx.textAlign = 'right';
    [row.p, row.w, row.d, row.l, row.gf, row.ga, row.gf - row.ga, row.pts]
      .forEach((v, j) => ctx.fillText(String(v), 470 + j * 40, y + 2));
  });
  ctx.restore();
  panel(ctx, 826, 140, 364, 480, league.round < 7 ? `ROUND ${league.round + 1} FIXTURES` : 'FINAL TABLE');
  ctx.save();
  ctx.fillStyle = '#fff';
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.textAlign = 'left';
  if (league.round < 7) {
    league.fixtures[league.round].forEach((f, i) => {
      const isUser = f.home === league.userTeam || f.away === league.userTeam;
      ctx.fillStyle = isUser ? '#ffd94d' : '#fff';
      ctx.fillText(`${TEAMS[f.home].short}  v  ${TEAMS[f.away].short}${isUser ? '   ← you' : ''}`, 856, 220 + i * 42);
    });
    if (league.round > 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.font = '800 14px system-ui, sans-serif';
      ctx.fillText('LAST ROUND', 856, 420);
      ctx.font = '700 15px system-ui, sans-serif';
      ctx.fillStyle = '#fff';
      league.fixtures[league.round - 1].forEach((f, i) => {
        ctx.fillText(`${TEAMS[f.home].short} ${f.hs}–${f.as} ${TEAMS[f.away].short}`, 856, 452 + i * 34);
      });
    }
  } else {
    ctx.fillStyle = '#ffd94d';
    ctx.font = '900 22px system-ui, sans-serif';
    wrapText(ctx, `🏆 ${TEAMS[league.champion].name} win the Mini League!`, 1008, 260, 320, 30);
  }
  ctx.restore();
  if (league.round < 7) {
    button(ctx, buttons, 826, 640, 364, 54, `▶ PLAY ROUND ${league.round + 1}`, 'play-league-round', { primary: true, font: 20 });
  } else {
    button(ctx, buttons, 826, 640, 364, 54, 'START A NEW LEAGUE', 'new-league', { primary: true, font: 20 });
  }
}

export function drawChallengesScreen(ctx, state, buttons) {
  menuBackdrop(ctx, state.time);
  const done = state.save.challenges;
  screenHeader(ctx, buttons, '30 CHALLENGES', `${done.length} of 30 complete · earned across every mode`);
  CHALLENGES.forEach((challenge, i) => {
    const col = Math.floor(i / 15), row = i % 15;
    const x = 64 + col * 600, y = 138 + row * 36, w = 576;
    const isDone = done.includes(challenge.id);
    ctx.save();
    ctx.fillStyle = isDone ? 'rgba(124,252,154,0.2)' : 'rgba(7,11,24,0.78)';
    rounded(ctx, x, y, w, 31, 8); ctx.fill();
    ctx.fillStyle = isDone ? '#7cfc9a' : 'rgba(255,255,255,0.5)';
    ctx.font = '900 16px system-ui, sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(isDone ? '✓' : '○', x + 14, y + 16);
    ctx.fillStyle = '#ffd94d';
    ctx.font = '800 14.5px system-ui, sans-serif';
    ctx.fillText(challenge.name, x + 42, y + 16);
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.font = '600 13.5px system-ui, sans-serif';
    ctx.fillText(challenge.text, x + 196, y + 16);
    ctx.restore();
  });
}

export function drawMedalsScreen(ctx, state, buttons) {
  menuBackdrop(ctx, state.time);
  const save = state.save;
  screenHeader(ctx, buttons, 'MEDALS & STATS', `${save.medals.length} of 60 medals · bronze, silver and gold in 20 families`);
  const tierColor = { bronze: '#cd8f52', silver: '#d7dee6', gold: '#ffd94d' };
  MEDALS.forEach((medal, i) => {
    const col = i % 10, row = Math.floor(i / 10);
    const x = 92 + col * 112, y = 168 + row * 66;
    const earned = save.medals.includes(medal.id);
    ctx.save();
    ctx.globalAlpha = earned ? 1 : 0.32;
    ctx.fillStyle = tierColor[medal.tier];
    ctx.beginPath(); ctx.arc(x, y, 21, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#141126';
    ctx.font = '900 17px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('★', x, y + 1);
    ctx.fillStyle = '#fff';
    ctx.font = '600 9.5px system-ui, sans-serif';
    wrapText(ctx, medal.name.replace(/ (Bronze|Silver|Gold)$/, ''), x, y + 34, 104, 11);
    ctx.restore();
  });
  const s = save.stats;
  panel(ctx, 90, 580, 1100, 92, 'LIFETIME');
  ctx.save();
  ctx.fillStyle = '#fff';
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Matches ${s.matches} · W ${s.wins} D ${s.draws} L ${s.losses} · Goals ${s.goals} (curve ${s.curveGoals}, free-kick ${s.freeKickGoals}) · Assists ${s.assists} · Clean sheets ${s.cleanSheets}`, 118, 632);
  ctx.fillText(`Shots ${s.shots} (${s.onTarget} on target) · Passes ${s.passes} · Tackles won ${s.tackles} · Saves ${s.saves} · Penalties scored ${s.penaltiesScored}, saved ${s.penaltiesSaved} · Best win streak ${s.bestWinStreak}`, 118, 658);
  ctx.restore();
}

export function drawHelpScreen(ctx, state, buttons) {
  menuBackdrop(ctx, state.time);
  screenHeader(ctx, buttons, 'HOW TO PLAY', 'Shape the move, then bend the finish');
  panel(ctx, 120, 140, 1040, 520, 'CONTROLS');
  const rows = [
    ['Move', 'WASD or arrow keys — you control the player under the gold marker'],
    ['Aim', 'Mouse — the dashed arrow shows where passes and shots will go'],
    ['Pass / Through ball', 'Right mouse or J  ·  E or L threads it into space ahead of a runner'],
    ['Shoot', 'Hold left mouse or K to charge power, release to strike'],
    ['AFTERTOUCH CURVE', 'While your shot flies, hold A or D to bend it round the keeper — the gold trail shows the bend'],
    ['Switch / Tackle', 'Space switches to the nearest man; J tackles, K slide-tackles (careful: fouls, free kicks, penalties)'],
    ['Sprint', 'Shift — watch the stamina arc under your player'],
    ['Crowd Momentum', 'Attacking fills the meter; full means a 15-second Crowd Surge: faster legs, fiercer shots'],
    ['Pause / Mute', 'P or Esc  ·  M'],
  ];
  ctx.save();
  rows.forEach(([key, text], i) => {
    const y = 204 + i * 50;
    ctx.fillStyle = key.includes('AFTERTOUCH') ? '#ffd94d' : '#fff';
    ctx.font = '900 17px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(key, 160, y);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = '600 15.5px system-ui, sans-serif';
    ctx.fillText(text, 430, y);
  });
  ctx.restore();
}

export function drawResultScreen(ctx, state, buttons) {
  menuBackdrop(ctx, state.time);
  const match = state.match;
  const info = state.resultInfo || {};
  const [home, away] = match.teams;
  const won = home.score > away.score, drew = home.score === away.score;
  screenHeader(ctx, buttons, info.title || (won ? 'VICTORY!' : drew ? 'HONOURS EVEN' : 'DEFEAT'),
    info.sub || `${match.stadium.name} · ${DIFFICULTIES[match.cfg.difficulty].name}`);
  panel(ctx, 240, 140, 800, 150, null);
  drawCrest(ctx, home.data, 360, 224, 70);
  drawCrest(ctx, away.data, 920, 224, 70);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = '900 26px system-ui, sans-serif';
  ctx.fillText(home.data.name, 430, 170);
  ctx.fillText(away.data.name, 850, 170);
  ctx.font = '900 72px system-ui, sans-serif';
  ctx.fillStyle = '#ffd94d';
  ctx.fillText(`${home.score} – ${away.score}`, VIEW.width / 2, 240);
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  const scorers = match.goalLog.map((g) => `${g.scorer} ${g.minute}'${g.curve ? ' (curve!)' : ''}`).join(' · ') || 'No goals';
  wrapText(ctx, scorers, VIEW.width / 2, 272, 720, 20);
  ctx.restore();

  panel(ctx, 240, 314, 800, 196, 'MATCH STATS');
  const rows = [
    ['Shots (on target)', `${home.stats.shots} (${home.stats.onTarget})`, `${away.stats.shots} (${away.stats.onTarget})`],
    ['Possession', `${possessionShare(match, 0)}%`, `${possessionShare(match, 1)}%`],
    ['Passes completed', `${home.stats.passesDone}/${home.stats.passes}`, `${away.stats.passesDone}/${away.stats.passes}`],
    ['Tackles won · Saves', `${home.stats.tackles} · ${home.stats.saves}`, `${away.stats.tackles} · ${away.stats.saves}`],
    ['Fouls · Corners', `${home.stats.fouls} · ${home.stats.corners}`, `${away.stats.fouls} · ${away.stats.corners}`],
  ];
  ctx.save();
  ctx.font = '700 16px system-ui, sans-serif';
  rows.forEach(([label, a, b], i) => {
    const y = 372 + i * 29;
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.textAlign = 'center';
    ctx.fillText(label, VIEW.width / 2, y);
    ctx.fillStyle = '#ffd94d';
    ctx.fillText(a, 430, y);
    ctx.fillStyle = '#fff';
    ctx.fillText(b, 850, y);
  });
  ctx.restore();

  if (info.unlocks && info.unlocks.length) {
    ctx.save();
    ctx.fillStyle = '#7cfc9a';
    ctx.font = '800 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    wrapText(ctx, `Unlocked: ${info.unlocks.join(' · ')}`, VIEW.width / 2, 540, 1000, 24);
    ctx.restore();
  }
  let x = 240;
  const actions = info.actions || [['REMATCH', 'rematch'], ['MENU', 'screen:title']];
  const w = (800 - (actions.length - 1) * 18) / actions.length;
  actions.forEach(([label, action], i) => {
    button(ctx, buttons, x + i * (w + 18), 600, w, 54, label, action, { primary: i === 0, font: 19 });
  });
}

export function drawPauseOverlay(ctx, state, buttons) {
  ctx.save();
  ctx.fillStyle = 'rgba(4,6,14,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#fff';
  ctx.font = '900 52px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', VIEW.width / 2, 250);
  ctx.restore();
  button(ctx, buttons, VIEW.width / 2 - 180, 300, 360, 54, 'RESUME', 'resume', { primary: true, font: 20 });
  button(ctx, buttons, VIEW.width / 2 - 180, 370, 360, 54, state.save.settings.sound ? 'SOUND: ON' : 'SOUND: OFF', 'sound');
  button(ctx, buttons, VIEW.width / 2 - 180, 440, 360, 54, 'QUIT TO MENU', 'quit-match');
}
