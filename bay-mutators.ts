import type { City } from "./society.ts";

export type MutatorId =
  | "shipping_winter"
  | "beichen_triage"
  | "grid_aging"
  | "maker_wave"
  | "silicon_embargo"
  | "silver_ferry";

export interface MutatorSpec {
  id: MutatorId;
  name: string;
  short: string;
  penalty: string;
  reward: string;
}

export interface MutatorDelta {
  watts: number;
  capacity: number;
  cargo: number;
  output: number;
  wages: number;
  spending: number;
  mood: number;
  rights: number;
  budget: number;
  youthVoteBias: number;
  techVoteBias: number;
  elderVoteBias: number;
}

export const MUTATOR_ORDER: readonly MutatorId[] = [
  "shipping_winter",
  "beichen_triage",
  "grid_aging",
  "maker_wave",
  "silicon_embargo",
  "silver_ferry",
];

const VALID_MUTATORS = new Set<string>(MUTATOR_ORDER);

export const MUTATOR_SPECS: Record<MutatorId, MutatorSpec> = {
  shipping_winter: {
    id: "shipping_winter",
    name: "远洋航运寒冬",
    short: "航运寒冬",
    penalty: "基础周装运 −2 箱",
    reward: "签有远洋船期时产值 +15，完单额外 +45 资金",
  },
  beichen_triage: {
    id: "beichen_triage",
    name: "北辰夜诊挤兑",
    short: "夜诊挤兑",
    penalty: "医疗云合约周费 +6",
    reward: "邻接算力站的在运医院每座 +8 财政 · +4 自主权",
  },
  grid_aging: {
    id: "grid_aging",
    name: "老港电网老化",
    short: "电网老化",
    penalty: "基础供电 −4（第 4/13 周再 −4）",
    reward: "独立电网造价 −20，每座在运独立电网民意 +3%",
  },
  maker_wave: {
    id: "maker_wave",
    name: "青年创客返乡潮",
    short: "创客返乡",
    penalty: "第 8 周起未开《公共算力》时青年/技术托管 +6%",
    reward: "在运大学/工坊/创意楼 ≥2 座时产值 +14 · 工资 +8",
  },
  silicon_embargo: {
    id: "silicon_embargo",
    name: "算力芯片紧缺",
    short: "芯片紧缺",
    penalty: "算力站造价 +20",
    reward: "河岸算力站或三连智算簇额外 +4 算力",
  },
  silver_ferry: {
    id: "silver_ferry",
    name: "银发海湾慢生活",
    short: "银发慢湾",
    penalty: "每裁撤 1 区夜班：民意 −5% · 老年托管 +5%",
    reward: "全城零裁撤夜班时消费 +12 · 财政 +6",
  },
};

export function isValidMutatorId(v: unknown): v is MutatorId {
  return typeof v === "string" && VALID_MUTATORS.has(v);
}

export function activeMutators(c: City): readonly MutatorId[] {
  if (c.mode !== 0 || !c.tide?.mutators?.length) return [];
  return c.tide.mutators.filter((id): id is MutatorId => isValidMutatorId(id)).slice(0, 2);
}

export function toggleMutatorList(
  current: readonly MutatorId[] | undefined,
  id: MutatorId,
): MutatorId[] {
  const list = (current ?? []).filter((x): x is MutatorId => isValidMutatorId(x));
  if (list.includes(id)) return list.filter((x) => x !== id);
  if (list.length >= 2) return [list[1], id];
  return [...list, id];
}

export function rollRandomMutators(seed: number): MutatorId[] {
  const h1 = Math.abs(Math.sin(seed * 91.3 + 17.7) * 43758.5453);
  const i1 = Math.floor(h1) % MUTATOR_ORDER.length;
  const h2 = Math.abs(Math.sin(seed * 47.9 + 113.1) * 29311.7131);
  const offset = 1 + (Math.floor(h2) % (MUTATOR_ORDER.length - 1));
  const i2 = (i1 + offset) % MUTATOR_ORDER.length;
  return [MUTATOR_ORDER[i1], MUTATOR_ORDER[i2]];
}

export function mutatorPriceDelta(c: City, k: number): number {
  const list = activeMutators(c);
  if (list.length === 0) return 0;
  let d = 0;
  if (k === 3 && list.includes("grid_aging")) d -= 20;
  if (k === 0 && list.includes("silicon_embargo")) d += 20;
  return d;
}

export function evaluateMutatorDelta(
  c: City,
  ctx: {
    heat: boolean;
    islands: number;
    retired: number;
    hospAdjCompute: number;
    makerCount: number;
    riverComputeCount: number;
    hasCluster: boolean;
  },
): MutatorDelta {
  const out: MutatorDelta = {
    watts: 0,
    capacity: 0,
    cargo: 0,
    output: 0,
    wages: 0,
    spending: 0,
    mood: 0,
    rights: 0,
    budget: 0,
    youthVoteBias: 0,
    techVoteBias: 0,
    elderVoteBias: 0,
  };
  const list = activeMutators(c);
  if (list.length === 0) return out;

  if (list.includes("shipping_winter")) {
    out.cargo -= 2;
    if (c.apex?.activeCharter) out.output += 15;
  }
  if (list.includes("beichen_triage")) {
    if (c.contracts[0] > 0) out.budget -= 6;
    if (ctx.hospAdjCompute > 0) {
      out.budget += ctx.hospAdjCompute * 8;
      out.rights += ctx.hospAdjCompute * 4;
    }
  }
  if (list.includes("grid_aging")) {
    out.watts -= ctx.heat ? 8 : 4;
    out.mood += ctx.islands * 3;
  }
  if (list.includes("maker_wave")) {
    if (ctx.makerCount >= 2) {
      out.output += 14;
      out.wages += 8;
    }
    if (c.day >= 8 && !c.laws[5]) {
      out.youthVoteBias += 6;
      out.techVoteBias += 6;
    }
  }
  if (list.includes("silicon_embargo")) {
    if (ctx.riverComputeCount > 0 || ctx.hasCluster) {
      out.capacity += 4;
    }
  }
  if (list.includes("silver_ferry")) {
    if (ctx.retired === 0) {
      out.spending += 12;
      out.budget += 6;
    } else {
      out.mood -= ctx.retired * 5;
      out.elderVoteBias += ctx.retired * 5;
    }
  }
  return out;
}

export function renderMutatorGoalTags(c: City): string {
  const list = activeMutators(c);
  if (list.length === 0) return "";
  return list
    .map((id) => `<span class="goal-mut-tag">${MUTATOR_SPECS[id].short}</span>`)
    .join("");
}

export function renderIntroMutatorSection(c: City): string {
  if (c.mode !== 0 || c.day !== 1 || c.log.length > 0) return "";
  const cur = activeMutators(c);
  return (
    `<div class="mutator-section">` +
    `<div class="mutator-head">` +
    `<strong>🎲 海湾变局词缀（可选 0–2 项 · 已选 ${cur.length}/2）</strong>` +
    `<button type="button" data-cmd="rollMutators" class="switch">随机双变局</button>` +
    `</div>` +
    `<div class="mutator-grid">` +
    MUTATOR_ORDER.map((id) => {
      const sp = MUTATOR_SPECS[id];
      const on = cur.includes(id);
      return (
        `<button type="button" data-cmd="toggleMutator" data-arg="${id}" class="mutator-btn${on ? " dark" : ""}">` +
        `<b>${on ? "✓ " : ""}${sp.name}</b>` +
        `<small>挑战：${sp.penalty}<br>红利：${sp.reward}</small>` +
        `</button>`
      );
    }).join("") +
    `</div>` +
    `</div>`
  );
}
