export const SAVE_PROGRESS_KEYS = [
  "portsim-v1",
  "portsim-city-1-0",
  "portsim-city-1-1",
  "portsim-city-1-2",
  "portsim-city-1-3",
  "portsim-city-1-4",
  "portsim-prologue-grad-v1",
  "portsim-legacy-v1",
  "portsim-medals-v1",
  "portsim-campaign-fleet-v1",
  "portsim-last-mode",
] as const;

export type SaveProgressKey = (typeof SAVE_PROGRESS_KEYS)[number];

export interface PortSimSaveBundleV1 {
  app: "portsim";
  schema: 1;
  exportedAt: string;
  activeMode: number;
  slots: Partial<Record<SaveProgressKey, unknown>>;
}

const MODE_LABELS: Record<string, string> = {
  "portsim-v1": "六周序章",
  "portsim-city-1-0": "二十周标准局",
  "portsim-city-1-1": "云端断供",
  "portsim-city-1-2": "就业转型",
  "portsim-city-1-3": "四城战役",
  "portsim-city-1-4": "自由沙盒",
  "portsim-prologue-grad-v1": "序章晋升记录",
  "portsim-legacy-v1": "跨季传承档案",
  "portsim-medals-v1": "勋章成就墙",
  "portsim-campaign-fleet-v1": "四城战役舰队传承",
};

const VALID_KEYS = new Set<string>(SAVE_PROGRESS_KEYS);

function esc(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function defaultStorage(): Storage | null {
  try {
    return typeof localStorage !== "undefined" ? localStorage : null;
  } catch {
    return null;
  }
}

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function isIntIn(v: unknown, min: number, max: number): v is number {
  return typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;
}

function isFiniteNum(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

export function encodeUtf8Base64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export function decodeUtf8Base64Url(b64url: string): string {
  const clean = b64url.trim().replace(/\s+/g, "");
  if (!/^[A-Za-z0-9\-_]+$/.test(clean)) {
    throw new Error("存档码字符格式无效");
  }
  const padLen = (4 - (clean.length % 4)) % 4;
  const b64 = clean.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat(padLen);
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

export function validateSaveSlot(key: string, val: unknown): boolean {
  if (!VALID_KEYS.has(key)) return false;

  if (key === "portsim-v1") {
    if (!isObj(val) || !isObj(val.s) || !Array.isArray(val.history)) return false;
    const s = val.s;
    if (!isIntIn(s.day, 1, 7)) return false;
    if (!isFiniteNum(s.cash) || !isFiniteNum(s.total)) return false;
    if (!Array.isArray(s.sites) || s.sites.length !== 4) return false;
    if (!s.sites.every((x) => isIntIn(x, -1, 11))) return false;
    if (!Array.isArray(s.off) || s.off.length !== 4) return false;
    if (!s.off.every((x) => typeof x === "boolean")) return false;
    return true;
  }

  if (key.startsWith("portsim-city-1-")) {
    const expectedMode = Number(key.slice("portsim-city-1-".length));
    if (!isIntIn(expectedMode, 0, 4)) return false;
    if (!isObj(val) || !isObj(val.c)) return false;
    const c = val.c;
    if (c.mode !== expectedMode) return false;
    if (!isIntIn(c.day, 1, 9999)) return false;
    if (!isFiniteNum(c.cash)) return false;
    if (!Array.isArray(c.grid) || c.grid.length !== 48) return false;
    if (!c.grid.every((x) => isIntIn(x, -1, 13))) return false;
    if (!Array.isArray(c.off) || c.off.length !== 48) return false;
    if (!c.off.every((x) => typeof x === "boolean")) return false;
    if (!Array.isArray(c.levels) || c.levels.length !== 6) return false;
    if (!c.levels.every((x) => isFiniteNum(x))) return false;
    if (!Array.isArray(c.laws) || c.laws.length !== 10) return false;
    if (!c.laws.every((x) => typeof x === "boolean")) return false;
    if (!Array.isArray(c.contracts) || c.contracts.length !== 3) return false;
    if (!c.contracts.every((x) => isIntIn(x, 0, 2))) return false;
    if (!Array.isArray(c.tech)) return false;
    if (!Array.isArray(c.decisions) || c.decisions.length !== 5) return false;
    if (!Array.isArray(c.log)) return false;
    if (c.act4 !== undefined) {
      if (
        !isObj(c.act4) ||
        typeof c.act4.active !== "boolean" ||
        !isIntIn(c.act4.regime, 0, 3) ||
        !Array.isArray(c.act4.custodyWards)
      )
        return false;
    }
    if (c.evo !== undefined) {
      if (!isObj(c.evo) || !isObj(c.evo.retrofits)) return false;
    }
    if (c.fieldOps !== undefined) {
      if (!isObj(c.fieldOps) || !isObj(c.fieldOps.remedies)) return false;
    }
    if (c.storylets !== undefined) {
      if (
        !isObj(c.storylets) ||
        !isObj(c.storylets.resolved) ||
        !isFiniteNum(c.storylets.moodBonus) ||
        !isFiniteNum(c.storylets.rightsBonus)
      )
        return false;
    }
    if (c.apex !== undefined) {
      if (
        !isObj(c.apex) ||
        !Array.isArray(c.apex.claimedCombos) ||
        !Array.isArray(c.apex.charteredWards) ||
        c.apex.charteredWards.length !== 4 ||
        !isObj(c.apex.cradle)
      )
        return false;
    }
    if (c.cradleOps !== undefined) {
      if (!isObj(c.cradleOps) || !isFiniteNum(c.cradleOps.offersAccepted))
        return false;
    }
    if (c.civic !== undefined) {
      if (
        !isObj(c.civic) ||
        !isFiniteNum(c.civic.youthTrust) ||
        !isFiniteNum(c.civic.elderTrust) ||
        !Array.isArray(c.civic.resolvedClashes)
      )
        return false;
    }
    if (c.tide !== undefined) {
      if (!isObj(c.tide)) return false;
      if (c.tide.mutators !== undefined) {
        const VALID_MUTS = new Set([
          "shipping_winter",
          "beichen_triage",
          "grid_aging",
          "maker_wave",
          "silicon_embargo",
          "silver_ferry",
        ]);
        if (
          !Array.isArray(c.tide.mutators) ||
          c.tide.mutators.length > 2 ||
          !c.tide.mutators.every((m) => typeof m === "string" && VALID_MUTS.has(m))
        )
          return false;
      }
    }
    return true;
  }

  if (key === "portsim-medals-v1") {
    return (
      Array.isArray(val) &&
      val.length <= 32 &&
      val.every((x) => typeof x === "string" && x.length > 0 && x.length <= 48)
    );
  }

  if (key === "portsim-campaign-fleet-v1") {
    if (!isObj(val)) return false;
    if (
      !Array.isArray(val.completedChapters) ||
      !val.completedChapters.every((x) => isIntIn(x, 0, 3))
    )
      return false;
    if (!isFiniteNum(val.totalCargo) || val.totalCargo < 0) return false;
    if (
      !Array.isArray(val.unlockedPerks) ||
      !val.unlockedPerks.every((x) => typeof x === "string")
    )
      return false;
    return val.activePerk === null || typeof val.activePerk === "string";
  }

  if (key === "portsim-prologue-grad-v1") {
    if (!isObj(val)) return false;
    if (val.route !== "night_shift" && val.route !== "unmanned_port") return false;
    return isFiniteNum(val.cargo) && isFiniteNum(val.stores);
  }

  if (key === "portsim-legacy-v1") {
    if (!isObj(val)) return false;
    return val.version === 1 && typeof val.path === "string";
  }

  if (key === "portsim-last-mode") {
    const n = typeof val === "string" && val.trim() !== "" ? Number(val) : val;
    return isIntIn(n, -1, 4);
  }

  return false;
}

function summarizeSlots(slots: Partial<Record<SaveProgressKey, unknown>>): {
  slotCount: number;
  summary: string;
} {
  const modeNames: string[] = [];
  const metaNames: string[] = [];
  let slotCount = 0;
  for (const key of SAVE_PROGRESS_KEYS) {
    if (!(key in slots)) continue;
    slotCount++;
    if (key === "portsim-last-mode") continue;
    const label = MODE_LABELS[key];
    if (!label) continue;
    if (key === "portsim-v1" || key.startsWith("portsim-city-1-")) {
      modeNames.push(label);
    } else {
      metaNames.push(label);
    }
  }
  if (modeNames.length > 0) {
    const extra = metaNames.length ? `，另含${metaNames.join("、")}` : "";
    return {
      slotCount,
      summary: `含 ${modeNames.length} 个模式存档（${modeNames.join("、")}）${extra}`,
    };
  }
  if (metaNames.length > 0) {
    return { slotCount, summary: `含 ${metaNames.join("、")}` };
  }
  return { slotCount: 0, summary: "当前暂无已保存进度" };
}

export function exportSaveBundle(
  activeMode = -1,
  storage: Storage | null | undefined = defaultStorage(),
): {
  bundle: PortSimSaveBundleV1;
  code: string;
  json: string;
  slotCount: number;
  summary: string;
} {
  const slots: Partial<Record<SaveProgressKey, unknown>> = {};
  if (storage) {
    for (const key of SAVE_PROGRESS_KEYS) {
      let raw: string | null = null;
      try {
        raw = storage.getItem(key);
      } catch {
        raw = null;
      }
      if (raw === null || raw === "") continue;
      if (key === "portsim-last-mode") {
        if (validateSaveSlot(key, raw)) slots[key] = raw;
        continue;
      }
      try {
        const parsed = JSON.parse(raw) as unknown;
        if (validateSaveSlot(key, parsed)) {
          slots[key] = parsed;
        }
      } catch {
        // Skip corrupt local slot.
      }
    }
  }
  const safeMode = isIntIn(activeMode, -1, 4) ? activeMode : -1;
  const bundle: PortSimSaveBundleV1 = {
    app: "portsim",
    schema: 1,
    exportedAt: new Date().toISOString(),
    activeMode: safeMode,
    slots,
  };
  const { slotCount, summary } = summarizeSlots(slots);
  return {
    bundle,
    code: "PS1:" + encodeUtf8Base64Url(JSON.stringify(bundle)),
    json: JSON.stringify(bundle, null, 2),
    slotCount,
    summary,
  };
}

export function importSaveBundle(
  rawInput: string,
  storage: Storage | null | undefined = defaultStorage(),
):
  | { ok: true; slotCount: number; activeMode: number; summary: string }
  | { ok: false; error: string } {
  const trimmed = (rawInput ?? "").trim();
  if (!trimmed) {
    return { ok: false, error: "请粘贴 PS1: 存档码或选择备份 JSON 文件。" };
  }
  let parsed: unknown;
  try {
    const jsonText = trimmed.startsWith("PS1:")
      ? decodeUtf8Base64Url(trimmed.slice(4))
      : trimmed;
    parsed = JSON.parse(jsonText);
  } catch {
    return {
      ok: false,
      error: "存档码或 JSON 格式损坏，未能解析（原存档未被修改）。",
    };
  }
  if (
    !isObj(parsed) ||
    parsed.app !== "portsim" ||
    parsed.schema !== 1 ||
    !isObj(parsed.slots)
  ) {
    return {
      ok: false,
      error: "不是有效的 PortSim v1 存档备份（原存档未被修改）。",
    };
  }

  const verified: Partial<Record<SaveProgressKey, unknown>> = {};
  for (const [k, v] of Object.entries(parsed.slots)) {
    if (!VALID_KEYS.has(k)) continue;
    if (!validateSaveSlot(k, v)) {
      return {
        ok: false,
        error: `存档槽位「${MODE_LABELS[k] ?? k}」数据校验未通过（原存档未被修改）。`,
      };
    }
    verified[k as SaveProgressKey] = v;
  }

  const { slotCount, summary } = summarizeSlots(verified);
  if (slotCount === 0) {
    return {
      ok: false,
      error: "备份中未包含有效进度槽位（原存档未被修改）。",
    };
  }
  if (!storage) {
    return { ok: false, error: "当前浏览器不支持本地存储，无法写入存档。" };
  }

  try {
    for (const [k, v] of Object.entries(verified)) {
      if (k === "portsim-last-mode") {
        storage.setItem(k, String(v));
      } else {
        storage.setItem(k, JSON.stringify(v));
      }
    }
  } catch {
    return { ok: false, error: "写入浏览器本地存储失败，请检查存储空间。" };
  }

  const lastModeRaw = verified["portsim-last-mode"];
  const lastMode =
    typeof lastModeRaw === "string" || typeof lastModeRaw === "number"
      ? Number(lastModeRaw)
      : NaN;
  const activeMode = isIntIn(parsed.activeMode, -1, 4)
    ? parsed.activeMode
    : isIntIn(lastMode, -1, 4)
      ? lastMode
      : -1;
  return { ok: true, slotCount, activeMode, summary };
}

export function renderSaveTransferModal(
  attr: "id" | "cmd",
  activeMode: number,
  storage: Storage | null | undefined = defaultStorage(),
  flashMessage = "",
  flashError = false,
): string {
  const { code, summary } = exportSaveBundle(activeMode, storage);
  const msgHtml = flashMessage
    ? `<p class="save-transfer-msg${flashError ? " err" : ""}" role="status">${esc(flashMessage)}</p>`
    : "";
  return (
    `<div class="save-transfer-modal">` +
    `<small>潮汐：临湾港　/　离线备份</small>` +
    `<h2>存档备份与跨端续玩</h2>` +
    `<p>无需联网或账号，用 <code>PS1:</code> 存档码或 <code>.json</code> 文件在电脑、手机与新浏览器间迁移进度。</p>` +
    msgHtml +
    `<div class="save-transfer-block">` +
    `<h3>一、导出当前进度</h3>` +
    `<small>${esc(summary)}</small>` +
    `<textarea class="save-code-box" data-save-export readonly aria-label="导出的存档码">${esc(code)}</textarea>` +
    `<div class="save-transfer-actions">` +
    `<button type="button" class="primary" data-${attr}="copySaveCode">复制存档码（PS1:）</button>` +
    `<button type="button" data-${attr}="downloadSaveJson">下载 .json 备份</button>` +
    `</div>` +
    `</div>` +
    `<div class="save-transfer-block">` +
    `<h3>二、导入已有进度</h3>` +
    `<textarea class="save-code-box" data-save-import placeholder="在此粘贴 PS1:... 存档码或备份 JSON 内容" aria-label="待导入的存档码"></textarea>` +
    `<div class="save-transfer-actions">` +
    `<button type="button" class="primary" data-${attr}="applySaveImport">导入并载入进度</button>` +
    `<label class="file-import-btn">从 .json 文件导入<input type="file" accept=".json,application/json,text/plain" data-save-file hidden></label>` +
    `</div>` +
    `<small>仅覆盖备份中包含且通过校验的槽位；若格式损坏，原存档完全保留。</small>` +
    `</div>` +
    `</div>`
  );
}

export function triggerSaveJsonDownload(json: string): void {
  if (typeof document === "undefined" || typeof Blob === "undefined") return;
  const blob = new Blob([json], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const stamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `portsim-backup-${stamp}.json`;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copySaveCodeToClipboard(
  code: string,
  modal: HTMLElement | null,
): Promise<boolean> {
  const box = modal?.querySelector<HTMLTextAreaElement>("[data-save-export]");
  if (box) {
    box.focus();
    box.select();
  }
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(code);
      return true;
    }
  } catch {
    // Fallback below.
  }
  try {
    return typeof document !== "undefined" && document.execCommand("copy");
  } catch {
    return false;
  }
}
