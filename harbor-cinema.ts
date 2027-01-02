import * as T from "three";

export type CinemaBeatKind = "build" | "crisis" | "triumph" | "sail";

export interface CinemaSnapshot {
  zoomMul: number;
  offsetX: number;
  offsetY: number;
  offsetZ: number;
  pulseGold: number;
  pulseCrisis: number;
  pulseImpact: number;
  flying: boolean;
  lastBeat: CinemaBeatKind | "none";
}

interface FlyState {
  active: boolean;
  t: number;
  dur: number;
  arcLift: number;
  fromFocus: T.Vector3;
  toFocus: T.Vector3;
  fromZoom: number;
  toZoom: number;
  fromYaw: number;
  toYaw: number;
}

declare global {
  interface Window {
    __PORTSIM_CINEMA__?: {
      lastBeat: CinemaBeatKind | "none";
      beatCount: number;
      flying: boolean;
      zoomMul: number;
      pulseGold: number;
      pulseCrisis: number;
      pulseImpact: number;
    };
  }
}

export function createHarborCinemaRig(reducedMotion: MediaQueryList) {
  let flyState: FlyState | null = null;
  let activeBeat: CinemaBeatKind | null = null;
  let beatAge = 0;
  let beatDur = 0.6;
  let lastBeat: CinemaBeatKind | "none" = "none";
  let beatCount = 0;

  function cancelFly() {
    flyState = null;
  }

  function startFly(
    fromFocus: T.Vector3,
    fromZoom: number,
    fromYaw: number,
    tx: number,
    ty: number,
    tz: number,
    tzoom: number,
    tyaw: number,
    dur = 0.34,
    clampedMinZoom = 1,
  ) {
    const clampedZoom = T.MathUtils.clamp(tzoom, clampedMinZoom, 4.8);
    if (reducedMotion.matches || dur <= 0) {
      flyState = null;
      return {
        immediate: true,
        focus: new T.Vector3(tx, ty, tz),
        zoom: clampedZoom,
        yaw: tyaw,
      };
    }
    const dist = Math.hypot(tx - fromFocus.x, tz - fromFocus.z);
    // Subtle parabolic dolly pull-back on cross-bay hops so the harbor glides cleanly underneath.
    const arcLift = dist > 10 ? Math.min(0.24, (dist - 10) * 0.011) : 0;
    const effDur = dist > 10 ? Math.max(dur, 0.44) : dur;
    flyState = {
      active: true,
      t: 0,
      dur: effDur,
      arcLift,
      fromFocus: fromFocus.clone(),
      toFocus: new T.Vector3(tx, ty, tz),
      fromZoom,
      toZoom: clampedZoom,
      fromYaw,
      toYaw: fromYaw + Math.atan2(Math.sin(tyaw - fromYaw), Math.cos(tyaw - fromYaw)),
    };
    return { immediate: false };
  }

  function stepFly(dt: number, outFocus: T.Vector3): { changed: boolean; zoom?: number; yaw?: number } {
    if (!flyState?.active) return { changed: false };
    flyState.t += dt > 0 ? dt : flyState.dur;
    const u = Math.min(1, flyState.t / flyState.dur);
    // Quintic smootherstep for weighty luxury miniature dolly settle
    const e = u < 0.5 ? 1 - Math.pow(1 - u, 4) * 0.5 * 2 : 1 - Math.pow(1 - u, 3.6);
    const smooth = u * u * u * (u * (u * 6 - 15) + 10);
    const blend = flyState.arcLift > 0 ? smooth : e;
    outFocus.lerpVectors(flyState.fromFocus, flyState.toFocus, blend);
    // Keep base zoom clean (never strand a player mid-dip if they hit R/+/- or drag mid-flight!)
    const z = T.MathUtils.lerp(flyState.fromZoom, flyState.toZoom, blend);
    const y = T.MathUtils.lerp(flyState.fromYaw, flyState.toYaw, blend);
    if (u >= 1) flyState = null;
    return { changed: true, zoom: z, yaw: y };
  }

  function triggerBeat(kind: CinemaBeatKind) {
    lastBeat = kind;
    beatCount++;
    if (reducedMotion.matches) {
      activeBeat = null;
      return;
    }
    activeBeat = kind;
    beatAge = 0;
    beatDur =
      kind === "crisis" ? 1.15 : kind === "triumph" ? 0.95 : kind === "sail" ? 1.35 : 0.62;
  }

  function sample(dt: number, sailSurge: number): CinemaSnapshot {
    let zoomMul = 1;
    let offsetX = 0;
    let offsetY = 0;
    let offsetZ = 0;
    let pulseGold = 0;
    let pulseCrisis = 0;
    let pulseImpact = 0;

    if (!reducedMotion.matches) {
      if (flyState?.active && flyState.arcLift > 0) {
        const fu = Math.min(1, flyState.t / flyState.dur);
        zoomMul *= 1 - flyState.arcLift * Math.sin(fu * Math.PI);
      }
      if (activeBeat) {
        beatAge += Math.max(0, Math.min(0.08, dt));
        const u = Math.min(1, beatAge / beatDur);
        const env = Math.sin(u * Math.PI);
        const decay = Math.exp(-u * 3.8);
        if (activeBeat === "build") {
          // Restrained tactile push-in + tiny weighted vertical settle tremor
          zoomMul *= 1 + 0.042 * Math.sin(u * Math.PI) * (1 - 0.35 * u);
          offsetY += Math.sin(u * Math.PI * 3.2) * decay * 0.065;
          pulseImpact = Math.max(0, (1 - u * 1.45) * 0.72);
          pulseGold = env * 0.34;
        } else if (activeBeat === "crisis") {
          // Dramatic zoom push-in + subtle steel-crimson rim pulse
          const swell = Math.sin(Math.pow(u, 0.7) * Math.PI);
          zoomMul *= 1 + 0.058 * swell;
          offsetX += Math.sin(u * Math.PI * 7.5) * Math.exp(-u * 5.2) * 0.055;
          pulseCrisis = swell * 0.85;
        } else if (activeBeat === "triumph") {
          // Warm champagne-gold rim glow + gentle confident lift
          const swell = Math.sin(Math.pow(u, 0.8) * Math.PI);
          zoomMul *= 1 + 0.036 * swell;
          pulseGold = swell * 0.82;
        } else if (activeBeat === "sail") {
          // Gentle harbor exhale synced to week departure
          pulseGold = env * 0.32;
        }
        if (u >= 1) activeBeat = null;
      }
      if (sailSurge > 0.005) {
        // Pull back softly up to -4.2% during departure sweep, returning seamlessly to player zoom
        const breath = Math.sin((1 - sailSurge) * Math.PI);
        zoomMul *= 1 - 0.042 * breath;
        pulseGold = Math.max(pulseGold, breath * 0.28);
      }
    }

    if (typeof window !== "undefined") {
      window.__PORTSIM_CINEMA__ = {
        lastBeat,
        beatCount,
        flying: Boolean(flyState?.active),
        zoomMul: Number(zoomMul.toFixed(4)),
        pulseGold: Number(pulseGold.toFixed(3)),
        pulseCrisis: Number(pulseCrisis.toFixed(3)),
        pulseImpact: Number(pulseImpact.toFixed(3)),
      };
    }

    return {
      zoomMul,
      offsetX,
      offsetY,
      offsetZ,
      pulseGold,
      pulseCrisis,
      pulseImpact,
      flying: Boolean(flyState?.active),
      lastBeat,
    };
  }

  return {
    cancelFly,
    startFly,
    stepFly,
    triggerBeat,
    sample,
    isFlying: () => Boolean(flyState?.active),
    isBeatActive: () => Boolean(activeBeat),
  };
}
