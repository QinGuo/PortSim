import { names, read, type State } from "./game.ts";
import { blocks, economy, type City } from "./society.ts";

export interface BuildToastPayload {
  title: string;
  chips: string[];
  tone: "good" | "warm" | "warn";
}

const fmtDelta = (n: number, unit: string) =>
  `${n > 0 ? "+" : "−"}${Math.abs(n)} ${unit}`;

export function formatPrologueBuildToast(
  before: State,
  after: State,
  kind: number,
): BuildToastPayload {
  const r0 = read(before);
  const r1 = read(after);
  const chips: string[] = [];
  if (r1.cargo !== r0.cargo) chips.push(fmtDelta(r1.cargo - r0.cargo, "箱/周"));
  if (r1.stores !== r0.stores) chips.push(fmtDelta(r1.stores - r0.stores, "店"));
  if (r1.cpu !== r0.cpu) chips.push(fmtDelta(r1.cpu - r0.cpu, "算力"));
  if (r1.watts !== r0.watts) chips.push(fmtDelta(r1.watts - r0.watts, "电"));
  const tone: BuildToastPayload["tone"] =
    r1.stores < r0.stores ? "warn" : r1.stores > r0.stores ? "warm" : "good";
  return {
    title: names[kind] ?? "新建",
    chips,
    tone,
  };
}

export function formatStandardBuildToast(
  before: City,
  after: City,
  blockKind: number,
): BuildToastPayload {
  const r0 = economy(before);
  const r1 = economy(after);
  const candidates: string[] = [];
  if (r1.cargo !== r0.cargo)
    candidates.push(fmtDelta(r1.cargo - r0.cargo, "箱/周"));
  if (r1.stores !== r0.stores)
    candidates.push(fmtDelta(r1.stores - r0.stores, "店"));
  if (r1.capacity !== r0.capacity)
    candidates.push(fmtDelta(r1.capacity - r0.capacity, "算力"));
  if (r1.watts !== r0.watts)
    candidates.push(fmtDelta(r1.watts - r0.watts, "电"));
  if (r1.science !== r0.science)
    candidates.push(fmtDelta(r1.science - r0.science, "科研"));
  if (r1.income !== r0.income)
    candidates.push(fmtDelta(r1.income - r0.income, "收入"));
  if (r1.care !== r0.care)
    candidates.push(fmtDelta(r1.care - r0.care, "医疗"));
  if (r1.mood !== r0.mood)
    candidates.push(fmtDelta(r1.mood - r0.mood, "民意%"));
  if (blockKind === 2 && r1.cargo === r0.cargo) {
    candidates.unshift("需8工业算力运转");
  }
  const tone: BuildToastPayload["tone"] =
    r1.stores < r0.stores || r1.watts < 0 || r1.remaining < 0
      ? "warn"
      : r1.stores > r0.stores || blockKind === 1 || blockKind === 7 || blockKind === 9
        ? "warm"
        : "good";
  return {
    title: blocks[blockKind] ?? "新建",
    chips: candidates.slice(0, 3),
    tone,
  };
}

export function spawnBuildToast(
  tileIndex: number,
  payload: BuildToastPayload,
): void {
  if (typeof document === "undefined") return;
  const section = document.querySelector<HTMLElement>("section");
  if (!section) return;
  let layer = section.querySelector<HTMLElement>(".fx-layer");
  if (!layer) {
    layer = document.createElement("div");
    layer.className = "fx-layer";
    layer.setAttribute("aria-hidden", "true");
    section.appendChild(layer);
  }
  const sRect = section.getBoundingClientRect();
  const sw = sRect.width || 320;
  const sh = sRect.height || 240;
  const pin = section.querySelector<HTMLElement>(`[data-tile="${tileIndex}"]`);
  let cx = sw * 0.5;
  let cy = sh * 0.5;
  if (pin) {
    const pRect = pin.getBoundingClientRect();
    if (pRect.width > 0 || pRect.height > 0) {
      cx = pRect.left - sRect.left + pRect.width / 2;
      cy = pRect.top - sRect.top + pRect.height / 2;
    }
  }
  const tx = Math.max(76, Math.min(sw - 76, cx));
  const ty = Math.max(38, Math.min(sh - 28, cy));

  const ripple = document.createElement("div");
  ripple.className = `fx-ripple tone-${payload.tone}`;
  ripple.style.left = `${Math.round(cx)}px`;
  ripple.style.top = `${Math.round(cy)}px`;
  layer.appendChild(ripple);
  window.setTimeout(() => ripple.remove(), 650);

  const toast = document.createElement("div");
  toast.className = `fx-toast tone-${payload.tone}`;
  toast.style.left = `${Math.round(tx)}px`;
  toast.style.top = `${Math.round(ty)}px`;
  const chipHtml = payload.chips.length
    ? `<span>${payload.chips.join(" · ")}</span>`
    : "";
  toast.innerHTML = `<b>✦ ${payload.title}</b>${chipHtml}`;
  layer.appendChild(toast);
  window.setTimeout(() => toast.remove(), 1500);
}

export function renderWeekSailStrip(
  weekSettled: number,
  cargo: number,
  extraLabel: string,
): string {
  return (
    `<div class="week-sail-strip">` +
    `<span class="sail-ship" aria-hidden="true">🚢</span>` +
    `<span>第 ${weekSettled} 周货轮鸣笛出港 · <b>+${cargo} 箱</b>（${extraLabel}）</span>` +
    `</div>`
  );
}

export function spawnWeekSailBanner(
  weekSettled: number,
  cargoGain: number,
  storesCount: number,
): void {
  if (typeof document === "undefined") return;
  const section = document.querySelector<HTMLElement>("section");
  if (!section) return;
  const old = section.querySelector("#weekSailBanner");
  if (old) old.remove();
  const el = document.createElement("div");
  el.id = "weekSailBanner";
  el.className = "week-sail-banner";
  el.setAttribute("aria-hidden", "true");
  el.innerHTML =
    `<span class="wsb-ship">🚢</span>` +
    `<span>第 ${weekSettled} 周出港 · <b>+${cargoGain} 箱</b> · 留灯 ${storesCount} 店</span>`;
  section.appendChild(el);
  window.setTimeout(() => el.remove(), 1650);
}
