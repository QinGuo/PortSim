import type { City } from "./society.ts";
import { renderIntroMutatorSection, type MutatorId } from "./bay-mutators.ts";

export type OriginKind =
  | "standard"
  | "union"
  | "academy"
  | "syndicate"
  | "austerity";

export interface TideState {
  origin: OriginKind;
  dynamic: boolean;
  mutators?: MutatorId[];
}

export interface OriginSpec {
  id: OriginKind;
  name: string;
  tag: string;
  perk: string;
  flaw: string;
  cargoGoal: number;
  storeGoal: number;
}

export interface DynamicHazardEntry {
  readonly day: number;
  readonly kind: "storm" | "flood" | "dry" | "hot";
  readonly name: string;
  readonly tip: string;
}

export interface MedalSpec {
  id: string;
  icon: string;
  name: string;
  rule: string;
  hidden?: boolean;
  teaserName?: string;
  teaserRule?: string;
}

export interface CampaignRuleDelta {
  watts: number;
  capacity: number;
  cargo: number;
  output: number;
  jobs: number;
  wages: number;
  spending: number;
  science: number;
  rights: number;
  label: string;
}

export const MEDALS_STORAGE_KEY = "portsim-medals-v1";

export const ORIGIN_ORDER: readonly OriginKind[] = [
  "standard",
  "union",
  "academy",
  "syndicate",
  "austerity",
];

export const ORIGIN_SPECS: Record<OriginKind, OriginSpec> = {
  standard: {
    id: "standard",
    name: "均衡委任",
    tag: "经典史诗",
    perk: "原汁原味平衡开局，严格沿用经典基准与固定剧情节奏",
    flaw: "无额外特权与附加限制",
    cargoGoal: 320,
    storeGoal: 3,
  },
  union: {
    id: "union",
    name: "老港工联推举",
    tag: "民生流派",
    perk: "自带《四天工作制》+ 旧港 #10 合作社，工坊/合作社造价 −15",
    flaw: "每裁撤 1 区夜班：周财政 −4，产业工人托管倾向 +4%",
    cargoGoal: 320,
    storeGoal: 3,
  },
  academy: {
    id: "academy",
    name: "学园技术官僚",
    tag: "科研流派",
    perk: "学园湾 #1 预建在运算力站，算力站/研究院造价 −15，科研财政转化加速",
    flaw: "开局资金 235，基础民意 −4%",
    cargoGoal: 320,
    storeGoal: 3,
  },
  syndicate: {
    id: "syndicate",
    name: "跨海航运特派",
    tag: "效率冲刺",
    perk: "开局资金 385 + 星河洲普通合约，运行无人港/工厂时产值 +12",
    flaw: "基础自主权 −8，终局货运目标升至 380 箱",
    cargoGoal: 380,
    storeGoal: 3,
  },
  austerity: {
    id: "austerity",
    name: "破产港务接盘侠",
    tag: "高难挑战",
    perk: "完成远洋船期订单现金奖励 +35%",
    flaw: "资金仅 195，供电 −4，目标升至 360 箱 & 4 家老店",
    cargoGoal: 360,
    storeGoal: 4,
  },
};

export const MEDAL_SPECS: readonly MedalSpec[] = [
  {
    id: "night_lamp",
    icon: "🏮",
    name: "不灭灯火",
    rule: "标准局达成委托，四区零裁撤夜班且期末 ≥5 家老店",
  },
  {
    id: "mega_port",
    icon: "🚢",
    name: "四百箱巨港",
    rule: "标准局达成委托且累计装运 ≥420 箱",
  },
  {
    id: "physical_brake",
    icon: "🔌",
    name: "物理刹车",
    rule: "以「分区共存」获胜，期末自主权 ≥85 且无接管锁",
  },
  {
    id: "combo_architect",
    icon: "🧩",
    name: "阵列大师",
    rule: "单局授牌激活 ≥3 组空间连携阵型",
  },
  {
    id: "charter_admiral",
    icon: "⚓",
    name: "远洋船王",
    rule: "单局完成 ≥3 单远洋船期订单且 0 违约",
  },
  {
    id: "austerity_savior",
    icon: "🛡",
    name: "破产逆袭",
    rule: "以「破产港务接盘侠」出身达成标准局委托",
  },
  {
    id: "tide_navigator",
    icon: "🌊",
    name: "动态弄潮",
    rule: "开启「动态潮汐日程」达成标准局委托",
  },
  {
    id: "four_seas",
    icon: "🧭",
    name: "四海通航",
    rule: "通关《四城战役》第 4 章晴沙港终局委托",
  },
  {
    id: "blackout_survivor",
    icon: "🕯",
    name: "烛火守夜",
    rule: "全程零独立电网挺过台风周，达成标准局委托、高难词缀保住 ≥3 店或通关第四幕",
    hidden: true,
    teaserName: "？？？ · 无微电网过台风",
    teaserRule: "隐藏挑战：全程零独立电网挺过台风周（达成委托、高难保店或通关第四幕）",
  },
];

export const CLASSIC_HAZARD_CALENDAR: readonly DynamicHazardEntry[] = [
  {
    day: 6,
    kind: "storm",
    name: "台风封桥",
    tip: "东堤桥头停运一周。每座独立电网抵消 4 电、1 箱港口损失，最多两座。",
  },
  {
    day: 10,
    kind: "flood",
    name: "河湾洪水",
    tip: "河岸、沙湾每处在运设施损失 8 消费、3 民意。公园不受灾，并保护共享街边的地块。",
  },
  {
    day: 12,
    kind: "dry",
    name: "河道干旱",
    tip: "河岸冷却暂停。高效芯片可让每座河岸算力站和研究院保留 1 电冷却。",
  },
  {
    day: 16,
    kind: "hot",
    name: "算力过热",
    tip: "每座内陆算力站少供 4 算力。河岸站免损，高效芯片使其他站损失减半。可调整配额或采购云算力。",
  },
  {
    day: 19,
    kind: "storm",
    name: "强台风封桥",
    tip: "东堤桥头停运一周。每座独立电网抵消 4 电、1 箱港口损失，最多三座。",
  },
];

export function defaultTide(): TideState {
  return { origin: "standard", dynamic: false };
}

export function isTideUntouched(t?: TideState): boolean {
  if (!t) return true;
  return t.origin === "standard" && !t.dynamic && !(t.mutators && t.mutators.length > 0);
}

export function mandateGoals(c: City): { cargo: number; stores: number } {
  if (c.mode !== 0) return { cargo: 320, stores: 3 };
  const spec = ORIGIN_SPECS[c.tide?.origin ?? "standard"] ?? ORIGIN_SPECS.standard;
  return { cargo: spec.cargoGoal, stores: spec.storeGoal };
}

export function originPriceDiscount(c: City, k: number): number {
  if (c.mode !== 0) return 0;
  const o = c.tide?.origin ?? "standard";
  if (o === "union" && (k === 6 || k === 9)) return -15;
  if (o === "academy" && (k === 0 || k === 10)) return -15;
  return 0;
}

export function applyOrigin(
  base: City,
  origin: OriginKind,
  dynamic = Boolean(base.tide?.dynamic),
): City {
  if (base.mode !== 0) return base;
  const next: City = structuredClone(base);
  next.tide = { origin, dynamic };
  if (origin === "union") {
    next.laws[4] = true;
    next.grid[9] = 9;
    next.off[9] = false;
  } else if (origin === "academy") {
    next.cash = 235;
    next.grid[12] = 0;
    next.off[12] = false;
  } else if (origin === "syndicate") {
    next.cash = 385;
    next.contracts[1] = 1;
  } else if (origin === "austerity") {
    next.cash = 195;
  }
  return next;
}

export function evaluateOriginDelta(
  c: City,
  ctx: { retired: number; running: number; factories: number; science: number },
): {
  watts: number;
  output: number;
  rights: number;
  mood: number;
  budget: number;
  workerVoteBias: number;
} {
  const zero = {
    watts: 0,
    output: 0,
    rights: 0,
    mood: 0,
    budget: 0,
    workerVoteBias: 0,
  };
  if (c.mode !== 0 || !c.tide || c.tide.origin === "standard") return zero;
  const o = c.tide.origin;
  if (o === "union") {
    return {
      ...zero,
      budget: -4 * ctx.retired,
      workerVoteBias: 4 * ctx.retired,
    };
  }
  if (o === "academy") {
    return {
      ...zero,
      mood: -4,
      budget: Math.floor(ctx.science / 6),
    };
  }
  if (o === "syndicate") {
    return {
      ...zero,
      output: ctx.running > 0 || ctx.factories > 0 ? 12 : 0,
      rights: -8,
    };
  }
  return { ...zero, watts: -4 };
}

function seededRand(seed: number, step: number): number {
  const x = Math.sin(seed * 127.1 + step * 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

const HAZARD_META: Record<
  DynamicHazardEntry["kind"],
  { name: string; tip: string }
> = {
  storm: {
    name: "台风封桥",
    tip: "东堤桥头停运一周。每座独立电网抵消 4 电、1 箱港口损失。",
  },
  flood: {
    name: "河湾洪水",
    tip: "河岸、沙湾每处在运设施损失 8 消费、3 民意。公园不受灾并护邻。",
  },
  dry: {
    name: "河道干旱",
    tip: "河岸冷却暂停。高效芯片可保留每座河岸站/研究院 1 电冷却。",
  },
  hot: {
    name: "算力过热",
    tip: "每座内陆算力站少供 4 算力。河岸站免损，高效芯片减半。",
  },
};

export function getActiveHazardCalendar(c: City): readonly DynamicHazardEntry[] {
  const act4Storm: DynamicHazardEntry = {
    day: 25,
    kind: "storm",
    name: "双网边界台风",
    tip: "强台风封锁跨海桥并冲击双网渡口。每座在运独立电网抵消 4 电、1 箱港口损失，最多三座。",
  };
  const withAct4 = (base: readonly DynamicHazardEntry[]) =>
    c.mode === 0 && c.act4?.active ? [...base, act4Storm] : base;
  if (c.mode !== 0 || !c.tide?.dynamic) return withAct4(CLASSIC_HAZARD_CALENDAR);
  const windows: [number, number][] = [
    [5, 7],
    [8, 10],
    [11, 13],
    [15, 17],
    [18, 19],
  ];
  const types: DynamicHazardEntry["kind"][] = ["storm", "flood", "dry", "hot"];
  const pickedDays: number[] = [];
  const entries: DynamicHazardEntry[] = [];
  for (let idx = 0; idx < windows.length; idx++) {
    const [lo, hi] = windows[idx];
    let day = lo + Math.floor(seededRand(c.seed, idx * 3 + 1) * (hi - lo + 1));
    if (pickedDays.length > 0 && day < pickedDays[pickedDays.length - 1] + 2) {
      day = Math.min(hi, pickedDays[pickedDays.length - 1] + 2);
    }
    pickedDays.push(day);
    let kind: DynamicHazardEntry["kind"];
    if (idx === 4) {
      kind = seededRand(c.seed, 99) > 0.45 ? "storm" : "hot";
    } else {
      const shift = Math.floor(seededRand(c.seed, 17) * types.length);
      kind = types[(idx + shift) % types.length];
    }
    const meta = HAZARD_META[kind];
    entries.push({
      day,
      kind,
      name: idx === 4 && kind === "storm" ? "强台风封桥" : meta.name,
      tip: meta.tip,
    });
  }
  return withAct4(entries);
}

export function evaluateCampaignRuleDelta(c: City): CampaignRuleDelta {
  const zero: CampaignRuleDelta = {
    watts: 0,
    capacity: 0,
    cargo: 0,
    output: 0,
    jobs: 0,
    wages: 0,
    spending: 0,
    science: 0,
    rights: 0,
    label: "",
  };
  if (c.mode !== 3) return zero;
  const g = c.grid.map((k, i) => (c.off[i] ? -1 : k));
  const count = (k: number) => g.filter((v) => v === k).length;
  const odd = c.day % 2 === 1;

  if (c.chapter === 0) {
    // 临湾市 · 母港大潮
    if (!odd) {
      const adjStations = [0, 1, 2, 3].filter((w) => {
        const b = w * 12;
        return [6, 9, 11].some((l) => g[b + l] === 0);
      }).length;
      return {
        ...zero,
        cargo: adjStations,
        label: "母港大潮：偶数周邻港算力站额外 +1 箱",
      };
    }
    const makers = count(6) + count(11);
    return {
      ...zero,
      output: makers * 6,
      label: "修船周：奇数周每座工坊/工厂额外 +6 产值",
    };
  }
  if (c.chapter === 1) {
    // 北辰城 · 极夜余热供暖
    const recovery = count(10) + count(3);
    return {
      ...zero,
      watts: (odd ? -3 : 0) + recovery * 2,
      science: recovery * 2,
      label: odd
        ? "北辰寒潮：供电 −3，研究院/独立电网余热各 +2 电 +2 科研"
        : "余热供暖：研究院/独立电网各 +2 电 +2 科研",
    };
  }
  if (c.chapter === 2) {
    // 星河洲 · 莫比乌斯竞价潮
    if (odd) {
      return {
        ...zero,
        capacity: 4,
        label: "竞价红利周：洲际算力 +4",
      };
    }
    return {
      ...zero,
      capacity: -2,
      rights: c.laws[6] ? 3 : -3,
      label: c.laws[6]
        ? "平台抽成周：算力 −2（数据授权护盾：自主 +3）"
        : "平台抽成周：算力 −2 · 自主 −3（立《数据授权》可反转）",
    };
  }
  // 晴沙港 · 暖瀑补贴与时间争夺
  const shielded = c.laws[1] || c.laws[3] || c.laws[9];
  return {
    ...zero,
    spending: 8,
    jobs: shielded ? 0 : -4,
    wages: shielded ? 4 : 0,
    label: shielded
      ? "暖瀑补贴：消费 +8 · 合作红利工资 +4"
      : "暖瀑补贴：消费 +8 · 挤占实操岗位 −4（立分红/持股/培训可化解）",
  };
}

export function isZeroMicrogridRun(c: City): boolean {
  return (
    !c.grid.includes(3) &&
    !c.log.some((row) => row.action.includes("独立电网"))
  );
}

function didPassActFourFinale(c: City): boolean {
  const a4 = c.act4;
  if (!a4?.active || !a4.completed) return false;
  const extra = c.log.slice(20);
  const act4Cargo = extra.reduce((s, x) => s + x.cargo, 0);
  const avgMood = extra.length
    ? Math.round(extra.reduce((s, x) => s + x.mood, 0) / extra.length)
    : c.log.at(-1)?.mood ?? 60;
  const lastStores = extra.at(-1)?.stores ?? c.log.at(-1)?.stores ?? 0;
  const lastRights = extra.at(-1)?.rights ?? c.log.at(-1)?.rights ?? 60;
  if (a4.regime === 0) return lastRights >= 55 && lastStores >= 3;
  if (a4.regime === 1) return act4Cargo >= 90 && lastStores >= 3;
  if (a4.regime === 2) {
    const islands = c.grid.filter((k, i) => k === 3 && !c.off[i]).length;
    const chips =
      (islands >= 2 ? 1 : 0) +
      (c.laws[7] ? 1 : 0) +
      (c.laws[8] ? 1 : 0) +
      (lastRights >= 72 ? 1 : 0);
    return chips >= 3 && lastStores >= 3;
  }
  return lastStores >= 3 && avgMood >= 62;
}

export function evaluateRunMedals(c: City, won: boolean): string[] {
  const unlocked: string[] = [];
  if (c.mode === 0 && won) {
    const cargo = c.log.reduce((acc, row) => acc + row.cargo, 0);
    const last = c.log.at(-1);
    if (!c.lost.some(Boolean) && (last?.stores ?? 0) >= 5) {
      unlocked.push("night_lamp");
    }
    if (cargo >= 420) unlocked.push("mega_port");
    if (
      c.final === 3 &&
      (last?.rights ?? 0) >= 85 &&
      (c.apex?.cradle.pactWeeksLeft ?? 0) === 0
    ) {
      unlocked.push("physical_brake");
    }
    if (c.tide?.origin === "austerity") unlocked.push("austerity_savior");
    if (c.tide?.dynamic) unlocked.push("tide_navigator");
  }
  if (c.mode === 0 && c.log.length >= 20 && isZeroMicrogridRun(c)) {
    const lastStores = c.log.at(-1)?.stores ?? 0;
    const harshGrid = Boolean(
      c.tide?.mutators?.includes("grid_aging") ||
        c.tide?.origin === "austerity",
    );
    if (won || didPassActFourFinale(c) || (harshGrid && lastStores >= 3)) {
      unlocked.push("blackout_survivor");
    }
  }
  if ((c.apex?.claimedCombos.length ?? 0) >= 3) {
    unlocked.push("combo_architect");
  }
  if (
    (c.apex?.completedCharters.length ?? 0) >= 3 &&
    (c.apex?.breachedCharters.length ?? 0) === 0
  ) {
    unlocked.push("charter_admiral");
  }
  if (c.mode === 3 && c.chapter === 3 && won) {
    unlocked.push("four_seas");
  }
  return unlocked;
}

function defaultStorage(): Storage | null {
  try {
    return typeof localStorage !== "undefined" ? localStorage : null;
  } catch {
    return null;
  }
}

export function loadUnlockedMedals(
  storage: Storage | null = defaultStorage(),
): string[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(MEDALS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === "string")
      : [];
  } catch {
    return [];
  }
}

export function recordUnlockedMedals(
  c: City,
  won: boolean,
  storage: Storage | null = defaultStorage(),
): string[] {
  const fresh = evaluateRunMedals(c, won);
  const existing = loadUnlockedMedals(storage);
  const merged = Array.from(new Set([...existing, ...fresh]));
  if (storage && merged.length > existing.length) {
    try {
      storage.setItem(MEDALS_STORAGE_KEY, JSON.stringify(merged));
    } catch {
      // Ignore quota errors
    }
  }
  return merged;
}

export function renderIntroOriginSection(c: City): string {
  if (c.mode !== 0 || c.day !== 1 || c.log.length > 0) return "";
  const curOrigin = c.tide?.origin ?? "standard";
  const curDyn = Boolean(c.tide?.dynamic);
  const curMut = c.tide?.mutators?.length ?? 0;
  const isCustom = curOrigin !== "standard" || curDyn || curMut > 0;
  return (
    `<details class="origin-fold"${isCustom ? " open" : ""}>` +
    `<summary>🏛 执政宪章与动态潮汐（可选进阶 · 当前：${ORIGIN_SPECS[curOrigin].name}${curDyn ? " + 动态日程" : ""}${curMut ? ` + ${curMut} 项变局` : ""}）</summary>` +
    `<div class="origin-grid">` +
    ORIGIN_ORDER.map((id, idx) => {
      const sp = ORIGIN_SPECS[id];
      const active = curOrigin === id;
      return (
        `<button type="button" data-cmd="origin${idx}" class="origin-btn${active ? " dark" : ""}">` +
        `<b>${active ? "✓ " : ""}${sp.name}</b><small>${sp.perk}<br>代价：${sp.flaw}</small>` +
        `</button>`
      );
    }).join("") +
    `</div>` +
    `<button type="button" data-cmd="toggleDynamic" class="origin-dyn-btn${curDyn ? " dark" : ""}">` +
    `${curDyn ? "✓ 已启用" : "○ 未启用"} 动态潮汐日程（按种子重排灾害与随机船期 · 种子 #${c.seed}）` +
    `</button>` +
    renderIntroMutatorSection(c) +
    `</details>`
  );
}

export function renderMedalWallCard(
  storage: Storage | null = defaultStorage(),
): string {
  const unlocked = new Set(loadUnlockedMedals(storage));
  return (
    `<section class="medal-wall" role="region" aria-label="临湾市长勋章墙">` +
    `<div class="mw-head"><strong>🏅 临湾市长勋章墙</strong><span>${unlocked.size} / ${MEDAL_SPECS.length}</span></div>` +
    `<div class="mw-grid">` +
    MEDAL_SPECS.map((m) => {
      const has = unlocked.has(m.id);
      const label = has ? m.name : m.hidden ? (m.teaserName ?? "？？？") : m.name;
      const desc = has ? m.rule : m.hidden ? (m.teaserRule ?? m.rule) : m.rule;
      return (
        `<div class="mw-item${has ? " unlocked" : m.hidden ? " hidden-medal" : ""}">` +
        `<span class="mw-icon">${has ? m.icon : "○"}</span>` +
        `<div><b>${label}</b><small>${desc}</small></div>` +
        `</div>`
      );
    }).join("") +
    `</div>` +
    `</section>`
  );
}
