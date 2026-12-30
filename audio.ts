// Zero-asset synthesized Web Audio soundscape & procedural harbor music for PortSim.
import {
  findVoiceClip,
  loadVoiceInlineFallback,
  resolveVoiceUrls,
  voiceSubtitleAt,
} from "./voices.ts";
import type { breakfastStreet } from "./game.ts";
import type { TangFilmVariant } from "./tang-variants.ts";
import type { AdaptiveScoreMix, StudioStemRig } from "./adaptive-score.ts";
export type { AdaptiveScoreMix };

export const MUSIC_STORAGE_KEY = "portsim-music-v1";
export const CAPTION_STORAGE_KEY = "portsim-cc-v1";
export const AUTO_VOICE_STORAGE_KEY = "portsim-autovoice-v1";

export type SoundKind =
  | "click"
  | "build"
  | "undo"
  | "tech"
  | "day"
  | "win"
  | "warn"
  | "stamp"
  | "toggle";

export interface SceneAudioContext {
  zoom: number;
  zone: "overview" | "shops" | "port" | "ward";
  stores: number;
  automatedDock: boolean;
  crowd?: ReturnType<typeof breakfastStreet>["crowd"];
  aiLevel: number;
  strike: boolean;
  storm: boolean;
  act4Regime?: 0 | 1 | 2 | 3;
}

export interface SceneAudioProfile {
  zone: SceneAudioContext["zone"];
  surfHz: number;
  shopLevel: number;
  shopHz: number;
  servoLevel: number;
  bellSuppressed: boolean;
}

export function computeSceneAudioProfile(sc: SceneAudioContext): SceneAudioProfile {
  let surfHz = sc.storm ? 520 : 340;
  // Warm worker chatter gives way to lighter basket and paper-bag rustle.
  // Keep the surf audible on an empty pavement, even with two back shops open.
  const shopHz = sc.crowd === "market" ? 1380 : sc.crowd === "group" ? 1760 : 920;
  let shopLevel =
    sc.zone === "shops" && sc.zoom >= 1.65 && sc.stores > 1 && !sc.strike
      ? Math.min(1, sc.stores / 7) * (sc.crowd === "quiet" ? 0.1 : 1)
      : 0;
  let servoLevel =
    (sc.zone === "port" && sc.automatedDock) || sc.aiLevel >= 4
      ? Math.min(1, 0.55 + Math.max(0, sc.aiLevel - 3) * 0.22)
      : 0;
  let bellSuppressed = sc.automatedDock || sc.aiLevel >= 4 ||
    (sc.crowd !== undefined && sc.crowd !== "workers");
  if (sc.act4Regime !== undefined) {
    if (sc.act4Regime === 0) {
      surfHz = sc.storm ? 450 : 268;
      servoLevel = Math.max(servoLevel, 0.42);
      bellSuppressed = true;
    } else if (sc.act4Regime === 1) {
      surfHz = sc.storm ? 540 : 372;
      shopLevel = Math.max(shopLevel, sc.stores >= 2 && !sc.strike ? 0.16 : 0);
    } else if (sc.act4Regime === 2) {
      surfHz = sc.storm ? 505 : 318;
      servoLevel = Math.max(servoLevel, 0.22);
    } else {
      surfHz = sc.storm ? 520 : 346;
      servoLevel = Math.max(servoLevel, 0.28);
      shopLevel = Math.max(shopLevel, sc.stores >= 2 && !sc.strike ? 0.12 : 0);
      bellSuppressed = false;
    }
  }
  return {
    zone: sc.zone,
    surfHz,
    shopHz,
    shopLevel: Number(shopLevel.toFixed(3)),
    servoLevel: Number(servoLevel.toFixed(3)),
    bellSuppressed,
  };
}

export function computeAdaptiveScoreMix(
  profile: SceneAudioProfile,
  sc: SceneAudioContext,
): AdaptiveScoreMix {
  const unit = (v: number) => Number(Math.max(0, Math.min(1, v)).toFixed(3));
  const warmth = unit(
    (sc.stores / 5) *
      (sc.strike ? 0.25 : 1) *
      (sc.crowd === "quiet" ? 0.45 : 1),
  );
  const order = unit(
    Math.max(
      sc.automatedDock ? 0.48 : 0,
      sc.aiLevel / 5,
      sc.act4Regime === 0 ? 0.85 : sc.act4Regime === 2 ? 0.55 : 0,
    ),
  );
  const tension = unit(
    (sc.storm ? 0.72 : 0) +
      (sc.strike ? 0.45 : 0) +
      (profile.servoLevel > 0.45 ? 0.25 : 0),
  );
  const progression: AdaptiveScoreMix["progression"] =
    tension >= 0.55
      ? "storm_minor"
      : order >= 0.55 && warmth < 0.55
        ? "cradle_glass"
        : "dawn_major";
  return { warmth, order, tension, progression };
}

const PENTATONIC = [
  261.63, // C4
  293.66, // D4
  329.63, // E4
  392.0,  // G4
  440.0,  // A4
  523.25, // C5
  587.33, // D5
  659.25, // E5
];

function readMusicMuted(): boolean {
  try {
    return typeof localStorage !== "undefined" && localStorage.getItem(MUSIC_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function readCaptionsEnabled(): boolean {
  try {
    return typeof localStorage === "undefined" || localStorage.getItem(CAPTION_STORAGE_KEY) !== "0";
  } catch {
    return true;
  }
}

function readAutoVoiceEnabled(): boolean {
  try {
    return typeof localStorage === "undefined" || localStorage.getItem(AUTO_VOICE_STORAGE_KEY) !== "0";
  } catch {
    return true;
  }
}

export interface MorningFilmAudio {
  gesture(): void;
  step(prevT: number, nextT: number, playing: boolean): void;
  end(): void;
}

export function createAudio() {
  let ctx: AudioContext | undefined;
  let master: GainNode | undefined;
  let surfGain: GainNode | undefined;
  let surfFilter: BiquadFilterNode | undefined;
  let rainGain: GainNode | undefined;
  let shopGain: GainNode | undefined;
  let shopFilter: BiquadFilterNode | undefined;
  let lastCounterOpen: boolean | undefined;
  let lastShutterTime = -Infinity;
  let servoGain: GainNode | undefined;
  let musicGain: GainNode | undefined;
  let noiseBuf: AudioBuffer | undefined;
  let muted = false;
  let musicMuted = readMusicMuted();
  let captionsEnabled = readCaptionsEnabled();
  let autoVoiceEnabled = readAutoVoiceEnabled();
  let rainTarget = 0;
  let sceneProfile: SceneAudioProfile = {
    zone: "overview",
    surfHz: 340,
    shopLevel: 0,
    shopHz: 920,
    servoLevel: 0,
    bellSuppressed: false,
  };
  let gullTimer: number | undefined;
  let musicTimer: number | undefined;
  let melodyIdx = 2;
  let scoreStep = 0;
  let scoreEngine: ((c: AudioContext, d: AudioNode, m: AdaptiveScoreMix, s: number) => void) | null = null;
  let stemRig: StudioStemRig | null = null;
  let latestZoom = 1.0;
  let latestStorm = false;
  let scoreMix: AdaptiveScoreMix = {
    warmth: 0.8,
    order: 0,
    tension: 0,
    progression: "dawn_major",
  };
  let voiceEl: HTMLAudioElement | null = null;
  let currentVoice = -1;
  let currentRatio = 0;
  let externalPackUnavailable = false;
  let activeVoiceTier: "hq" | "inline" | "none" = "none";
  let pendingGestureCleanup: (() => void) | null = null;

  function syncVoiceAttr() {
    if (typeof document === "undefined") return;
    if (currentVoice >= 0) {
      document.documentElement.dataset.activeVoice = String(currentVoice);
      if (activeVoiceTier !== "none") {
        document.documentElement.dataset.activeVoiceTier = activeVoiceTier;
      } else {
        delete document.documentElement.dataset.activeVoiceTier;
      }
    } else {
      delete document.documentElement.dataset.activeVoice;
      delete document.documentElement.dataset.activeVoiceTier;
    }
  }

  function syncCaptionDom() {
    if (typeof document === "undefined") return;
    const el = document.getElementById("voiceCaption") as
      | (HTMLElement & { showPopover?: () => void; hidePopover?: () => void })
      | null;
    if (!el) return;
    const sub =
      currentVoice >= 0 && captionsEnabled
        ? voiceSubtitleAt(currentVoice, currentRatio)
        : null;
    if (!sub) {
      try {
        el.hidePopover?.();
      } catch {}
      el.hidden = true;
      return;
    }
    let spkEl = el.querySelector<HTMLElement>(".vc-speaker");
    let txtEl = el.querySelector<HTMLElement>(".vc-text");
    let fillEl = el.querySelector<HTMLElement>(".vc-fill");
    if (!spkEl || !txtEl || !fillEl) {
      el.innerHTML =
        '<b class="vc-speaker"></b><span class="vc-text"></span><i class="vc-bar"><u class="vc-fill"></u></i>';
      spkEl = el.querySelector<HTMLElement>(".vc-speaker");
      txtEl = el.querySelector<HTMLElement>(".vc-text");
      fillEl = el.querySelector<HTMLElement>(".vc-fill");
    }
    const nextSpeaker = sub.speaker + "：";
    if (spkEl && spkEl.textContent !== nextSpeaker) {
      spkEl.textContent = nextSpeaker;
    }
    if (txtEl && txtEl.textContent !== sub.text) {
      txtEl.textContent = sub.text;
    }
    if (fillEl) {
      fillEl.style.width =
        Math.round(Math.max(4, Math.min(100, currentRatio * 100))) + "%";
    }
    if (el.hidden) {
      el.hidden = false;
      try {
        el.showPopover?.();
      } catch {}
    }
  }

  function syncCaptionLayer() {
    if (typeof document === "undefined") return;
    if (currentVoice < 0 || !captionsEnabled) return;
    const el = document.getElementById("voiceCaption") as
      | (HTMLElement & { showPopover?: () => void; hidePopover?: () => void })
      | null;
    if (!el || el.hidden) return;
    try {
      el.hidePopover?.();
      el.showPopover?.();
    } catch {}
  }

  function clearPendingGesture() {
    if (pendingGestureCleanup) {
      const cleanup = pendingGestureCleanup;
      pendingGestureCleanup = null;
      cleanup();
    }
  }

  function syncMusicGain() {
    if (!musicGain || !ctx) return;
    const target = musicMuted ? 0 : currentVoice >= 0 ? 0.15 : 0.85;
    musicGain.gain.setTargetAtTime(target, ctx.currentTime, 0.18);
  }

  function stopVoice() {
    clearPendingGesture();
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
    activeVoiceTier = "none";
    syncVoiceAttr();
    syncCaptionDom();
    syncMusicGain();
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

      musicGain = ctx.createGain();
      musicGain.gain.value = musicMuted ? 0 : currentVoice >= 0 ? 0.15 : 0.85;
      musicGain.connect(master);

      // Build a reusable 2-second soft white-noise buffer for surf, rain & mechanical foley.
      const len = ctx.sampleRate * 2;
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        last = (last + 0.04 * w) / 1.04;
        data[i] = last * 3.1;
      }

      // Gentle ocean surf breathing slowly like harbor tide waves.
      const surf = ctx.createBufferSource();
      surf.buffer = noiseBuf;
      surf.loop = true;
      surfFilter = ctx.createBiquadFilter();
      surfFilter.type = "lowpass";
      surfFilter.frequency.value = sceneProfile.surfHz;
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

      // Subtle warm breakfast-street steamer/murmur bed when zoomed near open shops.
      const shopNoise = ctx.createBufferSource();
      shopNoise.buffer = noiseBuf;
      shopNoise.loop = true;
      shopFilter = ctx.createBiquadFilter();
      shopFilter.type = "bandpass";
      shopFilter.frequency.value = sceneProfile.shopHz;
      shopFilter.Q.value = 1.1;
      shopGain = ctx.createGain();
      shopGain.gain.value = sceneProfile.shopLevel * 0.022;
      shopNoise.connect(shopFilter);
      shopFilter.connect(shopGain);
      shopGain.connect(master);
      shopNoise.start();

      // Subtle low-frequency servo hum for automated dock / high Cradle AI delegation.
      const servoLp = ctx.createBiquadFilter();
      servoLp.type = "lowpass";
      servoLp.frequency.value = 280;
      servoGain = ctx.createGain();
      servoGain.gain.value = sceneProfile.servoLevel * 0.014;
      servoLp.connect(servoGain);
      servoGain.connect(master);
      for (const f of [110, 220]) {
        const sOsc = ctx.createOscillator();
        sOsc.type = "triangle";
        sOsc.frequency.value = f;
        sOsc.connect(servoLp);
        sOsc.start();
      }

      // Soft coastal drizzle bed blended in only when rain mode is active.
      const rain = ctx.createBufferSource();
      rain.buffer = noiseBuf;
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

      // Lazy-load studio multi-stem OST & Foley player with offline procedural fallback.
      import("./adaptive-score.ts")
        .then((mod) => {
          scoreEngine = mod.stepAdaptiveScore;
          if (ctx && musicGain && master) {
            stemRig = mod.createStudioStemRig(ctx, musicGain, master, () => {
              // Soften synthetic white-noise surf bed once studio ocean foley takes over.
              if (surfGain && ctx) {
                surfGain.gain.setTargetAtTime(0.008, ctx.currentTime, 0.5);
              }
            });
            stemRig.update(scoreMix, latestZoom, sceneProfile.zone, latestStorm);
          }
        })
        .catch(() => {});
      const scheduleMusic = () => {
        musicTimer = window.setTimeout(
          () => {
            if (
              ctx?.state === "running" &&
              !muted &&
              !musicMuted &&
              currentVoice < 0 &&
              !document.hidden &&
              !stemRig?.isActive()
            ) {
              if (scoreEngine && musicGain) {
                scoreEngine(ctx, musicGain, scoreMix, scoreStep++);
              } else {
                playHarborNote();
              }
            }
            scheduleMusic();
          },
          2750 + Math.random() * 950,
        );
      };
      scheduleMusic();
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

  function noiseBurst(
    freq: number,
    q: number,
    dur: number,
    vol: number,
    delay = 0,
    filterType: BiquadFilterType = "bandpass",
  ) {
    if (!ctx || !master || !noiseBuf) return;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = filterType;
    f.frequency.setValueAtTime(freq, t);
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.012, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(master);
    src.start(t, Math.random() * 1.2, dur + 0.04);
    src.stop(t + dur + 0.05);
  }

  function horn(delay = 0, vol = 0.044) {
    if (!ctx || !master) return;
    const t = ctx.currentTime + delay;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(340, t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.11);
    g.gain.setValueAtTime(vol * 0.92, t + 0.26);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.73);
    lp.connect(g);
    g.connect(master);
    for (const [type, freq, amp] of [
      ["sawtooth", 130.81, 0.58],
      ["triangle", 196.0, 0.42],
    ] as const) {
      const o = ctx.createOscillator();
      const og = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      o.frequency.linearRampToValueAtTime(freq * 0.992, t + 0.72);
      og.gain.value = amp;
      o.connect(og);
      og.connect(lp);
      o.start(t);
      o.stop(t + 0.76);
    }
  }

  function playHarborNote() {
    if (!ctx || !musicGain) return;
    const step = Math.random() < 0.2 ? -2 : Math.random() < 0.55 ? -1 : Math.random() < 0.85 ? 1 : 2;
    melodyIdx = Math.max(0, Math.min(PENTATONIC.length - 1, melodyIdx + step));
    const freq = PENTATONIC[melodyIdx];
    const t = ctx.currentTime;

    const triggerPluck = (f: number, peak: number, startOffset: number) => {
      if (!ctx || !musicGain) return;
      const st = t + startOffset;
      const o = ctx.createOscillator();
      o.type = "triangle";
      o.frequency.setValueAtTime(f, st);
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(900, st);
      lp.frequency.exponentialRampToValueAtTime(420, st + 1.85);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, st);
      g.gain.linearRampToValueAtTime(peak, st + 0.045);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 2.0);
      o.connect(lp);
      lp.connect(g);
      g.connect(musicGain);
      o.start(st);
      o.stop(st + 2.06);
    };

    triggerPluck(freq, 0.017, 0);
    // Occasional soft fifth dyad for warm harbor nostalgia.
    if (Math.random() < 0.34 && melodyIdx < PENTATONIC.length - 1 && !sceneProfile.bellSuppressed) {
      triggerPluck(freq * 1.498, 0.009, 0.14);
    }
  }

  function gull() {
    tone(1480, 1120, 0.22, 0.012, 0, "sine");
    tone(1540, 1080, 0.24, 0.009, 0.34, "sine");
  }

  const api = {
    setMuted(m: boolean) {
      muted = m;
      if (m) stopVoice();
      if (master && ctx) master.gain.setTargetAtTime(m ? 0 : 1, ctx.currentTime, 0.08);
    },
    isMusicMuted() {
      return musicMuted;
    },
    setMusicMuted(m: boolean) {
      musicMuted = m;
      try {
        if (typeof localStorage !== "undefined") {
          localStorage.setItem(MUSIC_STORAGE_KEY, m ? "1" : "0");
        }
      } catch {}
      syncMusicGain();
    },
    isCaptionsEnabled() {
      return captionsEnabled;
    },
    setCaptionsEnabled(enabled: boolean) {
      captionsEnabled = enabled;
      try {
        if (typeof localStorage !== "undefined") {
          localStorage.setItem(CAPTION_STORAGE_KEY, enabled ? "1" : "0");
        }
      } catch {}
      syncCaptionDom();
    },
    isAutoVoiceEnabled() {
      return autoVoiceEnabled;
    },
    setAutoVoiceEnabled(enabled: boolean) {
      autoVoiceEnabled = enabled;
      try {
        if (typeof localStorage !== "undefined") {
          localStorage.setItem(AUTO_VOICE_STORAGE_KEY, enabled ? "1" : "0");
        }
      } catch {}
    },
    playVoiceById(
      voiceId: number,
      onEnded?: () => void,
      onProgress?: (ratio: number, currentTime: number) => void,
    ): boolean {
      const clip = findVoiceClip(voiceId);
      if (!clip) return false;
      return api.playVoice(clip.index, clip.dataUri, onEnded, onProgress);
    },
    syncCaptionLayer,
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
      if (muted || typeof Audio === "undefined") return false;
      const clip = findVoiceClip(index);
      let inlineSrc = src && src.startsWith("data:") ? src : (clip?.dataUri ?? "");
      const externalCandidates =
        src && !src.startsWith("data:") ? [src] : resolveVoiceUrls(index);
      const hasLazyInline = Boolean(clip);
      if (!inlineSrc && !externalCandidates.length && !hasLazyInline) return false;
      const canTryExternal =
        externalCandidates.length > 0 &&
        !externalPackUnavailable &&
        (typeof navigator === "undefined" || navigator.onLine !== false);
      let extIdx = 0;
      let tryingExternal = canTryExternal;
      let resolvingLazyInline = false;
      let playAttempt = 0;
      const initialSrc = tryingExternal ? externalCandidates[0] : (inlineSrc || "");

      const finishStopped = () => {
        if (currentVoice === index) {
          currentVoice = -1;
          currentRatio = 0;
          activeVoiceTier = "none";
          syncVoiceAttr();
          syncCaptionDom();
          syncMusicGain();
          onEnded?.();
        }
      };

      const bindGestureRetry = () => {
        if (!muted && typeof window !== "undefined") {
          const onGesture = (ev: Event) => {
            clearPendingGesture();
            if (muted) return;
            if (
              ev.target instanceof Element &&
              ev.target.closest("button, a[href]")
            ) {
              return;
            }
            if (ev instanceof KeyboardEvent && ev.key === "Escape") return;
            ensure();
            if (ctx?.state === "suspended") ctx.resume().catch(() => {});
            api.playVoice(index, src, onEnded, onProgress);
          };
          pendingGestureCleanup = () => {
            window.removeEventListener("pointerdown", onGesture, true);
            window.removeEventListener("keydown", onGesture, true);
          };
          window.addEventListener("pointerdown", onGesture, true);
          window.addEventListener("keydown", onGesture, true);
        }
      };

      const startPlayAttempt = (url: string, isExternalAttempt: boolean, assignSrc: boolean) => {
        if (!voiceEl || currentVoice !== index) return;
        const myAttempt = ++playAttempt;
        tryingExternal = isExternalAttempt;
        activeVoiceTier = isExternalAttempt ? "hq" : "inline";
        syncVoiceAttr();
        if (assignSrc) voiceEl.src = url;
        voiceEl.play().catch((err) => {
          if (myAttempt !== playAttempt || currentVoice !== index) return;
          const errName =
            err && typeof err === "object" ? (err as { name?: string }).name : "";
          if (isExternalAttempt && (inlineSrc || hasLazyInline) && errName !== "NotAllowedError") {
            if (fallbackToInline()) return;
          }
          finishStopped();
          bindGestureRetry();
        });
      };

      const fallbackToInline = (): boolean => {
        if (tryingExternal && extIdx + 1 < externalCandidates.length && currentVoice === index && voiceEl) {
          extIdx++;
          try {
            startPlayAttempt(externalCandidates[extIdx], true, true);
            return true;
          } catch {
            // Continue into inline fallback below.
          }
        }
        if ((!tryingExternal && inlineSrc) || currentVoice !== index || !voiceEl) {
          return false;
        }
        externalPackUnavailable = true;
        if (inlineSrc) {
          try {
            startPlayAttempt(inlineSrc, false, true);
            return true;
          } catch {
            return false;
          }
        }
        if (!hasLazyInline) return false;
        if (resolvingLazyInline) return true;
        resolvingLazyInline = true;
        activeVoiceTier = "inline";
        syncVoiceAttr();
        loadVoiceInlineFallback(index)
          .then((uri) => {
            resolvingLazyInline = false;
            if (!uri || currentVoice !== index || !voiceEl) {
              finishStopped();
              return;
            }
            inlineSrc = uri;
            startPlayAttempt(uri, false, true);
          })
          .catch(() => {
            resolvingLazyInline = false;
            finishStopped();
          });
        return true;
      };

      try {
        voiceEl = initialSrc ? new Audio(initialSrc) : new Audio();
        voiceEl.volume = 0.9;
        currentVoice = index;
        currentRatio = 0;
        activeVoiceTier = tryingExternal ? "hq" : "inline";
        syncVoiceAttr();
        syncCaptionDom();
        syncMusicGain();
        voiceEl.ontimeupdate = () => {
          if (currentVoice === index && voiceEl) {
            const d = voiceEl.duration;
            currentRatio =
              d > 0 && Number.isFinite(d)
                ? Math.min(1, voiceEl.currentTime / d)
                : 0;
            syncCaptionDom();
            onProgress?.(currentRatio, voiceEl.currentTime);
          }
        };
        voiceEl.onended = () => {
          finishStopped();
        };
        voiceEl.onerror = () => {
          if (currentVoice !== index) return;
          if (fallbackToInline()) return;
          finishStopped();
        };
        if (initialSrc) {
          startPlayAttempt(initialSrc, tryingExternal, false);
        } else if (!fallbackToInline()) {
          finishStopped();
          return false;
        }
        return true;
      } catch {
        currentVoice = -1;
        currentRatio = 0;
        activeVoiceTier = "none";
        syncVoiceAttr();
        syncCaptionDom();
        syncMusicGain();
        return false;
      }
    },
    setRain(level: number) {
      rainTarget = Math.max(0, Math.min(1, level));
      if (rainGain && ctx)
        rainGain.gain.setTargetAtTime(rainTarget * 0.075, ctx.currentTime, 0.25);
    },
    setSceneContext(next: SceneAudioContext) {
      const previous = sceneProfile;
      latestZoom = next.zoom;
      latestStorm = next.storm;
      sceneProfile = computeSceneAudioProfile(next);
      scoreMix = computeAdaptiveScoreMix(sceneProfile, next);
      stemRig?.update(scoreMix, latestZoom, sceneProfile.zone, latestStorm);
      const wasOpen = lastCounterOpen;
      lastCounterOpen = next.zone === "shops" && next.crowd !== undefined
        ? next.crowd !== "quiet" && next.stores >= 3
        : undefined;
      if (ctx) {
        // Play one short rolling shutter only when the same counter changes
        // in view. Entering the street, panning or refreshing must stay silent.
        if (wasOpen !== undefined && lastCounterOpen !== undefined &&
            wasOpen !== lastCounterOpen && ctx.state === "running" &&
            !muted && currentVoice < 0 && !document.hidden &&
            ctx.currentTime - lastShutterTime > 0.5) {
          lastShutterTime = ctx.currentTime;
          for (let i = 0; i < 4; i++) {
            const step = lastCounterOpen ? i : 3 - i;
            noiseBurst(560 + step * 240, 2.6, 0.09, 0.095, i * 0.045);
          }
          tone(lastCounterOpen ? 240 : 155, 72, 0.095, 0.028, 0.19, "triangle");
        }
        if (surfFilter && previous.surfHz !== sceneProfile.surfHz) {
          surfFilter.frequency.setTargetAtTime(sceneProfile.surfHz, ctx.currentTime, 0.35);
        }
        if (shopFilter && previous.shopHz !== sceneProfile.shopHz) {
          shopFilter.frequency.setTargetAtTime(sceneProfile.shopHz, ctx.currentTime, 0.3);
        }
        if (shopGain && previous.shopLevel !== sceneProfile.shopLevel) {
          shopGain.gain.setTargetAtTime(sceneProfile.shopLevel * 0.022, ctx.currentTime, 0.3);
        }
        if (servoGain && previous.servoLevel !== sceneProfile.servoLevel) {
          servoGain.gain.setTargetAtTime(sceneProfile.servoLevel * 0.014, ctx.currentTime, 0.35);
        }
      }
    },
    getSceneProfile(): SceneAudioProfile {
      return sceneProfile;
    },
    getScoreMix(): AdaptiveScoreMix {
      return scoreMix;
    },
    beginMorningFilm(fromGesture = false, variant: TangFilmVariant = "nightshift"): MorningFilmAudio {
      stopVoice();
      const prevProfile = sceneProfile;
      const prevRain = rainTarget;
      const filmProfile: SceneAudioContext =
        variant === "shuttered"
          ? {
              zoom: 2.8,
              zone: "shops",
              stores: 2,
              automatedDock: true,
              crowd: "quiet",
              aiLevel: 0,
              strike: false,
              storm: false,
            }
          : variant === "market"
            ? {
                zoom: 2.8,
                zone: "shops",
                stores: 3,
                automatedDock: false,
                crowd: "market",
                aiLevel: 0,
                strike: false,
                storm: false,
              }
            : {
                zoom: 2.8,
                zone: "shops",
                stores: 4,
                automatedDock: false,
                crowd: variant === "xiaoman" ? "market" : "workers",
                aiLevel: 0,
                strike: false,
                storm: false,
              };
      const applyTargets = () => {
        if (!ctx) return;
        if (surfFilter) surfFilter.frequency.setTargetAtTime(sceneProfile.surfHz, ctx.currentTime, 0.35);
        if (shopFilter) shopFilter.frequency.setTargetAtTime(sceneProfile.shopHz, ctx.currentTime, 0.3);
        if (shopGain) shopGain.gain.setTargetAtTime(sceneProfile.shopLevel * 0.022, ctx.currentTime, 0.3);
        if (servoGain) servoGain.gain.setTargetAtTime(sceneProfile.servoLevel * 0.014, ctx.currentTime, 0.35);
      };
      const applyCalm = () => {
        rainTarget = 0;
        if (rainGain && ctx) rainGain.gain.setTargetAtTime(0, ctx.currentTime, 0.25);
        sceneProfile = computeSceneAudioProfile(filmProfile);
        applyTargets();
      };
      const activate = () => {
        if (muted) {
          applyCalm();
          return;
        }
        ensure();
        if (ctx?.state === "suspended") ctx.resume().catch(() => {});
        applyCalm();
      };
      if (fromGesture) activate();
      else applyCalm();
      let ended = false;
      return {
        gesture: activate,
        step(prevT: number, nextT: number, playing: boolean) {
          if (
            ended ||
            !playing ||
            muted ||
            !ctx ||
            ctx.state !== "running" ||
            (typeof document !== "undefined" && document.hidden) ||
            nextT <= prevT ||
            nextT - prevT > 0.6
          ) {
            return;
          }
          const crossed = (mark: number) => prevT < mark && nextT >= mark;
          if (variant === "shuttered") {
            if (crossed(0.35)) {
              noiseBurst(480, 2.2, 0.14, 0.022, 0, "bandpass");
              tone(160, 92, 0.14, 0.014, 0.04, "triangle");
            }
            if (crossed(11.5)) {
              noiseBurst(340, 0.7, 0.65, 0.018, 0, "lowpass");
            }
            return;
          }
          if (variant === "market") {
            if (crossed(0.25)) {
              tone(523.25, 523.25, 0.24, 0.016, 0, "sine");
              tone(659.25, 659.25, 0.3, 0.014, 0.12, "sine");
            }
          } else if (variant === "xiaoman") {
            if (crossed(0.25)) {
              horn(0, 0.018);
              horn(0.38, 0.014);
            }
          } else if (crossed(0.25)) {
            horn(0, 0.022);
          }
          if (crossed(3.55)) {
            noiseBurst(1150, 0.85, 0.42, 0.025, 0, "bandpass");
            tone(310, 255, 0.085, 0.014, 0, "triangle");
          }
          if (crossed(6.55) || crossed(8.85)) {
            noiseBurst(2350, 1.4, 0.11, 0.019, 0);
            noiseBurst(1620, 1.2, 0.09, 0.015, 0.045);
          }
          if (crossed(12.25)) {
            tone(261.63, 261.63, 0.32, 0.012, 0, "sine");
            tone(392.0, 392.0, 0.38, 0.01, 0.08, "sine");
            if (variant === "xiaoman") tone(659.25, 659.25, 0.46, 0.01, 0.16, "sine");
          }
        },
        end() {
          if (ended) return;
          ended = true;
          rainTarget = prevRain;
          if (rainGain && ctx) rainGain.gain.setTargetAtTime(rainTarget * 0.075, ctx.currentTime, 0.25);
          sceneProfile = prevProfile;
          applyTargets();
        },
      };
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
      if (kind === "click") {
        tone(540, 410, 0.075, 0.03, 0, "triangle");
        tone(1120, 760, 0.025, 0.011, 0, "sine");
      } else if (kind === "build") {
        // Warm timber/masonry thud + crane latch + dust brush + harbor brass fifth.
        tone(96, 48, 0.19, 0.072, 0, "sine");
        tone(640, 420, 0.045, 0.028, 0.008, "triangle");
        noiseBurst(760, 1.4, 0.095, 0.032, 0.012);
        tone(392, 392, 0.2, 0.046, 0.022, "triangle");
        tone(587.3, 587.3, 0.26, 0.04, 0.072, "sine");
        tone(784, 784, 0.36, 0.042, 0.13, "sine");
      } else if (kind === "undo") {
        noiseBurst(520, 0.8, 0.08, 0.02, 0, "lowpass");
        tone(370, 247, 0.15, 0.04, 0, "triangle");
      } else if (kind === "toggle") {
        tone(330, 495, 0.075, 0.034, 0, "triangle");
      } else if (kind === "stamp") {
        tone(170, 66, 0.1, 0.05, 0, "sine");
        noiseBurst(1350, 1.4, 0.045, 0.022, 0.005);
        tone(523.25, 523.25, 0.14, 0.02, 0.04, "sine");
      } else if (kind === "tech") {
        [523.25, 659.25, 783.99, 987.77].forEach((f, i) =>
          tone(f, f, 0.28 + i * 0.05, 0.04, i * 0.075, "sine"),
        );
      } else if (kind === "day") {
        horn(0, 0.046);
        horn(0.46, 0.024);
        tone(880, 880, 0.48, 0.018, 0.18, "sine");
        tone(1318.5, 1318.5, 0.56, 0.012, 0.24, "sine");
        tone(523.25, 523.25, 0.44, 0.032, 0.14, "sine");
        tone(659.25, 659.25, 0.48, 0.028, 0.21, "sine");
        tone(783.99, 783.99, 0.54, 0.024, 0.28, "sine");
      } else if (kind === "win") {
        horn(0, 0.046);
        [523.25, 659.25, 783.99, 1046.5, 1174.66].forEach((f, i) =>
          tone(f, f, 0.48, 0.042, 0.12 + i * 0.085, "sine"),
        );
      } else if (kind === "warn") {
        tone(220, 192, 0.12, 0.042, 0, "triangle");
        tone(196, 168, 0.15, 0.038, 0.13, "triangle");
      }
    },
    dispose() {
      stopVoice();
      if (gullTimer) clearTimeout(gullTimer);
      if (musicTimer) clearTimeout(musicTimer);
      ctx?.close().catch(() => {});
    },
  };
  return api;
}
