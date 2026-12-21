import { cities, finalOptions, tally, type City } from "./society.ts";
import { defaultFoundry } from "./foundry.ts";
import { defaultTreaties, recordTreatyChange } from "./treaties.ts";
import { avatarImg } from "./portraits.ts";

export type InheritanceKind = "blueprint" | "treaty" | "apprentice";

export interface InheritedLegacy {
  kind: InheritanceKind;
  fromSeed: number;
  fromPath: string;
  fromFinal: number;
  treatyCity: number;
  title: string;
  giftSummary: string;
  obligationSummary: string;
}

export interface ArchivedLegacy {
  version: 1;
  seed: number;
  path: string;
  final: number;
  cargo: number;
  stores: number;
  treatyCity: number;
  publicBlueprints: number;
  trainedCount: number;
}

export const LEGACY_STORAGE_KEY = "portsim-legacy-v1";

export const INHERITANCE_ORDER: readonly InheritanceKind[] = [
  "blueprint",
  "treaty",
  "apprentice",
];

function getDefaultStorage(): Storage | null {
  try {
    return typeof localStorage !== "undefined" ? localStorage : null;
  } catch {
    return null;
  }
}

export function extractArchivedLegacy(c: City): ArchivedLegacy | null {
  if (c.mode !== 0 || c.final < 0) return null;
  const t = tally(c);
  const last = c.log.at(-1);
  // Prefer highest-tier active treaty city, else 北辰城 (0)
  let treatyCity = 0;
  let bestTier = 0;
  for (let i = 0; i < 3; i++) {
    const tier = c.contracts[i] ?? 0;
    if (tier > bestTier) {
      bestTier = tier;
      treatyCity = i;
    }
  }
  return {
    version: 1,
    seed: c.seed,
    path: t.path,
    final: c.final,
    cargo: t.cargo,
    stores: last?.stores ?? 0,
    treatyCity,
    publicBlueprints: c.foundry?.publicBlueprints ?? 0,
    trainedCount: c.log.filter((row) => row.families?.[0]?.trained).length,
  };
}

export function saveArchivedLegacy(
  c: City,
  storage: Storage | null = getDefaultStorage(),
): ArchivedLegacy | null {
  const rec = extractArchivedLegacy(c);
  if (!rec || !storage) return rec;
  try {
    storage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(rec));
  } catch {
    // Ignore storage quota errors cleanly
  }
  return rec;
}

export function loadArchivedLegacy(
  storage: Storage | null = getDefaultStorage(),
): ArchivedLegacy | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ArchivedLegacy;
    if (!parsed || parsed.version !== 1 || typeof parsed.path !== "string") {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearArchivedLegacy(
  storage: Storage | null = getDefaultStorage(),
): void {
  if (!storage) return;
  try {
    storage.removeItem(LEGACY_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function inheritanceSpec(
  kind: InheritanceKind,
  treatyCity = 0,
): { title: string; giftSummary: string; obligationSummary: string } {
  const cityName = cities[treatyCity] ?? cities[0];
  if (kind === "blueprint") {
    return {
      title: "公开船体总图与合作社试航规约",
      giftSummary: "开局即建旧港 #7 工坊，带 1 份公开船图（科研+1 / 自主+2 / 工资+1）",
      obligationSummary: "每周合作社维护费 −3；继承期内不可签署集中独家调度",
    };
  }
  if (kind === "treaty") {
    return {
      title: `${cityName}长约与互通月票备忘录`,
      giftSummary: `开局带入${cityName}普通合约，获预付贸易款 +35（起始资金 335）`,
      obligationSummary: `第 7 周前不可退约（立《迁移与退出》除外），须承担合约周费与自主权 −6`,
    };
  }
  return {
    title: "老周与小满的维修栈桥班底",
    giftSummary: "开局保留 6 个熟练技工岗位，基础电网效率 +2（有算力站运行净 +1），老周自带技能",
    obligationSummary: "每周支付带薪轮岗与夜校津贴 −4",
  };
}

export function applyInheritance(
  base: City,
  kind: InheritanceKind,
  archived?: ArchivedLegacy | null,
): City {
  if (base.mode !== 0) return base;
  const next: City = structuredClone(base);
  const treatyCity = Math.max(0, Math.min(2, archived?.treatyCity ?? 0));
  const spec = inheritanceSpec(kind, treatyCity);

  next.inheritance = {
    kind,
    fromSeed: archived?.seed ?? base.seed,
    fromPath: archived?.path ?? "上一季航程",
    fromFinal: archived?.final ?? 1,
    treatyCity,
    title: spec.title,
    giftSummary: spec.giftSummary,
    obligationSummary: spec.obligationSummary,
  };

  if (kind === "blueprint") {
    next.grid[6] = 6; // Pre-built workshop at 旧港 #7
    next.off[6] = false;
    next.foundry ??= defaultFoundry();
    next.foundry.publicBlueprints = Math.max(1, next.foundry.publicBlueprints);
    next.foundry.exclusiveDispatch = false;
  } else if (kind === "treaty") {
    next.contracts[treatyCity] = 1;
    next.cash += 35;
    next.treaties ??= defaultTreaties();
    next.treaties = recordTreatyChange(next, treatyCity, 1, 0);
  } else if (kind === "apprentice") {
    // Old Zhou starts skilled via families.ts + economy trained/watts/budget delta
  }

  return next;
}

export function evaluateLegacyDelta(
  c: City,
  activeStations: number,
): { budget: number; watts: number; trained: number } {
  if (c.mode !== 0 || !c.inheritance) {
    return { budget: 0, watts: 0, trained: 0 };
  }
  if (c.inheritance.kind === "blueprint") {
    return { budget: -3, watts: 0, trained: 0 };
  }
  if (c.inheritance.kind === "treaty") {
    // Contract daily fee and -6 autonomy flow naturally through c.contracts[ci] = 1
    return { budget: 0, watts: 0, trained: 0 };
  }
  return {
    budget: -4,
    watts: 2 - (activeStations > 0 ? 1 : 0),
    trained: 6,
  };
}

export function isExclusiveLockedByLegacy(c: City): boolean {
  return c.mode === 0 && c.inheritance?.kind === "blueprint";
}

export function isTreatyExitLockedByLegacy(c: City, cityIdx: number): boolean {
  return (
    c.mode === 0 &&
    c.inheritance?.kind === "treaty" &&
    c.inheritance.treatyCity === cityIdx &&
    c.day < 7 &&
    !c.laws[8]
  );
}

export function legacySummaryLine(c: City): string {
  const inh = c.inheritance;
  if (!inh) return "空白新档 · 无跨季继承与附带义务";
  return `${inh.title}（承接「${inh.fromPath}」· 赠予：${inh.giftSummary} · 义务：${inh.obligationSummary}）`;
}

export function renderResultLegacySection(c: City): string {
  if (c.mode !== 0 || c.final < 0) return "";
  const rec = extractArchivedLegacy(c);
  if (!rec) return "";
  return (
    `<h2>下一代带走什么 · 跨季传承</h2>` +
    `<div class="epilogue-lead">${avatarImg("xiaoman", "avatar")}<div><strong>多年后 · 渡口旧月票</strong><span>小满带着上一季留下的物件回到临湾港。选择一样带进下一季新局——每一份馈赠也带着它要兑现的义务。</span></div></div>` +
    `<div class="legacy-choices">` +
    INHERITANCE_ORDER.map((kind, idx) => {
      const spec = inheritanceSpec(kind, rec.treatyCity);
      return `<button data-cmd="launchHeir${idx}" class="${idx === 0 ? "primary" : ""}">带走：${spec.title}<small>赠予 · ${spec.giftSummary}<br>义务 · ${spec.obligationSummary}</small></button>`;
    }).join("") +
    `</div>`
  );
}

export function renderIntroLegacySection(
  c: City,
  archived: ArchivedLegacy | null,
): string {
  if (c.mode !== 0) return "";
  if (!archived && !c.inheritance) return "";
  const inh = c.inheritance;
  const treatyCity = inh?.treatyCity ?? archived?.treatyCity ?? 0;
  const fromLabel = archived
    ? `上一季档案：「${archived.path}」 · ${finalOptions[archived.final] ?? "已结案"} · 装运 ${archived.cargo} 箱`
    : inh
      ? `已激活继承：「${inh.fromPath}」`
      : "";
  return (
    `<h2>跨季传承 · 下一代带走什么</h2>` +
    `<p>${fromLabel}</p>` +
    (inh
      ? `<blockquote><strong>当前已带入：${inh.title}</strong>赠予：${inh.giftSummary}<br>义务：${inh.obligationSummary}</blockquote>`
      : `<p>当前为空白新档。你可在第 1 周动工前选择一份传承，或直接以空白新档独立开局。</p>`) +
    `<div class="legacy-choices">` +
    INHERITANCE_ORDER.map((kind, idx) => {
      const spec = inheritanceSpec(kind, treatyCity);
      const active = inh?.kind === kind;
      return `<button data-cmd="applyHeir${idx}" class="${active ? "dark" : ""}">${active ? "✓ " : ""}${spec.title}<small>${spec.obligationSummary}</small></button>`;
    }).join("") +
    (inh
      ? `<button data-cmd="clearHeir">改用空白新档开局（不带继承与义务）</button>`
      : "") +
    `</div>`
  );
}
