import * as T from "three";
import { tangModel } from "./tang-model";
import { createTangActors } from "./tang-actors";
import { tangStreet } from "./tang-street";
import { tangLens } from "./tang-lens";
import type { TangFilmVariant } from "./tang-variants.ts";
import type { MorningFilmAudio } from "./audio.ts";

const ARIA_LABELS: Record<TangFilmVariant, string> = {
  nightshift: "阿棠早点 · 那年早班",
  shuttered: "阿棠早点 · 撤班落闸",
  market: "阿棠早点 · 第三扇门",
  xiaoman: "阿棠早点 · 小满归港",
};

// A 15-second memory of the night shift, independent of the governor's save.
// The same WebGL context and counter models are used for the overhead game.
export function openTangFilm(
  renderer: T.WebGLRenderer,
  environment: T.Texture | null,
  finish: () => void,
  filmAudio?: MorningFilmAudio,
  variant: TangFilmVariant = "nightshift",
) {
  const canvas = renderer.domElement,
    parent = canvas.parentElement!,
    next = canvas.nextSibling;
  const box = document.createElement("dialog");
  box.className = "tang-screen";
  box.dataset.variant = variant;
  box.setAttribute("aria-label", ARIA_LABELS[variant]);
  box.innerHTML = `<div class="tang-bar">
    <button type="button" data-play>暂停</button>
    <input type="range" aria-label="画面时间" min="0" max="15" step="any" value="0">
    <output>00 / 15</output><button type="button" data-exit>返回</button></div>`;
  const range = box.querySelector("input")!,
    play = box.querySelector<HTMLButtonElement>("[data-play]")!,
    exit = box.querySelector<HTMLButtonElement>("[data-exit]")!;
  const clock = box.querySelector("output")!;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(35, 16 / 9, 0.045, 100);
  scene.background = new T.Color(
    variant === "shuttered" ? 0x9fc3da : variant === "xiaoman" ? 0xb6dff5 : 0xafdcf3,
  );
  scene.fog = new T.FogExp2(
    variant === "shuttered" ? 0xd2dce4 : variant === "xiaoman" ? 0xffdfbe : 0xffe4c4,
    0.017,
  );
  scene.environment = environment;
  scene.environmentIntensity = variant === "shuttered" ? 0.24 : 0.28;
  const model = tangModel(false, variant),
    actors = createTangActors(variant);
  scene.add(model, actors.root);
  const sunlight = new T.DirectionalLight(
    variant === "shuttered" ? 0xdde8f2 : 0xffdfa8,
    variant === "shuttered" ? 3.9 : variant === "xiaoman" ? 5.85 : 5.6,
  );
  sunlight.position.set(7.7, 5.7, 9.0);
  sunlight.target.position.set(0, 1.2, 2.7);
  sunlight.castShadow = true;
  Object.assign(sunlight.shadow.camera, {
    left: -5.25,
    right: 5.25,
    top: 5.25,
    bottom: -5.25,
    near: 0.5,
    far: 23,
  });
  sunlight.shadow.camera.updateProjectionMatrix();
  sunlight.shadow.mapSize.setScalar(Math.min(2048, renderer.capabilities.maxTextureSize));
  sunlight.shadow.normalBias = 0.004;
  sunlight.shadow.bias = -0.000085;
  sunlight.shadow.radius = 2.2;
  const rim = new T.DirectionalLight(0xffedc8, 0.55);
  rim.position.set(-5, 3, -3);
  scene.add(sunlight, sunlight.target, new T.HemisphereLight(0xb8d9ff, 0xe4b283, 0.68), rim);
  const light = (x: number, y: number, z: number, power: number, distance: number) => {
    const l = new T.PointLight(0xffc078, power, distance, 2);
    l.position.set(x, y, z);
    scene.add(l);
  };
  light(0, 2.51, 1.12, 2.75, 5.4);
  light(1.84, 2.33, 2.08, 1.65, 2.32);
  light(-1.22, 2.61, 3.1, 0.93, 2.8);
  light(1.22, 2.61, 3.1, 1.25, 3);
  const updateStreet = tangStreet(scene);
  const lens = tangLens(renderer);
  const oldExposure = renderer.toneMappingExposure;
  const oldPixelRatio = renderer.getPixelRatio();
  const oldSize = renderer.getSize(new T.Vector2());
  document.body.append(box);
  box.prepend(canvas);
  box.showModal();
  play.blur();
  let pending = 0,
    idle = 0,
    closed = false,
    running = false,
    now = 0,
    start = 0,
    w = 0,
    h = 0;
  const target = new T.Vector3();
  const mix = T.MathUtils.lerp;
  function renderAt(t: number) {
    const width = box.clientWidth,
      height = box.clientHeight;
    if (w !== width || h !== height) {
      w = width;
      h = height;
      const ratio = Math.min(2, Math.max(1, devicePixelRatio), Math.sqrt(2073600 / (w * h)));
      renderer.setPixelRatio(ratio);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
    }
    actors.update(t);
    updateStreet(t);
    let aperture = 1,
      fov = 34,
      focalOffset = 0;
    if (t < 3.5) {
      const a = t / 3.5;
      camera.position.set(mix(-5.55, -3.45, a), mix(5.68, 3.17, a), mix(14.16, 10.3, a));
      target.set(-0.05, mix(2.72, 2.34, a), 2.39);
      fov = 35;
      aperture = 0.47;
    } else if (t < 6.4) {
      const a = (t - 3.5) / 2.9;
      camera.position.set(mix(-2.15, -1.6, a), 2.05 - 0.12 * a, 4.49 - 0.12 * a);
      target.set(-1.4 + 0.06 * a, 1.36, 3.01);
      fov = 29;
      aperture = 1.08;
      focalOffset = -0.212;
    } else if (t < 11.7) {
      const a = (t - 6.4) / 5.3;
      camera.position.set(mix(-3.14, -2.61, a), mix(1.87, 1.73, a), mix(4.93, 4.55, a));
      target.set(-0.05, 1.45, 3.01);
      fov = 27.5;
      aperture = 1.02;
    } else {
      const a = (t - 11.7) / 3.3;
      camera.position.set(-3.04 - 0.29 * a, 1.91 + 0.25 * a, 5.35 + 1.38 * a);
      target.set(-0.07, 1.5 + 0.32 * a, 3.04);
      fov = 32.8;
      aperture = 0.86;
    }
    // Preserve both faces at the counter. Tighter portrait shots keep the
    // menu and buns readable without exposing large areas of empty asphalt.
    const portraitWidth = t < 3.5 ? 1.0 : t < 6.4 ? 1.1 : t < 11.7 ? 1.29 : 1.16;
    camera.fov =
      (2 *
        Math.atan(Math.tan(T.MathUtils.degToRad(fov / 2)) * Math.max(1, portraitWidth / camera.aspect)) *
        180) /
      Math.PI;
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    renderer.shadowMap.needsUpdate = true;
    renderer.toneMappingExposure = variant === "shuttered" ? 0.96 : 1.02;
    lens.draw(scene, camera, camera.position.distanceTo(target) + focalOffset, aperture);
    range.value = String(t);
    clock.textContent = String(Math.floor(t)).padStart(2, "0") + " / 15";
  }
  function reveal() {
    delete box.dataset.quiet;
    clearTimeout(idle);
    if (running) idle = window.setTimeout(() => (box.dataset.quiet = ""), 1450);
  }
  function pause() {
    running = false;
    cancelAnimationFrame(pending);
    play.textContent = now >= 15 ? "重播" : "播放";
    reveal();
  }
  function tick(ms: number) {
    if (!running || closed) return;
    const nextT = Math.max(0, Math.min(15, (ms - start) * 0.001));
    filmAudio?.step(now, nextT, true);
    now = nextT;
    renderAt(now);
    if (now >= 15) pause();
    else pending = requestAnimationFrame(tick);
  }
  function resume() {
    if (now >= 15) now = 0;
    if (play.matches(":focus:not(:focus-visible)")) play.blur();
    running = true;
    play.textContent = "暂停";
    start = performance.now() - now * 1000;
    pending = requestAnimationFrame(tick);
    reveal();
  }
  function close() {
    if (closed) return;
    closed = true;
    pause();
    window.removeEventListener("resize", onResize);
    document.removeEventListener("visibilitychange", blur);
    parent.insertBefore(canvas, next?.parentElement === parent ? next : null);
    box.close();
    box.remove();
    renderer.setRenderTarget(null);
    renderer.setPixelRatio(oldPixelRatio);
    renderer.setSize(oldSize.x, oldSize.y, false);
    renderer.toneMappingExposure = oldExposure;
    lens.dispose();
    sunlight.shadow.dispose();
    const materials = new Set<T.Material>();
    scene.traverse((o) => {
      if (o instanceof T.InstancedMesh) o.dispose();
      if (o instanceof T.Mesh || o instanceof T.Sprite || o instanceof T.Points) {
        o.geometry.dispose();
        for (const mat of Array.isArray(o.material) ? o.material : [o.material]) materials.add(mat);
      }
    });
    for (const m of materials) {
      for (const v of Object.values(m)) if (v instanceof T.Texture && v !== environment) v.dispose();
      m.dispose();
    }
    filmAudio?.end();
    finish();
  }
  function blur() {
    if (document.hidden) pause();
  }
  function onResize() {
    if (!closed) renderAt(now);
  }
  window.addEventListener("resize", onResize);
  document.addEventListener("visibilitychange", blur);
  box.onpointermove = reveal;
  box.onpointerdown = reveal;
  box.oncancel = (e) => {
    e.preventDefault();
    close();
  };
  box.onclick = (e) => {
    if (e.target === box) reveal();
    e.stopPropagation();
  };
  box.onkeydown = (e) => {
    e.stopPropagation();
    if (e.code === "Space" && e.target !== play && e.target !== exit) {
      e.preventDefault();
      if (running) pause();
      else {
        filmAudio?.gesture();
        resume();
      }
    }
  };
  play.onclick = () => {
    if (running) pause();
    else {
      filmAudio?.gesture();
      resume();
    }
  };
  exit.onclick = close;
  range.oninput = () => {
    now = +range.value;
    pause();
    renderAt(now);
  };
  renderAt(0);
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) pause();
  else resume();
  return { close };
}
