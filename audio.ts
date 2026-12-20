// Zero-asset synthesized Web Audio soundscape for PortSim.
export type SoundKind =
  | "click"
  | "build"
  | "undo"
  | "tech"
  | "day"
  | "win"
  | "warn";

export function createAudio() {
  let ctx: AudioContext | undefined;
  let master: GainNode | undefined;
  let surfGain: GainNode | undefined;
  let rainGain: GainNode | undefined;
  let muted = false;
  let rainTarget = 0;
  let gullTimer: number | undefined;
  let voiceEl: HTMLAudioElement | null = null;
  let currentVoice = -1;
  let currentRatio = 0;

  function stopVoice() {
    if (voiceEl) {
      voiceEl.onended = null;
      voiceEl.onerror = null;
      voiceEl.ontimeupdate = null;
      try {
        voiceEl.pause();
        voiceEl.currentTime = 0;
      } catch {}
    }
    currentVoice = -1;
    currentRatio = 0;
  }

  function ensure() {
    if (ctx || typeof window === "undefined") return;
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AC) return;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 1;
      master.connect(ctx.destination);

      // Build a reusable 2-second soft white-noise buffer for surf & rain beds.
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        last = (last + 0.04 * w) / 1.04;
        data[i] = last * 3.1;
      }

      // Gentle ocean surf breathing slowly like harbor tide waves.
      const surf = ctx.createBufferSource();
      surf.buffer = buf;
      surf.loop = true;
      const surfFilter = ctx.createBiquadFilter();
      surfFilter.type = "lowpass";
      surfFilter.frequency.value = 340;
      surfGain = ctx.createGain();
      surfGain.gain.value = 0.032;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.11;
      const lfoAmp = ctx.createGain();
      lfoAmp.gain.value = 0.018;
      lfo.connect(lfoAmp);
      lfoAmp.connect(surfGain.gain);
      surf.connect(surfFilter);
      surfFilter.connect(surfGain);
      surfGain.connect(master);
      surf.start();
      lfo.start();

      // Soft coastal drizzle bed blended in only when rain mode is active.
      const rain = ctx.createBufferSource();
      rain.buffer = buf;
      rain.loop = true;
      const rainFilter = ctx.createBiquadFilter();
      rainFilter.type = "bandpass";
      rainFilter.frequency.value = 1650;
      rainFilter.Q.value = 0.7;
      rainGain = ctx.createGain();
      rainGain.gain.value = rainTarget * 0.075;
      rain.connect(rainFilter);
      rainFilter.connect(rainGain);
      rainGain.connect(master);
      rain.start();

      // Occasional distant seagull chirp on calm dry days.
      const scheduleGull = () => {
        gullTimer = window.setTimeout(
          () => {
            if (!muted && rainTarget < 0.2 && !document.hidden) gull();
            scheduleGull();
          },
          18000 + Math.random() * 16000,
        );
      };
      scheduleGull();
    } catch {
      ctx = undefined;
    }
  }

  function tone(
    freq: number,
    endFreq: number,
    dur: number,
    vol: number,
    delay = 0,
    type: OscillatorType = "sine",
  ) {
    if (!ctx || !master) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (endFreq !== freq) o.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.025, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function gull() {
    tone(1480, 1120, 0.22, 0.012, 0, "sine");
    tone(1540, 1080, 0.24, 0.009, 0.34, "sine");
  }

  return {
    setMuted(m: boolean) {
      muted = m;
      if (m) stopVoice();
      if (master && ctx) master.gain.setTargetAtTime(m ? 0 : 1, ctx.currentTime, 0.08);
    },
    stopVoice,
    activeVoiceId() {
      return currentVoice;
    },
    voiceProgress(): number {
      return currentVoice >= 0 ? currentRatio : 0;
    },
    playVoice(
      index: number,
      src: string,
      onEnded?: () => void,
      onProgress?: (ratio: number, currentTime: number) => void,
    ): boolean {
      if (currentVoice === index && voiceEl && !voiceEl.paused) {
        stopVoice();
        return false;
      }
      stopVoice();
      if (muted || !src || typeof Audio === "undefined") return false;
      try {
        voiceEl = new Audio(src);
        voiceEl.volume = 0.9;
        currentVoice = index;
        currentRatio = 0;
        voiceEl.ontimeupdate = () => {
          if (currentVoice === index && voiceEl) {
            const d = voiceEl.duration;
            currentRatio =
              d > 0 && Number.isFinite(d)
                ? Math.min(1, voiceEl.currentTime / d)
                : 0;
            onProgress?.(currentRatio, voiceEl.currentTime);
          }
        };
        voiceEl.onended = () => {
          if (currentVoice === index) {
            currentVoice = -1;
            currentRatio = 0;
            onEnded?.();
          }
        };
        voiceEl.onerror = () => {
          if (currentVoice === index) {
            currentVoice = -1;
            currentRatio = 0;
            onEnded?.();
          }
        };
        voiceEl.play().catch(() => {
          if (currentVoice === index) {
            currentVoice = -1;
            currentRatio = 0;
            onEnded?.();
          }
        });
        return true;
      } catch {
        currentVoice = -1;
        currentRatio = 0;
        return false;
      }
    },
    setRain(level: number) {
      rainTarget = Math.max(0, Math.min(1, level));
      if (rainGain && ctx)
        rainGain.gain.setTargetAtTime(rainTarget * 0.075, ctx.currentTime, 0.25);
    },
    unlock() {
      ensure();
      if (ctx?.state === "suspended") ctx.resume().catch(() => {});
    },
    play(kind: SoundKind) {
      if (muted) return;
      ensure();
      if (ctx?.state === "suspended") ctx.resume().catch(() => {});
      if (!ctx) return;
      if (kind === "click") tone(520, 410, 0.085, 0.032, 0, "triangle");
      else if (kind === "build") {
        tone(392, 392, 0.16, 0.055, 0, "triangle");
        tone(587.3, 587.3, 0.28, 0.048, 0.075, "sine");
      } else if (kind === "undo") {
        tone(349.2, 261.6, 0.14, 0.042, 0, "triangle");
      } else if (kind === "tech") {
        tone(523.3, 523.3, 0.2, 0.04, 0, "sine");
        tone(659.3, 659.3, 0.24, 0.04, 0.08, "sine");
        tone(784, 784, 0.36, 0.045, 0.16, "sine");
      } else if (kind === "day") {
        tone(261.6, 261.6, 0.62, 0.04, 0, "sine");
        tone(392, 392, 0.56, 0.032, 0.06, "sine");
        tone(523.3, 523.3, 0.65, 0.025, 0.12, "sine");
      } else if (kind === "win") {
        [523.3, 659.3, 784, 1046.5].forEach((f, i) =>
          tone(f, f, 0.42, 0.042, i * 0.09, "sine"),
        );
      } else if (kind === "warn") {
        tone(220, 196, 0.12, 0.04, 0, "triangle");
        tone(196, 174, 0.15, 0.038, 0.14, "triangle");
      }
    },
    dispose() {
      stopVoice();
      if (gullTimer) clearTimeout(gullTimer);
      ctx?.close().catch(() => {});
    },
  };
}
