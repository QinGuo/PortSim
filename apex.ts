import { renderBayChainsSection } from "./bay-life.ts";
import { renderActPacingStrip } from "./field-ops.ts";
import { renderActFourDockSection } from "./act-four.ts";
import { renderChapterDecreeCard } from "./campaign-voyage.ts";
import { renderSandboxWorkshopPanel } from "./campaign-voyage.ts";
import { renderCradleOpsSection } from "./cradle-ai.ts";
import { home, port, power, shops, tiles } from "./game.ts";
import type { City } from "./society.ts";
import { isZeroMicrogridRun } from "./tide.ts";
import { renderCradleVoiceButton } from "./voices.ts";

export type ComboId =
  | "compute_triad"
  | "smart_shipyard"
  | "lifeline_grid"
  | "commons_street"
  | "creative_campus"
  | "green_headland";

export type PactId = "cargo" | "grid" | "comfort";

export interface CradleRatchetState {
  activePact: PactId | null;
  pactWeeksLeft: number;
  minAi: number;
  coupling: number; // 0..6
  withdrawalWeeks: number;
  cleanOverrideBonus: number; // 0..10
  pactsAccepted: number;
}

export interface ActiveCharterState {
  id: string;
  acceptedDay: number;
  deadlineDay: number;
  progress: number;
}

export interface ApexState {
  claimedCombos: string[];
  charteredWards: [boolean, boolean, boolean, boolean];
  activeCharter: ActiveCharterState | null;
  completedCharters: string[];
  breachedCharters: string[];
  activeEdict: number; // -1 none, 0 overclock, 1 ferry, 2 double build, 3 emergency grid
  edictCooldownUntil: number;
  overclockRecover: boolean;
  extraBuildUsed: boolean;
  cradle: CradleRatchetState;
}

export interface ComboSpec {
  id: ComboId;
  name: string;
  requirement: string;
  effectText: string;
  instantCash: number;
  color: number;
  delta: {
    watts?: number;
    science?: number;
    cargo?: number;
    jobs?: number;
    care?: number;
    rights?: number;
    spending?: number;
    mood?: number;
    wages?: number;
  };
}

export interface WardSpec {
  ward: number;
  name: string;
  arteryName: string;
  blocks: number[];
  effectText: string;
  instantCash: number;
}

export interface CharterSpec {
  id: string;
  name: string;
  shortName: string;
  windowStart: number;
  windowEnd: number;
  duration: number;
  goalText: string;
  rewardCash: number;
  penaltyCash: number;
  rewardNote: string;
  mode: "weeks" | "cumCargo" | "single";
  target: number;
  dynamicOnly?: boolean;
}

export interface EdictSpec {
  id: number;
  icon: string;
  name: string;
  cost: number;
  cooldown: number;
  brief: string;
}

export interface PactSpec {
  id: PactId;
  name: string;
  brief: string;
  costText: string;
  weeks: number;
  minAi: number;
  instantCash: number;
}

export interface ApexDelta {
  capacity: number;
  watts: number;
  cargo: number;
  jobs: number;
  wages: number;
  spending: number;
  science: number;
  care: number;
  rights: number;
  mood: number;
  voteBias: number;
  output: number;
  budget: number;
}

export interface ApexArteriesVisual {
  bridge: "idle" | "active" | "blocked" | "backup";
  rail: boolean;
  ferry: boolean;
  cargoScale: number;
}

export interface ComboAnchorVisual {
  ward: number;
  tile: number;
  color: number;
}

export const COMBO_SPECS: readonly ComboSpec[] = [
  {
    id: "compute_triad",
    name: "三连智算簇",
    requirement: "同区 1 座算力站相邻另 2 座在运算力站",
    effectText: "科研 +3 · 余电 +1",
    instantCash: 25,
    color: 0x45e0d4,
    delta: { science: 3, watts: 1 },
  },
  {
    id: "smart_shipyard",
    name: "智造修船港",
    requirement: "同区算力站同时相邻港口与工坊/工厂",
    effectText: "货运 +2 箱 · 岗位 +3",
    instantCash: 30,
    color: 0x45e0d4,
    delta: { cargo: 2, jobs: 3 },
  },
  {
    id: "lifeline_grid",
    name: "全天候生命线",
    requirement: "同区医院相邻算力站，且本区独立电网在运",
    effectText: "医疗 +8 · 自主权 +4",
    instantCash: 20,
    color: 0x7be08a,
    delta: { care: 8, rights: 4 },
  },
  {
    id: "commons_street",
    name: "烟火共富街",
    requirement: "集市/新住宅邻宅或早餐街，且同区有合作社/供销社",
    effectText: "消费 +10 · 民意 +4",
    instantCash: 20,
    color: 0xffb347,
    delta: { spending: 10, mood: 4 },
  },
  {
    id: "creative_campus",
    name: "海湾创客园",
    requirement: "大学相邻公园，且邻宅/新住宅或同区有创意楼",
    effectText: "科研 +4 · 工资 +5",
    instantCash: 25,
    color: 0xffb347,
    delta: { science: 4, wages: 5 },
  },
  {
    id: "green_headland",
    name: "零碳风电走廊",
    requirement: "同区齐备在运独立电网、公园与研究院",
    effectText: "余电 +3 · 科研 +3 · 民意 +2",
    instantCash: 25,
    color: 0x7be08a,
    delta: { watts: 3, science: 3, mood: 2 },
  },
];

export const WARD_SPECS: readonly WardSpec[] = [
  {
    ward: 0,
    name: "深水母港船坞",
    arteryName: "环湾渡轮动脉",
    blocks: [0, 2, 6, 11, 9],
    effectText: "货运 +2 箱 · 消费 +6",
    instantCash: 15,
  },
  {
    ward: 1,
    name: "清河水冷学城",
    arteryName: "跨河轻轨人才线",
    blocks: [0, 4, 10, 12],
    effectText: "科研 +4 · 工资 +4",
    instantCash: 15,
  },
  {
    ward: 2,
    name: "金沙宜居消费湾",
    arteryName: "金沙生态缓冲带",
    blocks: [1, 5, 7, 8, 9],
    effectText: "消费 +8 · 民意 +3（洪水周缓冲 +4 消费）",
    instantCash: 15,
  },
  {
    ward: 3,
    name: "外海风电智算岛",
    arteryName: "红钢斜拉大桥动脉",
    blocks: [3, 0, 6, 11, 13],
    effectText: "余电 +4 · 货运 +2 箱（台风封桥需双网互备）",
    instantCash: 15,
  },
];

export const CHARTER_POOL: readonly CharterSpec[] = [
  {
    id: "coastal_fast",
    name: "近海建材快船",
    shortName: "建材快船",
    windowStart: 1,
    windowEnd: 5,
    duration: 3,
    goalText: "3 周内任 2 周货运 ≥15 箱",
    rewardCash: 55,
    penaltyCash: 15,
    rewardNote: "资金 +55",
    mode: "weeks",
    target: 2,
  },
  {
    id: "northern_coldchain",
    name: "北辰急诊冷链班轮",
    shortName: "冷链班轮",
    windowStart: 5,
    windowEnd: 9,
    duration: 3,
    goalText: "任 1 周货运 ≥18 箱且医疗 ≥60",
    rewardCash: 65,
    penaltyCash: 20,
    rewardNote: "资金 +65",
    mode: "single",
    target: 1,
  },
  {
    id: "coop_zerocarbon",
    name: "合作社零碳远洋单",
    shortName: "零碳远洋",
    windowStart: 9,
    windowEnd: 13,
    duration: 3,
    goalText: "累计装运 ≥40 箱且达标周余电 ≥2、老店 ≥4",
    rewardCash: 75,
    penaltyCash: 20,
    rewardNote: "资金 +75 · 合作社图纸 +1",
    mode: "cumCargo",
    target: 40,
  },
  {
    id: "precision_hull",
    name: "跨洋精密船坞母船",
    shortName: "精密母船",
    windowStart: 13,
    windowEnd: 17,
    duration: 3,
    goalText: "任 1 周货运 ≥23 箱且科研 ≥12",
    rewardCash: 90,
    penaltyCash: 25,
    rewardNote: "资金 +90 · 资本再投 +150",
    mode: "single",
    target: 1,
  },
  {
    id: "dawn_autonomy",
    name: "黎明自治远航号",
    shortName: "黎明远航",
    windowStart: 16,
    windowEnd: 20,
    duration: 3,
    goalText: "任 1 周货运 ≥25 箱、自主 ≥65、老店 ≥4",
    rewardCash: 100,
    penaltyCash: 25,
    rewardNote: "资金 +100",
    mode: "single",
    target: 1,
  },
  {
    id: "star_compute",
    name: "星河洲算力急件船",
    shortName: "算力急件",
    windowStart: 4,
    windowEnd: 10,
    duration: 2,
    goalText: "任 1 周总算力 ≥28 且货运 ≥17 箱",
    rewardCash: 70,
    penaltyCash: 20,
    rewardNote: "资金 +70",
    mode: "single",
    target: 1,
    dynamicOnly: true,
  },
  {
    id: "sunny_festival",
    name: "晴沙海湾早市邮轮",
    shortName: "早市邮轮",
    windowStart: 8,
    windowEnd: 15,
    duration: 2,
    goalText: "任 1 周留灯 ≥5 家且民意 ≥72%",
    rewardCash: 70,
    penaltyCash: 15,
    rewardNote: "资金 +70",
    mode: "single",
    target: 1,
    dynamicOnly: true,
  },
  {
    id: "post_tide_convoy",
    name: "潮后跨湾补给船",
    shortName: "潮后补给",
    windowStart: 21,
    windowEnd: 24,
    duration: 2,
    goalText: "任 1 周货运 ≥22 箱且留灯 ≥3 家",
    rewardCash: 80,
    penaltyCash: 20,
    rewardNote: "资金 +80",
    mode: "single",
    target: 1,
  },
];

export const EDICT_SPECS: readonly EdictSpec[] = [
  {
    id: 0,
    icon: "⚡",
    name: "机房液冷超频",
    cost: 15,
    cooldown: 2,
    brief: "本周算力 +8 · 货运 +2 箱 · 余电 −2（次周散热 −2 算力）",
  },
  {
    id: 1,
    icon: "⛴",
    name: "环湾夜渡专班",
    cost: 18,
    cooldown: 2,
    brief: "本周街区消费 +14 · 民意 +5 · 余电 −1",
  },
  {
    id: 2,
    icon: "🛠",
    name: "工坊连夜扩建",
    cost: 25,
    cooldown: 3,
    brief: "本周已建房时重置施工权，可同周再建/升级第 2 座设施",
  },
  {
    id: 3,
    icon: "🛡",
    name: "独立电网应急并网",
    cost: 20,
    cooldown: 2,
    brief: "本周余电 +10 · 自主权 +4",
  },
];

export const CRADLE_PACTS: readonly PactSpec[] = [
  {
    id: "cargo",
    name: "《摇篮港务托管补贴》",
    brief: "立即到账 +60 资金，未来 3 周货运 +3 箱/周",
    costText: "锁定 AI ≥ L3（3 周）· 耦合度 +1",
    weeks: 3,
    minAi: 3,
    instantCash: 60,
  },
  {
    id: "grid",
    name: "《摇篮云端算电调峰》",
    brief: "零费用，未来 2 周余电 +8 · 算力 +12",
    costText: "锁定 AI ≥ L4（2 周）· 耦合度 +1",
    weeks: 2,
    minAi: 4,
    instantCash: 0,
  },
  {
    id: "comfort",
    name: "《摇篮恒温民生消费券》",
    brief: "零费用，未来 3 周消费 +18 · 民意 +8",
    costText: "锁定 AI ≥ L3（3 周）· 托管倾向 +3%",
    weeks: 3,
    minAi: 3,
    instantCash: 0,
  },
];

export const ZERO_APEX_DELTA: ApexDelta = {
  capacity: 0,
  watts: 0,
  cargo: 0,
  jobs: 0,
  wages: 0,
  spending: 0,
  science: 0,
  care: 0,
  rights: 0,
  mood: 0,
  voteBias: 0,
  output: 0,
  budget: 0,
};

export function defaultApex(): ApexState {
  return {
    claimedCombos: [],
    charteredWards: [false, false, false, false],
    activeCharter: null,
    completedCharters: [],
    breachedCharters: [],
    activeEdict: -1,
    edictCooldownUntil: 0,
    overclockRecover: false,
    extraBuildUsed: false,
    cradle: {
      activePact: null,
      pactWeeksLeft: 0,
      minAi: 0,
      coupling: 0,
      withdrawalWeeks: 0,
      cleanOverrideBonus: 0,
      pactsAccepted: 0,
    },
  };
}

export function isApexUntouched(a?: ApexState): boolean {
  if (!a) return true;
  return (
    a.claimedCombos.length === 0 &&
    !a.charteredWards.some(Boolean) &&
    a.activeCharter === null &&
    a.completedCharters.length === 0 &&
    a.breachedCharters.length === 0 &&
    a.activeEdict < 0 &&
    a.edictCooldownUntil === 0 &&
    !a.overclockRecover &&
    !a.extraBuildUsed &&
    a.cradle.activePact === null &&
    a.cradle.pactWeeksLeft === 0 &&
    a.cradle.minAi === 0 &&
    a.cradle.coupling === 0 &&
    a.cradle.withdrawalWeeks === 0 &&
    a.cradle.cleanOverrideBonus === 0 &&
    a.cradle.pactsAccepted === 0
  );
}

export function ensureApex(c: City): ApexState {
  return c.apex ? structuredClone(c.apex) : defaultApex();
}

function liveGrid(c: City): number[] {
  return c.grid.map((k, i) => (c.off[i] ? -1 : k));
}

function adjInWard(loc: number): number[] {
  const base = loc - (loc % 12);
  return tiles[loc % 12].neighbors.map((j) => base + j);
}

function hasNeighborKind(g: number[], loc: number, kind: number): boolean {
  return adjInWard(loc).some(
    (j) =>
      g[j] === kind ||
      (kind === 8 && j % 12 === home) ||
      (kind === 1 && j % 12 === shops),
  );
}

function findComboMatch(
  g: number[],
  comboId: ComboId,
): { wards: number[]; anchorTile: number; linksByWard: Record<number, [number, number, number][]> } {
  const wards: number[] = [];
  let anchorTile = -1;
  const linksByWard: Record<number, [number, number, number][]> = {};
  const spec = COMBO_SPECS.find((s) => s.id === comboId)!;

  for (let w = 0; w < 4; w++) {
    const base = w * 12;
    const wg = g.slice(base, base + 12);
    let hitTile = -1;
    const links: [number, number, number][] = [];

    if (comboId === "compute_triad") {
      for (let i = 0; i < 12; i++) {
        if (wg[i] !== 0) continue;
        const around = tiles[i].neighbors.filter((j) => wg[j] === 0);
        if (around.length >= 2) {
          hitTile = i;
          around.forEach((j) => links.push([i, j, spec.color]));
          break;
        }
      }
    } else if (comboId === "smart_shipyard") {
      for (let i = 0; i < 12; i++) {
        if (wg[i] !== 0) continue;
        const nbs = tiles[i].neighbors;
        const adjPort = nbs.includes(port);
        const maker = nbs.find((j) => wg[j] === 6 || wg[j] === 11);
        if (adjPort && maker !== undefined) {
          hitTile = i;
          links.push([i, port, spec.color], [i, maker, spec.color]);
          break;
        }
      }
    } else if (comboId === "lifeline_grid") {
      if (wg[power] === 3) {
        for (let i = 0; i < 12; i++) {
          if (wg[i] !== 5) continue;
          const st = tiles[i].neighbors.find((j) => wg[j] === 0);
          if (st !== undefined) {
            hitTile = i;
            links.push([i, st, spec.color], [i, power, spec.color]);
            break;
          }
        }
      }
    } else if (comboId === "commons_street") {
      const coopIdx = wg.findIndex((k) => k === 9 || k === 13);
      if (coopIdx >= 0) {
        for (let i = 0; i < 12; i++) {
          if (wg[i] !== 1 && wg[i] !== 8) continue;
          const loc = base + i;
          const hitHome = hasNeighborKind(g, loc, 8);
          const hitShop = hasNeighborKind(g, loc, 1);
          if ((wg[i] === 1 && hitHome) || (wg[i] === 8 && (hitShop || hitHome))) {
            hitTile = i;
            links.push([i, coopIdx, spec.color]);
            const anchorRef = wg[i] === 1 ? home : shops;
            if (tiles[i].neighbors.includes(anchorRef)) {
              links.push([i, anchorRef, spec.color]);
            }
            break;
          }
        }
      }
    } else if (comboId === "creative_campus") {
      const hasCreative = wg.includes(12);
      for (let i = 0; i < 12; i++) {
        if (wg[i] !== 4) continue;
        const parkIdx = tiles[i].neighbors.find((j) => wg[j] === 7);
        const homeAdj = hasNeighborKind(g, base + i, 8);
        if (parkIdx !== undefined && (homeAdj || hasCreative)) {
          hitTile = i;
          links.push([i, parkIdx, spec.color]);
          const crIdx = wg.indexOf(12);
          if (crIdx >= 0) links.push([i, crIdx, spec.color]);
          break;
        }
      }
    } else if (comboId === "green_headland") {
      const pIdx = wg.indexOf(3);
      const parkIdx = wg.indexOf(7);
      const labIdx = wg.indexOf(10);
      if (pIdx >= 0 && parkIdx >= 0 && labIdx >= 0) {
        hitTile = labIdx;
        links.push([labIdx, pIdx, spec.color], [labIdx, parkIdx, spec.color]);
      }
    }

    if (hitTile >= 0) {
      wards.push(w);
      linksByWard[w] = links;
      if (anchorTile < 0) anchorTile = base + hitTile;
    }
  }
  return { wards, anchorTile, linksByWard };
}

export interface LiveComboStatus {
  spec: ComboSpec;
  wards: number[];
  anchorTile: number; // global 0..47 or -1
  linksByWard: Record<number, [number, number, number][]>;
  claimed: boolean;
  ready: boolean;
  active: boolean;
}

export function detectLiveCombos(c: City): LiveComboStatus[] {
  const g = liveGrid(c);
  const claimedSet = new Set(c.apex?.claimedCombos ?? []);
  return COMBO_SPECS.map((spec) => {
    const match = findComboMatch(g, spec.id);
    const claimed = claimedSet.has(spec.id);
    return {
      spec,
      wards: match.wards,
      anchorTile: match.anchorTile,
      linksByWard: match.linksByWard,
      claimed,
      ready: match.wards.length > 0 && !claimed,
      active: match.wards.length > 0 && claimed,
    };
  });
}

export function detectNewCombosAtPlacement(
  c: City,
  loc: number,
  k: number,
): { spec: ComboSpec; links: [number, number, number][] }[] {
  const area = Math.floor(loc / 12);
  const nextGrid = liveGrid(c);
  nextGrid[loc] = k;
  const claimedSet = new Set(c.apex?.claimedCombos ?? []);
  const hits: { spec: ComboSpec; links: [number, number, number][] }[] = [];
  for (const spec of COMBO_SPECS) {
    if (claimedSet.has(spec.id)) continue;
    const before = findComboMatch(liveGrid(c), spec.id);
    if (before.wards.includes(area)) continue;
    const after = findComboMatch(nextGrid, spec.id);
    if (after.wards.includes(area)) {
      hits.push({ spec, links: after.linksByWard[area] ?? [] });
    }
  }
  return hits;
}

export function claimCombo(
  c: City,
  comboId: string,
): { city: City; cashDelta: number; claimed: boolean } {
  const match = detectLiveCombos(c).find((x) => x.spec.id === comboId);
  if (!match || !match.ready) return { city: c, cashDelta: 0, claimed: false };
  const apex = ensureApex(c);
  apex.claimedCombos.push(comboId);
  const cashDelta = match.spec.instantCash;
  return {
    city: { ...c, apex, cash: c.cash + cashDelta },
    cashDelta,
    claimed: true,
  };
}

export function reconcileApexAfterUndo(c: City, prior: City): City {
  if (!c.apex) return c;
  const apex = ensureApex(c);
  let cashRefundAdjust = 0;
  const priorCombos = new Set(prior.apex?.claimedCombos ?? []);
  const g = liveGrid(c);
  const keptCombos: string[] = [];
  for (const cid of apex.claimedCombos) {
    if (priorCombos.has(cid)) {
      keptCombos.push(cid);
      continue;
    }
    const spec = COMBO_SPECS.find((s) => s.id === cid);
    const live = detectLiveCombos({ ...c, apex: { ...apex, claimedCombos: [] } }).find(
      (x) => x.spec.id === cid,
    );
    if (live && live.wards.length > 0) {
      keptCombos.push(cid);
    } else if (spec) {
      cashRefundAdjust -= spec.instantCash;
    }
  }
  apex.claimedCombos = keptCombos;
  for (let w = 0; w < 4; w++) {
    if (apex.charteredWards[w] && !prior.apex?.charteredWards?.[w]) {
      const spec = WARD_SPECS[w];
      const count = g
        .slice(w * 12, w * 12 + 12)
        .filter((k) => spec.blocks.includes(k)).length;
      if (count < 2) {
        apex.charteredWards[w] = false;
        cashRefundAdjust -= spec.instantCash;
      }
    }
  }
  return {
    ...c,
    apex: isApexUntouched(apex) && !prior.apex ? undefined : apex,
    cash: c.cash + cashRefundAdjust,
  };
}

export function wardSpecialtyProgress(c: City): {
  spec: WardSpec;
  count: number;
  needed: number;
  chartered: boolean;
  ready: boolean;
}[] {
  const g = liveGrid(c);
  const charteredFlags = c.apex?.charteredWards ?? [false, false, false, false];
  return WARD_SPECS.map((spec) => {
    const base = spec.ward * 12;
    const count = g
      .slice(base, base + 12)
      .filter((k) => spec.blocks.includes(k)).length;
    const chartered = Boolean(charteredFlags[spec.ward]);
    return {
      spec,
      count,
      needed: 2,
      chartered,
      ready: !chartered && count >= 2,
    };
  });
}

export function charterWard(
  c: City,
  ward: number,
): { city: City; cashDelta: number; ok: boolean } {
  if (ward < 0 || ward > 3) return { city: c, cashDelta: 0, ok: false };
  const prog = wardSpecialtyProgress(c)[ward];
  if (!prog || !prog.ready) return { city: c, cashDelta: 0, ok: false };
  const apex = ensureApex(c);
  apex.charteredWards[ward] = true;
  return {
    city: { ...c, apex, cash: c.cash + prog.spec.instantCash },
    cashDelta: prog.spec.instantCash,
    ok: true,
  };
}

export function availableCharters(c: City): CharterSpec[] {
  if (![0, 3, 4].includes(c.mode)) return [];
  const a = c.apex;
  if (a?.activeCharter) return [];
  const done = new Set([
    ...(a?.completedCharters ?? []),
    ...(a?.breachedCharters ?? []),
  ]);
  const isDyn = Boolean(c.tide?.dynamic);
  const list = CHARTER_POOL.filter((ch) => {
    if (done.has(ch.id)) return false;
    if (ch.dynamicOnly && !isDyn) return false;
    if (c.mode === 4) return true;
    return c.day >= ch.windowStart && c.day <= ch.windowEnd;
  });
  if (!isDyn || list.length <= 1) return list;
  const h = (id: string) =>
    Math.sin(c.seed * 73 + c.day * 17 + id.length * 19 + id.charCodeAt(0) * 11);
  return list.slice().sort((x, y) => h(x.id) - h(y.id));
}

export function getCharterSpec(id: string): CharterSpec | undefined {
  return CHARTER_POOL.find((x) => x.id === id);
}

export function acceptCharter(
  c: City,
  charterId: string,
): { city: City; ok: boolean } {
  if (![0, 3, 4].includes(c.mode)) return { city: c, ok: false };
  const apex = ensureApex(c);
  if (apex.activeCharter) return { city: c, ok: false };
  const spec = availableCharters(c).find((x) => x.id === charterId);
  if (!spec) return { city: c, ok: false };
  apex.activeCharter = {
    id: spec.id,
    acceptedDay: c.day,
    deadlineDay: c.day + spec.duration - 1,
    progress: 0,
  };
  return { city: { ...c, apex }, ok: true };
}

export function evaluateApexDelta(
  c: City,
  hazard: { storm: boolean; flood: boolean },
): ApexDelta {
  const a = c.apex;
  if (!a || isApexUntouched(a)) return ZERO_APEX_DELTA;

  let capacity = 0,
    watts = 0,
    cargo = 0,
    jobs = 0,
    wages = 0,
    spending = 0,
    science = 0,
    care = 0,
    rights = 0,
    mood = 0,
    voteBias = 0;

  // 1. Active claimed formation combos (must remain powered/unpaused to grant bonuses)
  for (const st of detectLiveCombos(c)) {
    if (!st.active) continue;
    const d = st.spec.delta;
    watts += d.watts ?? 0;
    science += d.science ?? 0;
    cargo += d.cargo ?? 0;
    jobs += d.jobs ?? 0;
    care += d.care ?? 0;
    rights += d.rights ?? 0;
    spending += d.spending ?? 0;
    mood += d.mood ?? 0;
    wages += d.wages ?? 0;
  }

  // 2. Chartered four-ward arteries & bridge bottleneck
  const g = liveGrid(c);
  const hasEastGrid = g[3 * 12 + power] === 3;
  const hasInnerGrid = [0, 1, 2].some((w) => g[w * 12 + power] === 3);
  if (a.charteredWards[0]) {
    cargo += 2;
    spending += 6;
  }
  if (a.charteredWards[1]) {
    science += 4;
    wages += 4;
  }
  if (a.charteredWards[2]) {
    spending += 8 + (hazard.flood ? 4 : 0);
    mood += 3;
  }
  if (a.charteredWards[3]) {
    if (hazard.storm) {
      if (hasEastGrid && hasInnerGrid) watts += 2;
    } else {
      watts += 4;
      cargo += 2;
    }
  }

  // 3. Mayoral tactical edict & overclock recovery
  if (a.activeEdict === 0) {
    capacity += 8;
    cargo += 2;
    watts -= 2;
  } else if (a.activeEdict === 1) {
    spending += 14;
    mood += 5;
    watts -= 1;
  } else if (a.activeEdict === 3) {
    watts += 10;
    rights += 4;
  }
  if (a.overclockRecover) {
    capacity -= 2;
  }

  // 4. Cradle AI Faustian pacts & withdrawal friction
  const cr = a.cradle;
  if (cr.pactWeeksLeft > 0) {
    if (cr.activePact === "cargo") cargo += 3;
    else if (cr.activePact === "grid") {
      watts += 8;
      capacity += 12;
    } else if (cr.activePact === "comfort") {
      spending += 18;
      mood += 8;
      voteBias += 3;
    }
  }
  if (cr.withdrawalWeeks > 0) {
    capacity -= 3;
    cargo -= 1;
  }
  rights += cr.cleanOverrideBonus;

  return {
    capacity,
    watts,
    cargo,
    jobs,
    wages,
    spending,
    science,
    care,
    rights,
    mood,
    voteBias,
    output: 0,
    budget: 0,
  };
}

export function canTriggerEdict(
  c: City,
  edictId: number,
): { ok: boolean; reason: string } {
  const spec = EDICT_SPECS.find((e) => e.id === edictId);
  if (!spec) return { ok: false, reason: "未知急令" };
  if (![0, 3, 4].includes(c.mode)) return { ok: false, reason: "仅主线/战役/沙盒可用" };
  const a = c.apex ?? defaultApex();
  if (a.activeEdict >= 0) return { ok: false, reason: "本周已发布急令" };
  if (c.day < a.edictCooldownUntil)
    return { ok: false, reason: `冷却中（第 ${a.edictCooldownUntil} 周恢复）` };
  if (c.cash < spec.cost) return { ok: false, reason: `资金不足（需 ${spec.cost}）` };
  if (edictId === 2) {
    if (c.used < 0) return { ok: false, reason: "先完成本周第 1 座建设" };
    if (a.extraBuildUsed) return { ok: false, reason: "本周已扩建一次" };
  }
  return { ok: true, reason: "" };
}

export function triggerEdict(
  c: City,
  edictId: number,
): { city: City; ok: boolean; reason: string } {
  const chk = canTriggerEdict(c, edictId);
  if (!chk.ok) return { city: c, ok: false, reason: chk.reason };
  const spec = EDICT_SPECS.find((e) => e.id === edictId)!;
  const apex = ensureApex(c);
  apex.activeEdict = edictId;
  apex.edictCooldownUntil = c.day + spec.cooldown;
  let used = c.used;
  if (edictId === 2) {
    used = -1;
    apex.extraBuildUsed = true;
  }
  return {
    city: { ...c, apex, used, cash: c.cash - spec.cost },
    ok: true,
    reason: "",
  };
}

export function acceptCradlePact(
  c: City,
  pactId: PactId,
): { city: City; ok: boolean } {
  const spec = CRADLE_PACTS.find((p) => p.id === pactId);
  if (!spec || ![0, 3, 4].includes(c.mode)) return { city: c, ok: false };
  const apex = ensureApex(c);
  if (apex.cradle.activePact && apex.cradle.pactWeeksLeft > 0) {
    return { city: c, ok: false };
  }
  apex.cradle.activePact = pactId;
  apex.cradle.pactWeeksLeft = spec.weeks;
  apex.cradle.minAi = Math.max(apex.cradle.minAi, spec.minAi);
  apex.cradle.coupling = Math.min(6, apex.cradle.coupling + 1);
  apex.cradle.pactsAccepted += 1;
  return {
    city: {
      ...c,
      apex,
      ai: Math.max(c.ai, spec.minAi),
      cash: c.cash + spec.instantCash,
    },
    ok: true,
  };
}

export function changeAiWithRatchet(
  c: City,
  targetAi: number,
): { city: City; blocked: boolean; notice: string } {
  const clamped = Math.max(0, Math.min(5, Math.round(targetAi)));
  const a = c.apex;
  if (!a) return { city: { ...c, ai: clamped }, blocked: false, notice: "" };
  const cr = a.cradle;
  if (cr.pactWeeksLeft > 0 && clamped < cr.minAi) {
    return {
      city: c,
      blocked: true,
      notice: `《摇篮》接管锁生效（需 ≥L${cr.minAi}，剩 ${cr.pactWeeksLeft} 周）。请启用独立审计/演练或点击「强行拔除接管锁」。`,
    };
  }
  const hasSafeguard = c.laws[7] || c.tech.includes(11);
  if (c.ai >= 3 && clamped <= 2 && cr.coupling >= 3 && !hasSafeguard) {
    const apex = ensureApex(c);
    apex.cradle.withdrawalWeeks = 1;
    return {
      city: { ...c, apex, ai: clamped },
      blocked: false,
      notice: "无审计强行降级：触发 1 周交接阵痛（算力 −3 · 货运 −1 箱）。",
    };
  }
  return { city: { ...c, ai: clamped }, blocked: false, notice: "" };
}

export function forceUnplugCost(c: City): { cost: number; clean: boolean } {
  const clean = c.laws[7] || c.tech.includes(11);
  return { cost: clean ? 15 : 30, clean };
}

export function forceUnplugCradle(
  c: City,
): { city: City; ok: boolean; notice: string } {
  const a = c.apex;
  if (!a || a.cradle.pactWeeksLeft <= 0) {
    return { city: c, ok: false, notice: "当前无生效中的《摇篮》接管锁" };
  }
  const { cost, clean } = forceUnplugCost(c);
  if (c.cash < cost) {
    return { city: c, ok: false, notice: `资金不足（需 ${cost}）` };
  }
  const apex = ensureApex(c);
  apex.cradle.activePact = null;
  apex.cradle.pactWeeksLeft = 0;
  apex.cradle.minAi = 0;
  if (clean) {
    apex.cradle.cleanOverrideBonus = Math.min(10, apex.cradle.cleanOverrideBonus + 5);
    apex.cradle.withdrawalWeeks = 0;
  } else {
    apex.cradle.withdrawalWeeks = 1;
  }
  return {
    city: { ...c, apex, ai: Math.min(c.ai, 1), cash: c.cash - cost },
    ok: true,
    notice: clean
      ? "审计/演练合法接管成功！已解除锁并永久获得自主权 +5（无阵痛）。"
      : "冷拔插头解除锁定：触发 1 周交接阵痛（算力 −3 · 货运 −1 箱）。",
  };
}

export function settleApexWeek(
  c: City,
  r: {
    cargo: number;
    care: number;
    watts: number;
    stores: number;
    science: number;
    rights: number;
    mood: number;
    capacity: number;
  },
): {
  apex: ApexState | undefined;
  cashDelta: number;
  capitalDelta: number;
  coopGrantDelta: number;
  summary: string;
} {
  if (!c.apex) {
    return {
      apex: undefined,
      cashDelta: 0,
      capitalDelta: 0,
      coopGrantDelta: 0,
      summary: "",
    };
  }
  if (isApexUntouched(c.apex) && c.ai < 3) {
    return {
      apex: c.apex,
      cashDelta: 0,
      capitalDelta: 0,
      coopGrantDelta: 0,
      summary: "",
    };
  }

  const apex = ensureApex(c);
  let cashDelta = 0;
  let capitalDelta = 0;
  let coopGrantDelta = 0;
  const notes: string[] = [];

  // 1. Active charter wave settlement
  if (apex.activeCharter) {
    const spec = getCharterSpec(apex.activeCharter.id);
    if (spec) {
      let achieved = false;
      if (spec.id === "coastal_fast") {
        if (r.cargo >= 15) apex.activeCharter.progress += 1;
        achieved = apex.activeCharter.progress >= spec.target;
      } else if (spec.id === "northern_coldchain") {
        achieved = r.cargo >= 18 && r.care >= 60;
        if (achieved) apex.activeCharter.progress = 1;
      } else if (spec.id === "coop_zerocarbon") {
        apex.activeCharter.progress += r.cargo;
        achieved =
          apex.activeCharter.progress >= spec.target &&
          r.watts >= 2 &&
          r.stores >= 4;
      } else if (spec.id === "precision_hull") {
        achieved = r.cargo >= 23 && r.science >= 12;
        if (achieved) apex.activeCharter.progress = 1;
      } else if (spec.id === "dawn_autonomy") {
        achieved = r.cargo >= 25 && r.rights >= 65 && r.stores >= 4;
        if (achieved) apex.activeCharter.progress = 1;
      } else if (spec.id === "star_compute") {
        achieved = r.capacity >= 28 && r.cargo >= 17;
        if (achieved) apex.activeCharter.progress = 1;
      } else if (spec.id === "sunny_festival") {
        achieved = r.stores >= 5 && r.mood >= 72;
        if (achieved) apex.activeCharter.progress = 1;
      } else if (spec.id === "post_tide_convoy") {
        achieved = r.cargo >= 22 && r.stores >= 3;
        if (achieved) apex.activeCharter.progress = 1;
      }
      if (achieved) {
        const mult = c.tide?.origin === "austerity" ? 1.35 : 1;
        const mutBonus = c.mode === 0 && c.tide?.mutators?.includes("shipping_winter") ? 45 : 0;
        const reward = Math.round(spec.rewardCash * mult) + mutBonus;
        cashDelta += reward;
        if (spec.id === "coop_zerocarbon") coopGrantDelta += 1;
        if (spec.id === "precision_hull") capitalDelta += 150;
        apex.completedCharters.push(spec.id);
        apex.activeCharter = null;
        notes.push(`船期达成《${spec.shortName}》+${reward} 资金`);
      } else if (c.day >= apex.activeCharter.deadlineDay) {
        cashDelta -= spec.penaltyCash;
        apex.breachedCharters.push(spec.id);
        apex.activeCharter = null;
        notes.push(`船期违约《${spec.shortName}》−${spec.penaltyCash} 资金`);
      }
    } else {
      apex.activeCharter = null;
    }
  }

  // 2. Edict reset & overclock recovery
  apex.overclockRecover = apex.activeEdict === 0;
  apex.activeEdict = -1;
  apex.extraBuildUsed = false;

  // 3. Cradle pact countdown & ratchet coupling inertia
  const cr = apex.cradle;
  if (cr.withdrawalWeeks > 0) cr.withdrawalWeeks -= 1;
  if (cr.pactWeeksLeft > 0) {
    cr.pactWeeksLeft -= 1;
    if (cr.pactWeeksLeft === 0) {
      cr.activePact = null;
      cr.minAi = 0;
      notes.push("《摇篮》接管契约期满");
    }
  }
  const fullGuard = c.laws[7] && c.tech.includes(11);
  if (c.ai >= 3 && !fullGuard) {
    cr.coupling = Math.min(6, cr.coupling + 1);
  } else if (c.ai <= 1 && cr.coupling > 0) {
    cr.coupling -= 1;
  }

  return {
    apex,
    cashDelta,
    capitalDelta,
    coopGrantDelta,
    summary: notes.join(" · "),
  };
}

export function computeApexVisual(
  c: City,
  storm: boolean,
  stores: number,
): {
  arteries: ApexArteriesVisual;
  comboAnchors: ComboAnchorVisual[];
  charterActive: boolean;
  apexCue: boolean;
} {
  const g = liveGrid(c);
  const cw = c.apex?.charteredWards ?? [false, false, false, false];
  const hasEastGrid = g[3 * 12 + power] === 3;
  const hasInnerGrid = [0, 1, 2].some((w) => g[w * 12 + power] === 3);
  const bridge: ApexArteriesVisual["bridge"] = !cw[3]
    ? "idle"
    : storm
      ? hasEastGrid && hasInnerGrid
        ? "backup"
        : "blocked"
      : "active";
  const combos = detectLiveCombos(c);
  const comboAnchors: ComboAnchorVisual[] = [];
  for (const st of combos) {
    if (!st.active) continue;
    for (const w of st.wards) {
      const links = st.linksByWard[w];
      const tile = links?.[0]?.[0] ?? (st.anchorTile >= 0 ? st.anchorTile % 12 : -1);
      if (tile >= 0) {
        comboAnchors.push({ ward: w, tile, color: st.spec.color });
      }
    }
  }
  const hasReadyCombo = combos.some((x) => x.ready);
  const hasReadyWard = wardSpecialtyProgress(c).some((x) => x.ready);
  const hasCharterCue = !c.apex?.activeCharter && availableCharters(c).length > 0;
  return {
    arteries: {
      bridge,
      rail: cw[1] || g.slice(12, 24).some((k) => k === 4 || k === 10),
      ferry: cw[0] || cw[2] || stores >= 4,
      cargoScale: cw[0] || cw[3] ? 1.4 : 1,
    },
    comboAnchors,
    charterActive: Boolean(c.apex?.activeCharter),
    apexCue: hasReadyCombo || hasReadyWard || hasCharterCue,
  };
}

export function charterGoalTag(c: City): string {
  const ac = c.apex?.activeCharter;
  if (!ac) return "";
  const spec = getCharterSpec(ac.id);
  if (!spec) return "";
  const left = Math.max(1, ac.deadlineDay - c.day + 1);
  return `🚢${spec.shortName} ${ac.progress}/${spec.target}·剩${left}周`;
}

export function resolveApexCinemaBeat(
  action: "combo" | "charter" | "edict" | "pact" | "unplug_clean" | "unplug_pain" | "ratchet_block" | "crisis",
  edictId = -1,
): "build" | "crisis" | "triumph" | "sail" {
  if (action === "combo" || action === "charter" || action === "unplug_clean") return "triumph";
  if (action === "edict") return edictId === 3 ? "crisis" : "triumph";
  return "crisis";
}

export function renderSandboxDock(
  c: City,
  area: number,
  tab: number,
  r: {
    watts: number;
    remaining: number;
    capacity: number;
    allocation: number[];
    managed: number[];
    cargo: number;
    stores: number;
  },
  ratchetNotice = "",
  activeVoiceId = -1,
  bayCtx: { storm?: boolean; workerStrike?: boolean; hasPendingPetition?: boolean } = {},
): string {
  const isSandbox = c.mode === 4;
  const safeTab = isSandbox && tab === 3 ? 3 : tab === 1 || tab === 2 ? tab : 0;
  const a = c.apex ?? defaultApex();
  const cr = a.cradle;
  const sectorNames = ["工业", "科研", "医疗", "社区", "交通", "文娱"];
  const blockNames = [
    "算力站",
    "集市",
    "无人港",
    "独立电网",
    "大学",
    "医院",
    "工坊",
    "公园",
    "住宅",
    "合作社",
    "研究院",
    "工厂",
    "创意楼",
    "供销社",
  ];
  const areaNames = ["旧港", "学园湾", "南岸", "东堤"];
  const combos = detectLiveCombos(c);
  const readyCombos = combos.filter((x) => x.ready);
  const wards = wardSpecialtyProgress(c);
  const charters = availableCharters(c);
  const ac = a.activeCharter;
  const acSpec = ac ? getCharterSpec(ac.id) : undefined;
  const unplug = forceUnplugCost(c);

  const tabLabels = isSandbox
    ? ["⚡ 直拨", "🚢 船期·急令", "🌊 四区·摇篮", "🧪 造景工坊"]
    : ["⚡ 直拨", "🚢 船期·急令", "🌊 四区·摇篮"];
  const tabsHtml =
    `<div class="dock-tabs" role="tablist">` +
    tabLabels
      .map((label, i) => {
        const dot =
          (i === 1 && (readyCombos.length > 0 || (charters.length > 0 && !ac))) ||
          (i === 2 &&
            (wards.some((w) => w.ready) ||
              cr.pactWeeksLeft > 0 ||
              Boolean(c.cradleOps?.activeDrift)));
        return `<button type="button" role="tab" aria-selected="${safeTab === i}" data-cmd="deckTab${i}" class="dock-tab${safeTab === i ? " active" : ""}${dot ? " has-cue" : ""}">${label}</button>`;
      })
      .join("") +
    `</div>`;

  let body = "";
  if (safeTab === 0) {
    const localBuilt = c.grid
      .slice(area * 12, area * 12 + 12)
      .map((k, local) => ({ k, local, loc: area * 12 + local }))
      .filter((x) => x.k >= 0);
    const zeroGridChallenge =
      c.mode === 0 &&
      isZeroMicrogridRun(c) &&
      (c.day >= 6 ||
        Boolean(
          c.tide?.mutators?.includes("grid_aging") ||
            c.tide?.origin === "austerity",
        ));
    body =
      renderActFourDockSection(c, activeVoiceId) +
      `<div class="dock-kpi">` +
      `<span>余电 <b class="${r.watts < 0 ? "warn" : ""}">${r.watts}</b></span>` +
      `<span>算力 <b class="${r.remaining < 0 ? "warn" : ""}">${r.remaining}/${r.capacity}</b></span>` +
      `<span>耦合 <b>${cr.coupling}/6</b></span>` +
      `</div>` +
      `<div class="dock-sectors">` +
      sectorNames
        .map((nm, i) => {
          const isAuto = r.managed.includes(i) || (i === 3 && c.laws[5]);
          const max = i === 0 ? 64 : [0, 12, 8, 12, 4, 8][i];
          return (
            `<div class="dock-sector-row"><span>${nm} <b>${r.allocation[i]}</b></span>` +
            (isAuto
              ? `<em class="dock-auto">自动</em>`
              : `<div class="dock-step">` +
                `<button type="button" data-cmd="less${i}" ${c.levels[i] === 0 ? "disabled" : ""}>−</button>` +
                `<button type="button" data-cmd="more${i}" ${c.levels[i] >= max ? "disabled" : ""}>＋</button>` +
                `</div>`) +
            `</div>`
          );
        })
        .join("") +
      `</div>` +
      `<div class="dock-ai-row">` +
      [0, 1, 2, 3, 4, 5]
        .map((lv) => {
          const locked = cr.pactWeeksLeft > 0 && lv < cr.minAi;
          return `<button type="button" data-cmd="ai${lv}" class="dock-chip${c.ai === lv ? " active" : ""}${locked ? " locked" : ""}" title="${locked ? "《摇篮》接管锁" : "切换委托等级"}">L${lv}${locked ? "🔒" : ""}</button>`;
        })
        .join("") +
      `</div>` +
      (ratchetNotice ? `<p class="dock-note warn">${ratchetNotice}</p>` : "") +
      (zeroGridChallenge
        ? `<p class="dock-note" data-zero-grid-badge="1">🕯 隐藏挑战「无微电网过台风」进行中 · 全程零独立电网通关或高难保店可解锁勋章</p>`
        : "") +
      `<div class="dock-subhead">${areaNames[area]}设施直控（${localBuilt.length}）</div>` +
      (localBuilt.length
        ? `<div class="dock-fac-grid">` +
          localBuilt
            .map(
              (x) =>
                `<button type="button" data-cmd="off${x.loc}" class="dock-fac-btn${c.off[x.loc] ? " paused" : ""}">${c.off[x.loc] ? "Ⅱ " : "● "}${blockNames[x.k]}#${x.local + 1}</button>`,
            )
            .join("") +
          `</div>`
        : `<p class="dock-note">本区暂无自建建筑，点地图 ＋ 施工。</p>`);
  } else if (safeTab === 1) {
    body =
      renderChapterDecreeCard(c) +
      `<div class="dock-subhead">远洋船期订单</div>` +
      (ac && acSpec
        ? `<div class="dock-card active">` +
          `<strong>🚢 ${acSpec.name}</strong>` +
          `<small>${acSpec.goalText} · 进度 <b>${ac.progress}/${acSpec.target}</b> · 剩 ${Math.max(1, ac.deadlineDay - c.day + 1)} 周</small>` +
          `<small>达成 ${acSpec.rewardNote} · 违约 −${acSpec.penaltyCash} 资金</small>` +
          `</div>`
        : charters.length
          ? charters
              .slice(0, 2)
              .map(
                (ch) =>
                  `<div class="dock-card">` +
                  `<strong>${ch.name}</strong>` +
                  `<small>${ch.goalText}（奖 ${ch.rewardCash}${c.tide?.origin === "austerity" ? "×1.35" : ""} / 罚 ${ch.penaltyCash}）</small>` +
                  `<button type="button" class="primary" data-cmd="acceptCharter" data-arg="${ch.id}">签约接单</button>` +
                  `</div>`,
              )
              .join("")
          : `<p class="dock-note">本窗口暂无新远洋船期，可关注下周航期。</p>`) +
      `<div class="dock-subhead">市长急令（每周 1 令）</div>` +
      `<div class="dock-edicts">` +
      EDICT_SPECS.map((ed) => {
        const chk = canTriggerEdict(c, ed.id);
        const isActive = a.activeEdict === ed.id;
        return (
          `<button type="button" data-cmd="edict${ed.id}" class="dock-edict-btn${isActive ? " active" : ""}" ${chk.ok ? "" : "disabled"}>` +
          `<span><b>${ed.icon} ${ed.name}</b><em>${ed.cost} 资</em></span>` +
          `<small>${isActive ? "本周生效中" : chk.ok ? ed.brief : chk.reason}</small>` +
          `</button>`
        );
      }).join("") +
      `</div>` +
      `<div class="dock-subhead">空间连携阵型（${combos.filter((x) => x.claimed).length}/6）</div>` +
      `<div class="dock-combo-list">` +
      combos
        .map((st) => {
          const stateText = st.active
            ? "生效中"
            : st.claimed
              ? "已停机"
              : st.ready
                ? `可授牌 +${st.spec.instantCash}`
                : "未成阵";
          return (
            `<div class="dock-combo-row${st.active ? " active" : st.ready ? " ready" : ""}">` +
            `<div><b>${st.spec.name}</b><small>${st.spec.effectText} · ${st.spec.requirement}</small></div>` +
            (st.ready
              ? `<button type="button" class="primary" data-cmd="claimCombo" data-arg="${st.spec.id}">授牌</button>`
              : `<span class="dock-pill">${stateText}</span>`) +
            `</div>`
          );
        })
        .join("") +
      `</div>`;
  } else if (safeTab === 3 && isSandbox) {
    body = renderSandboxWorkshopPanel(c, area);
  } else {
    body =
      `<div class="dock-subhead">四区专精与跨湾动脉</div>` +
      `<div class="dock-ward-list">` +
      wards
        .map((w) => {
          const actLabel = w.chartered
            ? "已并网"
            : w.ready
              ? `授牌 +${w.spec.instantCash}`
              : `${w.count}/${w.needed}`;
          return (
            `<div class="dock-combo-row${w.chartered ? " active" : w.ready ? " ready" : ""}">` +
            `<div><b>${areaNames[w.spec.ward]} · ${w.spec.name}</b><small>${w.spec.arteryName}：${w.spec.effectText}</small></div>` +
            (w.ready
              ? `<button type="button" class="primary" data-cmd="charterWard${w.spec.ward}">授牌</button>`
              : `<button type="button" data-cmd="area${w.spec.ward}" class="dock-pill-btn">${actLabel}</button>`) +
            `</div>`
          );
        })
        .join("") +
      `</div>` +
      renderBayChainsSection(
        c,
        Boolean(bayCtx.storm),
        Boolean(bayCtx.workerStrike),
      ) +
      renderCradleOpsSection(c, r, Boolean(bayCtx.hasPendingPetition)) +
      `<div class="dock-subhead">《摇篮》AI 契约与委托棘轮</div>` +
      `<p class="dock-note">耦合度 <b>${cr.coupling}/6</b>${cr.coupling >= 3 ? "（无审计降级至 L2− 将引发 1 周交接阵痛）" : ""} · 合法接管奖励自主权 <b>+${cr.cleanOverrideBonus}</b></p>` +
      (ratchetNotice ? `<p class="dock-note warn">${ratchetNotice}</p>` : "") +
      (cr.pactWeeksLeft > 0
        ? `<div class="dock-card warn">` +
          `<strong>🔒 ${CRADLE_PACTS.find((p) => p.id === cr.activePact)?.name ?? "接管契约"} · 剩 ${cr.pactWeeksLeft} 周</strong>` +
          `<small>最低锁定 AI L${cr.minAi}。${unplug.clean ? "已具备独立审计/人工演练，可合法接管并获自主权 +5。" : "无审计/演练强拆将花 30 资金并引发 1 周交接阵痛。"}</small>` +
          `<div class="dock-voice-row">${renderCradleVoiceButton(1, activeVoiceId)}</div>` +
          `<button type="button" class="primary" data-cmd="forceUnplug" ${c.cash < unplug.cost ? "disabled" : ""}>🔌 强行拔除接管锁（${unplug.cost} 资金）</button>` +
          `</div>`
        : `<div class="dock-voice-row">${renderCradleVoiceButton(0, activeVoiceId)}</div>` +
          `<div class="dock-edicts">` +
          CRADLE_PACTS.map(
            (p) =>
              `<button type="button" data-cmd="acceptPact" data-arg="${p.id}" class="dock-edict-btn">` +
              `<span><b>${p.name}</b><em>${p.weeks}周</em></span>` +
              `<small>${p.brief}｜${p.costText}</small>` +
              `</button>`,
          ).join("") +
          `</div>`);
  }

  return (
    `<div id="sandboxDeck" class="sandbox-deck" role="region" aria-label="战术直控舱">` +
    `<div class="dock-head"><strong>⚡ 战术直控舱</strong><span class="dock-hint">按 T 开关 · 背景实时可交互</span><button type="button" data-cmd="toggleDeck" class="dock-close" aria-label="收起直控舱">×</button></div>` +
    (c.mode === 0 ? `<div class="dock-pacing-wrap">${renderActPacingStrip(c)}</div>` : "") +
    tabsHtml +
    `<div class="dock-body">${body}</div>` +
    `</div>`
  );
}
