// Procedural WebAudio: whistle, kicks, crowd bed that swells with the attack, goal roar,
// post ping, UI clicks and a small menu loop. No audio files, no network.
let ctx = null;
let master = null;
let crowdGain = null;
let crowdFilter = null;
let enabled = true;
let musicTimer = null;
let musicStep = 0;

export function setSoundEnabled(on) {
  enabled = on;
  if (master) master.gain.value = on ? 0.9 : 0;
}

export function unlockAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = enabled ? 0.9 : 0;
    master.connect(ctx.destination);
    startCrowdBed();
  } catch { ctx = null; }
}

function noiseBuffer(seconds) {
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1;
    last = last * 0.72 + white * 0.28; // pinkish rumble for the crowd
    data[i] = last * 2.4;
  }
  return buffer;
}

function startCrowdBed() {
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer(4);
  source.loop = true;
  crowdFilter = ctx.createBiquadFilter();
  crowdFilter.type = 'bandpass';
  crowdFilter.frequency.value = 520;
  crowdFilter.Q.value = 0.45;
  crowdGain = ctx.createGain();
  crowdGain.gain.value = 0.0;
  source.connect(crowdFilter).connect(crowdGain).connect(master);
  source.start();
}

/** 0 = silent menu, 0.25 = match hum, 1 = full roar. The crowd follows the ball. */
export function setCrowdExcitement(level) {
  if (!ctx || !crowdGain) return;
  const t = ctx.currentTime;
  crowdGain.gain.setTargetAtTime(Math.min(0.5, level * 0.42), t, 0.35);
  crowdFilter.frequency.setTargetAtTime(420 + level * 700, t, 0.4);
}

function tone(freq, dur, type = 'sine', gain = 0.18, slideTo = null, delay = 0) {
  if (!ctx || !enabled) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noiseBurst(dur, freq, gain, delay = 0) {
  if (!ctx || !enabled) return;
  const t = ctx.currentTime + delay;
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer(Math.max(0.1, dur));
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  source.connect(filter).connect(g).connect(master);
  source.start(t);
  source.stop(t + dur + 0.02);
}

export function whistleBlast(count = 1) {
  for (let i = 0; i < count; i++) {
    tone(2350, count > 1 ? 0.16 : 0.34, 'square', 0.045, 2280, i * 0.24);
    noiseBurst(count > 1 ? 0.16 : 0.34, 2400, 0.05, i * 0.24);
  }
}

export function kickThump(power = 0.5) {
  tone(120 + power * 60, 0.14, 'sine', 0.22 + power * 0.2, 48);
  noiseBurst(0.07, 700, 0.08 + power * 0.08);
}

export function passTick() { tone(180, 0.09, 'sine', 0.12, 80); }

export function postPing() {
  tone(1560, 0.7, 'triangle', 0.16, 1490);
  tone(2340, 0.45, 'sine', 0.07, 2280);
}

export function netSwish() { noiseBurst(0.4, 1800, 0.14); }

export function goalRoar() {
  setCrowdExcitement(1);
  noiseBurst(2.4, 900, 0.34);
  noiseBurst(1.8, 1400, 0.22, 0.12);
  [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.5, 'triangle', 0.11, null, i * 0.13));
}

export function crowdOoh() { noiseBurst(0.9, 700, 0.16); setCrowdExcitement(0.55); }

export function tackleThud() { tone(90, 0.16, 'sine', 0.2, 45); noiseBurst(0.1, 400, 0.1); }

export function uiClick() { tone(880, 0.06, 'triangle', 0.07, 660); }

export function surgeSting() {
  [392, 523, 659, 784].forEach((f, i) => tone(f, 0.34, 'sawtooth', 0.045, null, i * 0.09));
  noiseBurst(1.2, 1100, 0.16);
}

/** A tiny four-bar menu loop in D major, synth only. */
export function startMenuMusic() {
  if (!ctx || musicTimer) return;
  const bass = [146.8, 146.8, 220, 196, 174.6, 174.6, 220, 246.9];
  const lead = [587, 0, 659, 740, 0, 659, 587, 0, 523, 0, 587, 659, 740, 0, 880, 0];
  musicTimer = setInterval(() => {
    if (!enabled) return;
    const step = musicStep % 16;
    if (step % 2 === 0) tone(bass[(step / 2) % 8], 0.42, 'triangle', 0.09);
    if (lead[step]) tone(lead[step], 0.3, 'sine', 0.055);
    musicStep++;
  }, 215);
}

export function stopMenuMusic() {
  if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
}
