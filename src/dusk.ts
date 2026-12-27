/* Quiet dusk bed: wind + a distant bell. No audio files. */

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let wanted = false;
let timer = 0;

export function duskWanted() {
  try {
    return localStorage.getItem('bv-snd') === '1';
  } catch {
    return false;
  }
}

function noiseBuffer(ac: AudioContext) {
  const n = ac.sampleRate * 2;
  const buf = ac.createBuffer(1, n, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < n; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

function startGraph() {
  if (!ctx) return;
  const ac = ctx;
  master = ac.createGain();
  master.gain.value = 0.0001;
  master.connect(ac.destination);

  const src = ac.createBufferSource();
  src.buffer = noiseBuffer(ac);
  src.loop = true;
  const bp = ac.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 360;
  bp.Q.value = 0.65;
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 680;
  const gain = ac.createGain();
  gain.gain.value = 0.048;
  const lfo = ac.createOscillator();
  lfo.type = 'sine';
  lfo.frequency.value = 0.08;
  const lfoG = ac.createGain();
  lfoG.gain.value = 120;
  lfo.connect(lfoG);
  lfoG.connect(bp.frequency);
  src.connect(bp);
  bp.connect(lp);
  lp.connect(gain);
  gain.connect(master);
  src.start();
  lfo.start();
  master.gain.exponentialRampToValueAtTime(1, ac.currentTime + 2.6);
  scheduleBell();
}

function strikeBell() {
  if (!ctx || !master) return;
  const ac = ctx;
  const now = ac.currentTime;
  const mix = ac.createGain();
  mix.gain.setValueAtTime(0.0001, now);
  mix.gain.exponentialRampToValueAtTime(0.06, now + 0.05);
  mix.gain.exponentialRampToValueAtTime(0.0001, now + 7);
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 540;
  [196, 247, 392].forEach((hz, i) => {
    const osc = ac.createOscillator();
    osc.type = i ? 'triangle' : 'sine';
    osc.frequency.value = hz;
    const g = ac.createGain();
    g.gain.value = i === 0 ? 0.5 : 0.18;
    osc.connect(g);
    g.connect(lp);
    osc.start(now);
    osc.stop(now + 7.2);
  });
  lp.connect(mix);
  mix.connect(master);
}

function scheduleBell() {
  clearTimeout(timer);
  if (!wanted) return;
  timer = window.setTimeout(
    () => {
      strikeBell();
      scheduleBell();
    },
    20000 + Math.random() * 18000
  );
}

export async function setDusk(on: boolean) {
  wanted = !!on;
  try {
    localStorage.setItem('bv-snd', wanted ? '1' : '0');
  } catch {}
  if (!wanted) {
    clearTimeout(timer);
    if (master && ctx) {
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.55);
    }
    return;
  }
  const AC =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return;
  if (!ctx) ctx = new AC();
  if (ctx.state === 'suspended') await ctx.resume();
  if (!master) startGraph();
  else {
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.exponentialRampToValueAtTime(1, ctx.currentTime + 0.7);
    scheduleBell();
  }
}

export function duckDusk(on: boolean) {
  if (!master || !ctx || !wanted) return;
  master.gain.cancelScheduledValues(ctx.currentTime);
  master.gain.exponentialRampToValueAtTime(on ? 0.16 : 1, ctx.currentTime + 0.32);
}

/** One soft bell when a zone opens — once per visit, no spam. */
export async function playThreshold() {
  const AC =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return;
  if (!ctx) ctx = new AC();
  if (ctx.state === 'suspended') await ctx.resume();
  if (master) {
    strikeBell();
    return;
  }
  const ac = ctx;
  const now = ac.currentTime;
  const mix = ac.createGain();
  mix.gain.setValueAtTime(0.0001, now);
  mix.gain.exponentialRampToValueAtTime(0.07, now + 0.05);
  mix.gain.exponentialRampToValueAtTime(0.0001, now + 6.5);
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 540;
  [196, 247, 392].forEach((hz, i) => {
    const osc = ac.createOscillator();
    osc.type = i ? 'triangle' : 'sine';
    osc.frequency.value = hz;
    const g = ac.createGain();
    g.gain.value = i === 0 ? 0.5 : 0.18;
    osc.connect(g);
    g.connect(lp);
    osc.start(now);
    osc.stop(now + 6.8);
  });
  lp.connect(mix);
  mix.connect(ac.destination);
}

const VESPER_BELL = 'bv-vesper-bell';
let vesperArmed = false;
let vesperPending = false;

function strikeVesper(ac: AudioContext, when: number) {
  const mix = ac.createGain();
  mix.gain.setValueAtTime(0.0001, when);
  mix.gain.exponentialRampToValueAtTime(0.11, when + 0.04);
  mix.gain.exponentialRampToValueAtTime(0.0001, when + 8.4);
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 480;
  [164, 246, 328, 492].forEach((hz, i) => {
    const osc = ac.createOscillator();
    osc.type = i === 0 ? 'sine' : 'triangle';
    osc.frequency.value = hz;
    const g = ac.createGain();
    g.gain.value = i === 0 ? 0.62 : i === 1 ? 0.22 : 0.1;
    osc.connect(g);
    g.connect(lp);
    osc.start(when);
    osc.stop(when + 8.6);
  });
  lp.connect(mix);
  mix.connect(ac.destination);
}

async function ensureBellCtx(): Promise<AudioContext | null> {
  const AC =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  if (!ctx) ctx = new AC();
  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      return ctx;
    }
  }
  return ctx;
}

/** Tower bell at dusk — once per session, separate from the ambient bed. */
export async function playVesperBell() {
  try {
    if (sessionStorage.getItem(VESPER_BELL) === '1') return;
  } catch {}
  const ac = await ensureBellCtx();
  if (!ac) return;
  if (ac.state === 'suspended') {
    vesperPending = true;
    armVesperBell();
    return;
  }
  try {
    sessionStorage.setItem(VESPER_BELL, '1');
  } catch {}
  vesperPending = false;
  const now = ac.currentTime + 0.04;
  strikeVesper(ac, now);
  strikeVesper(ac, now + 2.35);
}

export function armVesperBell() {
  if (vesperArmed) return;
  vesperArmed = true;
  const kick = () => {
    if (!vesperPending && !document.body.classList.contains('is-after-dusk')) return;
    playVesperBell().catch(() => {});
  };
  window.addEventListener('pointerdown', kick, { passive: true });
  window.addEventListener('keydown', kick);
}

export function syncDuskButton(btn: HTMLElement | null, labels: { on: string; off: string }) {
  if (!btn) return;
  btn.classList.toggle('is-on', wanted);
  btn.setAttribute('aria-pressed', wanted ? 'true' : 'false');
  btn.setAttribute('aria-label', wanted ? labels.off : labels.on);
}
