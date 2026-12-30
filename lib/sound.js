// Tiny synth: every effect is a list of [frequency, start, length, wave, slideTo].
const FX = {
  tick: [[420, 0, 0.03, "square"]],
  move: [[220, 0, 0.03, "square"]],
  eat: [[520, 0, 0.05, "square"], [780, 0.05, 0.07, "square"]],
  dot: [[300, 0, 0.03, "triangle", 420]],
  shoot: [[880, 0, 0.1, "square", 220]],
  hit: [[200, 0, 0.12, "sawtooth", 60]],
  boom: [[160, 0, 0.35, "sawtooth", 30], [90, 0.05, 0.3, "square", 25]],
  drop: [[140, 0, 0.09, "square", 70]],
  clear: [[392, 0, 0.07, "square"], [523, 0.07, 0.07, "square"], [659, 0.14, 0.12, "square"]],
  power: [[330, 0, 0.08, "square"], [440, 0.08, 0.08, "square"], [660, 0.16, 0.16, "square"]],
  card: [[900, 0, 0.025, "triangle", 500]],
  no: [[150, 0, 0.1, "square"]],
  start: [[262, 0, 0.08, "square"], [392, 0.08, 0.08, "square"], [523, 0.16, 0.14, "square"]],
  win: [[523, 0, 0.1, "square"], [659, 0.1, 0.1, "square"], [784, 0.2, 0.1, "square"], [1047, 0.3, 0.25, "square"]],
  lose: [[392, 0, 0.14, "square"], [330, 0.14, 0.14, "square"], [262, 0.28, 0.14, "square"], [196, 0.42, 0.3, "square"]],
  meow: [[620, 0, 0.12, "triangle", 880], [880, 0.12, 0.22, "triangle", 480]],
};

const KEY = "i1-muted";
let ctx = null;
let muted = false;
try { muted = localStorage.getItem(KEY) === "1"; } catch { /* private mode */ }

// Browsers only allow audio after a gesture, so the context waits for one.
function unlock() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  ctx ||= new Ctx();
  if (ctx.state !== "running") ctx.resume().catch(() => {});
}
for (const type of ["pointerup", "keydown"]) window.addEventListener(type, unlock, { capture: true });

export const isMuted = () => muted;

export function toggleMute() {
  muted = !muted;
  try { localStorage.setItem(KEY, muted ? "1" : "0"); } catch { /* private mode */ }
  return muted;
}

export function play(name) {
  if (muted || !ctx || ctx.state !== "running") return;
  for (const [freq, at, len, wave, slide] of FX[name]) {
    const t = ctx.currentTime + at;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(slide, t + len);
    amp.gain.setValueAtTime(wave === "triangle" ? 0.14 : 0.05, t);
    amp.gain.exponentialRampToValueAtTime(0.001, t + len);
    osc.connect(amp).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + len);
  }
}
