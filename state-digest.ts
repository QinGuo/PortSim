import type { State } from "./game.ts";

type CityView = NonNullable<State["city"]>;

const cityDigestCache = new WeakMap<object, string>();
const pinHintCache = new WeakMap<object, string>();
const bubbleCache = new WeakMap<object, string>();

function numArr(arr: readonly number[] | undefined): string {
  return arr ? arr.join(",") : "";
}

function boolArr(arr: readonly boolean[] | undefined): string {
  if (!arr) return "";
  let s = "";
  for (let i = 0; i < arr.length; i++) s += arr[i] ? "1" : "0";
  return s;
}

function linkArr(arr: readonly [number, number, number][] | undefined): string {
  if (!arr || arr.length === 0) return "";
  let s = "";
  for (let i = 0; i < arr.length; i++) {
    const l = arr[i];
    if (i > 0) s += ";";
    s += `${l[0]},${l[1]},${l[2]}`;
  }
  return s;
}

function recStr(rec: Record<string, unknown> | undefined): string {
  if (!rec) return "";
  const keys = Object.keys(rec).sort();
  if (keys.length === 0) return "";
  let s = "";
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    const v = rec[k];
    if (!v) continue;
    if (s) s += ",";
    s += `${k}:${String(v)}`;
  }
  return s;
}

function walkSig(w: CityView["follow"]): string {
  if (!w) return "";
  return `${w.who}:${w.day}:${w.area}:${w.mode}:${w.start}:${w.end}:${w.kit}:${w.initialPhase ?? ""}:${w.isXiaoManReturn ? 1 : 0}:${w.points.length}`;
}

export function digestCityView(city: CityView | undefined): string {
  if (!city) return "";
  const hit = cityDigestCache.get(city);
  if (hit !== undefined) return hit;

  const sh = city.shutdown;
  const ep = city.epilogue;
  const fd = city.foundry;
  const tr = city.treaty;
  const ar = city.arteries;
  const cv = city.cradleVisual;
  const sc = city.supplyChains;
  const a4 = city.act4Visual;

  const parts = [
    city.area,
    city.layer,
    city.stores,
    city.rain ? 1 : 0,
    city.hot ? 1 : 0,
    city.closed ? 1 : 0,
    city.active ? 1 : 0,
    city.growth,
    city.demand,
    city.lookCity ?? -1,
    city.campaignChapter ?? 0,
    city.aiLevel ?? 0,
    city.workerStrike ? 1 : 0,
    city.hasDriftOrMultiContract ? 1 : 0,
    city.charterActive ? 1 : 0,
    city.apexCue ? 1 : 0,
    numArr(city.grid),
    boolArr(city.paused),
    city.marks.join("|"),
    linkArr(city.links),
    numArr(city.fullGrid),
    boolArr(city.fullPaused),
    numArr(city.fullGrowth),
    boolArr(city.fullPortAuto),
    boolArr(city.fullPowerUpg),
    numArr(city.wardShops),
    sc ? `${sc.bridge ? 1 : 0}${sc.ferry ? 1 : 0}${sc.rail ? 1 : 0}${sc.severed ? 1 : 0}` : "",
    recStr(city.retrofits as Record<string, unknown> | undefined),
    cv ? `${cv.droneCount}:${cv.driftAlert ? 1 : 0}:${cv.audited ? 1 : 0}` : "",
    ar ? `${ar.bridge}:${ar.rail ? 1 : 0}:${ar.ferry ? 1 : 0}:${ar.cargoScale}` : "",
    city.comboAnchors
      ? city.comboAnchors.map((a) => `${a.ward}:${a.tile}:${a.color}`).join("|")
      : "",
    sh ? `${sh.stage}:${sh.sealKind}:${sh.rosterPosted ? 1 : 0}:${sh.sharedWarning ? 1 : 0}:${sh.label}` : "",
    ep
      ? `${ep.resolution}:${ep.costlyFreedom ? 1 : 0}${ep.braveNewZoo ? 1 : 0}${ep.glassPanopticon ? 1 : 0}${ep.cyberKowloon ? 1 : 0}${ep.lotusInGlass ? 1 : 0}${ep.digitalVassal ? 1 : 0}${ep.extensionSeal ? 1 : 0}${ep.partitionMap ? 1 : 0}:${ep.panopticonLot}:${ep.kowloonLot}:${ep.vassalLot}`
      : "",
    fd ? `${fd.visible ? 1 : 0}:${fd.stage}:${fd.exclusive ? 1 : 0}:${fd.publicBp ? 1 : 0}:${fd.label}` : "",
    tr ? `${tr.visible ? 1 : 0}:${tr.tiers.join(",")}:${tr.alertCity}:${tr.lensCity}` : "",
    city.fieldSpots
      ? city.fieldSpots.map((sp) => `${sp.id}:${sp.label}:${sp.sub}:${sp.tone}`).join("|")
      : "",
    city.fieldRemedies ? recStr(city.fieldRemedies as Record<string, unknown> | undefined) : "",
    a4 ? `${a4.active ? 1 : 0}:${a4.regime}:${a4.custodyWards.join(",")}:${a4.gateUpgrade ? 1 : 0}` : "",
    city.weeklyCargo ?? -1,
    walkSig(city.follow),
    city.walkers ? city.walkers.map(walkSig).join("/") : "",
  ];

  const sig = parts.join("#");
  cityDigestCache.set(city, sig);
  return sig;
}

export function digestPinHints(hints: State["pinHints"]): string {
  if (!hints) return "";
  const hit = pinHintCache.get(hints);
  if (hit !== undefined) return hit;
  const keys = Object.keys(hints);
  let s = "";
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    if (i > 0) s += ",";
    s += `${k}=${hints[Number(k)]?.badge ?? ""}`;
  }
  pinHintCache.set(hints, s);
  return s;
}

export function digestBubbles(bubbles: State["bubbles"]): string {
  if (!bubbles || bubbles.length === 0) return "";
  const hit = bubbleCache.get(bubbles);
  if (hit !== undefined) return hit;
  const s = bubbles.map((b) => `${b.id}:${b.area}:${b.tile}:${b.text}`).join("|");
  bubbleCache.set(bubbles, s);
  return s;
}
