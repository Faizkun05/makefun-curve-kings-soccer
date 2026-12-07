// Curve Kings data: 16 fictional clubs, 8 stadiums, 5 modes, 60 medals, 30 challenges.
// Every name, crest, colour and place here is original; no real club, player or sponsor appears.

export const VIEW = { width: 1280, height: 720 };
export const PITCH = { x: 96, y: 118, w: 1088, h: 532, goalHalf: 56, goalDepth: 30 };
PITCH.cx = PITCH.x + PITCH.w / 2;
PITCH.cy = PITCH.y + PITCH.h / 2;
PITCH.right = PITCH.x + PITCH.w;
PITCH.bottom = PITCH.y + PITCH.h;

export const DIFFICULTIES = [
  { id: 'amateur', name: 'Amateur', aiSpeed: 0.82, aiReact: 0.55, aiSkill: 0.55, gkReact: 0.42, press: 0.6 },
  { id: 'pro', name: 'Professional', aiSpeed: 0.94, aiReact: 0.32, aiSkill: 0.74, gkReact: 0.28, press: 0.85 },
  { id: 'legend', name: 'Legend', aiSpeed: 1.04, aiReact: 0.18, aiSkill: 0.9, gkReact: 0.16, press: 1.1 },
  { id: 'curveking', name: 'Curve King', aiSpeed: 1.12, aiReact: 0.1, aiSkill: 1.0, gkReact: 0.09, press: 1.3 },
];

// atk/def/spd are 60..96 ratings; pattern paints the shirt: stripes, hoops, sash, halves, plain, chevron.
export const TEAMS = [
  { name: 'Emberford United', short: 'EMB', city: 'Emberford', shirt: '#d7263d', shirt2: '#ffffff', shorts: '#1b1e2b', socks: '#d7263d', pattern: 'plain', atk: 88, def: 82, spd: 86, form: '4-3-3' },
  { name: 'Harbourlight FC', short: 'HAR', city: 'Harbourlight', shirt: '#1668b4', shirt2: '#ffffff', shorts: '#ffffff', socks: '#1668b4', pattern: 'stripes', atk: 84, def: 86, spd: 82, form: '4-4-2' },
  { name: 'Verdant Rovers', short: 'VER', city: 'Verdant', shirt: '#1d9e57', shirt2: '#0c3b24', shorts: '#0c3b24', socks: '#1d9e57', pattern: 'hoops', atk: 82, def: 80, spd: 90, form: '3-5-2' },
  { name: 'Solmar Athletic', short: 'SOL', city: 'Solmar', shirt: '#f5b921', shirt2: '#7a2d12', shorts: '#7a2d12', socks: '#f5b921', pattern: 'sash', atk: 90, def: 76, spd: 92, form: '4-3-3' },
  { name: 'Nightvale City', short: 'NIG', city: 'Nightvale', shirt: '#2b2350', shirt2: '#9d8cff', shorts: '#141126', socks: '#2b2350', pattern: 'plain', atk: 86, def: 88, spd: 80, form: '4-2-3-1' },
  { name: 'Coral Bay Wanderers', short: 'COR', city: 'Coral Bay', shirt: '#ff7a59', shirt2: '#ffffff', shorts: '#173f5f', socks: '#ff7a59', pattern: 'halves', atk: 83, def: 78, spd: 88, form: '4-4-2' },
  { name: 'Ironpeak Town', short: 'IRO', city: 'Ironpeak', shirt: '#5b6770', shirt2: '#e8edf2', shorts: '#23272c', socks: '#5b6770', pattern: 'stripes', atk: 76, def: 90, spd: 72, form: '5-3-2' },
  { name: 'Aurora Vale', short: 'AUR', city: 'Aurora Vale', shirt: '#19c2b8', shirt2: '#083b4c', shorts: '#083b4c', socks: '#19c2b8', pattern: 'chevron', atk: 85, def: 81, spd: 89, form: '4-3-3' },
  { name: 'Kingsmere Royals', short: 'KIN', city: 'Kingsmere', shirt: '#7b2d8b', shirt2: '#ffd94d', shorts: '#ffffff', socks: '#7b2d8b', pattern: 'sash', atk: 91, def: 85, spd: 84, form: '4-2-3-1' },
  { name: 'Dunmore Celtic', short: 'DUN', city: 'Dunmore', shirt: '#ffffff', shirt2: '#1d9e57', shorts: '#1d9e57', socks: '#ffffff', pattern: 'hoops', atk: 81, def: 83, spd: 79, form: '4-4-2' },
  { name: 'Scarlet Comets', short: 'SCA', city: 'Cometfield', shirt: '#b3122e', shirt2: '#ffb3c1', shorts: '#ffb3c1', socks: '#b3122e', pattern: 'chevron', atk: 89, def: 74, spd: 94, form: '3-4-3' },
  { name: 'Frosthaven SK', short: 'FRO', city: 'Frosthaven', shirt: '#bfe3ff', shirt2: '#14507e', shorts: '#14507e', socks: '#bfe3ff', pattern: 'plain', atk: 78, def: 87, spd: 76, form: '4-5-1' },
  { name: 'Ochre Dunes FC', short: 'OCH', city: 'Ochre Dunes', shirt: '#d98e32', shirt2: '#4a2c14', shorts: '#4a2c14', socks: '#d98e32', pattern: 'halves', atk: 80, def: 77, spd: 85, form: '4-3-3' },
  { name: 'Marina Stars', short: 'MAR', city: 'Marina', shirt: '#0e4d92', shirt2: '#ffd94d', shorts: '#ffd94d', socks: '#0e4d92', pattern: 'stripes', atk: 87, def: 79, spd: 87, form: '4-3-3' },
  { name: 'Thornwick Forest', short: 'THO', city: 'Thornwick', shirt: '#14532d', shirt2: '#f5e6c8', shorts: '#f5e6c8', socks: '#14532d', pattern: 'plain', atk: 79, def: 84, spd: 81, form: '4-4-2' },
  { name: 'Violet Storm', short: 'VIO', city: 'Stormhaven', shirt: '#6d28d9', shirt2: '#111827', shorts: '#111827', socks: '#6d28d9', pattern: 'chevron', atk: 92, def: 78, spd: 91, form: '3-4-3' },
];

// weather changes play: rain slicks the ball, snow slows legs, wind bends long shots.
export const STADIUMS = [
  { name: 'Emberlight Arena', city: 'Emberford', sky: ['#0b1026', '#1c2a52'], night: true, weather: 'clear', crowd: ['#d7263d', '#f2f2f2', '#7a1224', '#ffb3c1'], pitch: ['#1e7a3c', '#176331'], boards: ['CURVE KINGS', 'BEND IT', 'EMBERLIGHT', 'AFTERTOUCH'], capacity: '48,200' },
  { name: 'Harbour Dome', city: 'Harbourlight', sky: ['#7ec8e3', '#dff4fb'], night: false, weather: 'clear', crowd: ['#1668b4', '#ffffff', '#ffd94d', '#0d3d68'], pitch: ['#24984a', '#1c7c3c'], boards: ['HARBOUR DOME', 'PASS & MOVE', 'CURVE KINGS', 'TIDE IN'], capacity: '39,750' },
  { name: 'Rainfall Park', city: 'Verdant', sky: ['#334155', '#64748b'], night: false, weather: 'rain', crowd: ['#1d9e57', '#f5e6c8', '#0c3b24', '#94a3b8'], pitch: ['#1a6e38', '#145c2e'], boards: ['RAINFALL PARK', 'SLIDE ON', 'CURVE KINGS', 'WET & WILD'], capacity: '31,400' },
  { name: 'Solmar Sunset Bowl', city: 'Solmar', sky: ['#f59e0b', '#7c2d12'], night: false, weather: 'clear', crowd: ['#f5b921', '#fff7ed', '#7a2d12', '#ff7a59'], pitch: ['#2a9d4e', '#218040'], boards: ['SUNSET BOWL', 'GOLDEN HOUR', 'CURVE KINGS', 'SOLMAR'], capacity: '44,900' },
  { name: 'Frosthaven Icefield', city: 'Frosthaven', sky: ['#b8d4ea', '#eef7ff'], night: false, weather: 'snow', crowd: ['#bfe3ff', '#14507e', '#ffffff', '#7dd3fc'], pitch: ['#7fb98e', '#6aa87c'], boards: ['ICEFIELd'.toUpperCase(), 'FROSTHAVEN', 'CURVE KINGS', 'SNOWBALL'], capacity: '27,300' },
  { name: 'Nightvale Cathedral', city: 'Nightvale', sky: ['#050510', '#191233'], night: true, weather: 'clear', crowd: ['#9d8cff', '#2b2350', '#e9e4ff', '#4c1d95'], pitch: ['#1c7439', '#155e2e'], boards: ['NIGHTVALE', 'UNDER LIGHTS', 'CURVE KINGS', 'CATHEDRAL'], capacity: '56,800' },
  { name: 'Kingsmere Crown', city: 'Kingsmere', sky: ['#1e1b4b', '#4c1d95'], night: true, weather: 'wind', crowd: ['#7b2d8b', '#ffd94d', '#ffffff', '#3b0764'], pitch: ['#207f40', '#196833'], boards: ['THE CROWN', 'KINGSMERE', 'CURVE KINGS', 'ROYAL CURVE'], capacity: '61,500' },
  { name: 'Stormhaven Gale Arena', city: 'Stormhaven', sky: ['#111827', '#374151'], night: true, weather: 'rain', crowd: ['#6d28d9', '#111827', '#c4b5fd', '#f8fafc'], pitch: ['#186534', '#125229'], boards: ['GALE ARENA', 'STORMHAVEN', 'CURVE KINGS', 'RIDE THE WIND'], capacity: '35,600' },
];

export const MODES = [
  { id: 'quick', name: 'Quick Match', blurb: 'Pick both clubs, a stadium and a difficulty. One match, full time, glory.' },
  { id: 'cup', name: 'Curve Cup', blurb: '16 clubs, single elimination: round of 16, quarters, semis, final. Draws go to penalties.' },
  { id: 'league', name: 'Mini League', blurb: '8 clubs, 7 rounds, one table. Top of the pile lifts the league shield.' },
  { id: 'penalty', name: 'Penalty Shootout', blurb: 'Five kicks each, then sudden death. Aim with the mouse, bend it past the keeper.' },
  { id: 'challenges', name: '30 Challenges', blurb: 'Curve goals, comebacks, clean sheets and cup runs — tick them off across every mode.' },
];

// 20 medal families x bronze/silver/gold = 60 medals, each tied to a lifetime stat.
const MEDAL_FAMILIES = [
  ['matches', 'Matchday Regular', [1, 10, 30]], ['wins', 'Winning Habit', [1, 8, 25]],
  ['goals', 'Goal Machine', [1, 15, 50]], ['curveGoals', 'Bend It Like Royalty', [1, 6, 20]],
  ['assists', 'The Provider', [1, 10, 35]], ['passes', 'Pass Master', [50, 500, 2000]],
  ['shots', 'Trigger Happy', [10, 100, 400]], ['onTarget', 'On Target', [5, 60, 250]],
  ['cleanSheets', 'Clean Sheet Club', [1, 5, 15]], ['tackles', 'Ball Winner', [5, 60, 250]],
  ['saves', 'Safe Hands', [3, 30, 120]], ['penaltiesScored', 'Spot-Kick Nerve', [1, 8, 25]],
  ['penaltiesSaved', 'Penalty Wall', [1, 5, 15]], ['cupWins', 'Cup Royalty', [1, 2, 4]],
  ['leagueTitles', 'League Shield', [1, 2, 3]], ['comebacks', 'Comeback Kings', [1, 3, 8]],
  ['hatTricks', 'Hat-Trick Hero', [1, 2, 5]], ['surges', 'Crowd Surfer', [1, 10, 40]],
  ['freeKickGoals', 'Dead-Ball Artist', [1, 3, 10]], ['challengesDone', 'Challenge Hunter', [1, 10, 30]],
];
export const MEDALS = MEDAL_FAMILIES.flatMap(([stat, name, tiers], i) =>
  tiers.map((target, t) => ({
    id: `medal-${i}-${t}`, stat, target,
    name: `${name} ${['Bronze', 'Silver', 'Gold'][t]}`,
    tier: ['bronze', 'silver', 'gold'][t],
  })));

// 30 challenges: kind 'stat' reads lifetime stats, kind 'match' is checked at full time.
export const CHALLENGES = [
  { id: 'c01', name: 'First Bend', text: 'Score a goal with aftertouch curve', kind: 'stat', stat: 'curveGoals', target: 1 },
  { id: 'c02', name: 'Curve Artist', text: 'Score 5 aftertouch curve goals', kind: 'stat', stat: 'curveGoals', target: 5 },
  { id: 'c03', name: 'Curve Royalty', text: 'Score 15 aftertouch curve goals', kind: 'stat', stat: 'curveGoals', target: 15 },
  { id: 'c04', name: 'Clean Sheet', text: 'Win a match without conceding', kind: 'match', check: 'cleanSheetWin' },
  { id: 'c05', name: 'Rout', text: 'Win a match by 4 or more goals', kind: 'match', check: 'winBy4' },
  { id: 'c06', name: 'Hat-Trick', text: 'Score 3 goals in one match', kind: 'match', check: 'hatTrick' },
  { id: 'c07', name: 'Five-Star Show', text: 'Score 5 goals in one match', kind: 'match', check: 'fiveGoals' },
  { id: 'c08', name: 'Comeback', text: 'Win after trailing by 2 goals', kind: 'match', check: 'comeback2' },
  { id: 'c09', name: 'Late Winner', text: 'Score the winning goal after the 85th minute', kind: 'match', check: 'lateWinner' },
  { id: 'c10', name: 'Dead-Ball Dip', text: 'Score directly from a free kick', kind: 'stat', stat: 'freeKickGoals', target: 1 },
  { id: 'c11', name: 'Passing Carousel', text: 'Complete 40 passes in one match', kind: 'match', check: 'passes40' },
  { id: 'c12', name: 'Possession Kings', text: 'Finish a match with 65% possession', kind: 'match', check: 'possession65' },
  { id: 'c13', name: 'Sharpshooter', text: 'Put 8 shots on target in one match', kind: 'match', check: 'onTarget8' },
  { id: 'c14', name: 'Wall', text: 'Make 6 saves in one match', kind: 'match', check: 'saves6' },
  { id: 'c15', name: 'Ball Winner', text: 'Win 10 tackles in one match', kind: 'match', check: 'tackles10' },
  { id: 'c16', name: 'Cup Run', text: 'Reach a Curve Cup semi-final', kind: 'stat', stat: 'cupSemis', target: 1 },
  { id: 'c17', name: 'Cup Kings', text: 'Lift the Curve Cup', kind: 'stat', stat: 'cupWins', target: 1 },
  { id: 'c18', name: 'League Shield', text: 'Win the Mini League', kind: 'stat', stat: 'leagueTitles', target: 1 },
  { id: 'c19', name: 'Spot-Kick Hero', text: 'Win a penalty shootout', kind: 'stat', stat: 'shootoutWins', target: 1 },
  { id: 'c20', name: 'Penalty Wall', text: 'Save 3 penalties in shootouts', kind: 'stat', stat: 'penaltiesSaved', target: 3 },
  { id: 'c21', name: 'Crowd Surfer', text: 'Trigger 5 Crowd Surges', kind: 'stat', stat: 'surges', target: 5 },
  { id: 'c22', name: 'Surge Goal', text: 'Score during a Crowd Surge', kind: 'stat', stat: 'surgeGoals', target: 1 },
  { id: 'c23', name: 'Rain Master', text: 'Win a match in the rain', kind: 'match', check: 'rainWin' },
  { id: 'c24', name: 'Snowball', text: 'Win a match in the snow', kind: 'match', check: 'snowWin' },
  { id: 'c25', name: 'Legend Slayer', text: 'Beat the Legend difficulty', kind: 'match', check: 'legendWin' },
  { id: 'c26', name: 'Dethroned', text: 'Beat the Curve King difficulty', kind: 'match', check: 'curveKingWin' },
  { id: 'c27', name: 'Century', text: 'Score 100 lifetime goals', kind: 'stat', stat: 'goals', target: 100 },
  { id: 'c28', name: 'Marathon', text: 'Play 25 matches', kind: 'stat', stat: 'matches', target: 25 },
  { id: 'c29', name: 'Unbeaten Run', text: 'Win 5 matches in a row', kind: 'stat', stat: 'bestWinStreak', target: 5 },
  { id: 'c30', name: 'All-Rounder', text: 'Earn 30 of the 60 medals', kind: 'stat', stat: 'medalsEarned', target: 30 },
];

export const FORMATIONS = {
  '4-3-3': [[0.04, 0.5], [0.16, 0.16], [0.13, 0.38], [0.13, 0.62], [0.16, 0.84], [0.34, 0.3], [0.3, 0.5], [0.34, 0.7], [0.52, 0.18], [0.56, 0.5], [0.52, 0.82]],
  '4-4-2': [[0.04, 0.5], [0.16, 0.16], [0.13, 0.38], [0.13, 0.62], [0.16, 0.84], [0.36, 0.16], [0.32, 0.4], [0.32, 0.6], [0.36, 0.84], [0.54, 0.36], [0.54, 0.64]],
  '3-5-2': [[0.04, 0.5], [0.14, 0.26], [0.12, 0.5], [0.14, 0.74], [0.36, 0.12], [0.32, 0.34], [0.3, 0.5], [0.32, 0.66], [0.36, 0.88], [0.54, 0.36], [0.54, 0.64]],
  '4-2-3-1': [[0.04, 0.5], [0.16, 0.16], [0.13, 0.38], [0.13, 0.62], [0.16, 0.84], [0.28, 0.36], [0.28, 0.64], [0.44, 0.2], [0.46, 0.5], [0.44, 0.8], [0.57, 0.5]],
  '5-3-2': [[0.04, 0.5], [0.18, 0.12], [0.14, 0.32], [0.12, 0.5], [0.14, 0.68], [0.18, 0.88], [0.34, 0.3], [0.31, 0.5], [0.34, 0.7], [0.54, 0.36], [0.54, 0.64]],
  '4-5-1': [[0.04, 0.5], [0.16, 0.16], [0.13, 0.38], [0.13, 0.62], [0.16, 0.84], [0.38, 0.14], [0.33, 0.36], [0.31, 0.5], [0.33, 0.64], [0.38, 0.86], [0.56, 0.5]],
  '3-4-3': [[0.04, 0.5], [0.14, 0.26], [0.12, 0.5], [0.14, 0.74], [0.36, 0.14], [0.32, 0.38], [0.32, 0.62], [0.36, 0.86], [0.53, 0.18], [0.57, 0.5], [0.53, 0.82]],
};
export const ROLE_NAMES = ['GK', 'LB', 'CB', 'CB', 'RB', 'LM', 'CM', 'CM', 'RM', 'ST', 'ST'];
export const SURNAMES = ['Vane', 'Okafor', 'Lindqvist', 'Marsh', 'Petrov', 'Ibarra', 'Kwan', 'Doyle', 'Ferro', 'Hale', 'Novak', 'Rios', 'Berg', 'Costa', 'Mills', 'Sato', 'Weber', 'Adeyemi', 'Frost', 'Luna', 'Park', 'Reyes'];

export function teamOverall(team) { return Math.round((team.atk + team.def + team.spd) / 3); }
