export type AdaptiveProgression = "dawn_major" | "cradle_glass" | "storm_minor";

export interface AdaptiveScoreMix {
  warmth: number;
  order: number;
  tension: number;
  progression: AdaptiveProgression;
}

// Four-bar harmonic beds (Hz): root + third/fifth/ninth extensions.
const CHORDS: Record<AdaptiveProgression, readonly (readonly number[])[]> = {
  dawn_major: [
    [261.63, 329.63, 392.0, 493.88], // Cmaj7
    [220.0, 261.63, 329.63, 392.0], // Am7
    [174.61, 220.0, 261.63, 329.63], // Fmaj7
    [196.0, 246.94, 293.66, 392.0], // G6
  ],
  cradle_glass: [
    [246.94, 293.66, 369.99, 493.88], // Bm(add9)
    [220.0, 277.18, 329.63, 440.0], // Asus/A
    [196.0, 246.94, 369.99, 493.88], // Gmaj7
    [185.0, 277.18, 329.63, 415.3], // F#m7
  ],
  storm_minor: [
    [196.0, 233.08, 293.66, 349.23], // Gm7
    [155.56, 196.0, 233.08, 293.66], // Ebmaj7
    [174.61, 207.65, 261.63, 311.13], // Fm7
    [146.83, 220.0, 261.63, 329.63], // D7sus
  ],
};

export function stepAdaptiveScore(
  ctx: AudioContext,
  dest: AudioNode,
  mix: AdaptiveScoreMix,
  stepIdx: number,
): void {
  const bar = CHORDS[mix.progression][stepIdx % 4];
  const t = ctx.currentTime;

  // Layer 1: Warm harbor Rhodes/wood broken chord.
  if (mix.warmth > 0.08) {
    const notes = [bar[0], bar[2], bar[stepIdx % 2 === 0 ? 3 : 1]];
    notes.forEach((f, i) => {
      const st = t + i * 0.16;
      const o = ctx.createOscillator();
      o.type = "triangle";
      o.frequency.setValueAtTime(f, st);
      const o2 = ctx.createOscillator();
      o2.type = "sine";
      o2.frequency.setValueAtTime(f * 2, st);
      const g2 = ctx.createGain();
      g2.gain.value = 0.22;
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(840, st);
      lp.frequency.exponentialRampToValueAtTime(340, st + 2.1);
      const g = ctx.createGain();
      const peak = (0.011 + 0.012 * mix.warmth) * (i === 0 ? 1 : 0.78);
      g.gain.setValueAtTime(0.0001, st);
      g.gain.linearRampToValueAtTime(peak, st + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 2.35);
      o.connect(lp);
      o2.connect(g2);
      g2.connect(lp);
      lp.connect(g);
      g.connect(dest);
      o.start(st);
      o2.start(st);
      o.stop(st + 2.42);
      o2.stop(st + 2.42);
    });
  }

  // Layer 2: Crystalline Cradle glass harmonics for high AI/automation order.
  if (mix.order >= 0.24) {
    const base = bar[stepIdx % 2 === 0 ? 2 : 3] * 2;
    const peak = 0.0055 * mix.order;
    for (const detune of [-1.4, 1.4]) {
      const st = t + 0.24 + (detune > 0 ? 0.34 : 0);
      const o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.setValueAtTime(base + detune, st);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, st);
      g.gain.linearRampToValueAtTime(peak, st + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 1.55);
      o.connect(g);
      g.connect(dest);
      o.start(st);
      o.stop(st + 1.6);
    }
  }

  // Layer 3: Filtered sub-bass fifth pulse for storm/strike/servo tension.
  if (mix.tension >= 0.28) {
    const bass = bar[0] * 0.5;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(185, t);
    const g = ctx.createGain();
    const peak = 0.012 * mix.tension;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.55);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.3);
    lp.connect(g);
    g.connect(dest);
    for (const [type, mult, amp] of [
      ["triangle", 1.0, 0.7],
      ["sawtooth", 1.498, 0.22],
    ] as const) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(bass * mult, t);
      const og = ctx.createGain();
      og.gain.value = amp;
      o.connect(og);
      og.connect(lp);
      o.start(t);
      o.stop(t + 2.36);
    }
  }
}
