import { evaluateActFourOutcome, type ActFourRegime } from "./act-four.ts";
import type { RetrofitId } from "./evolution.ts";
import { forecast } from "./hazards.ts";
import { modeHref } from "./home.ts";
import {
  copySaveCodeToClipboard,
  encodeUtf8Base64Url,
  decodeUtf8Base64Url,
  exportSaveBundle,
  importSaveBundle,
  triggerSaveJsonDownload,
} from "./save-transfer.ts";
import {
  areas,
  finalOptions,
  newCity,
  tally,
  type City,
} from "./society.ts";
import { evaluateSocialCompass } from "./sociology.ts";
import type { TangFilmVariant } from "./tang-variants.ts";

export interface BaySnapshot {
  version: 1;
  day: number;
  final: number;
  act4Active: boolean;
  act4Regime: ActFourRegime;
  custodyMask: number;
  hour: number;
  weather: 0 | 1 | 2 | 3;
  ai: number;
  cargo: number;
  stores: number;
  mood: number;
  support: number;
  rights: number;
  comboMask: number;
  charterMask: number;
  grid: number[];
  off: boolean[];
  retrofits: [number, string][];
}

const COMBO_IDS = [
  "compute_triad",
  "smart_shipyard",
  "lifeline_grid",
  "commons_street",
  "creative_campus",
  "green_headland",
] as const;

const RETROFIT_IDS: readonly RetrofitId[] = [
  "station_liquid",
  "station_edge",
  "home_talent",
  "home_arcade",
  "market_night",
  "market_bazaar",
  "park_wetland",
  "park_maker",
  "grid_micro",
  "grid_wasteheat",
];

function fnv16(bytes: Uint8Array, len = bytes.length): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < len; i++) {
    h ^= bytes[i];
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return (h ^ (h >>> 16)) & 0xffff;
}

export function encodeBaySnapshot(c: City, hour = 7.5): string {
  const t = tally(c);
  const last = c.log.at(-1);
  const cargo = Math.max(0, Math.min(65535, Math.round(t.cargo)));
  const stores = Math.max(0, Math.min(255, Math.round(last?.stores ?? 4)));
  const mood = Math.max(0, Math.min(100, Math.round(last?.mood ?? 65)));
  const support = Math.max(0, Math.min(100, Math.round(t.support)));
  const rights = Math.max(0, Math.min(100, Math.round(last?.rights ?? 60)));

  let custodyMask = 0;
  for (const w of c.act4?.custodyWards ?? []) {
    if (w >= 0 && w <= 3) custodyMask |= 1 << w;
  }
  let comboMask = 0;
  for (let i = 0; i < COMBO_IDS.length; i++) {
    if (c.apex?.claimedCombos?.includes(COMBO_IDS[i])) comboMask |= 1 << i;
  }
  let charterMask = 0;
  for (let i = 0; i < 4; i++) {
    if (c.apex?.charteredWards?.[i]) charterMask |= 1 << i;
  }
  const retroEntries: [number, number][] = [];
  for (const [k, rid] of Object.entries(c.evo?.retrofits ?? {})) {
    const loc = Number(k);
    const ri = RETROFIT_IDS.indexOf(rid as (typeof RETROFIT_IDS)[number]);
    if (Number.isInteger(loc) && loc >= 0 && loc < 48 && ri >= 0) {
      retroEntries.push([loc, ri]);
    }
  }
  const trimmedRetros = retroEntries.slice(0, 15);
  const wx = forecast(c, c.day);
  const weatherCode = wx.storm ? 1 : wx.flood ? 2 : wx.event?.kind === "dry" || wx.event?.kind === "hot" ? 3 : 0;
  const headerLen = 15 + 24 + 6 + 1 + trimmedRetros.length * 2;
  const out = new Uint8Array(headerLen + 2);
  let p = 0;
  out[p++] = 1; // version
  out[p++] = Math.max(1, Math.min(255, Math.round(c.day)));
  out[p++] = (c.final + 1) & 0xff;
  const a4Byte =
    (c.act4?.active ? 0x80 : 0) |
    (((c.act4?.regime ?? Math.max(0, Math.min(3, c.final))) & 0x03) << 4) |
    (custodyMask & 0x0f);
  out[p++] = a4Byte;
  out[p++] = Math.max(0, Math.min(48, Math.round(hour * 2)));
  out[p++] = ((weatherCode & 0x03) << 4) | (Math.max(0, Math.min(5, c.ai)) & 0x0f);
  out[p++] = (cargo >> 8) & 0xff;
  out[p++] = cargo & 0xff;
  out[p++] = stores;
  out[p++] = mood;
  out[p++] = support;
  out[p++] = rights;
  out[p++] = comboMask;
  out[p++] = charterMask;
  out[p++] = 0; // reserved flags

  for (let i = 0; i < 48; i += 2) {
    const a = Math.max(0, Math.min(15, c.grid[i] + 1));
    const b = Math.max(0, Math.min(15, c.grid[i + 1] + 1));
    out[p++] = (a << 4) | b;
  }
  for (let b = 0; b < 6; b++) {
    let byte = 0;
    for (let bit = 0; bit < 8; bit++) {
      if (c.off[b * 8 + bit]) byte |= 1 << bit;
    }
    out[p++] = byte;
  }
  out[p++] = trimmedRetros.length;
  for (const [loc, ri] of trimmedRetros) {
    out[p++] = loc;
    out[p++] = ri;
  }
  const sum = fnv16(out, p);
  out[p++] = (sum >> 8) & 0xff;
  out[p++] = sum & 0xff;

  let bin = "";
  for (let i = 0; i < out.length; i++) bin += String.fromCharCode(out[i]);
  return "PB1-" + btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export function decodeBaySnapshot(raw: string): BaySnapshot | null {
  const clean = raw.trim().replace(/\s+/g, "");
  if (!clean.startsWith("PB1-") && !clean.startsWith("PB1:")) return null;
  const payload = clean.slice(4);
  if (!/^[A-Za-z0-9\-_]+$/.test(payload)) return null;
  try {
    const padLen = (4 - (payload.length % 4)) % 4;
    const b64 = payload.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat(padLen);
    const bin = atob(b64);
    if (bin.length < 48) return null;
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    if (bytes[0] !== 1) return null;
    const bodyLen = bytes.length - 2;
    const expect = (bytes[bodyLen] << 8) | bytes[bodyLen + 1];
    if (fnv16(bytes, bodyLen) !== expect) return null;

    let p = 1;
    const day = bytes[p++];
    const final = bytes[p++] - 1;
    if (day < 1 || final < -1 || final > 3) return null;
    const a4Byte = bytes[p++];
    const act4Active = Boolean(a4Byte & 0x80);
    const act4Regime = ((a4Byte >> 4) & 0x03) as ActFourRegime;
    const custodyMask = a4Byte & 0x0f;
    const hour = Math.min(24, bytes[p++] / 2);
    const wByte = bytes[p++];
    const weather = ((wByte >> 4) & 0x03) as 0 | 1 | 2 | 3;
    const ai = Math.min(5, wByte & 0x0f);
    const cargo = (bytes[p++] << 8) | bytes[p++];
    const stores = bytes[p++];
    const mood = Math.min(100, bytes[p++]);
    const support = Math.min(100, bytes[p++]);
    const rights = Math.min(100, bytes[p++]);
    const comboMask = bytes[p++];
    const charterMask = bytes[p++];
    p++; // reserved

    const grid: number[] = [];
    for (let i = 0; i < 24; i++) {
      const byte = bytes[p++];
      grid.push(((byte >> 4) & 0x0f) - 1);
      grid.push((byte & 0x0f) - 1);
    }
    if (grid.some((k) => k < -1 || k > 13)) return null;
    const off: boolean[] = [];
    for (let b = 0; b < 6; b++) {
      const byte = bytes[p++];
      for (let bit = 0; bit < 8; bit++) off.push(Boolean(byte & (1 << bit)));
    }
    const retCount = bytes[p++];
    if (p + retCount * 2 !== bodyLen) return null;
    const retrofits: [number, string][] = [];
    for (let i = 0; i < retCount; i++) {
      const loc = bytes[p++];
      const ri = bytes[p++];
      if (loc < 48 && ri < RETROFIT_IDS.length) {
        retrofits.push([loc, RETROFIT_IDS[ri]]);
      }
    }
    return {
      version: 1,
      day,
      final,
      act4Active,
      act4Regime,
      custodyMask,
      hour,
      weather,
      ai,
      cargo,
      stores,
      mood,
      support,
      rights,
      comboMask,
      charterMask,
      grid,
      off,
      retrofits,
    };
  } catch {
    return null;
  }
}

export function parseBayHash(hash: string): BaySnapshot | null {
  const m = /^#bay=([A-Za-z0-9\-_:]+)$/.exec(hash.trim());
  return m ? decodeBaySnapshot(m[1]) : null;
}

export function snapshotToReadOnlyCity(snap: BaySnapshot): City {
  const base = newCity(0, 42);
  const custodyWards: number[] = [];
  for (let w = 0; w < 4; w++) if (snap.custodyMask & (1 << w)) custodyWards.push(w);
  const claimedCombos: string[] = [];
  for (let i = 0; i < COMBO_IDS.length; i++) {
    if (snap.comboMask & (1 << i)) claimedCombos.push(COMBO_IDS[i]);
  }
  const charteredWards: [boolean, boolean, boolean, boolean] = [
    Boolean(snap.charterMask & 1),
    Boolean(snap.charterMask & 2),
    Boolean(snap.charterMask & 4),
    Boolean(snap.charterMask & 8),
  ];
  const retroMap: Record<number, RetrofitId> = {};
  for (const [loc, rid] of snap.retrofits) {
    if ((RETROFIT_IDS as readonly string[]).includes(rid)) retroMap[loc] = rid as RetrofitId;
  }
  const syntheticLogRow = {
    day: snap.day,
    action: "访客快照",
    cargo: snap.cargo,
    stores: snap.stores,
    jobs: Math.max(0, snap.stores * 8),
    income: 0,
    output: 0,
    spending: 0,
    profits: 0,
    budget: 0,
    science: 0,
    care: 60,
    rights: snap.rights,
    mood: snap.mood,
    votes: [snap.support, snap.support, snap.support, snap.support, snap.support, snap.support],
    route: [snap.support, snap.support, snap.support, snap.support, snap.support, snap.support],
    story: "只读海湾访客漫游快照（不含家庭账本）。",
    decision: "",
    weather: "",
  };
  return {
    ...base,
    day: Math.min(26, snap.day),
    final: snap.final,
    ai: snap.ai,
    grid: snap.grid.slice(),
    off: snap.off.slice(),
    log: [syntheticLogRow],
    evo: { retrofits: retroMap, lastRetrofitDay: 0, relocations: 0, lastRedevelopDay: 0 },
    apex: {
      ...base.apex!,
      claimedCombos,
      charteredWards,
    },
    act4: snap.act4Active
      ? {
          active: true,
          regime: snap.act4Regime,
          custodyWards,
          gridTransfer: 0,
          passSubsidy: false,
          reserveFocus: "street",
          coopMobilize: false,
          crisis22: -1,
          crisis25: -1,
          startCargo: snap.cargo,
          completed: snap.day > 26,
        }
      : undefined,
  };
}

export function visitorTangVariant(snap: BaySnapshot): TangFilmVariant {
  if (snap.act4Active && snap.day >= 26) return "xiaoman";
  if (snap.final === 0 && snap.stores < 3) return "shuttered";
  if (snap.stores >= 3) return snap.final === 0 ? "market" : "nightshift";
  return "shuttered";
}

export function renderVisitorRoamChrome(snap: BaySnapshot, areaIdx: number) {
  const regimeName =
    snap.final >= 0
      ? finalOptions[snap.final]
      : `第 ${Math.min(26, snap.day)} 周 · 在建港湾`;
  const header =
    `<div class="row"><b class="wordmark">临湾市</b><span class="switch">只读访客漫游</span>` +
    `<a class="home-return" href="${modeHref(null)}">⌂ 返回我的港湾</a></div>` +
    `<div class="stats">` +
    `<div class="stat-cell"><span>货运</span><b>${snap.cargo}</b></div>` +
    `<div class="stat-cell"><span>留灯</span><b>${snap.stores}</b></div>` +
    `<div class="stat-cell"><span>民意</span><b>${snap.mood}%</b></div>` +
    `<div class="stat-cell"><span>自主</span><b>${snap.rights}</b></div>` +
    `</div>`;
  const goal = `只读海湾快照 · ${regimeName} · 托管支持率 ${snap.support}%`;
  const hint = "拖动平移、滚轮或双指缩放；此视图不会读写或覆写您的本地存档。";
  const footer =
    `<div class="wards">` +
    areas
      .map(
        (a, i) =>
          `<button type="button" data-visitor-area="${i}" class="${i === areaIdx ? "dark" : ""}">${a}</button>`,
      )
      .join("") +
    `</div>` +
    `<div class="actions">` +
    `<button type="button" data-visitor-birdseye="1">全城鸟瞰</button>` +
    `<button type="button" data-visitor-tang="1" class="primary">▶ 阿棠窗口</button>` +
    `</div>`;
  return { header, goal, hint, footer };
}

export function renderMayorPoster(
  scene: HTMLCanvasElement,
  c: City,
  t: ReturnType<typeof tally>,
): string {
  const card = document.createElement("canvas");
  card.width = 1080;
  card.height = 1440;
  const ctx = card.getContext("2d")!;
  ctx.fillStyle = "#0e2d39";
  ctx.fillRect(0, 0, 1080, 1440);

  const scale = Math.max(1080 / Math.max(1, scene.width), 960 / Math.max(1, scene.height));
  const w = scene.width * scale;
  const h = scene.height * scale;
  ctx.drawImage(scene, (1080 - w) / 2, (960 - h) / 2, w, h);

  const topShade = ctx.createLinearGradient(0, 0, 0, 320);
  topShade.addColorStop(0, "#082936f2");
  topShade.addColorStop(1, "#08293600");
  ctx.fillStyle = topShade;
  ctx.fillRect(0, 0, 1080, 320);

  const act4Out = c.act4?.active ? evaluateActFourOutcome(c) : null;
  const headline = act4Out ? act4Out.title : `${t.path}之城`;
  const sub = c.act4?.active
    ? `第四幕终章 · ${finalOptions[Math.max(0, c.final)]}`
    : `二十周标准局 · ${finalOptions[Math.max(0, c.final)]}`;
  const last = c.log.at(-1);
  const stores = last?.stores ?? 3;
  const mood = last?.mood ?? 65;
  const rights = last?.rights ?? 60;

  ctx.fillStyle = "#ffe5ae";
  ctx.font = 'bold 28px "Noto Sans CJK SC", sans-serif';
  ctx.fillText("潮汐：临湾港  ·  市长治港答卷", 62, 74);
  ctx.fillStyle = "#ffffff";
  ctx.font = '900 64px "Noto Serif CJK SC", "Noto Sans CJK SC", serif';
  ctx.fillText(headline, 62, 152);
  ctx.fillStyle = "#d9eef0";
  ctx.font = 'bold 28px "Noto Sans CJK SC", sans-serif';
  ctx.fillText(sub, 62, 200);

  // Lower ivory dossier card
  ctx.fillStyle = "#f7f0e1";
  ctx.fillRect(0, 960, 1080, 480);
  ctx.fillStyle = "#17453c";
  ctx.fillRect(0, 960, 1080, 8);

  const kpis = [
    ["累计装运", `${t.cargo} 箱`],
    ["老街留灯", `${stores} 家店`],
    ["市民民意", `${mood}%`],
    [c.act4?.active ? "终章自主权" : "托管支持率", c.act4?.active ? `${rights}` : `${t.support}%`],
  ];
  kpis.forEach(([lbl, val], i) => {
    const x = 62 + i * 246;
    ctx.fillStyle = "#fffaf0";
    ctx.strokeStyle = "#d8c9ab";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, 998, 224, 114, 14);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#5c6d6c";
    ctx.font = 'bold 22px "Noto Sans CJK SC", sans-serif';
    ctx.fillText(lbl, x + 22, 1038);
    ctx.fillStyle = "#143c44";
    ctx.font = '900 40px "Noto Sans CJK SC", sans-serif';
    ctx.fillText(val, x + 22, 1088);
  });

  // 4-axis Social Compass diamond radar
  const compass = evaluateSocialCompass(c);
  const cx = 216;
  const cy = 1272;
  const rad = 88;
  ctx.strokeStyle = "#cbbba0";
  ctx.lineWidth = 2;
  for (const frac of [0.5, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx, cy - rad * frac);
    ctx.lineTo(cx + rad * frac, cy);
    ctx.lineTo(cx, cy + rad * frac);
    ctx.lineTo(cx - rad * frac, cy);
    ctx.closePath();
    ctx.stroke();
  }
  const axes = [
    Math.min(1, (compass.scores[1] ?? 40) / 100), // 共享
    Math.min(1, (compass.scores[0] ?? 40) / 100), // 效率
    Math.min(1, (compass.scores[3] ?? 40) / 100), // 自主
    Math.min(1, (compass.scores[4] ?? 40) / 100), // 科研
  ];
  ctx.fillStyle = "rgba(23, 105, 98, 0.28)";
  ctx.strokeStyle = "#176962";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, cy - rad * Math.max(0.18, axes[0]));
  ctx.lineTo(cx + rad * Math.max(0.18, axes[1]), cy);
  ctx.lineTo(cx, cy + rad * Math.max(0.18, axes[2]));
  ctx.lineTo(cx - rad * Math.max(0.18, axes[3]), cy);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#365055";
  ctx.font = 'bold 20px "Noto Sans CJK SC", sans-serif';
  ctx.textAlign = "center";
  ctx.fillText("共享", cx, cy - rad - 12);
  ctx.fillText("自主", cx, cy + rad + 24);
  ctx.textAlign = "left";
  ctx.fillText("效率", cx + rad + 10, cy + 7);
  ctx.textAlign = "right";
  ctx.fillText("科研", cx - rad - 10, cy + 7);
  ctx.textAlign = "left";

  // Ah Tang Counter Echo & read-only share code
  ctx.fillStyle = "#264749";
  ctx.font = 'bold 26px "Noto Serif CJK SC", "Noto Sans CJK SC", serif';
  ctx.fillText("阿棠早点 · 取餐单回响", 392, 1188);
  const echo =
    stores >= 3
      ? `清晨白汽照常升起，街口亮着 ${stores} 盏灯，蒸笼里的兔子包仍是温热的。`
      : "卷帘门落下大半，老街只余几盏清晨灯火，留待下一任市长重新接单。";
  ctx.fillStyle = "#52463a";
  ctx.font = '24px "Noto Sans CJK SC", sans-serif';
  ctx.fillText(echo.slice(0, 22), 392, 1236);
  ctx.fillText(echo.slice(22), 392, 1274);

  const pbCode = encodeBaySnapshot(c);
  ctx.fillStyle = "#6c7a78";
  ctx.font = '20px monospace';
  ctx.fillText(`PB1 · ${pbCode.slice(0, 26)}… (${pbCode.length}B)`, 392, 1344);
  ctx.fillStyle = "#944329";
  ctx.font = 'bold 20px "Noto Sans CJK SC", sans-serif';
  ctx.fillText("只读海湾快照，不含家庭账本，不覆写好友存档", 392, 1380);

  return card.toDataURL("image/png");
}

export function renderBayCardModal(dataUrl: string, pbCode: string, shareMsg: string): string {
  const canShare = typeof window !== "undefined" && !("tap" in window);
  const safeUrl = dataUrl.replace(/"/g, "&quot;");
  return (
    `<img class="harborCard" alt="临湾市治港海报" src="${safeUrl}">` +
    `<p>${shareMsg || "长按保存 1080×1440 治港海报，或分享只读海湾快照（不含家庭账本）。"}</p>` +
    `<div class="row">` +
    `<button type="button" data-cmd="downloadBayCard" class="primary">下载海报 PNG</button>` +
    (canShare
      ? `<button type="button" data-cmd="copyBayLink" class="dark">复制只读海湾链接</button>`
      : "") +
    `</div>` +
    (canShare
      ? `<div class="row"><button type="button" data-cmd="copyBayCode">复制 PB1 快照码</button><small>${pbCode.length} 字节 · 零隐私</small></div>`
      : "") +
    `<input aria-label="只读海湾分享" readonly value="${pbCode.replace(/"/g, "&quot;")}" />`
  );
}

export function runBayShareAction(
  cmd: string,
  modal: HTMLDialogElement,
  dataUrl: string,
  c: City,
  onStatus: (msg: string) => void,
): boolean {
  if (cmd === "downloadBayCard") {
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `临湾市-治港答卷-第${Math.min(26, c.day)}周.png`;
    a.click();
    return true;
  }
  if (cmd === "copyBayLink" || cmd === "copyBayCode") {
    const code = encodeBaySnapshot(c);
    const val =
      cmd === "copyBayLink"
        ? location.origin + location.pathname + "#bay=" + code
        : code;
    const inp = modal.querySelector<HTMLInputElement>("input");
    if (inp) {
      inp.value = val;
      inp.select();
    }
    copySaveCodeToClipboard(val, modal).then((ok) =>
      onStatus(
        ok
          ? cmd === "copyBayLink"
            ? "✓ 已复制 #bay= 只读海湾漫游链接。"
            : "✓ 已复制 PB1 只读海湾快照码。"
          : "请全选上方文本框手动复制。",
      ),
    );
    return true;
  }
  return false;
}

export function handleGovSaveCmd(
  cmd: string,
  mode: number,
  key: string,
  modal: HTMLDialogElement,
  audio: ReturnType<typeof import("./audio").createAudio>,
  onUpdate: (msg: string, err: boolean, loaded?: { c: City; area: number; muted: boolean; undo: City | null }) => void,
): boolean {
  if (cmd === "copySaveCode") {
    const { code } = exportSaveBundle(mode);
    copySaveCodeToClipboard(code, modal).then((ok) =>
      onUpdate(
        ok ? "✓ 已复制 PS1: 存档码，可粘贴到其他设备导入。" : "请全选上方文本框手动复制存档码。",
        !ok,
      ),
    );
    return true;
  }
  if (cmd === "downloadSaveJson") {
    const { json } = exportSaveBundle(mode);
    triggerSaveJsonDownload(json);
    onUpdate("✓ 已生成 .json 离线备份文件。", false);
    return true;
  }
  if (cmd === "applySaveImport") {
    const raw = modal.querySelector<HTMLTextAreaElement>("[data-save-import]")?.value ?? "";
    const res = importSaveBundle(raw);
    if (!res.ok) {
      audio.play("warn");
      onUpdate(res.error, true);
      return true;
    }
    audio.play("stamp");
    let loaded: { c: City; area: number; muted: boolean; undo: City | null } | undefined;
    try {
      const parsed = JSON.parse(localStorage.getItem(key) || "null");
      if (parsed?.c) loaded = parsed;
    } catch {}
    onUpdate(`✓ 已导入 ${res.slotCount} 个存档槽位（${res.summary}）。`, false, loaded);
    return true;
  }
  return false;
}

export function handleGovSaveFileChange(
  file: File,
  key: string,
  modal: HTMLDialogElement,
  audio: ReturnType<typeof import("./audio").createAudio>,
  onUpdate: (msg: string, err: boolean, loaded?: { c: City; area: number; muted: boolean; undo: City | null }) => void,
): void {
  file
    .text()
    .then((text) => {
      const box = modal.querySelector<HTMLTextAreaElement>("[data-save-import]");
      if (box) box.value = text;
      const res = importSaveBundle(text);
      if (!res.ok) {
        audio.play("warn");
        onUpdate(res.error, true);
        return;
      }
      audio.play("stamp");
      let loaded: { c: City; area: number; muted: boolean; undo: City | null } | undefined;
      try {
        const parsed = JSON.parse(localStorage.getItem(key) || "null");
        if (parsed?.c) loaded = parsed;
      } catch {}
      onUpdate(`✓ 已从文件导入 ${res.slotCount} 个存档槽位（${res.summary}）。`, false, loaded);
    })
    .catch(() => onUpdate("读取备份文件失败。", true));
}

export { encodeUtf8Base64Url, decodeUtf8Base64Url };
