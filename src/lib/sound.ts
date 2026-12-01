// Lightweight Web Audio API sound effects (works 100% offline)

let ctx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!ctx) ctx = new AudioCtx();
  if (ctx.state === "suspended") {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

function tone(
  freq: number,
  duration: number,
  type: OscillatorType = "sine",
  gainVal = 0.12,
  delay = 0
) {
  const c = getCtx();
  if (!c) return;
  const now = c.currentTime + delay;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export const soundFX = {
  tap(enabled: boolean) {
    if (!enabled) return;
    tone(540, 0.05, "triangle", 0.05);
  },
  correct(enabled: boolean, combo = 1) {
    if (!enabled) return;
    const boost = Math.min(combo - 1, 5) * 35;
    tone(523.25 + boost, 0.12, "triangle", 0.14, 0);
    tone(659.25 + boost, 0.18, "triangle", 0.14, 0.07);
  },
  wrong(enabled: boolean) {
    if (!enabled) return;
    tone(220, 0.16, "sawtooth", 0.09, 0);
    tone(175, 0.24, "sawtooth", 0.09, 0.1);
  },
  levelUp(enabled: boolean) {
    if (!enabled) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => tone(n, 0.2, "triangle", 0.14, idx * 0.08));
  }
};
