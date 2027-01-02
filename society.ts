import { itinerary } from "./walks.ts";
import {
  captureDayEvidence,
  computeShutdownVisual,
  defaultDossier,
  type DayEvidence,
  type ShutdownDossier,
} from "./shutdown.ts";
import { computeEpilogueVisual } from "./epilogues.ts";
import {
  computeFoundryVisual,
  defaultFoundry,
  evaluateFoundryDelta,
  settleFoundryDay,
  type FoundryState,
} from "./foundry.ts";
import {
  applyTreatyMapLens,
  computeTreatyVisual,
  defaultTreaties,
  type TreatyLedger,
} from "./treaties.ts";
import {
  computeApexVisual,
  defaultApex,
  evaluateApexDelta,
  settleApexWeek,
  type ApexState,
} from "./apex.ts";
import {
  defaultTide,
  evaluateCampaignRuleDelta,
  evaluateOriginDelta,
  mandateGoals,
  originPriceDiscount,
  type TideState,
} from "./tide.ts";
import {
  evaluateMutatorDelta,
  mutatorPriceDelta,
} from "./bay-mutators.ts";
import {
  activeSupplyCorridors,
  computeWardVitality,
  defaultBayLogistics,
  evaluateBayChainDelta,
  type BayLogisticsState,
} from "./bay-life.ts";
import {
  defaultEvolution,
  evaluateEvolutionDelta,
  type EvolutionState,
} from "./evolution.ts";
import {
  computeCradleVisual,
  defaultCradleOps,
  evaluateCradleOpsDelta,
  settleCradleOpsWeek,
  type CradleOpsState,
} from "./cradle-ai.ts";
import {
  civicTrustVotes,
  defaultCivicAssembly,
  evaluateCivicDelta,
  settleCivicWeek,
  type CivicAssemblyState,
} from "./civic-clash.ts";
import {
  actFourIssue,
  computeActFourVisual,
  decideActFour,
  evaluateActFourDelta,
  type ActFourState,
} from "./act-four.ts";
import {
  computeFieldSpots,
  defaultFieldOps,
  evaluateFieldOpsDelta,
  type FieldOpsState,
} from "./field-ops.ts";
import {
  campaignEventsFor,
  defaultSandboxLab,
  evaluateCampaignCarryoverDelta,
  type CampaignCarryover,
  type SandboxLabState,
} from "./campaign-voyage.ts";
import {
  evaluateLegacyDelta,
  type InheritedLegacy,
} from "./legacy.ts";
import {
  evaluateStoryletDelta,
  type StoryletState,
} from "./storylets.ts";
import { review, voices, trustVote, type Voice } from "./council.ts";
import { projectFamilies, type Account } from "./families.ts";
import { forecast, upcoming } from "./hazards.ts";
import { site, benefit, slopeCost } from "./sites.ts";
import { tiles, home, port, shops, power, start, type State } from "./game.ts";

export const areas = ["旧港", "学园湾", "南岸", "东堤"];
export const blocks = [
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
export const prices = [
  85, 65, 110, 100, 85, 85, 55, 40, 65, 75, 105, 85, 65, 60,
];
export const descriptions = [
  "耗 6 电，供 12 算力。邻港 +3 箱（产值 +30），邻住宅 +4 工资，三站相连形成集群",
  "耗 2 电，邻住宅增加客流和消费",
  "耗 8 算力，每周 +5 箱（产值 +50），首次运行裁撤本区夜班",
  "供 14 电，独立运行。两区联网可支持分区方案",
  "耗 2 电，邻站孵化企业，邻公园与住宅形成创意社区",
  "耗 3 电，邻站可离线接诊，提升健康保障",
  "耗 1 电，增加工资，可改建为工厂、创意楼或供销社",
  "改善社区生活，邻大学与住宅激活创意社区",
  "新增住户，邻集市增加消费",
  "居民共享企业收益，邻住宅增加客流",
  "耗 4 电，提升科研产出，邻算力集群额外 +6 科研",
  "耗 4 电，邻站产量翻倍，减少岗位",
  "耗 2 电，增加创业收入与科研进度",
  "耗 1 电，分享利润并增加客流",
];
export const technologies = [
  ["无人化生产", "自动工厂产值再增 24，岗位再减 3"],
  ["开放模型", "社区算力效果翻倍，授权税收 −4"],
  ["高效芯片", "每座算力站省 2 电"],
  ["自动实验室", "科研产出翻倍，科研满载耗电 +2"],
  ["认知辅助", "培训岗位增加 6，额外耗电 2"],
  ["离线模型", "云端中断时保留 6 算力，维护费 4"],
  ["智能排泊", "交通达到 4 算力时每周多运 3 箱"],
  ["全民助手", "每份社区算力额外产生 2 工资"],
  ["海上风电", "每座独立电网再供 8 电"],
  ["合成实验", "每座研究院贡献 5 科研，维护费 3"],
  ["智能眼镜", "文化服务带来双倍满意度，未保护数据时自主权 −8"],
  ["人工演练", "保留 5 个技术岗位，维护费 5，支持人工接管"],
];
export const acts = [
  ["自动化税", "额外征收自动化利润的 20%，减少再投资"],
  ["全民分红", "每周财政支出 18，居民收入 +18"],
  ["公共服务", "每周支出 12，改善医疗与消费"],
  ["居民持股", "居民分得企业利润的 25%"],
  ["四天工作制", "保留更多岗位，自动化吞吐每港 −1 箱"],
  ["公共算力", "优先为居民分配至多 8 算力"],
  ["数据授权", "保护数据，外包算力减少 4"],
  ["独立审计", "每周支出 6，核验请愿并支持安全接管"],
  ["迁移与退出", "每周支出 5，保留跨平台迁移和分区权利"],
  ["职业培训", "每周支出 8，失业者可转岗至维修和科研"],
];
export const sectors = ["工业", "科研", "医疗", "社区", "交通", "文娱"];
export const delegates = [
  "人工调度",
  "调度建议",
  "代管交通",
  "代管工业",
  "跨业分配",
  "全城规划",
];
export const cities = ["北辰城", "星河洲", "晴沙港"];
export const deals = [
  "医疗云 · 健康 +14，周费 6",
  "公共云 · 算力 +16，周费 6",
  "平台订单 · 居民收入 +14，周费 4",
];
export const modes = [
  "二十周标准局",
  "云端断供",
  "就业转型",
  "四城战役",
  "自由沙盒",
];
export const factions = [
  "产业工人",
  "小商户",
  "技术人员",
  "青年学生",
  "老年居民",
  "企业经营者",
];
export const paths = [
  "超级企业",
  "共享繁荣",
  "超级个体",
  "自主共同体",
  "科研加速",
  "智能托管",
];
export const finalOptions = ["批准托管", "否决协议", "延期谈判", "分区共存"];
export const events = [
  [
    "最后一班渡轮",
    "首班船只剩七名常客，其中两人要去医院。",
    "补贴早班船 · 每周 4",
    "取消航线 · 医疗可及性下降",
    "无人接驳 · 需交通算力 4",
  ],
  [
    "云端静默四十分钟",
    "外城服务中断。医院等着下一批诊断，港口也在催船。",
    "优先医院 · 本周少运 3 箱",
    "优先港口 · 本周健康下降",
    "本地切换 · 需医院邻站或离线模型",
  ],
  [
    "十万份意见",
    "请愿来自同一间机房，部分居民靠语音代理表达意见。",
    "逐户复核 · 付 25",
    "按机房合并 · 失去部分发言权",
    "独立核验 · 需审计",
  ],
  [
    "虚焊的刹车踏板",
    "暂停通知已经发出，电表却没动。医院与港口共用机房。",
    "人工转接 · 付 30，本周少运 2 箱",
    "继续运行 · 依赖加深",
    "安全停机 · 需独立电网与审计或演练",
  ],
  [
    "不必上班的一代",
    "学生想自己决定如何使用空出来的时间。学徒却没练过手动复位。",
    "实践学校 · 付 30，新增岗位",
    "自由探索 · 社区创新增加",
    "工学轮换 · 需大学和工坊或工厂",
  ],
];
type Entry = {
  voices?: Voice[];
  sharing?: boolean;
  families?: Account[];
  weather?: string;
  evidence?: DayEvidence;
  decision: string;
  day: number;
  cargo: number;
  income: number;
  output: number;
  stores: number;
  rights: number;
  mood: number;
  science: number;
  votes: number[];
  story: string;
  action: string;
  route: number[];
};
export function newCity(mode = 0, seed = 1, chapter = 0) {
  const grid = Array<number>(48).fill(-1);
  if (mode === 3 && chapter === 1) grid[5] = 10;
  if (mode === 3 && chapter === 2) grid[4] = 5;
  if (mode === 3 && chapter === 3) grid[9] = 9;
  return {
    mode,
    seed,
    chapter,
    day: 1,
    cash: mode === 4 ? 1800 : 300,
    grid,
    off: Array<boolean>(48).fill(false),
    lost: Array<boolean>(4).fill(false),
    used: -1,
    paid: 0,
    levels: [0, 0, 0, 0, 0, 0],
    ai: 0,
    refused: [] as number[],
    laws: Array<boolean>(acts.length).fill(false),
    contracts:
      mode === 1 || (mode === 3 && chapter === 2) ? [0, 1, 0] : [0, 0, 0],
    tech: [] as number[],
    decisions: Array<number>(5).fill(-1),
    log: [] as Entry[],
    final: -1,
    capital: 0,
    investigated: false,
    dossier: (mode === 0 ? defaultDossier() : undefined) as ShutdownDossier | undefined,
    foundry: (mode === 0 ? defaultFoundry() : undefined) as FoundryState | undefined,
    treaties: (mode === 0 ? defaultTreaties() : undefined) as TreatyLedger | undefined,
    inheritance: undefined as InheritedLegacy | undefined,
    apex: (mode === 0 || mode === 3 || mode === 4 ? defaultApex() : undefined) as ApexState | undefined,
    tide: (mode === 0 ? defaultTide() : undefined) as TideState | undefined,
    bay: (mode === 0 || mode === 3 || mode === 4 ? defaultBayLogistics() : undefined) as BayLogisticsState | undefined,
    evo: (mode === 0 || mode === 3 || mode === 4 ? defaultEvolution() : undefined) as EvolutionState | undefined,
    cradleOps: (mode === 0 || mode === 3 || mode === 4 ? defaultCradleOps() : undefined) as CradleOpsState | undefined,
    civic: (mode === 0 ? defaultCivicAssembly() : undefined) as CivicAssemblyState | undefined,
    fieldOps: (mode === 0 ? defaultFieldOps() : undefined) as FieldOpsState | undefined,
    act4: undefined as ActFourState | undefined,
    campaign: undefined as CampaignCarryover | undefined,
    sandboxLab: (mode === 4 ? defaultSandboxLab() : undefined) as SandboxLabState | undefined,
    storylets: undefined as StoryletState | undefined,
  };
}
export type City = ReturnType<typeof newCity>;
export const duration = (c: City) =>
  c.mode === 0 && c.act4?.active ? 26 : [20, 8, 8, 10, Infinity][c.mode];
export const schedule = (c: City) =>
  c.mode === 1
    ? [2, 5, 6, 7, 8]
    : c.mode === 2
      ? [2, 4, 5, 6, 7]
      : c.mode === 3
        ? [2, 4, 6, 8, 9]
        : [4, 8, 11, 14, 17];
export const incident = (c: City) => schedule(c).indexOf(c.day);
export const breakthrough = (c: City) =>
  c.mode !== 4 && [3, 7, 11, 15].indexOf(c.day) === c.tech.length;
export function offers(c: City) {
  const pool = technologies.map((_, i) => i).filter((i) => !c.tech.includes(i));
  const related = [
    c.grid.includes(11) ? 0 : 6,
    c.grid.includes(4) ? 1 : 7,
    c.grid.includes(3) ? 8 : 2,
    c.grid.includes(10) ? 9 : 3,
    c.grid.includes(12) ? 10 : 4,
    c.grid.includes(5) ? 5 : 11,
  ].filter((i) => pool.includes(i));
  const hash = (i: number) => Math.sin(c.seed * 91 + c.day * 31 + i * 761);
  const first = related.sort((a, b) => hash(a) - hash(b))[0];
  return [
    first,
    ...pool.filter((i) => i !== first).sort((a, b) => hash(b) - hash(a)),
  ].slice(0, 3);
}
export function choices(c: City, id: number) {
  const k = c.grid[id],
    i = id % 12;
  if (k === 6) return [11, 12, 13];
  if (k !== -1) return [];
  if (i === port) return [2];
  if (i === power) return [3];
  if (i === home) return [9];
  if (i === shops) return [1];
  return [0, 1, 4, 5, 6, 7, 8, 9, 10];
}
export const buildPrice = (c: City, id: number, k: number) =>
  Math.max(0, prices[k] + slopeCost(id, k, c.grid[id]) + originPriceDiscount(c, k) + mutatorPriceDelta(c, k));
export function construct(c: City, id: number, k: number) {
  const freeBuild = c.mode === 4 && Boolean(c.sandboxLab?.freeBuild);
  if (
    (!freeBuild && c.used >= 0) ||
    !choices(c, id).includes(k) ||
    (!freeBuild && buildPrice(c, id, k) > c.cash) ||
    (c.final >= 0 && !(c.act4?.active && c.day <= duration(c))) ||
    c.day > duration(c)
  )
    return null;
  const grid = c.grid.slice(),
    off = c.off.slice();
  grid[id] = k;
  off[id] = false;
  const paid = freeBuild ? 0 : buildPrice(c, id, k);
  return { ...c, grid, off, used: freeBuild ? -1 : id, paid, cash: c.cash - paid };
}
const clamp = (n: number) => Math.min(100, Math.max(0, Math.round(n)));
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
export function economy(c: City) {
  const law = c.laws,
    t = (i: number) => Number(c.tech.includes(i)),
    d = c.decisions;
  const g = c.grid.map((k, i) => (c.off[i] ? -1 : k));
  const count = (k: number) => g.filter((x) => x === k).length;
  const adj = (i: number) =>
    tiles[i % 12].neighbors.map((j) => j + i - (i % 12));
  const next = (i: number, k: number) =>
    adj(i).some(
      (j) =>
        g[j] === k ||
        (k === 8 && j % 12 === home) ||
        (k === 1 && j % 12 === shops),
    );
  const has = (k: number, n: number) =>
    g.filter((v, i) => v === k && next(i, n)).length;
  const clusters = new Set<number>();
  for (const [i, k] of g.entries())
    if (k === 0) {
      const around = adj(i).filter((j) => g[j] === 0);
      if (around.length >= 2) for (const j of [i, ...around]) clusters.add(j);
    }
  const stations = count(0),
    islands = count(3),
    labs = count(10),
    ports = count(2);
  const offline = incident(c) === 1,
    heat = c.day === 4 || c.day === 13;
  const service = (i: number) =>
    !offline ? Number(c.contracts[i] > 0) : Number(c.contracts[i] === 2);
  const local = has(5, 0) > 0 || !!t(5);
  const cloud = Math.max(0, service(1) * 16 - (law[6] ? 4 : 0));
  const hazard = forecast(c);
  const workerStrike = voices(c)[0]?.strike ?? false;
  const apexD = evaluateApexDelta(c, { storm: hazard.storm, flood: hazard.flood });
  const bayD = evaluateBayChainDelta(c, { storm: hazard.storm, workerStrike });
  const evoD = evaluateEvolutionDelta(c, {
    floodedLots: hazard.flooded,
    hot: hazard.event?.kind === "hot",
    chips: !!t(2),
  });
  const crOpsD = evaluateCradleOpsDelta(c);
  const civD = evaluateCivicDelta(c);
  const fieldD = evaluateFieldOpsDelta(c);
  const storyD = evaluateStoryletDelta(c);
  const act4D = evaluateActFourDelta(c);
  const campCarryD = evaluateCampaignCarryoverDelta(c);
  const campD = evaluateCampaignRuleDelta(c);
  const riverComputeCount = g.filter(
    (k, i) => k === 0 && Math.floor(i / 12) === 1 && (i % 12 === 0 || i % 12 === 4),
  ).length;
  const mutD = evaluateMutatorDelta(c, {
    heat,
    islands,
    retired: c.lost.filter(Boolean).length,
    hospAdjCompute: has(5, 0),
    makerCount: count(4) + count(6) + count(12),
    riverComputeCount,
    hasCluster: clusters.size > 0,
  });
  const capacity =
    stations * 12 -
    hazard.capacity +
    clusters.size * 3 +
    cloud +
    (offline ? 6 * t(5) : 0) +
    apexD.capacity +
    evoD.capacity +
    crOpsD.capacity +
    act4D.capacity +
    campCarryD.capacity +
    campD.capacity +
    mutD.capacity;
  const allocation = [...c.levels];
  let remaining = capacity;
  const auto = (i: number, n: number) => {
    allocation[i] = Math.min(Math.max(remaining, 0), n);
    remaining -= allocation[i];
  };
  if (law[5]) auto(3, 8);
  const order = [0, 2, 4, 1, 3, 5];
  const managed = order.filter(
    (i) =>
      !(i === 3 && law[5]) &&
      (c.ai >= 4 || (i === 4 && c.ai >= 2) || (i === 0 && c.ai >= 3)),
  );
  for (const i of order)
    if (!managed.includes(i) && !(law[5] && i === 3))
      remaining -= allocation[i];
  const need = [8 * ports + 4 * count(11), 12, 8, 12, 4, 8];
  for (const i of managed) auto(i, need[i]);
  const [industry, research, health, people, traffic, arts] = allocation;
  const active = g.map(
    (k, i) =>
      k === 2 &&
      g.slice(0, i).filter((x) => x === 2).length < Math.floor(industry / 8),
  );
  const absent = c.lost.map((v, i) => v || active[12 * i + port]);
  const retired = absent.filter(Boolean).length,
    running = active.filter(Boolean).length;
  const factories = Math.min(
    count(11),
    Math.floor(Math.max(0, industry - 8 * running) / 4),
  );
  const terrain = { power: 0, mood: 0, cargo: 0, spending: 0 };
  for (const [id, k] of g.entries()) {
    if (k < 0) continue;
    const extra = benefit(id, k, heat);
    terrain.power += extra.power;
    terrain.mood += extra.mood;
    terrain.spending += extra.spending;
    terrain.cargo += extra.cargo;
  }
  terrain.power -= hazard.cooling;
  terrain.cargo -= hazard.bridge;
  const baseWatts =
    22 -
    hazard.grid +
    terrain.power +
    islands * (14 + 8 * t(8)) -
    (heat ? 12 : 0) -
    stations * (6 - 2 * t(2)) -
    count(1) * 2 -
    count(4) * 2 -
    count(5) * 3 -
    count(6) -
    labs * 4 -
    count(11) * 4 -
    count(12) * 2 -
    count(13) -
    t(4) * 2 -
    (research >= 12 ? t(3) * 2 : 0);
  const fd = evaluateFoundryDelta(c, {
    watts: baseWatts,
    offline,
    local,
    islands,
    workshops: count(6),
    labs,
    stations,
    hasDrill: !!t(11) || law[9],
    hasExitLaw: law[8],
    hasDataLaw: law[6],
  });
  const ld = evaluateLegacyDelta(c, stations);
  const origWatts = c.mode === 0 && c.tide?.origin === "austerity" ? -4 : 0;
  const rawWatts =
    baseWatts +
    fd.watts +
    ld.watts +
    apexD.watts +
    evoD.watts +
    crOpsD.watts +
    act4D.watts +
    campCarryD.watts +
    campD.watts +
    origWatts +
    mutD.watts;
  // Emergency civil standby floor: if every pausable power-consuming facility
  // is already shut down and no voluntary power export is active, unavoidable
  // weather/regime/tech/mutator modifiers cannot permanently softlock settle().
  const activePowerSites =
    stations +
    count(1) +
    count(4) +
    count(5) +
    count(6) +
    labs +
    count(11) +
    count(12) +
    count(13);
  const exportingPower = Boolean(
    c.act4?.active && c.act4.regime === 3 && c.act4.gridTransfer === 1,
  );
  const watts =
    activePowerSites === 0 && !exportingPower && rawWatts < 0 ? 0 : rawWatts;
  const links = areas.filter((_, a) => next(a * 12 + port, 0)).length;
  const creative = g.filter(
    (k, i) => k === 4 && next(i, 7) && next(i, 8),
  ).length;
  const startups = has(4, 0) + creative + count(12) + (d[4] === 1 ? 1 : 0);
  const trained =
    Number(law[9]) * Math.min(retired * 8, 4 + stations * 2 + labs * 2) +
    (d[4] === 0 ? 5 : d[4] === 2 ? 8 : 0) +
    ld.trained;
  const jobs = Math.max(
    0,
    80 -
      retired * (law[4] ? 6 : 13) +
      trained +
      5 * t(11) +
      6 * t(4) +
      count(6) * 5 -
      factories * (3 + t(0) * 3) +
      apexD.jobs +
      bayD.jobs +
      evoD.jobs +
      civD.jobs +
      fieldD.jobs +
      campD.jobs,
  );
  const actions = voices(c).map((v) => v.strike);
  const cargo = Math.max(
    0,
    10 +
      terrain.cargo -
      (actions[0] ? 3 : 0) -
      hazard.port +
      links * 3 +
      running * (law[4] ? 4 : 5) +
      Math.floor(traffic / 4) * (1 + 2 * t(6)) +
      Math.floor(c.capital / 150) -
      (offline && d[1] === 0 ? 3 : 0) -
      (incident(c) === 3 && d[3] === 0 ? 2 : 0) +
      fd.cargo +
      apexD.cargo +
      bayD.cargo +
      crOpsD.cargo +
      civD.cargo +
      fieldD.cargo +
      act4D.cargo +
      campCarryD.cargo +
      campD.cargo +
      mutD.cargo,
  );
  const sciBase = Math.max(
    0,
    -(actions[2] ? 6 : 0) +
      Math.floor(research * (1 + t(3)) * (1 + labs * 0.5)) +
      labs * 5 * t(9) +
      g.filter((k, i) => k === 10 && adj(i).some((j) => clusters.has(j)))
        .length *
        6 +
      fd.science +
      apexD.science +
      bayD.science +
      evoD.science +
      civD.science +
      fieldD.science +
      campCarryD.science +
      campD.science,
  );
  const origD = evaluateOriginDelta(c, {
    retired,
    running,
    factories,
    science: sciBase,
  });
  const output =
    10 * cargo +
    factories * (24 + 24 * t(0)) +
    Math.min(factories, has(11, 0)) * 24 +
    startups * 12 +
    count(6) * 8 +
    fd.output +
    bayD.output +
    evoD.output +
    crOpsD.output +
    civD.output +
    act4D.output +
    campCarryD.output +
    campD.output +
    origD.output +
    mutD.output;
  const wages =
    Math.round(jobs * 0.75) +
    4 * has(0, 8) +
    people * (1 + t(1) + 2 * t(7)) +
    startups * 4 +
    fd.wages +
    apexD.wages +
    bayD.wages +
    evoD.wages +
    civD.wages +
    fieldD.wages +
    act4D.wages +
    campCarryD.wages +
    campD.wages +
    mutD.wages;
  const profit = Math.max(0, output - wages - 10);
  const shared = Math.floor(
    profit *
      Math.min(0.65, (law[3] ? 0.25 : 0) + 0.07 * (count(9) + count(13))),
  );
  const tax = Math.floor((profit - shared) * (0.16 + (law[0] ? 0.2 : 0)));
  const income = wages + shared + (law[1] ? 18 : 0) + 14 * service(2);
  const spending =
    terrain.spending -
    hazard.spending +
    Math.round(income * 0.8) +
    Number(law[2]) * 7 +
    has(1, 8) * 8 +
    has(8, 1) * 5 +
    has(9, 8) * 6 +
    count(13) * 8 +
    apexD.spending +
    bayD.spending +
    evoD.spending +
    crOpsD.spending +
    civD.spending +
    act4D.spending +
    campCarryD.spending +
    campD.spending +
    mutD.spending;
  const stores = Math.max(
    1,
    Math.min(7, 4 - retired + Math.floor((spending - 48) / 12)) -
      Number(actions[1]),
  );
  const science = sciBase;
  const care = clamp(
    48 +
      count(5) * 9 +
      health * 3 +
      14 * service(0) +
      Number(law[2]) * 14 -
      (d[0] === 1 ? 12 : 0) -
      (offline && !local ? (d[1] === 1 ? 36 : 15) : 0) +
      apexD.care +
      evoD.care +
      civD.care +
      fieldD.care +
      act4D.care,
  );
  const rights = clamp(
    75 -
      c.ai * 9 +
      Number(law[6]) * 12 +
      Number(law[7]) * 14 +
      Number(law[8]) * 13 -
      (law[6] ? 0 : 8 * t(10)) -
      (d[2] === 1 ? 15 : 0) -
      (d[3] === 1 ? 15 : 0) -
      c.contracts.filter((x) => x === 1).length * 6 +
      (d[3] === 2 ? 8 : 0) +
      fd.rights +
      apexD.rights +
      evoD.rights +
      crOpsD.rights +
      civD.rights +
      fieldD.rights +
      act4D.rights +
      campCarryD.rights +
      campD.rights +
      origD.rights +
      mutD.rights +
      storyD.rights,
  );
  const mood = clamp(
    45 +
      terrain.mood -
      hazard.mood +
      stores * 4 +
      (income - 60) * 0.22 +
      (care - 48) * 0.3 +
      arts * (1 + t(10)) +
      count(7) * 3 -
      (d[0] === 1 ? 5 : 0) +
      (law[4] ? 5 : 0) +
      apexD.mood +
      bayD.mood +
      evoD.mood +
      crOpsD.mood +
      civD.mood +
      fieldD.mood +
      act4D.mood +
      origD.mood +
      mutD.mood +
      storyD.mood,
  );
  const fees = sum(
    c.contracts.map((n, i) => (n ? [6, 6, 4][i] + (n === 2 ? 6 : 0) : 0)),
  );
  const budget =
    42 +
    tax +
    stores * 2 +
    Math.floor(science / 3) -
    fees -
    4 * t(1) -
    4 * t(5) -
    3 * t(9) -
    5 * t(11) -
    (d[0] === 0 ? 4 : 0) -
    sum(law.map((x, i) => (x ? [0, 18, 12, 0, 0, 0, 0, 6, 5, 8][i] : 0))) +
    fd.budget +
    ld.budget +
    evoD.budget +
    fieldD.budget +
    act4D.budget +
    origD.budget +
    mutD.budget;
  const council = review(c, { absent, trained, stores });
  const cvVotes = civicTrustVotes(c);
  const votes = [
    70 + (80 - jobs) * 0.6 - income * 0.3,
    85 - stores * 9,
    65 - science * 0.4,
    64 - startups * 8,
    88 - care * 0.5,
    72 - profit * 0.18,
  ].map((x, i) =>
    clamp(
      x +
        trustVote(council, i) +
        (i === 3 ? cvVotes.youth : i === 4 ? cvVotes.elder : 0) +
        c.ai * 5 +
        (50 - rights) * 0.28 +
        arts * 0.8 +
        apexD.voteBias +
        evoD.voteBias +
        crOpsD.voteBias +
        fieldD.voteBias +
        (i === 0
          ? origD.workerVoteBias
          : i === 2
            ? mutD.techVoteBias
            : i === 3
              ? mutD.youthVoteBias
              : i === 4
                ? mutD.elderVoteBias
                : 0),
    ),
  );
  const route = [
    running * 10 + factories * 9 + profit * 0.09,
    shared * 0.6 + Number(law[1]) * 14 + Number(law[2]) * 10,
    startups * 10 + people * 1.4,
    islands * 7 + Number(local) * 9 + Number(law[8]) * 6,
    science * 0.8,
    c.ai * 6,
  ];
  return {
    council,
    hazard,
    terrain,
    capacity,
    remaining,
    allocation,
    managed,
    active,
    absent,
    watts,
    heat,
    offline,
    local,
    clusters: [...clusters],
    cargo,
    output,
    jobs,
    wages,
    profit,
    shared,
    tax,
    income,
    spending,
    stores,
    science,
    care,
    rights,
    mood,
    budget,
    votes,
    route,
    trained,
    startups,
  };
}
export function issue(c: City) {
  if (c.act4?.active && c.day >= 21) {
    const q4 = actFourIssue(c);
    if (!q4) return null;
    const r = economy(c);
    return {
      e: q4.e,
      available: q4.available && r.remaining >= 0 && r.watts >= 0,
      cost: q4.cost,
      lines: q4.lines,
    };
  }
  const e = incident(c),
    r = economy(c);
  if (e < 0) return null;
  const available = [
    r.allocation[4] >= 4,
    r.local,
    c.laws[7],
    c.grid.some((k, i) => k === 3 && !c.off[i]) &&
      (c.laws[7] || c.tech.includes(11)) &&
      c.investigated,
    c.grid.some((k, i) => k === 4 && !c.off[i]) &&
      c.grid.some((k, i) => (k === 6 || k === 11) && !c.off[i]),
  ][e];
  const cost = [0, 0, 25, 30, 30][e];
  const evList = campaignEventsFor(c) ?? events;
  return {
    e,
    available: available && r.remaining >= 0 && r.watts >= 0,
    cost,
    lines: evList[e],
  };
}
export function citizen(c: City, id: number) {
  const r = economy(c);
  if (c.mode === 0 && c.day <= duration(c))
    return projectFamilies(c, r)[id].note;
  if (id === 0)
    return !r.absent.some(Boolean)
      ? "老周还在值夜班。凌晨四点，他给女儿捎一只兔子包。"
      : r.trained
        ? "老周换上维修班的蓝工装，第一次赶上女儿放学。"
        : r.shared > 5
          ? "老周收到了第一笔分红，早上和女儿一起等渡轮。"
          : r.startups
            ? "老周和学生合伙接了一单船舶测绘。"
            : "老周交回了工牌。他在招工栏前站了很久。";
  if (id === 1)
    return r.stores < 4
      ? "阿棠撤掉了门口的长桌。第二笼包子，本周先不蒸了。"
      : r.stores > 4
        ? "阿棠借了两只笼屉。新来的学徒在往楼里送早餐。"
        : "阿棠把老周爱喝的那碗咸豆浆留在窗口。";
  return r.local
    ? "林岚拔掉外网测试线，急诊室的灯还亮着。"
    : r.offline
      ? "林岚把候诊名单抄在纸上，请护士逐个叫号。"
      : c.laws[7]
        ? "林岚核对了调度记录，把真正的停机时间圈了出来。"
        : "林岚在电表旁留了一把手电。她说，巡线的时候用得上。";
}
export function blocker(c: City) {
  const r = economy(c);
  if (c.day > duration(c)) return "本局已经结束";
  if (breakthrough(c)) return "请选择一项科技";
  if (r.watts < 0) return "电力不足，暂停设施或扩建电网";
  if (r.remaining < 0) return "算力不足，请调低配额";
  if (c.cash + r.budget < 0) return "预算超支，请调整法典或合同";
  const q = issue(c);
  if (q && c.act4?.active && c.day >= 21) {
    const q4 = actFourIssue(c)!;
    if (q4.chosen === 2 && !q.available) return "条件已变，请重选本周提案";
    if (q4.chosen < 0) return "请处理本周提案";
    return "";
  }
  if (q && c.decisions[q.e] === 2 && !q.available)
    return "条件已变，请重选本周提案";
  if (q && c.decisions[q.e] < 0) return "请处理本周提案";
  return "";
}
export function settle(c: City) {
  const reason = blocker(c);
  if (reason) throw Error(reason);
  const r = economy(c),
    { cargo, output, income, stores, science, mood, rights, votes, route } = r;
  const action =
    c.used < 0
      ? "未建设"
      : areas[Math.floor(c.used / 12)] + " · " + blocks[c.grid[c.used]];
  const families = c.mode === 0 ? projectFamilies(c, r) : undefined;
  const story = families
    ? (families.find((a) => a.change)?.note ?? families[(c.day - 1) % 3].note)
    : citizen(
        c,
        r.absent.some((v, i) => v && !c.lost[i])
          ? 0
          : r.offline || r.heat
            ? 2
            : (c.day - 1) % 3,
      );
  const entry = {
    voices: c.mode === 0 ? r.council : undefined,
    sharing: c.mode === 0 ? c.laws[3] : undefined,
    families,
    weather: r.hazard.event
      ? r.hazard.event.name + " · " + r.hazard.summary
      : "",
    evidence: captureDayEvidence(c),
    day: c.day,
    cargo,
    output,
    income,
    stores,
    science,
    mood,
    rights,
    votes,
    route,
    action,
    story,
    decision: (() => {
      if (c.act4?.active && c.day >= 21) {
        const q4 = actFourIssue(c);
        return q4 && q4.chosen >= 0
          ? q4.lines[0] + " · " + q4.lines[2 + q4.chosen]
          : "";
      }
      if (incident(c) < 0) return "";
      const evList = campaignEventsFor(c) ?? events;
      return (
        evList[incident(c)][0] +
        " · " +
        evList[incident(c)][2 + c.decisions[incident(c)]]
      );
    })(),
  };
  const hotCapLoss = r.hazard.event?.kind === "hot" && r.hazard.capacity > 0;
  const ax = settleApexWeek(c, r);
  const co = settleCradleOpsWeek(c);
  const nextCivic = settleCivicWeek(c);
  const nextFoundry = settleFoundryDay(c, r.watts, r.offline, hotCapLoss);
  if (ax.coopGrantDelta > 0 && nextFoundry) {
    nextFoundry.coopGrants += ax.coopGrantDelta;
  }
  const extraNote = [ax.summary, co.note].filter(Boolean).join(" · ");
  const finalStory = extraNote ? `${story}（${extraNote}）` : story;
  entry.story = finalStory;
  return {
    ...c,
    apex: ax.apex,
    cradleOps: co.cradleOps,
    civic: nextCivic,
    foundry: nextFoundry,
    act4:
      c.act4?.active && c.day >= 26
        ? { ...c.act4, completed: true }
        : c.act4,
    log: [...c.log, entry],
    lost: r.absent,
    refused: [],
    used: -1,
    paid: 0,
    cash: c.cash + r.budget + ax.cashDelta,
    capital: Math.min(
      900,
      c.capital +
        Math.floor((r.profit - r.tax - r.shared) * 0.15) +
        ax.capitalDelta,
    ),
    day: c.day + 1,
  };
}
export function tally(c: City) {
  const baseLog =
    c.mode === 0 && c.log.length > 20 ? c.log.slice(0, 20) : c.log;
  const n = Math.max(1, baseLog.length);
  const averages = (key: "votes" | "route") =>
    paths.map((_, i) => sum(baseLog.map((row) => row[key][i])) / n);
  const votes = averages("votes").map(Math.round),
    rank = averages("route");
  const support = Math.round(sum(votes) / 6);
  const split =
    c.laws[8] &&
    c.grid.filter((k, i) => k === 3 && !c.off[i]).length >= 2 &&
    c.cash >= 80;
  const cargo = sum(baseLog.map((a) => a.cargo)),
    science = sum(baseLog.map((a) => a.science));
  const last = baseLog.at(-1);
  const goals = mandateGoals(c);
  const score = last
    ? [
        cargo >= goals.cargo && last.stores >= goals.stores,
        c.decisions[1] === 2 && cargo >= 96,
        last.income >= 85 && last.stores >= 4,
        [cargo >= 130, science >= 45, last.rights >= 80, last.income >= 90][
          c.chapter
        ],
        true,
      ][c.mode]
    : false;
  return {
    votes,
    support,
    split,
    cargo,
    science,
    score,
    path: paths[rank.indexOf(Math.max(...rank))],
  };
}
export function mission(c: City) {
  const t = tally(c);
  const goals = mandateGoals(c);
  const campLabel = c.mode === 3 ? evaluateCampaignRuleDelta(c).label.split("：")[0] : "";
  return [
    `海港复兴 ${t.cargo}/${goals.cargo} 箱 · 老街留灯 ≥${goals.stores} 家`,
    `装运 ${t.cargo}/96 箱 · 第 5 周本地切换`,
    "期末收入 ≥85 · 保住 4 家店",
    [
      `临湾 · 装运 130 箱（${campLabel}）`,
      `北辰城 · 科研累计 45（${campLabel}）`,
      `星河洲 · 自主权 ≥80（${campLabel}）`,
      `晴沙港 · 收入 ≥90（${campLabel}）`,
    ][c.chapter],
    "自由建设 · 随时查看年鉴",
  ][c.mode];
}
export function plan(c: City) {
  if (c.used >= 0) return null;
  const r = economy(c);
  const hasGridAging = Boolean(
    c.mode === 0 && c.tide?.mutators?.includes("grid_aging"),
  );
  const hasAusterity = Boolean(c.mode === 0 && c.tide?.origin === "austerity");
  const hasSiliconEmbargo = Boolean(
    c.mode === 0 && c.tide?.mutators?.includes("silicon_embargo"),
  );
  const liveGrids = c.grid.filter((k, i) => k === 3 && !c.off[i]).length;
  const heatDropNext =
    c.day === 3 || c.day === 12 ? 12 + (hasGridAging ? 4 : 0) : 0;
  const needPreemptiveGrid =
    (heatDropNext > 0 && r.watts < heatDropNext) ||
    ((hasGridAging || hasAusterity) &&
      liveGrids === 0 &&
      c.day >= 2 &&
      r.watts <= 10);
  const weeksLeft = Math.max(0, 20 - c.day + 1);
  const goalCargo = mandateGoals(c).cargo;
  const cargoBehind =
    c.mode === 0 && c.day <= 18 && tally(c).cargo + r.cargo * weeksLeft < goalCargo + 5;
  const priority =
    r.watts < 6 || needPreemptiveGrid
      ? [3]
      : r.capacity < 12
        ? [0]
        : !c.grid.includes(2)
          ? [2]
          : r.stores < 4
            ? [9, 1]
            : cargoBehind
              ? hasSiliconEmbargo && r.capacity >= 16
                ? [6, 4, 12, 0, 10, 7]
                : [6, 0, 4, 10, 7]
              : [10, 4, 6, 7, 0];
  for (const k of priority)
    for (const i of [
      ...(k === 0 || k === 10
        ? [16, 12]
        : k === 6
          ? [43, 47]
          : k === 7
            ? [31, 35]
            : []),
      6,
      9,
      ...c.grid.map((_, i) => i),
    ]) {
      const next = construct(c, i, k);
      if (next && economy(next).watts >= Math.min(0, r.watts)) return next;
    }
  return null;
}
export function surface(
  c: City,
  area: number,
  layer = 0,
  treatyLens = -1,
  lookCity = -1,
): State {
  const r = economy(c),
    base = area * 12,
    g = c.grid.slice(base, base + 12);
  const view = start();
  const after = c.final >= 0 && !c.act4?.active ? morning(c) : null;
  view.day = r.heat ? 4 : 1;
  view.lost = r.absent[area];
  view.sites = [g.indexOf(0), g.indexOf(1), g.indexOf(2), g.indexOf(3)];
  view.off = [
    false,
    false,
    !r.active[base + port] || (c.final === 0 && !c.act4?.active),
    false,
  ];
  if (c.final === 0 && !c.act4?.active) view.lost = true;
  const links: [number, number, number][] = [];
  const marks = Array<string>(12).fill("");
  const live = g.map((k, i) => (c.off[base + i] ? -1 : k));
  const hub = live.indexOf(0);
  const connect = (a: number, b: number, col: number) => {
    if (a >= 0 && a !== b) links.push([a, b, col]);
  };
  const demand = (to: number, amount: number) => {
    marks[to] = amount > 0 ? "供 " + amount : "缺配额";
    if (amount > 0) connect(hub, to, 0x22efea);
  };
  if (layer === 1) {
    if (hub >= 0) marks[hub] = "本地站";
    demand(home, r.allocation[3]);
    demand(port, (r.active[base + port] ? 8 : 0) + r.allocation[4]);
    for (const [i, k] of live.entries()) {
      if (k === 10 || k === 4) demand(i, r.allocation[1]);
      if (k === 5) demand(i, r.allocation[2]);
      if (k === 0 && i !== hub) connect(i, hub, 0x22efea);
    }
  }
  if (layer === 2) {
    connect(port, home, 0xffbc4a);
    connect(home, shops, 0xffbc4a);
    marks[home] = "收入 " + r.income;
    marks[shops] = "消费 " + r.spending;
    marks[port] = "利润 " + r.profit;
  }
  if (layer === 3) {
    marks[power] = "余电 " + r.watts;
    for (const [i, k] of live.entries())
      if ([0, 1, 4, 5, 6, 10, 11, 12, 13].includes(k))
        connect(power, i, r.watts < 0 ? 0xff5029 : 0xff933f);
  }
  if (layer === 4) {
    marks[home] = "自主 " + r.rights;
    marks[power] = live[power] === 3 ? "独立" : "联网";
    for (const [i, k] of live.entries())
      if (k === 5) {
        const node = tiles[i].neighbors.find((j) => live[j] === 0);
        marks[i] =
          node !== undefined || c.tech.includes(5) ? "可离线" : "需云端";
        if (node !== undefined) connect(node, i, 0xffffff);
      }
  }
  if (layer === 5) {
    marks[port] = "老周";
    marks[shops] = "阿棠";
    marks[power] = "林岚";
    if (c.mode === 0)
      voices(c)
        .slice(0, 3)
        .forEach((v, i) => {
          const id = [port, shops, power][i];
          marks[id] += v.strike ? " · 停工" : v.due ? " · 请愿" : "";
        });
  }
  if (layer === 6) {
    for (const [i, k] of g.entries()) {
      const zone = site(base + i);
      if (!zone) continue;
      marks[i] =
        k < 0
          ? zone.name
          : c.off[base + i]
            ? "暂停"
            : r.hazard.marks[base + i] ||
              benefit(base + i, k, r.heat).label ||
              zone.name;
    }
  }
  if (layer === 7) {
    const risk = forecast(c, upcoming(c)?.day);
    for (let i = 0; i < 12; i++) marks[i] = risk.marks[base + i] || "";
  }
  if (c.mode === 0 && treatyLens >= 0) {
    applyTreatyMapLens(c, area, treatyLens, marks, links);
  }
  // Sustained prosperity funds extensions. A single preview cannot add a floor.
  const prosperity = c.log
    .slice(-6)
    .filter((d) => d.income >= 72 && d.stores >= 4).length;
  const localDevelopment = live.filter((k) =>
    [1, 4, 5, 6, 8, 9, 10, 11, 12, 13].includes(k),
  ).length;
  const people =
    c.mode === 0
      ? c.day <= duration(c)
        ? projectFamilies(c, r)
        : c.log.at(-1)?.families
      : undefined;
  view.city = {
    walkers: people
      ?.map((a, i) => itinerary(c, a, i))
      .filter((w) => w.area === area),
    rain: r.hazard.storm || r.hazard.flood,
    hot: r.hazard.event?.kind === "dry" || r.hazard.event?.kind === "hot",
    closed: r.hazard.storm,
    growth: Math.min(3, Math.floor(prosperity / 2), localDevelopment + 1),
    demand: after
      ? Math.max(0.22, after.stays / 100)
      : Math.max(
          0.55,
          Math.min(1.25, r.spending / 68 + localDevelopment * 0.045),
        ),
    layer,
    links,
    marks,
    grid: g,
    paused: c.off.slice(base, base + 12),
    stores: after?.stores ?? r.stores,
    area,
    active: r.active[base + port] && c.final !== 0,
    shutdown: computeShutdownVisual(c, area),
    epilogue: computeEpilogueVisual(c, area),
    foundry: computeFoundryVisual(c, area),
    treaty: computeTreatyVisual(c, treatyLens),
    lookCity: c.mode === 0 && lookCity >= 0 ? lookCity : -1,
    fullGrid: [...c.grid],
    fullPaused: [...c.off],
    fullGrowth: [0, 1, 2, 3].map((w) => {
      const wg = c.grid.slice(w * 12, w * 12 + 12);
      const wDev = wg.filter(
        (k, idx) =>
          !c.off[w * 12 + idx] &&
          [1, 4, 5, 6, 8, 9, 10, 11, 12, 13].includes(k),
      ).length;
      return Math.min(3, Math.floor(prosperity / 2), wDev + 1);
    }) as [number, number, number, number],
    fullPortAuto: [0, 1, 2, 3].map(
      (w) => c.grid[w * 12 + port] === 2 && !c.off[w * 12 + port],
    ) as [boolean, boolean, boolean, boolean],
    fullPowerUpg: [0, 1, 2, 3].map(
      (w) => c.grid[w * 12 + power] === 3 && !c.off[w * 12 + power],
    ) as [boolean, boolean, boolean, boolean],
    ...(c.mode === 0 || c.mode === 3 || c.mode === 4
      ? computeApexVisual(c, r.hazard.storm, after?.stores ?? r.stores)
      : {}),
    wardShops: computeWardVitality(c, after?.stores ?? r.stores, r.absent, r.hazard.flooded),
    supplyChains: activeSupplyCorridors(
      c,
      r.hazard.storm,
      voices(c)[0]?.strike ?? false,
    ),
    retrofits: c.evo?.retrofits,
    cradleVisual: computeCradleVisual(c),
    campaignChapter: c.mode === 3 ? c.chapter : 0,
    aiLevel: c.ai,
    workerStrike: voices(c)[0]?.strike ?? false,
    fieldSpots: computeFieldSpots(c, area),
    fieldRemedies: c.fieldOps?.remedies,
    hasDriftOrMultiContract:
      Boolean(c.cradleOps?.activeDrift) ||
      c.contracts.filter((x) => x > 0).length >= 2,
    act4Visual: computeActFourVisual(c),
    weeklyCargo: r.cargo,
  };
  return view;
}

export function decide(c: City, option: number) {
  if (c.act4?.active && c.day >= 21) return decideActFour(c, option);
  const q = issue(c);
  if (
    !q ||
    ![0, 1, 2].includes(option) ||
    (option === 2 && !q.available) ||
    (option === 0 && q.cost > c.cash)
  )
    throw Error("提案不可用");
  const prior = c.decisions[q.e];
  if (prior >= 0 && !(prior === 2 && !q.available))
    throw Error("已处理本周提案");
  const decisions = [...c.decisions];
  decisions[q.e] = option;
  return { ...c, decisions, cash: c.cash - (option === 0 ? q.cost : 0) };
}
export function ratify(c: City, option: number) {
  if (
    c.day <= duration(c) ||
    c.final >= 0 ||
    ![0, 1, 2, 3].includes(option) ||
    (option === 3 && !tally(c).split)
  )
    throw Error("尚未满足公投条件");
  return { ...c, final: option, cash: c.cash - (option === 3 ? 80 : 0) };
}
// A projection of the first morning after the vote, never fed into the mandate score.
export function morning(c: City) {
  const t = tally(c),
    last = c.log.at(-1)!;
  const stays =
    c.final === 0
      ? 100 - t.support
      : c.final === 3
        ? Math.max(0, 100 - t.support)
        : 100;
  const service =
    c.final === 0
      ? 2
      : c.final === 3
        ? Math.min(
            100,
            14 * c.grid.filter((k, i) => k === 3 && !c.off[i]).length,
          )
        : 100;
  const stores = Math.ceil((last.stores * Math.min(stays, service)) / 100);
  return { stores, stays, service };
}
