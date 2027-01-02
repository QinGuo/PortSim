import type { TangFilmHandle, TangFilmVariant } from "./tang-variants.ts";
import { CAMPAIGN_CHAPTER_META } from "./campaign-voyage.ts";
import { type MorningFilmAudio, type SceneAudioContext } from "./audio.ts";
import {followControls} from "./follow";
import { computePinchZoom } from "./gestures.ts";
import { clockLabel, daylight, quality, stormAtmosphereMix, studioSky } from "./daylight";
import { bake } from "./bounce";
import { weather } from "./finishes";
import { lightingPanel } from "./controls";
import { areas, blocks } from "./society";
import {streetLife} from "./life";
import { street } from "./street";
import { waterfront } from "./waterfront";
import { optics } from "./optics";
import { shipMotion } from "./motion.ts";
import { clearActiveAhTangShop, clearActiveBoardwalkStalls, getShopAssetMode, isAhTangShopReady, onAhTangShopReady, syncAhTangShop } from "./shop";
import { onCharactersReady, syncCharacters } from "./characters";
import { clearLighthouseLandmark, clearLotLandmarks, isLandmarksReady, onLandmarksReady, syncLandmarks } from "./landmarks";
import { isCraftReady, onCraftReady, syncCraft } from "./craft";
import { DISTRICT_THEMES } from "./architecture";
import {
  WARD_POSES,
  WARD_X,
  wardToWorld,
  worldToWard,
} from "./relief.ts";
import { DISTANT_CITY_POSES, createDistantCities } from "./distant-cities";
import { createHarborStageRig } from "./harbor-stage.ts";
import { createHarborAmbientRig } from "./harbor-ambient.ts";
import { createHarborPropsRig } from "./harbor-props.ts";
import { createHarborCityRig } from "./harbor-city.ts";
import { createHarborBubbleRig } from "./harbor-bubbles.ts";
import { createHarborGhostRig } from "./harbor-ghost.ts";
import { createHarborCinemaRig, type CinemaBeatKind } from "./harbor-cinema.ts";
import { computeWardStateDigest, createHarborWardCuller } from "./harbor-cull.ts";
import { digestBubbles, digestCityView, digestPinHints } from "./state-digest.ts";
import * as T from "three";
import {
  Model,
  illumination,
  district,
  city,
  cream,
  ink,
  coral,
  glass,
  amber,
  mint,
} from "./models";
import { breakfastStreet, home, port, power, shops, near, read, type State } from "./game";
const labels: Record<number, string> = {
  [home]: "住宅",
  [port]: "港口",
  [power]: "电站",
  [shops]: "早餐街",
};
export function harbor(
  canvas: HTMLCanvasElement,
  onFallback2D?: () => void,
  audio?: { beginMorningFilm: (fromGesture?: boolean, variant?: TangFilmVariant) => MorningFilmAudio },
) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-11, 11, 11, -11, 0.1, 140);
  const sky = new T.HemisphereLight(0xfff6ed, 0xcca7bb, 1.67);
  const sun = new T.DirectionalLight(0xffe2ac, 2.36);
  sun.position.set(-10, 16, 9);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -17,
    right: 17,
    top: 17,
    bottom: -17,
    near: 0.1,
    far: 55,
  });
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = 0.028;
  let skyline = city(), skylineArea=-1, cityCamInit = false;
  let distantCities: ReturnType<typeof createDistantCities> | null = null;
  const ensureDistantCities = () => {
    if (!distantCities) {
      distantCities = createDistantCities();
      distantCities.group.visible = false;
      scene.add(distantCities.group);
    }
    return distantCities;
  };
  let activeLookCity = -1;
  let activeCampaignChapter = 0;
  const activeStage = new T.Group();
  const cityStage = new T.Group();
  cityStage.visible = false;
  scene.add(sun, sun.target, sky, skyline, activeStage, cityStage);
  const setSky = studioSky(renderer, scene);
  const rim = new T.DirectionalLight(0xffdcba, 0.34);
  rim.position.set(-10, 9, -10);
  scene.add(rim);
  const isCoarseMobile =
    matchMedia("(pointer: coarse)").matches ||
    /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const film = optics(renderer, scene, camera, isCoarseMobile);
  let unmaskedRenderer = "";
  try {
    const gl = renderer.getContext();
    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    if (dbg) unmaskedRenderer = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || "");
  } catch {}
  const ambientRig = createHarborAmbientRig(scene, activeStage, film);
  const harborLife = waterfront(activeStage),
    traffic = street(activeStage);
  const propsRig = createHarborPropsRig(activeStage, ink, cream, coral, amber);
  const parent = canvas.parentElement!;
  const stageRig = createHarborStageRig(parent, activeStage, cityStage, ink, cream, amber);
  const ghostRig = createHarborGhostRig(scene);
  let lastLandingTile = -1;
  const lots = Array.from({ length: 12 }, (_, i) => {
    const btn = document.createElement("button");
    btn.dataset.tile = String(i);
    btn.className = "pin";
    parent.insertBefore(btn, document.querySelector("#goal"));
    const x = 4 * ((i % 4) - 1.5),
      z = 4 * (Math.floor(i / 4) - 1);
    const root = new T.Group();
    root.position.set(x, 0, z);
    scene.add(root);
    return {
      btn,
      root,
      key: "",
      localPoint: new T.Vector3(x, 0, z),
      point: new T.Vector3(x, 0, z),
    };
  });
  // Unified 4-ward scene graph (active only when !!s.city; area === -1 keeps original scene untouched).
  const wardPose = (w = skylineArea) => (w >= 0 ? WARD_POSES[w] : { x: 0, z: 0, yaw: 0 });
  const wardDefaultYaw = (w = skylineArea) =>
    Math.PI / 4 + (w >= 0 ? WARD_POSES[w].yaw : 0);
  const cityRig = createHarborCityRig(
    cityStage,
    activeStage,
    ambientRig.haloMat,
    ambientRig.haloTmp,
    ambientRig.haloCol,
    ambientRig.rectWaterGeo,
    ambientRig.rectWaterMat,
  );
  const wardCuller = createHarborWardCuller();
  let lastDisableCull = false;
  const wardPillLayer = document.createElement("div");
  wardPillLayer.className = "ward-pill-layer";
  wardPillLayer.hidden = true;
  const wardPills = areas.map((nm, w) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "ward-pill";
    b.dataset.wardPill = String(w);
    b.textContent = nm;
    b.hidden = true;
    wardPillLayer.append(b);
    return b;
  });
  parent.insertBefore(wardPillLayer, document.querySelector("#goal"));
  // Glowing 3D arcs showing adjacency bonuses when previewing a buildable lot.
  const linkGroup = new T.Group();
  activeStage.add(linkGroup);
  const linkItems: {
    curve: T.QuadraticBezierCurve3;
    dot: T.Mesh;
    phase: number;
  }[] = [];
  const pulseGeo = new T.SphereGeometry(0.11, 10, 8);
  function rebuildLinks(sel: number, kind: number, s: State) {
    linkGroup.traverse((o) => {
      if (o instanceof T.Mesh) {
        if (o.geometry !== pulseGeo) o.geometry.dispose();
        (o.material as T.Material).dispose();
      }
    });
    linkGroup.clear();
    linkItems.length = 0;
    const city = s.city;
    const rawTargets: [number, number, number][] = city ? [...city.links] : [];
    if (s.hintLinks?.length) rawTargets.push(...s.hintLinks);
    const focusTile = hoverTile >= 0 ? hoverTile : sel;
    if (focusTile >= 0 && s.hoverLinks?.[focusTile]?.length) {
      rawTargets.push(...s.hoverLinks[focusTile]);
    } else if (!city && sel >= 0 && !labels[sel] && kind <= 1) {
      if (near(sel, home)) rawTargets.push([sel, home, 0xffb347]);
      if (kind === 0 && near(sel, port)) rawTargets.push([sel, port, 0x45e0d4]);
    }
    const hb = bubbleRig.getHoverBubble();
    if (hb && city && hb.area === city.area && hb.hoverLinks?.length) {
      rawTargets.push(...hb.hoverLinks);
    }
    const seen = new Set<string>();
    const targets = rawTargets.filter(([source, tIdx]) => {
      const k = `${source}-${tIdx}`;
      if (seen.has(k) || !lots[source] || !lots[tIdx]) return false;
      seen.add(k);
      return true;
    });
    targets.forEach(([source, tIdx, hex], idx) => {
      const from = lots[source].localPoint;
      const to = lots[tIdx].localPoint;
      const mid = from
        .clone()
        .lerp(to, 0.5)
        .add(new T.Vector3(0, 3.25, 0));
      const curve = new T.QuadraticBezierCurve3(
        from.clone().add(new T.Vector3(0, 1.35, 0)),
        mid,
        to.clone().add(new T.Vector3(0, 1.55, 0)),
      );
      const tube = new T.Mesh(
        new T.TubeGeometry(curve, 28, 0.075, 8, false),
        new T.MeshBasicMaterial({
          color: hex,
          transparent: true,
          opacity: 0.92,
          depthWrite: false,
          depthTest: false,
        }),
      );
      tube.renderOrder = 10;
      const dot = new T.Mesh(
        pulseGeo,
        new T.MeshBasicMaterial({ color: 0xfff8de, depthTest: false }),
      );
      dot.renderOrder = 11;
      linkGroup.add(tube, dot);
      linkItems.push({ curve, dot, phase: idx * 0.4 });
    });
  }
  let hoverTile = -1,
    lastSel = -1,
    lastKind = 0;
  const bubbleRig = createHarborBubbleRig(parent, lots, () => {
    if (lastState) rebuildLinks(lastSel, lastKind, lastState);
    film.draw(true);
  });
  parent.addEventListener("pointerover", (e) => {
    const pin = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-tile]");
    if (!pin || !lastState) return;
    const idx = Number(pin.dataset.tile);
    if (idx === hoverTile) return;
    hoverTile = idx;
    rebuildLinks(lastSel, lastKind, lastState);
    film.draw(true);
  });
  parent.addEventListener("pointerout", (e) => {
    if (!lastState || hoverTile < 0) return;
    const fromPin = (e.target as HTMLElement).closest?.("[data-tile]");
    if (!fromPin) return;
    const nextPin = (e.relatedTarget as HTMLElement | null)?.closest?.("[data-tile]");
    if (nextPin === fromPin) return;
    if (nextPin) return;
    hoverTile = -1;
    rebuildLinks(lastSel, lastKind, lastState);
    film.draw(true);
  });
  let zoom = 1,
    yaw = Math.PI / 4,
    focus = new T.Vector3(0, 0.48, 0),
    width = 0,
    height = 0,
    lastTime = -1,
    level = -1,
    elapsed = 0;
  let rainMix = 0,
    heatMix = 0,
    stormMix = 0;
  let lastState:State|undefined
  let contextLost = false;
  let disposed = false;
  const webglGuard = {
    contextLost: false,
    lossCount: 0,
    restoreCount: 0,
    fallback2d: false,
  };
  (
    window as Window & { __PORTSIM_WEBGL_GUARD__?: typeof webglGuard }
  ).__PORTSIM_WEBGL_GUARD__ = webglGuard;
  const guardBanner = document.createElement("div");
  guardBanner.className = "webgl-guard-banner";
  guardBanner.hidden = true;
  guardBanner.setAttribute("role", "status");
  guardBanner.innerHTML =
    '<span>三维画面正在恢复…</span><button type="button" data-webgl-fallback="2d">切换二维简图</button>';
  guardBanner.querySelector("button")!.onclick = () => {
    webglGuard.fallback2d = true;
    onFallback2D?.();
  };
  parent.append(guardBanner);
  const portraitLight=new T.PointLight(0xffdeb0,1.2,2.3,2)
  let walkPhase:number|undefined
  let restoreWalk:{hour:number;speed:number;zoom:number;yaw:number;focus:T.Vector3}|undefined
  const track=followControls(
    parent,
    ()=>{if(!disposed&&!contextLost&&lastState?.city?.follow)paint(lastState,-1,4,lastTime,1)},
    (walk,ph)=>{if(walk.isXiaoManReturn)window.dispatchEvent(new CustomEvent("portsim:xiaoman-phase",{detail:ph}))},
  )
  function updateLife(s:State,t:number){
    const life=streetLife(s,panel.state.hour)
    harborLife(t,s,life.steam)
    traffic(t,illumination.value,weather.rain.value,life,s.city?.walkers,panel.state.hour,walkPhase,zoom)
    syncCharacters(activeStage,t,life,s.city?.walkers,panel.state.hour,walkPhase)
  }
  const panel = lightingPanel(parent, () => {
    if (disposed) return;
    rainMix = panel.state.rain || lastState?.city?.rain ? 1 : 0;
    weather.rain.value = rainMix;
    resize();
    light();
    // Reduced motion has no continuous frame loop. Refresh the street on manual time changes too.
    if(lastState)updateLife(lastState,lastTime)
    if (!contextLost) film.draw(true);
  });
  let morning: TangFilmHandle | undefined;
  let morningLoading = false;
  function playMorning(fromGesture = true, variant: TangFilmVariant = "nightshift") {
    if (morning || morningLoading || disposed || contextLost) return;
    panel.stop();
    morningLoading = true;
    const filmAudio = audio?.beginMorningFilm(fromGesture, variant);
    import("./tang-film.ts")
      .then(({ openTangFilm }) => {
        morningLoading = false;
        if (disposed || contextLost || morning) {
          filmAudio?.end();
          return;
        }
        morning = openTangFilm(
          renderer,
          scene.environment,
          () => {
            morning = undefined;
            level = -1;
            lastWallMs = 0;
            film.invalidate();
            if (!disposed && !contextLost && lastState) paint(lastState, lastSel, lastKind, lastTime, 1);
          },
          filmAudio,
          variant,
        );
      })
      .catch(() => {
        morningLoading = false;
        filmAudio?.end();
      });
  }
  const onContextLost = (e: Event) => {
    e.preventDefault();
    contextLost = true;
    morning?.close();
    webglGuard.contextLost = true;
    webglGuard.lossCount++;
    panel.stop();
    guardBanner.hidden = false;
  };
  const onContextRestored = () => {
    if (disposed) return;
    contextLost = false;
    webglGuard.contextLost = false;
    webglGuard.restoreCount++;
    guardBanner.hidden = true;
    setSky.rebuild();
    film.invalidate();
    stateKey = "";
    skylineArea = -2;
    cityRig.markSkyDirty();
    lots.forEach((l) => (l.key = ""));
    cityRig.cityWards.forEach((w) => w.cells.forEach((c) => (c.key = "")));
    light();
    project();
    if (lastState) {
      paint(lastState, lastSel, lastKind, lastTime < 0 ? 4 : lastTime, 1);
    } else {
      film.draw(true);
    }
  };
  canvas.addEventListener("webglcontextlost", onContextLost);
  canvas.addEventListener("webglcontextrestored", onContextRestored);
  panel.guardStats.maxSamples = film.maxSafeSamples;
  panel.guardStats.compressedTrimFormat = film.trimFormat;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const cinemaRig = createHarborCinemaRig(reducedMotion);
  let cinemaSnap = cinemaRig.sample(0, 0);
  const effFocus = new T.Vector3();
  const forceSlowGuard = new URLSearchParams(location.search).get("autoguard") === "slow";
  if (
    !panel.state.locked &&
    !reducedMotion.matches &&
    /SwiftShader|llvmpipe|Software/i.test(unmaskedRenderer)
  ) {
    panel.autoDowngrade("software-webgl", 0);
  }
  let lastWallMs = 0;
  let slowFrames = 0;
  let slowSumMs = 0;
  let guardCooldownUntil = 0;
  onAhTangShopReady(() => {
    if (disposed) return;
    stateKey = "";
    skylineArea = -2;
    cityRig.markSkyDirty();
    lots.forEach((l) => (l.key = ""));
    cityRig.cityWards.forEach((w) => w.cells.forEach((c) => (c.key = "")));
    if (!contextLost && lastState) paint(lastState, -1, 4, lastTime, 1);
  });
  onCharactersReady(() => {
    if (disposed) return;
    stateKey = "";
    if (!contextLost && lastState) paint(lastState, -1, 4, lastTime, 1);
  });
  onLandmarksReady(() => {
    if (disposed) return;
    stateKey = "";
    skylineArea = -2;
    cityRig.markSkyDirty();
    lots.forEach((l) => (l.key = ""));
    cityRig.cityWards.forEach((w) => w.cells.forEach((c) => (c.key = "")));
    if (!contextLost && lastState) paint(lastState, -1, 4, lastTime, 1);
  });
  onCraftReady(() => {
    if (disposed) return;
    stateKey = "";
    skylineArea = -2;
    cityRig.markSkyDirty();
    lots.forEach((l) => (l.key = ""));
    cityRig.cityWards.forEach((w) => w.cells.forEach((c) => (c.key = "")));
    if (!contextLost && lastState) paint(lastState, -1, 4, lastTime, 1);
  });
  const path = new T.CatmullRomCurve3(
    [
      new T.Vector3(0, 0.48, 0),
      new T.Vector3(-2.5, 0.72, -2.65),
      new T.Vector3(-3.4, 0.65, 0.2),
      new T.Vector3(-5.27, 1.08, 3.56),
      new T.Vector3(-1, 0.74, 5.9),
      new T.Vector3(1.82, 1, 5.87),
      new T.Vector3(2.1, 0.78, 6.62),
      new T.Vector3(4.3, 0.85, 1.84),
      new T.Vector3(2, 0.76, -1.72),
    ],
    true,
  );
  const startPose = new T.Vector3();
  let startZoom = 1,
    startYaw = 0;
  function travel(dt: number) {
    if (!panel.state.playing) {
      elapsed = 0;
      return;
    }
    if (elapsed === 0) {
      startPose.copy(focus);
      startZoom = zoom;
      startYaw = yaw;
    }
    elapsed += dt;
    const blend = T.MathUtils.smoothstep(elapsed, 0, 4.5);
    const phase = (elapsed / 72) % 1;
    const theta = phase * Math.PI * 2;
    const target = path.getPoint(phase);
    const wp = wardPose();
    const [tx, tz] = skylineArea >= 0 ? wardToWorld(skylineArea, target.x, target.z) : [target.x, target.z];
    target.set(tx, target.y, tz);
    const cinemaZoom =
      1.02 +
      1.32 * Math.sin(Math.PI * phase) ** 2 +
      0.71 * Math.sin(theta) ** 2;
    focus.lerpVectors(startPose, target, blend);
    zoom = T.MathUtils.lerp(startZoom, cinemaZoom, blend);
    yaw =
      startYaw +
      blend *
        (Math.atan2(Math.sin(0.74 + wp.yaw - startYaw), Math.cos(0.74 + wp.yaw - startYaw)) +
          0.48 * Math.sin(theta - 0.6));
    project();
  }
  function resize() {
    if (
      width === canvas.clientWidth &&
      height === canvas.clientHeight &&
      level === panel.state.level
    )
      return;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    level = panel.state.level;
    const q = quality[level];
    renderer.setPixelRatio(
      Math.min(
        q.ratio,
        Math.max(level >= 3 ? 2.35 : level >= 2 ? 2 : 1.5, devicePixelRatio),
        Math.sqrt(q.pixels / (width * height)),
      ),
    );
    renderer.setSize(width, height, false);
    film.detail.value = level;
    const shadowSize = Math.min(q.shadow, renderer.capabilities.maxTextureSize);
    if (sun.shadow.mapSize.x !== shadowSize) {
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
      sun.shadow.mapSize.set(shadowSize, shadowSize);
    }
    project();
  }
  const ray = new T.Raycaster(),
    ground = new T.Plane(new T.Vector3(0, 1, 0), 0);
  function world(x: number, y: number) {
    ray.setFromCamera(
      new T.Vector2((x / width) * 2 - 1, 1 - (y / height) * 2),
      camera,
    );
    return ray.ray.intersectPlane(ground, new T.Vector3())!;
  }
  let laneView=0;
  let birdseyeBtn: HTMLButtonElement | null = null;
  let tacticalBtn: HTMLButtonElement | null = null;
  const minZoom = () => (skylineArea >= 0 ? 0.22 : 1);
  function flyTo(
    tx: number,
    ty: number,
    tz: number,
    tzoom: number,
    tyaw: number,
    dur = 0.34,
  ) {
    const res = cinemaRig.startFly(focus, zoom, yaw, tx, ty, tz, tzoom, tyaw, dur, minZoom());
    if (res.immediate && res.focus) {
      focus.copy(res.focus);
      zoom = res.zoom!;
      yaw = res.yaw!;
      light();
      project();
    }
  }
  function syncWardPills() {
    const cityState = lastState?.city;
    const isUnified = skylineArea >= 0 && !!cityState;
    const isBirdseye = isUnified && zoom < 0.62;
    if (birdseyeBtn) {
      birdseyeBtn.hidden = !isUnified;
      birdseyeBtn.classList.toggle("active", isBirdseye);
    }
    if (tacticalBtn) {
      tacticalBtn.hidden = !isUnified;
      tacticalBtn.classList.toggle("active", parent.closest("main")?.dataset.deckOpen === "1");
      tacticalBtn.classList.toggle("has-cue", Boolean(cityState?.apexCue));
    }
    for (const lot of lots) lot.btn.classList.toggle("birdseye-hide", isBirdseye);
    bubbleRig.layer.classList.toggle("birdseye-hide", isBirdseye);
    const activeSpotId = parent.closest("main")?.dataset.fieldSpot ?? "";
    const showFieldSpots =
      isUnified &&
      !isBirdseye &&
      activeLookCity < 0 &&
      !cityState.follow &&
      !parent.closest(".photo") &&
      parent.closest("main")?.dataset.deckOpen !== "1";
    stageRig.syncFieldSpots(cityState?.fieldSpots, activeSpotId, showFieldSpots);
    const showLayer =
      isUnified &&
      activeLookCity < 0 &&
      !cityState.follow &&
      !parent.closest(".photo");
    wardPillLayer.hidden = !showLayer;
    if (!showLayer || !width || !height) {
      wardPills.forEach((b) => (b.hidden = true));
      return;
    }
    const fg = cityState.fullGrid;
    wardPills.forEach((b, w) => {
      if (!isBirdseye && w === skylineArea) {
        b.hidden = true;
        return;
      }
      const wp = WARD_POSES[w];
      const pt = new T.Vector3(wp.x, 3.2, wp.z).project(camera);
      const sx = ((pt.x + 1) * width) / 2;
      const sy = ((1 - pt.y) * height) / 2;
      if (
        !isBirdseye &&
        (sx < 44 || sx > width - 44 || sy < 48 || sy > height - 48)
      ) {
        b.hidden = true;
        return;
      }
      const count = fg
        ? fg.slice(w * 12, w * 12 + 12).filter((k) => k >= 0).length
        : 0;
      b.classList.toggle("is-active", w === skylineArea);
      if (isBirdseye) {
        b.innerHTML =
          areas[w] + (count > 0 ? `<small>${count}座</small>` : "");
      } else {
        b.textContent = sx < width / 2 ? `‹ ${areas[w]}` : `${areas[w]} ›`;
      }
      b.style.left = `${Math.max(40, Math.min(width - 40, sx))}px`;
      b.style.top = `${Math.max(36, Math.min(height - 36, sy))}px`;
      b.hidden = false;
    });
  }
  function project() {
    const effZoom = zoom * cinemaSnap.zoomMul;
    effFocus.set(focus.x + cinemaSnap.offsetX, focus.y + cinemaSnap.offsetY, focus.z + cinemaSnap.offsetZ);
    const span = Math.max(21.6, (16.8 * width) / height) / effZoom;
    camera.left = -span / 2;
    camera.right = span / 2;
    camera.top = (span * height) / width / 2;
    camera.bottom = -camera.top;
    const isUnified = skylineArea >= 0;
    camera.far = isUnified ? 240 : 140;
    const camBack = isUnified && effZoom < 1 ? (1 / effZoom - 1) * 18 : 0;
    const camScale = 1 + camBack / 50.6;
    camera.position
      .set(Math.sin(yaw) * 40 * camScale, (31 + laneView * 17) * camScale, Math.cos(yaw) * 40 * camScale)
      .add(effFocus);
    camera.lookAt(effFocus);
    film.focusDepth.value = camera.position.distanceTo(effFocus);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const disableCull = Boolean((window as Window & { __PORTSIM_DISABLE_CULL__?: boolean }).__PORTSIM_DISABLE_CULL__);
    wardCuller.syncCulling(
      camera,
      cityRig.cityWards,
      skylineArea,
      zoom < 0.52 || activeLookCity >= 0 || !cityStage.visible || disableCull,
    );
    const lotScreenPts: { x: number; y: number }[] = [];
    for (const lot of lots) {
      if (skylineArea >= 0) {
        const [wx, wz] = wardToWorld(skylineArea, lot.localPoint.x, lot.localPoint.z);
        lot.point.set(wx, lot.localPoint.y, wz);
      } else {
        lot.point.copy(lot.localPoint);
      }
      const v = lot.point.clone().project(camera);
      const sx = ((v.x + 1) * width) / 2;
      const sy = ((1 - v.y) * height) / 2;
      lot.btn.style.left = sx + "px";
      lot.btn.style.top = sy + "px";
      lotScreenPts.push({ x: sx, y: sy });
    }
    syncWardPills();
    stageRig.projectFieldSpots(
      (lx, ly, lz) => {
        const [wx, wz] =
          skylineArea >= 0 ? wardToWorld(skylineArea, lx, lz) : [lx, lz];
        const pt = new T.Vector3(wx, ly, wz).project(camera);
        return {
          x: ((pt.x + 1) * width) / 2,
          y: ((1 - pt.y) * height) / 2,
          visible: pt.z >= -1 && pt.z <= 1,
        };
      },
      width,
      height,
      lotScreenPts,
    );
    syncAhTangShop(
      panel.state.hour,
      film.night.value,
      film.gold.value,
      weather.occupancy.value,
      zoom,
      panel.state.level,
    );
    syncLandmarks(
      film.night.value,
      film.gold.value,
      weather.occupancy.value,
      zoom,
      panel.state.level,
    );
    syncCraft(
      film.night.value,
      film.gold.value,
      weather.occupancy.value,
      zoom,
      panel.state.level,
    );
    bubbleRig.layout(width, height, camera, lots, toolbar, lastState);
    const dbgWin = window as unknown as Record<string, unknown>;
    dbgWin.__PORTSIM_CAMERA__ = { zoom, yaw, focus: [focus.x, focus.y, focus.z] };
    dbgWin.__PORTSIM_BIGMAP__ = {
      unified: skylineArea >= 0,
      activeArea: skylineArea,
      wardX: [...WARD_X],
      wardPoses: WARD_POSES.map((p) => ({ x: p.x, z: p.z, yaw: p.yaw })),
      birdseye: skylineArea >= 0 && zoom < 0.62,
    };
  }
  function pick(x: number, y: number) {
    const p = world(x, y);
    if (skylineArea >= 0) {
      if (zoom >= 0.62) {
        const [lx, lz] = worldToWard(skylineArea, p.x, p.z);
        const a = Math.floor((lx + 8) / 4),
          b = Math.floor((lz + 6) / 4);
        if (a >= 0 && a < 4 && b >= 0 && b < 3) return a + b * 4;
        for (let w = 0; w < 4; w++) {
          if (w === skylineArea) continue;
          const [wx, wz] = worldToWard(w, p.x, p.z);
          if (Math.abs(wx) <= 9.6 && Math.abs(wz) <= 8.8) return 100 + w;
        }
        return -1;
      }
      for (let w = 0; w < 4; w++) {
        const [wx, wz] = worldToWard(w, p.x, p.z);
        if (Math.abs(wx) <= 11.2 && Math.abs(wz) <= 10.5) return 100 + w;
      }
      return -1;
    }
    const a = Math.floor((p.x + 8) / 4),
      b = Math.floor((p.z + 6) / 4);
    return a >= 0 && a < 4 && b >= 0 && b < 3 ? a + b * 4 : -1;
  }
  const pointers = new Map<number, { x: number; y: number }>();
  let dragged = false,
    anchor: T.Vector3 | undefined,
    startX = 0,
    startY = 0,
    pinchDist = 0,
    pinchZoomStart = 1,
    pinchWorld: T.Vector3 | undefined,
    suppressClickUntil = 0;
  function pointerPair(): [{ x: number; y: number }, { x: number; y: number }] | null {
    if (pointers.size < 2) return null;
    const vals = [...pointers.values()];
    return [vals[0], vals[1]];
  }
  canvas.onpointerdown = (e) => {
    if (restoreWalk) return;
    panel.stop();
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {}
    pointers.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
    if (pointers.size === 1) {
      anchor = world(e.offsetX, e.offsetY);
      startX = e.offsetX;
      startY = e.offsetY;
      dragged = false;
      pinchDist = 0;
      pinchWorld = undefined;
      suppressClickUntil = 0;
    } else {
      const pair = pointerPair()!;
      dragged = true;
      anchor = undefined;
      pinchDist = Math.max(
        8,
        Math.hypot(pair[1].x - pair[0].x, pair[1].y - pair[0].y),
      );
      pinchZoomStart = zoom;
      pinchWorld = world(
        (pair[0].x + pair[1].x) / 2,
        (pair[0].y + pair[1].y) / 2,
      );
    }
  };
  canvas.onpointermove = (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
    const pair = pointerPair();
    if (pair && pinchDist > 0 && pinchWorld) {
      dragged = true;
      const dist = Math.hypot(pair[1].x - pair[0].x, pair[1].y - pair[0].y);
      const mx = (pair[0].x + pair[1].x) / 2;
      const my = (pair[0].y + pair[1].y) / 2;
      zoom = computePinchZoom(pinchZoomStart, pinchDist, dist, minZoom());
      project();
      focus.add(pinchWorld.clone().sub(world(mx, my)));
      const limX = skylineArea >= 0 ? 42 : 8;
      const limZ = skylineArea >= 0 ? 36 : 8;
      focus.x = T.MathUtils.clamp(focus.x, -limX, limX);
      focus.z = T.MathUtils.clamp(focus.z, -limZ, limZ);
      project();
      if (!contextLost) film.draw(true);
      return;
    }
    if (
      !anchor ||
      (Math.hypot(e.offsetX - startX, e.offsetY - startY) < 5 && !dragged)
    )
      return;
    cinemaRig.cancelFly();
    dragged = true;
    focus.add(anchor.clone().sub(world(e.offsetX, e.offsetY)));
    const limX = skylineArea >= 0 ? 42 : 8;
    const limZ = skylineArea >= 0 ? 36 : 8;
    focus.x = T.MathUtils.clamp(focus.x, -limX, limX);
    focus.z = T.MathUtils.clamp(focus.z, -limZ, limZ);
    project();
    if (!contextLost) film.draw(true);
  };
  const endPointer = (e: PointerEvent) => {
    const wasMulti = pointers.size >= 2 || pinchDist > 0;
    pointers.delete(e.pointerId);
    if (wasMulti) {
      suppressClickUntil = performance.now() + 260;
      dragged = true;
    }
    if (pointers.size === 1) {
      const rem = [...pointers.values()][0];
      anchor = world(rem.x, rem.y);
      startX = rem.x;
      startY = rem.y;
      pinchDist = 0;
      pinchWorld = undefined;
      dragged = true;
    } else if (pointers.size === 0) {
      anchor = undefined;
      pinchDist = 0;
      pinchWorld = undefined;
    }
  };
  canvas.onpointerup = canvas.onpointercancel = endPointer;
  let sweepActive = false;
  function light(hourOverride?: number) {
    const hr = hourOverride ?? panel.state.hour;
    const skyAt = daylight(hr);
    setSky(hr);
    const { dir, night, gold, lit } = skyAt;
    renderer.toneMappingExposure = 1.26 + 0.08 * gold - 0.09 * night - 0.04 * stormMix;
    sky.color.copy(skyAt.sky).lerp(new T.Color(0x4b6282), stormMix * 0.34);
    sky.groundColor.set(0xe3b487).lerp(new T.Color(0x394773), Math.min(1, night + stormMix * 0.32));
    sky.intensity = skyAt.strength * (0.74 + 0.12 * night) * (1 - stormMix * 0.16);
    scene.environmentIntensity = skyAt.ibl * 0.66 * (1 - stormMix * 0.14);
    rim.color.set(0xffdda2).lerp(new T.Color(0x689fff), Math.min(1, night + stormMix * 0.25));
    rim.intensity = (1 - night) * 0.24 + gold * 0.31 + 0.1 + stormMix * 0.10;
    sun.color.copy(skyAt.key);
    sun.intensity = skyAt.power * (1.04 - 0.16 * night) * (1 - stormMix * 0.28);
    if (activeLookCity >= 0) {
      sun.target.position.copy(focus);
      sun.position.copy(dir).multiplyScalar(24).add(focus);
      Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, far: 55 });
      sun.shadow.camera.updateProjectionMatrix();
    } else if (skylineArea >= 0) {
      sun.target.position.set(focus.x, 0, focus.z);
      sun.position.copy(dir).multiplyScalar(32).add(sun.target.position);
      const shHalf = zoom < 0.95 ? Math.min(58, 17 / Math.max(0.3, zoom)) : 17;
      Object.assign(sun.shadow.camera, {
        left: -shHalf,
        right: shHalf,
        top: shHalf,
        bottom: -shHalf,
        far: zoom < 0.95 ? 95 : 55,
      });
      sun.shadow.camera.updateProjectionMatrix();
    } else {
      sun.target.position.set(0, 0, 0);
      sun.position.copy(dir).multiplyScalar(24);
      Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, far: 55 });
      sun.shadow.camera.updateProjectionMatrix();
    }
    sun.shadow.radius = 1.4 + 1.62 * (1 - dir.y);
    film.tint.value.copy(skyAt.sea);
    const chIdx = activeCampaignChapter;
    if (chIdx > 0 && CAMPAIGN_CHAPTER_META[chIdx]) {
      const chTint = new T.Color(CAMPAIGN_CHAPTER_META[chIdx].seaTintHex);
      film.tint.value.lerp(chTint, 0.34);
      sky.color.lerp(chTint, 0.22);
      rim.color.lerp(chTint, 0.25);
    }
    film.night.value = night;
    film.gold.value = gold;
    film.storm.value = stormMix;
    film.mist.value = skyAt.mist;
    weather.sunVector.value.copy(dir);
    weather.dusk.value = night;
    weather.gold.value = gold;
    weather.occupancy.value = lit;
    illumination.value = Math.min(1, night * 1.32 + gold * 0.34 + stormMix * 0.24);
    syncAhTangShop(hr, night, gold, lit, zoom, panel.state.level);
    syncLandmarks(night, gold, lit, zoom, panel.state.level);
    syncCraft(night, gold, lit, zoom, panel.state.level);
  }
  light();
  const toolbar = document.createElement("aside");
  parent.append(toolbar);
  let photoButton: HTMLButtonElement | null = null;
  for (const [i, label] of ["＋", "−", "↻", "⌂", "全", "⚡", "☀", "观景"].entries()) {
    const b = document.createElement("button");
    b.textContent = label;
    b.title = ["放大", "缩小", "旋转", "回到全景", "全城总览", "战术直控舱", "切换光照", "观景模式"][i];
    b.setAttribute("aria-label", b.title);
    if (i === 4) {
      birdseyeBtn = b;
      b.dataset.birdseye = "1";
      b.hidden = true;
    }
    if (i === 5) {
      tacticalBtn = b;
      b.dataset.tacticalDock = "1";
      b.dataset.cmd = "toggleDeck";
      b.hidden = true;
    }
    if (i === 7) photoButton = b;
    b.onclick = () => {
      if (i === 5) return; // handled by governor document.onclick via data-cmd="toggleDeck"
      if (i !== 6) panel.stop();
      if (i < 2) {
        cinemaRig.cancelFly();
        zoom = T.MathUtils.clamp(zoom * (i === 0 ? 1.35 : 1 / 1.35), minZoom(), 4.8);
      }
      if (i === 2) {
        cinemaRig.cancelFly();
        yaw += Math.PI / 2;
      }
      if (i === 3) {
        cinemaRig.cancelFly();
        zoom = 1;
        yaw = wardDefaultYaw();
        focus.set(wardPose().x, 0.48, wardPose().z);
      }
      if (i === 4) {
        toggleBirdseye();
        return;
      }
      if (i === 7) {
        const mode = parent.closest("main")!.classList.toggle("photo");
        b.textContent = mode ? "返回" : "观景";
        if (!mode) {
          cinemaRig.cancelFly();
          zoom = 1;
          yaw = wardDefaultYaw();
          focus.set(wardPose().x, 0.48, wardPose().z);
        }
      }
      if (i === 6) {
        panel.open();
        return;
      }
      light();
      project();
      if (!contextLost) film.draw(true);
    };
    toolbar.append(b);
  }
  const stops = document.createElement("nav");
  stops.className = "stops";
  parent.append(stops);
  for (const [label, x, y, z, angle, mag] of [
    ["早餐街", -1.77, 0.74, -3.02, 0.56, 3.52],
    ["斑马线", 0.49, 0.27, -2.02, -0.32, 4.63],
    ["码头", 1.64, 0.91, 5.9, 0.83, 2.84],
    ["街坊", -5.8,1.15,4.24,.59,2.65],
    ["海湾", 0.6, 0.54, 7.6, 0.44, 1.64],
  ] as const) {
    const button = document.createElement("button");
    button.textContent = label;
    button.onclick = () => {
      panel.stop();
      cinemaRig.cancelFly();
      const wp = wardPose();
      const [wx, wz] = skylineArea >= 0 ? wardToWorld(skylineArea, x, z) : [x, z];
      focus.set(wx, y, wz);
      yaw = angle + wp.yaw;
      zoom = mag;
      project();
      if (!contextLost) film.draw(true);
    };
    stops.append(button);
  }
  const landscape=document.createElement("button")
  landscape.textContent="山海"
  landscape.onclick = () => {
    const [x, y, z, angle, scale] = [
      [-10.45, 1.88, 2.55, 0.65, 1.42],
      [-11.13, 0.35, 0.6, 0.55, 1.73],
      [10.2, 0.15, 1.34, 1.05, 1.88],
      [12.68, 1.14, 2, 0.47, 1.76],
    ][Math.max(0, skylineArea)];
    panel.stop();
    cinemaRig.cancelFly();
    const wp = wardPose();
    const [wx, wz] = skylineArea >= 0 ? wardToWorld(skylineArea, x, z) : [x, z];
    focus.set(wx, y, wz);
    yaw = angle + wp.yaw;
    zoom = scale;
    project();
    if (!contextLost) film.draw(true);
  };
  stops.append(landscape);
  const postcard = document.createElement("button");
  postcard.textContent = "明信片";
  postcard.title = "导出当前画面为 PNG 明信片";
  postcard.onclick = () => {
    panel.stop();
    if (!contextLost) film.draw(true);
    const a = document.createElement("a");
    a.download =
      "portsim-" + clockLabel(panel.state.hour).replace(":", "") + ".png";
    a.href = canvas.toDataURL("image/png");
    a.click();
    postcard.textContent = "已保存";
    window.setTimeout(() => (postcard.textContent = "明信片"), 1400);
  };
  stops.append(postcard);
  const morningButton = document.createElement("button");
  morningButton.className = "tang-entry";
  morningButton.textContent = "阿棠早点";
  morningButton.title = "重温老周夜班取餐的清晨 · 15 秒";
  morningButton.onclick = () => playMorning(true);
  stops.append(morningButton);
  canvas.onwheel = (e) => {
    if(restoreWalk)return
    panel.stop();
    cinemaRig.cancelFly();
    e.preventDefault();
    zoom = T.MathUtils.clamp(zoom * Math.exp(-e.deltaY * 0.002), minZoom(), 4.8);
    light();
    project();
    if (!contextLost) film.draw(true);
  };
  let stateKey = "";
  function paint(s: State, sel: number, kind: number, t: number, rise: number) {
    if (morning) return;
    const frozenT = (window as unknown as { __PORTSIM_FREEZE_TIME__?: number }).__PORTSIM_FREEZE_TIME__;
    if (typeof frozenT === "number") t = frozenT;
    resize();
    const dt = lastTime < 0 ? 0 : Math.max(0, Math.min(0.1, t - lastTime));
    lastTime = t;
    const shot=track(s.city?.follow,dt)
    walkPhase=shot?.phase
    if (shot) {
      if (!restoreWalk) {
        restoreWalk = {
          hour: panel.state.hour,
          speed: panel.state.speed,
          zoom,
          yaw,
          focus: focus.clone(),
        };
        panel.stop();
        scene.add(portraitLight);
      }
      panel.state.speed = 0;
      panel.state.hour = shot.hour;
      const march = s.city?.follow?.mode === "strike";
      const wp = wardPose();
      const localFx = shot.pose.x - (march ? 0.51 : 0);
      const [fwx, fwz] = skylineArea >= 0 ? wardToWorld(skylineArea, localFx, shot.pose.z) : [localFx, shot.pose.z];
      focus.set(fwx, march ? 0.44 : 0.32, fwz);
      const lane =
        s.city?.follow?.who === 1 && s.city.follow.mode === "work"
          ? T.MathUtils.smoothstep(shot.pose.z, -2.38, -1.3) *
            (1 - T.MathUtils.smoothstep(shot.pose.z, 4.25, 5.6))
          : 0;
      const [pwx, pwz] =
        skylineArea >= 0
          ? wardToWorld(skylineArea, shot.pose.x + 0.32 - lane * 0.45, shot.pose.z + 0.58)
          : [shot.pose.x + 0.32 - lane * 0.45, shot.pose.z + 0.58];
      portraitLight.position.set(pwx, 1.01, pwz);
      portraitLight.intensity =
        (shot.hour < 6.5 || shot.hour >= 19 ? 1.55 : 0.38) * (1 - 0.55 * lane);
      zoom =
        Math.max(21.6, (16.8 * width) / height) /
        Math.max(march ? 2.7 : 1.84, (3.2 * width) / height);
      laneView = lane;
      yaw = 0.42 - 0.55 * lane + wp.yaw;
      project();
    } else if (restoreWalk) {
      laneView=0;
      scene.remove(portraitLight);
      panel.state.speed = restoreWalk.speed;
      panel.state.hour = restoreWalk.hour;
      zoom = restoreWalk.zoom;
      yaw = restoreWalk.yaw;
      focus.copy(restoreWalk.focus);
      restoreWalk = undefined;
      project();
    }
    panel.tick(dt);
    travel(dt);
    let flyChanged = false;
    const flyStep = cinemaRig.stepFly(dt, focus);
    if (flyStep.changed) {
      zoom = flyStep.zoom!;
      yaw = flyStep.yaw!;
      flyChanged = true;
    }
    const surge = s.sailSurge ?? 0;
    cinemaSnap = cinemaRig.sample(dt, restoreWalk || parent.closest(".photo") ? 0 : surge);
    film.cinemaPulse.value.set(cinemaSnap.pulseGold, cinemaSnap.pulseCrisis, cinemaSnap.pulseImpact);
    const beatActive = cinemaRig.isBeatActive() || surge > 0.01;
    if (flyChanged || beatActive) project();
    weather.breeze.value = t;
    weather.cool.value = read(s).lost ? 0.64 : 0;
    const rainTarget = panel.state.rain || s.city?.rain ? 1 : 0;
    const heatTarget = (s.day === 4 || s.city?.hot) && !rainTarget ? 1 : 0;
    const stormTarget = stormAtmosphereMix(rainTarget, Boolean(s.city?.closed));
    const blend = dt > 0 ? Math.min(1, dt * 3.5) : 1;
    rainMix += (rainTarget - rainMix) * blend;
    heatMix += (heatTarget - heatMix) * blend;
    stormMix += (stormTarget - stormMix) * blend;
    weather.rain.value = rainMix;
    weather.heat.value = heatMix;
    activeCampaignChapter = s.city?.campaignChapter ?? 0;
    light();
    const newKey = [
      digestCityView(s.city),
      ...s.sites,
      ...s.off,
      s.action,
      s.tech,
      s.lost,
      s.day,
      sel,
      kind,
      digestPinHints(s.pinHints),
      s.hintLinks?.length ?? 0,
      s.hoverLinks ? Object.keys(s.hoverLinks).length : 0,
      digestBubbles(s.bubbles),
      s.ghostTile ?? -1,
      s.ghostKind ?? -1,
      getShopAssetMode(),
      isLandmarksReady(),
      isCraftReady(),
    ].join(":");
    lastSel = sel;
    lastKind = kind;
    const changed = stateKey !== newKey;
    if (changed) {
      stateKey = newKey;
      const { stores, open: shopOpen } = breakfastStreet(s);
      weather.shopCount.value = stores;
      let geometryChanged = false;
      const nextArea = s.city?.area ?? -1;
      const areaChanged = nextArea !== skylineArea;
      const prevArea = skylineArea;
      if (areaChanged) {
        skylineArea = nextArea;
        film.terrain(skylineArea);
      }
      const pinLabelFor = (i: number, btn: HTMLButtonElement) => {
        const slot = s.city?.grid[i] ?? s.sites.indexOf(i),
          chosen = sel === i;
        if (s.city) {
          const mark = s.city.marks[i];
          const hint =
            s.city.layer === 0 && !mark && slot < 0 && !labels[i]
              ? s.pinHints?.[i]
              : undefined;
          if (hint) {
            btn.className =
              "pin hintBadge hint-" + hint.tone + (chosen ? " active" : "");
            btn.textContent = hint.badge;
            btn.setAttribute("aria-label", "地块 " + (i + 1) + " " + hint.badge);
          } else {
            btn.className =
              "pin" +
              (mark || labels[i] || slot >= 0 ? " named" : "") +
              (chosen ? " active" : "") +
              (mark ? " dataMark layer" + s.city.layer : "") +
              (!chosen && !mark && !(s.city.paused[i]) && !s.city.retrofits?.[s.city.area * 12 + i] && (labels[i] || slot >= 0) ? " pin-calm" : "");
            const rTag = s.city.retrofits?.[s.city.area * 12 + i] ? "★ " : "";
            btn.textContent =
              mark ||
              (s.city.paused[i] ? "Ⅱ " : "") +
                rTag +
                (slot >= 0 ? blocks[slot] : (labels[i] ?? "+"));
            btn.setAttribute("aria-label", "地块 " + (i + 1) + " " + btn.textContent);
          }
          btn.hidden = false;
          return;
        }
        const hint = !chosen && slot < 0 ? s.pinHints?.[i] : undefined;
        if (hint && !labels[i]) {
          btn.className = "pin hintBadge hint-" + hint.tone;
          btn.textContent = hint.badge;
        } else {
          btn.className =
            "pin" +
            (labels[i] || slot >= 0 ? " named" : "") +
            (chosen ? " active" : "") +
            (!chosen && (labels[i] || slot >= 0) ? " pin-calm" : "");
          btn.textContent =
            (labels[i] ? labels[i] + (hint ? " " + hint.badge : "") : undefined) ??
            (slot === 0 ? "算力站" : slot === 1 ? "集市" : chosen ? "✓" : "+");
        }
        btn.hidden =
          !labels[i] &&
          slot < 0 &&
          (s.action >= 0 || (s.sites[0] >= 0 && s.sites[1] >= 0));
        btn.setAttribute(
          "aria-label",
          labels[i]
            ? labels[i] + (hint ? " " + hint.badge : "")
            : "地块 " + (i + 1) + " " + btn.textContent,
        );
      };
      if (s.city) {
        const wp = WARD_POSES[skylineArea];
        weather.cityMap.value = 1;
        weather.bouncePose.value.set(wp.x, wp.z, Math.cos(wp.yaw), Math.sin(wp.yaw));
        skyline.visible = false;
        lots.forEach((l) => (l.root.visible = false));
        cityStage.visible = true;
        cityRig.ensureCityWards();
        activeStage.position.set(wp.x, 0, wp.z);
        activeStage.rotation.y = wp.yaw;
        ambientRig.positionForCity();
        cityRig.syncNeighborHalos(skylineArea);
        if (areaChanged) {
          if (!cityCamInit) {
            cityCamInit = true;
            cinemaRig.cancelFly();
            focus.set(wp.x, 0.48, wp.z);
            zoom = 1;
            yaw = wardDefaultYaw(skylineArea);
          } else if (prevArea >= 0) {
            const targetZoom = zoom < 0.72 ? 1 : zoom;
            flyTo(wp.x, 0.48, wp.z, targetZoom, wardDefaultYaw(skylineArea), 0.28);
          }
          geometryChanged = true;
        }
        const fg = s.city.fullGrid;
        const fp = s.city.fullPaused;
        const fGrowth = s.city.fullGrowth;
        const fPortAuto = s.city.fullPortAuto;
        const fPowUpg = s.city.fullPowerUpg;
        if (cityRig.cityWards[0]?.cells[0]?.key === "") wardCuller.invalidateDigests();
        const assetFlags = `${getShopAssetMode()}:${isLandmarksReady()}:${isCraftReady()}`;
        const buildOrder = [0, 1, 2, 3]
          .filter((w) => w !== skylineArea)
          .concat([skylineArea]);
        for (const w of buildOrder) {
          const isFocus = w === skylineArea;
          const wg = fg ? fg.slice(w * 12, w * 12 + 12) : s.city.grid;
          const wp = fp ? fp.slice(w * 12, w * 12 + 12) : s.city.paused;
          if (isFocus) {
            for (let i = 0; i < 12; i++) pinLabelFor(i, lots[i].btn);
          }
          const wDigest = computeWardStateDigest(
            w,
            isFocus,
            sel,
            stores,
            isFocus ? s.city.growth : fGrowth?.[w] ?? 0,
            isFocus ? Boolean(s.sites[2] >= 0) : Boolean(fPortAuto?.[w]),
            isFocus ? Boolean(s.sites[3] >= 0) : Boolean(fPowUpg?.[w]),
            assetFlags,
            wg,
            wp,
            s.city.retrofits,
            isFocus ? `${read(s).lost}:${s.pinHints ? digestPinHints(s.pinHints) : ""}` : "",
          );
          if (!wardCuller.shouldSyncWard(w, wDigest)) continue;
          const wState: State = isFocus
            ? s
            : {
                ...s,
                sites: [
                  -1,
                  -1,
                  fPortAuto?.[w] ? port : -1,
                  fPowUpg?.[w] ? power : -1,
                ],
                city: {
                  ...s.city,
                  area: w,
                  grid: wg,
                  paused: wp,
                  growth: fGrowth?.[w] ?? 0,
                  stores,
                  active: fPortAuto?.[w] ?? false,
                  walkers: undefined,
                },
              };
          for (let i = 0; i < 12; i++) {
            const cell = cityRig.cityWards[w].cells[i];
            const slot = wg[i];
            const chosen = isFocus && sel === i;
            const k = labels[i] ? 4 : slot === 7 ? -1 : slot;
            const linked = isFocus && near(sel, i);
            const retId = s.city.retrofits?.[w * 12 + i];
            const key = [
              k,
              chosen,
              linked,
              wp[i],
              w,
              isFocus ? 1 : 0,
              i === shops || i === home ? stores : 0,
              i === home ? (isFocus ? s.city.growth : fGrowth?.[w] ?? 0) : 0,
              slot,
              retId ?? "",
              i === shops || i === home || i === 11
                ? assetFlags
                : i === power
                  ? `${wState.sites[3] >= 0}:${assetFlags}`
                  : i === port
                    ? `${read(wState).lost}:${wState.sites[2]}:${assetFlags}`
                    : k === 0 || k >= 4
                      ? assetFlags
                      : "",
            ].join(":");
            if (cell.key === key) continue;
            if (isFocus) geometryChanged = true;
            cell.key = key;
            if (isFocus && i === shops) clearActiveAhTangShop();
            if (w === 3 && i === power) clearLotLandmarks("power");
            if (w === 2 && i === 11) clearLotLandmarks("pavilion");
            clearLotLandmarks("compute", w * 12 + i);
            cell.root.traverse((o) => {
              if (o instanceof T.InstancedMesh && !o.userData.sharedAsset)
                o.dispose();
            });
            cell.root.clear();
            cell.root.add(district(i, wState, k, chosen, linked, isFocus));
            if (retId && k >= 0) {
              const acc = cityRig.createRetrofitAccent(retId);
              if (acc) cell.root.add(acc);
            }
            ambientRig.addLotWater(cell.root, w, i, k, slot);
          }
        }
        if (geometryChanged) {
          const wp = WARD_POSES[skylineArea];
          bake(
            [
              cityRig.cityWards[skylineArea].skyline,
              ...cityRig.cityWards[skylineArea].cells.map((c) => c.root),
            ],
            wp.x,
            wp.z,
            wp.yaw,
          );
        }
        project();
      } else {
        weather.cityMap.value = 0;
        weather.bouncePose.value.set(0, 0, 1, 0);
        cityStage.visible = false;
        skyline.visible = true;
        lots.forEach((l) => (l.root.visible = true));
        activeStage.position.set(0, 0, 0);
        activeStage.rotation.y = 0;
        if (areaChanged) {
          scene.remove(skyline);
          skyline.traverse((o) => {
            if (o instanceof T.InstancedMesh) o.dispose();
          });
          if (prevArea > 0) cityRig.markSkyDirty();
          ambientRig.positionForPrologue();
          skyline = city(-1);
          scene.add(skyline);
          geometryChanged = true;
        }
        lots.forEach((lot, i) => {
          const { btn, root } = lot;
          const slot = s.sites.indexOf(i),
            chosen = sel === i;
          const k = labels[i] ? 4 : chosen ? kind : slot;
          const linked = near(sel, i) && (i === home || i === port);
          const key = [
            k,
            chosen,
            linked,
            s.off[k],
            undefined,
            i === shops || i === home ? stores : 0,
            0,
            slot,
            i === shops || i === home || i === 11
              ? `${getShopAssetMode()}:${isLandmarksReady()}:${isCraftReady()}`
              : i === power
                ? `${s.sites[3] >= 0}:${getShopAssetMode()}:${isLandmarksReady()}:${isCraftReady()}`
                : i === port
                  ? `${read(s).lost}:${s.sites[2]}:${getShopAssetMode()}:${isCraftReady()}`
                  : k === 0 || k >= 4
                    ? `${getShopAssetMode()}:${isLandmarksReady()}:${isCraftReady()}`
                    : "",
          ].join(":");
          if (lot.key === key) {
            pinLabelFor(i, btn);
            return;
          }
          geometryChanged = true;
          lot.key = key;
          if (i === shops) clearActiveAhTangShop();
          if (i === home) {
            clearActiveBoardwalkStalls();
            clearLotLandmarks("home");
          }
          if (i === power) clearLotLandmarks("power");
          if (i === 11) clearLotLandmarks("pavilion");
          clearLotLandmarks("compute", i);
          root.traverse((o) => {
            if (o instanceof T.InstancedMesh && !o.userData.sharedAsset)
              o.dispose();
          });
          root.clear();
          root.add(district(i, s, k, chosen, linked));
          ambientRig.addLotWater(root, -1, i, k, slot);
          pinLabelFor(i, btn);
        });
        if (geometryChanged) bake([skyline, ...lots.map((l) => l.root)], 0, 0);
        syncWardPills();
        project();
      }
      lastState = s;
      bubbleRig.setState(s.bubbles ?? [], s);
      bubbleRig.layout(width, height, camera, lots, toolbar, lastState);
      rebuildLinks(sel, kind, s);
      const hdStreet = isAhTangShopReady();
      for (let j = 0; j < 4; j++) {
        const sx = -2 + ((j % 2) - 0.5) * 1.45,
          sz = -4 + (Math.floor(j / 2) - 0.5) * 1.52;
        const open = shopOpen[j];
        const scale = open ? (hdStreet ? 0.34 : 0.48) + Math.max(0, stores - 4) * 0.055 : 0;
        for (const [dxIdx, dx] of [-0.48, 0.48].entries()) {
          const idx = ambientRig.cafeStart + j * 2 + dxIdx;
          if (hdStreet && j === 0) {
            ambientRig.haloTmp.position.set(sx - 0.80, 0.54, sz + (dxIdx === 0 ? -0.411 : 0.411));
          } else if (hdStreet && j === 1) {
            ambientRig.haloTmp.position.set(sx + 0.80, 0.54, sz + (dxIdx === 0 ? -0.411 : 0.411));
          } else {
            ambientRig.haloTmp.position.set(sx + dx, 0.54, sz + 0.87);
          }
          ambientRig.haloTmp.scale.setScalar(scale);
          ambientRig.haloTmp.updateMatrix();
          ambientRig.halos.setMatrixAt(idx, ambientRig.haloTmp.matrix);
        }
      }
      ambientRig.halos.instanceMatrix.needsUpdate = true;
    }
    linkGroup.visible = !parent.closest(".photo");
    for (const item of linkItems) {
      const u = (t * 0.65 + item.phase) % 1;
      item.curve.getPoint(u, item.dot.position);
      item.dot.scale.setScalar(0.85 + 0.35 * Math.sin(u * Math.PI));
    }
    const sRise =
      rise >= 1 ? 1 : 1 - Math.exp(-5.4 * rise) * Math.cos(9.2 * rise) * (1 - rise);
    const erectedNow = s.erectedTile ?? -1;
    if (rise < 0.85 && erectedNow >= 0 && erectedNow !== lastLandingTile) {
      lastLandingTile = erectedNow;
      ghostRig.triggerLanding(skylineArea, erectedNow, t);
      cinemaRig.triggerBeat("build");
    } else if (rise >= 1 && erectedNow < 0) {
      lastLandingTile = -1;
    }
    const effGhostTile =
      (s.ghostTile ?? -1) >= 0
        ? s.ghostTile!
        : hoverTile >= 0 && (s.ghostKind ?? -1) >= 0 && s.pinHints?.[hoverTile]
          ? hoverTile
          : -1;
    const ghostOn =
      !parent.closest(".photo") &&
      !restoreWalk &&
      effGhostTile >= 0 &&
      (s.ghostKind ?? -1) >= 0;
    ghostRig.syncGhost(
      skylineArea,
      ghostOn ? effGhostTile : -1,
      ghostOn ? (s.ghostKind ?? -1) : -1,
      t,
    );
    ghostRig.update(t);
    if (surge > 0.01 && !restoreWalk && !parent.closest(".photo")) {
      const sp = 1 - surge;
      const su = sp * sp * (3 - 2 * sp);
      light((panel.state.hour + su * 24) % 24);
      sweepActive = true;
    } else if (sweepActive) {
      sweepActive = false;
      light();
    }
    for (let i = 0; i < lots.length; i++) {
      const sy =
        rise < 1 &&
        (s.erectedTile === i || (!s.city && s.action >= 0 && s.sites[s.action] === i))
          ? 0.15 + 0.85 * sRise
          : 1;
      if (s.city && cityRig.cityWards[skylineArea]) {
        cityRig.cityWards[skylineArea].cells[i].root.scale.y = sy;
      } else {
        lots[i].root.scale.y = sy;
      }
    }
    const useHdCraft = getShopAssetMode() === "hd" && isCraftReady();
    const powerUpg = s.city ? Boolean(s.city.fullPowerUpg?.[skylineArea]) : s.sites[3] >= 0;
    ambientRig.animate(t, useHdCraft, !s.city || skylineArea === 3, powerUpg, skylineArea);
    ambientRig.getBeaconVector(film.beaconOrigin.value);
    ambientRig.getBoatPositions(film.boatPos.value);
    film.time.value = t;
    const sm = shipMotion(t);
    if (s.city) {
      const wp = WARD_POSES[skylineArea];
      const [swx, swz] = wardToWorld(skylineArea, sm.x, sm.z);
      film.shipYaw.value = wp.yaw;
      film.shipPose.value.set(swx, sm.y, swz, Math.min(1, sm.speed));
    } else {
      film.shipYaw.value = 0;
      film.shipPose.value.set(sm.x, sm.y, sm.z, Math.min(1, sm.speed));
    }
    film.animateCoast(t, s.city?.closed);
    lastState = s;
    updateLife(s, t);
    if (s.city) {
      const u = (t * 0.045) % 1;
      const tp = cityRig.cityRailCurve.getPoint(u);
      const tt = cityRig.cityRailCurve.getTangent(u);
      ambientRig.train.position.set(tp.x - tt.x * 2.75, 0.86, tp.z - tt.z * 2.75);
      ambientRig.train.rotation.y = Math.atan2(-tt.z, tt.x);
      cityRig.updateActiveCity(s, t, skylineArea, Boolean(parent.closest(".photo")), getAudioContext());
    } else {
      cityRig.hideOverlays();
      ambientRig.train.position.set(((t * 2.2 + 12) % 52) - 26, 0.86, -6.92);
      ambientRig.train.rotation.y = 0;
    }
    const activeSpotId = parent.closest("main")?.dataset.fieldSpot ?? "";
    propsRig.update(s, t, activeSpotId);
    stageRig.updateProps(
      t,
      s.city?.fieldRemedies,
      Boolean(s.city?.fieldSpots?.some((x) => x.kind === "evidence")),
      Boolean(s.city?.hasDriftOrMultiContract),
      s.city?.act4Visual,
      skylineArea,
      Boolean(s.city),
    );
    (window as Window & { __PORTSIM_ACT4_3D__?: object }).__PORTSIM_ACT4_3D__ = {
      active: Boolean(s.city?.act4Visual?.active),
      regime: s.city?.act4Visual?.regime ?? -1,
      custodyWards: s.city?.act4Visual?.custodyWards ?? [],
      gateVisible: Boolean(s.city && s.city.act4Visual?.active && skylineArea === 0),
    };
    const nextLook = s.city?.lookCity ?? -1;
    let skylineChanged = false;
    if (nextLook !== activeLookCity) {
      activeLookCity = nextLook;
      if (activeLookCity >= 0 && activeLookCity <= 2) {
        const dc = ensureDistantCities();
        const pose = DISTANT_CITY_POSES[activeLookCity];
        panel.stop();
        focus.set(pose.focus[0], pose.focus[1], pose.focus[2]);
        yaw = pose.yaw;
        zoom = pose.zoom;
        dc.group.visible = true;
      } else {
        if (distantCities) distantCities.group.visible = false;
        cinemaRig.cancelFly();
        focus.set(wardPose().x, 0.48, wardPose().z);
        yaw = wardDefaultYaw();
        zoom = 1;
      }
      light();
      project();
      skylineChanged = true;
    }
    if (activeLookCity >= 0) {
      ensureDistantCities().update(
        t,
        film.night.value,
        (s.city?.treaty?.tiers ?? [0, 0, 0]) as [number, number, number],
      );
    }
    (window as Window & { __PORTSIM_SKYLINE_3D__?: object }).__PORTSIM_SKYLINE_3D__ = {
      lookCity: activeLookCity,
      visible: distantCities ? distantCities.group.visible : false,
      coolingTowers: distantCities ? distantCities.stats.coolingTowers : 12,
      mobiusSegments: distantCities ? distantCities.stats.mobiusSegments : 28,
      waterfallStreams: distantCities ? distantCities.stats.waterfallStreams : 2,
      focus: [focus.x, focus.y, focus.z],
    };
    const disableCullNow = Boolean((window as unknown as Record<string, unknown>).__PORTSIM_DISABLE_CULL__);
    const cullChanged = disableCullNow !== lastDisableCull;
    if (cullChanged) {
      lastDisableCull = disableCullNow;
      wardCuller.syncCulling(camera, cityRig.cityWards, skylineArea, zoom < 0.52 || activeLookCity >= 0 || !cityStage.visible || disableCullNow);
    }
    if (!contextLost) {
      film.draw(changed || skylineChanged || flyChanged || beatActive || rise < 1 || cullChanged || (!!shot && !dt));
    }
    (window as Window & { __PORTSIM_CULL_STATS__?: object }).__PORTSIM_CULL_STATS__ = {
      ...wardCuller.stats,
      ...film.renderStats,
    };
    const nowWall = performance.now();
    if (!panel.state.locked && !reducedMotion.matches && nowWall >= guardCooldownUntil) {
      if (forceSlowGuard) {
        slowFrames++;
        slowSumMs += 48;
      } else if (t > 1.2 && lastWallMs > 0) {
        const dWall = nowWall - lastWallMs;
        if (dWall > 0 && dWall < 250) {
          slowFrames++;
          slowSumMs += dWall;
        }
      }
      if (slowFrames >= 18) {
        if (slowSumMs / slowFrames > 41.5 && panel.state.level > 0) {
          panel.autoDowngrade("low-fps");
          resize();
        }
        slowFrames = 0;
        slowSumMs = 0;
        guardCooldownUntil = nowWall + 2500;
      }
    }
    lastWallMs = nowWall;
  }
  let prior: {hour:number; speed:number; zoom:number; yaw:number; focus:T.Vector3} | undefined;
  function recall(day:State|null){
    if(day){
      prior ??= {hour:panel.state.hour,speed:panel.state.speed,zoom,yaw,focus:focus.clone()};
      panel.state.speed=0;
      cinemaRig.cancelFly();
      panel.state.hour=[7.5,18.33,19,13,7.5,7.5][day.day-1];
      if(day.day===2){
        focus.set(1.64,.91,5.9); yaw=.83; zoom=2.84;
      }else if(day.day===3||day.day===4){
        focus.set(0,.48,0);yaw=Math.PI/4;zoom=1;
      }else if(day.day >= 5){
        // Same morning, lens and counter in both timelines. Even in portrait the
        // 4.5-unit minimum span includes the queue and both front shutters.
        focus.set(-2.32,.58,-3.04); yaw=.30; zoom=4.8;
      }else{
        focus.set(-1.77,.74,-3.02);yaw=.56;zoom=3.52;
      }
    }else if(prior){
      panel.state.hour=prior.hour;panel.state.speed=prior.speed;
      zoom=prior.zoom;yaw=prior.yaw;focus.copy(prior.focus);
      prior=undefined;
    }
    project();
  }
  function zoomBy(factor: number) {
    if (disposed || restoreWalk) return;
    panel.stop();
    cinemaRig.cancelFly();
    zoom = T.MathUtils.clamp(zoom * factor, minZoom(), 4.8);
    light();
    project();
    if (!contextLost) film.draw(true);
  }
  function rotateQuarter() {
    if (disposed || restoreWalk) return;
    panel.stop();
    cinemaRig.cancelFly();
    yaw += Math.PI / 2;
    project();
    if (!contextLost) film.draw(true);
  }
  function resetCamera() {
    if (disposed || restoreWalk) return;
    panel.stop();
    cinemaRig.cancelFly();
    zoom = 1;
    yaw = wardDefaultYaw();
    focus.set(wardPose().x, 0.48, wardPose().z);
    const mainEl = parent.closest("main");
    if (mainEl?.classList.contains("photo")) {
      mainEl.classList.remove("photo");
      if (photoButton) photoButton.textContent = "观景";
    }
    light();
    project();
    if (!contextLost) film.draw(true);
  }
  function toggleBirdseye() {
    if (disposed || restoreWalk || skylineArea < 0) return;
    panel.stop();
    if (zoom < 0.62) {
      flyTo(wardPose().x, 0.48, wardPose().z, 1, wardDefaultYaw(), 0.28);
    } else {
      const spanRatio = Math.max(21.6, (16.8 * width) / Math.max(1, height));
      const fitZoom = T.MathUtils.clamp(spanRatio / 76, 0.25, 0.38);
      flyTo(1.0, 0.48, -1.0, fitZoom, Math.PI / 4, 0.28);
    }
    light();
    project();
    if (!contextLost) film.draw(true);
  }
  function focusArea(targetArea: number) {
    if (disposed || restoreWalk || skylineArea < 0) return;
    if (targetArea < 0 || targetArea > 3) return;
    panel.stop();
    const wp = WARD_POSES[targetArea];
    flyTo(wp.x, 0.48, wp.z, 1, wardDefaultYaw(targetArea), 0.28);
    light();
    project();
    if (!contextLost) film.draw(true);
  }
  function focusLocal(lx: number, lz: number, targetZoom = 1.65) {
    if (disposed || restoreWalk || skylineArea < 0) return;
    panel.stop();
    const [wx, wz] = wardToWorld(skylineArea, lx, lz);
    flyTo(wx, 0.48, wz, targetZoom, yaw, 0.28);
    light();
    project();
    if (!contextLost) film.draw(true);
  }
  function getAudioContext(): SceneAudioContext {
    const s = lastState;
    const street = s && breakfastStreet(s);
    const isBirdseye = skylineArea >= 0 && zoom < 0.62;
    let zone: SceneAudioContext["zone"] = isBirdseye ? "overview" : "ward";
    if (!isBirdseye && zoom >= 1.65) {
      const [lx, lz] = skylineArea >= 0 ? worldToWard(skylineArea, focus.x, focus.z) : [focus.x, focus.z];
      const dShop = Math.hypot(lx + 2, lz + 4);
      const dPort = Math.hypot(lx - 1.8, lz - 5.6);
      if (dShop <= 3.6 && dShop <= dPort) zone = "shops";
      else if (dPort <= 4.2) zone = "port";
    }
    return {
      zoom,
      zone,
      stores: street?.stores ?? 4,
      automatedDock: street?.dockRunning ?? false,
      crowd: street?.crowd,
      aiLevel: s?.city?.aiLevel ?? 0,
      strike: Boolean(s?.city?.workerStrike),
      storm: Boolean(s?.city?.closed),
      act4Regime: s?.city?.act4Visual?.active
        ? (s.city.act4Visual.regime as 0 | 1 | 2 | 3)
        : undefined,
    };
  }
  function togglePhoto() {
    if (disposed || restoreWalk) return;
    photoButton?.click();
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    morning?.close();
    canvas.removeEventListener("webglcontextlost", onContextLost);
    canvas.removeEventListener("webglcontextrestored", onContextRestored);
    panel.stop();
    toolbar.remove();
    stops.remove();
    guardBanner.remove();
    bubbleRig.dispose();
    propsRig.dispose();
    cityRig.dispose();
    ambientRig.dispose();
    wardPillLayer.remove();
    ghostRig.dispose();
    stageRig.dispose();
    lots.forEach((l) => l.btn.remove());
    parent
      .querySelectorAll(".lighting,.suntime,.cinema,.walk-ui")
      .forEach((el) => el.remove());
    try {
      renderer.dispose();
    } catch {}
  }
  return {
    recall,
    capture: () => {
      if (!contextLost && !disposed) film.draw(true);
    },
    paint: (s: State, sel: number, kind: number, t: number, rise: number) => {
      if (!disposed) paint(s, sel, kind, t, rise);
    },
    isRaining: () => panel.state.rain || !!lastState?.city?.rain,
    audioContext: getAudioContext,
    interval: () => quality[panel.state.level].ms,
    pick: (x: number, y: number) =>
      dragged || performance.now() < suppressClickUntil || parent.closest(".photo")
        ? -1
        : pick(x, y),
    zoomBy,
    rotateQuarter,
    resetCamera,
    toggleBirdseye,
    focusArea,
    focusLocal,
    togglePhoto,
    playMorning,
    triggerCinema: (kind: CinemaBeatKind) => {
      if (!disposed) cinemaRig.triggerBeat(kind);
    },
    cameraState: () => ({
      zoom,
      yaw,
      focus: [focus.x, focus.y, focus.z] as [number, number, number],
      contextLost,
    }),
    dispose,
  };
}
