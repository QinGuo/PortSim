import { renderBlockIcon, renderResIcon } from "./lot-icons.ts";
import type { City } from "./society.ts";

export type RetrofitId =
  | "station_liquid"
  | "station_edge"
  | "home_talent"
  | "home_arcade"
  | "market_night"
  | "market_bazaar"
  | "park_wetland"
  | "park_maker"
  | "grid_micro"
  | "grid_wasteheat";

export interface RetrofitSpec {
  id: RetrofitId;
  baseBlock: number;
  name: string;
  tag: string;
  cost: number;
  brief: string;
  accentHex: number;
}

export interface EvolutionState {
  retrofits: Record<number, RetrofitId>;
  lastRetrofitDay: number;
  relocations: number;
  lastRedevelopDay: number;
}

export interface EvolutionDelta {
  capacity: number;
  watts: number;
  spending: number;
  rights: number;
  output: number;
  science: number;
  budget: number;
  mood: number;
  jobs: number;
  care: number;
  wages: number;
  voteBias: number;
  floodRelief: number;
  hotShieldedLots: number;
}

export const REDEVELOP_COST = 30;

export const RETROFIT_SPECS: readonly RetrofitSpec[] = [
  {
    id: "station_liquid",
    baseBlock: 0,
    name: "液冷超算中心",
    tag: "集约效率",
    cost: 45,
    brief: "算力 +6 · 耗电 +2 · 托管倾向 +1%",
    accentHex: 0x3ec5c0,
  },
  {
    id: "station_edge",
    baseBlock: 0,
    name: "社区边缘微站",
    tag: "本地韧性",
    cost: 40,
    brief: "算力 +2 · 省电 +1 · 消费 +6 · 自主 +3（免疫过热减产）",
    accentHex: 0x7be08a,
  },
  {
    id: "home_talent",
    baseBlock: 8,
    name: "高密人才公寓",
    tag: "增长导向",
    cost: 40,
    brief: "产值 +16 · 科研 +2 · 财政 +3 · 民意 −2",
    accentHex: 0x5ca4d6,
  },
  {
    id: "home_arcade",
    baseBlock: 8,
    name: "骑楼合作社区",
    tag: "烟火共富",
    cost: 35,
    brief: "消费 +10 · 岗位 +3 · 民意 +4",
    accentHex: 0xffb347,
  },
  {
    id: "market_night",
    baseBlock: 1,
    name: "临海夜市廊桥",
    tag: "活力经济",
    cost: 35,
    brief: "消费 +10 · 岗位 +4 · 耗电 +1",
    accentHex: 0xff8a46,
  },
  {
    id: "market_bazaar",
    baseBlock: 1,
    name: "街坊互助市集",
    tag: "保障民生",
    cost: 35,
    brief: "消费 +6 · 医疗 +4 · 民意 +3",
    accentHex: 0x7be08a,
  },
  {
    id: "park_wetland",
    baseBlock: 7,
    name: "红树林防洪湿地",
    tag: "防灾生态",
    cost: 35,
    brief: "民意 +3 · 医疗 +4 · 维护 −1（本区洪灾消费损失减 4）",
    accentHex: 0x2b9e82,
  },
  {
    id: "park_maker",
    baseBlock: 7,
    name: "海风创客广场",
    tag: "青年创新",
    cost: 35,
    brief: "工资 +5 · 科研 +2 · 民意 +2",
    accentHex: 0xffcf5a,
  },
  {
    id: "grid_micro",
    baseBlock: 3,
    name: "分布式微网储能",
    tag: "退出主权",
    cost: 45,
    brief: "供电 +5 · 自主权 +4",
    accentHex: 0x45e0d4,
  },
  {
    id: "grid_wasteheat",
    baseBlock: 3,
    name: "余热联供能源站",
    tag: "综合民生",
    cost: 45,
    brief: "供电 +4 · 消费 +6 · 医疗 +4",
    accentHex: 0xf5b552,
  },
];

const ZERO_DELTA: EvolutionDelta = {
  capacity: 0,
  watts: 0,
  spending: 0,
  rights: 0,
  output: 0,
  science: 0,
  budget: 0,
  mood: 0,
  jobs: 0,
  care: 0,
  wages: 0,
  voteBias: 0,
  floodRelief: 0,
  hotShieldedLots: 0,
};

const BLOCK_NAMES = [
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

const AREA_NAMES = ["旧港", "学园湾", "南岸", "东堤"];

export function defaultEvolution(): EvolutionState {
  return {
    retrofits: {},
    lastRetrofitDay: 0,
    relocations: 0,
    lastRedevelopDay: 0,
  };
}

export function isEvoUntouched(evo?: EvolutionState): boolean {
  if (!evo) return true;
  return (
    Object.keys(evo.retrofits ?? {}).length === 0 &&
    (evo.relocations ?? 0) === 0
  );
}

export function getRetrofitSpec(id?: string): RetrofitSpec | undefined {
  return RETROFIT_SPECS.find((r) => r.id === id);
}

export function retrofitOptionsForBlock(block: number): RetrofitSpec[] {
  return RETROFIT_SPECS.filter((r) => r.baseBlock === block);
}

export function canRetrofitLot(
  c: City,
  loc: number,
  retrofitId: RetrofitId,
): { ok: boolean; reason: string; cost: number } {
  const spec = getRetrofitSpec(retrofitId);
  if (!spec) return { ok: false, reason: "未知改造方案", cost: 0 };
  if (![0, 3, 4].includes(c.mode)) {
    return { ok: false, reason: "仅标准局/战役/沙盒可用", cost: spec.cost };
  }
  const block = c.grid[loc];
  if (block !== spec.baseBlock) {
    return { ok: false, reason: "建筑类型不匹配", cost: spec.cost };
  }
  const existing = c.evo?.retrofits?.[loc];
  if (existing === retrofitId) {
    return { ok: false, reason: "已启用该改造", cost: spec.cost };
  }
  const freeBuild = c.mode === 4 && Boolean(c.sandboxLab?.freeBuild);
  if (!freeBuild && c.evo?.lastRetrofitDay === c.day) {
    return { ok: false, reason: "每周限一次二阶改造", cost: spec.cost };
  }
  const cost = c.mode === 4 ? 0 : spec.cost;
  if (c.cash < cost) {
    return { ok: false, reason: `资金不足（需 ${cost}）`, cost };
  }
  return { ok: true, reason: "", cost };
}

export function applyRetrofit(
  c: City,
  loc: number,
  retrofitId: RetrofitId,
): { city: City; ok: boolean; reason: string } {
  const chk = canRetrofitLot(c, loc, retrofitId);
  if (!chk.ok) return { city: c, ok: false, reason: chk.reason };
  const prev = c.evo ?? defaultEvolution();
  const nextEvo: EvolutionState = {
    retrofits: { ...(prev.retrofits ?? {}), [loc]: retrofitId },
    lastRetrofitDay: c.mode === 4 && c.sandboxLab?.freeBuild ? 0 : c.day,
    relocations: prev.relocations ?? 0,
    lastRedevelopDay: prev.lastRedevelopDay ?? 0,
  };
  return {
    city: { ...c, evo: nextEvo, cash: c.cash - chk.cost },
    ok: true,
    reason: "",
  };
}

export function canRedevelopLot(
  c: City,
  loc: number,
): { ok: boolean; reason: string; cost: number } {
  if (![0, 3, 4].includes(c.mode)) {
    return { ok: false, reason: "仅标准局/战役/沙盒可用", cost: REDEVELOP_COST };
  }
  const block = c.grid[loc];
  if (block === undefined || block < 0) {
    return { ok: false, reason: "空地无需腾退", cost: 0 };
  }
  const cost = c.mode === 4 ? 0 : REDEVELOP_COST;
  if (c.cash < cost) {
    return { ok: false, reason: `资金不足（需 ${cost}）`, cost };
  }
  return { ok: true, reason: "", cost };
}

export function redevelopLot(
  c: City,
  loc: number,
): { city: City; ok: boolean; reason: string } {
  const chk = canRedevelopLot(c, loc);
  if (!chk.ok) return { city: c, ok: false, reason: chk.reason };
  const grid = c.grid.slice();
  const off = c.off.slice();
  grid[loc] = -1;
  off[loc] = false;
  const prev = c.evo ?? defaultEvolution();
  const retrofits = { ...(prev.retrofits ?? {}) };
  delete retrofits[loc];
  const nextEvo: EvolutionState = {
    retrofits,
    lastRetrofitDay: prev.lastRetrofitDay ?? 0,
    relocations: (prev.relocations ?? 0) + (c.mode === 4 ? 0 : 1),
    lastRedevelopDay: c.mode === 4 ? prev.lastRedevelopDay ?? 0 : c.day,
  };
  // Note: c.lost (night-shift automation irreversibility) is intentionally preserved!
  return {
    city: {
      ...c,
      grid,
      off,
      evo: nextEvo,
      cash: c.cash - chk.cost,
      ...(c.used === loc ? { used: -1, paid: 0 } : {}),
    },
    ok: true,
    reason: "",
  };
}

export function evaluateEvolutionDelta(
  c: City,
  ctx: {
    floodedLots: number[];
    hot: boolean;
    chips: boolean;
  },
): EvolutionDelta {
  if (isEvoUntouched(c.evo)) return ZERO_DELTA;
  const evo = c.evo!;
  let capacity = 0;
  let watts = 0;
  let spending = 0;
  let rights = 0;
  let output = 0;
  let science = 0;
  let budget = 0;
  let mood = 0;
  let jobs = 0;
  let care = 0;
  let wages = 0;
  let voteBias = 0;
  let floodRelief = 0;
  let hotShieldedLots = 0;

  const floodedWards = new Set(ctx.floodedLots.map((l) => Math.floor(l / 12)));

  for (const [rawKey, rid] of Object.entries(evo.retrofits ?? {})) {
    const loc = Number(rawKey);
    if (!Number.isInteger(loc) || loc < 0 || loc >= 48) continue;
    if (c.off[loc]) continue;
    const spec = getRetrofitSpec(rid);
    if (!spec || c.grid[loc] !== spec.baseBlock) continue;

    switch (rid) {
      case "station_liquid":
        capacity += 6;
        watts -= 2;
        voteBias += 1;
        break;
      case "station_edge":
        capacity += 2;
        watts += 1;
        spending += 6;
        rights += 3;
        if (ctx.hot) {
          const local = loc % 12;
          const isRiverbank = Math.floor(loc / 12) === 1 && (local === 0 || local === 4);
          if (!isRiverbank) {
            // Reclaim the overheat penalty that hazards.ts applied to non-riverbank stations.
            capacity += ctx.chips ? 2 : 4;
            hotShieldedLots += 1;
          }
        }
        break;
      case "home_talent":
        output += 16;
        science += 2;
        budget += 3;
        mood -= 2;
        break;
      case "home_arcade":
        spending += 10;
        jobs += 3;
        mood += 4;
        break;
      case "market_night":
        spending += 10;
        jobs += 4;
        watts -= 1;
        break;
      case "market_bazaar":
        spending += 6;
        care += 4;
        mood += 3;
        break;
      case "park_wetland":
        mood += 3;
        care += 4;
        budget -= 1;
        if (floodedWards.has(Math.floor(loc / 12))) {
          floodRelief += 4;
        }
        break;
      case "park_maker":
        wages += 5;
        science += 2;
        mood += 2;
        break;
      case "grid_micro":
        watts += 5;
        rights += 4;
        break;
      case "grid_wasteheat":
        watts += 4;
        spending += 6;
        care += 4;
        break;
    }
  }

  spending += floodRelief;

  // Same-week paid relocation friction unless cushioned by public services or exit rights.
  if (
    c.mode !== 4 &&
    evo.lastRedevelopDay === c.day &&
    !c.laws[2] &&
    !c.laws[8]
  ) {
    mood -= 2;
  }

  return {
    capacity,
    watts,
    spending,
    rights,
    output,
    science,
    budget,
    mood,
    jobs,
    care,
    wages,
    voteBias,
    floodRelief,
    hotShieldedLots,
  };
}

export function renderLotEvolutionSection(c: City, loc: number): string {
  const block = c.grid[loc];
  if (![0, 3, 4].includes(c.mode) || block === undefined || block < 0) return "";
  const activeId = c.evo?.retrofits?.[loc];
  const activeSpec = getRetrofitSpec(activeId);
  const opts = retrofitOptionsForBlock(block);
  const redChk = canRedevelopLot(c, loc);

  let html = `<div class="evo-section">`;
  if (opts.length > 0) {
    html += `<h3>★ 二阶改造路线${activeSpec ? `（当前：${activeSpec.name}）` : ""}</h3>`;
    html += `<div class="evo-grid">`;
    for (const sp of opts) {
      const chk = canRetrofitLot(c, loc, sp.id);
      const isCur = activeId === sp.id;
      html +=
        `<button type="button" data-cmd="retrofitLot" data-arg="${loc}:${sp.id}" class="${isCur ? "dark" : "evo-btn"}" ${chk.ok ? "" : "disabled"}>` +
        `<b>${isCur ? "★ " : ""}${sp.name} <em class="evo-tag">${sp.tag}</em> · ${renderResIcon("cash")}${chk.cost}</b>` +
        `<small>${isCur ? "当前已启用 · " : ""}${sp.brief}${!chk.ok && !isCur ? `（${chk.reason}）` : ""}</small>` +
        `</button>`;
    }
    html += `</div>`;
  }
  html +=
    c.used === loc
      ? `<button type="button" data-cmd="undo" class="primary">↩ 撤销新建（免费全额退回）</button></div>`
      : `<button type="button" data-cmd="redevelopLot" data-arg="${loc}" class="deny evo-demolish-btn" ${redChk.ok ? "" : "disabled"}>` +
        `🏗 腾退拆改地块（${redChk.cost === 0 ? "沙盒免费" : `${renderResIcon("cash")}${redChk.cost} 安置费`}）` +
        `<small>清空当前设施以便重新选址；已撤除的夜班不会因拆除而自动恢复</small>` +
        `</button></div>`;
  return html;
}

export function renderTileHudCard(
  c: City,
  area: number,
  localTile: number,
  r: { active: boolean[]; watts: number; remaining: number },
): string {
  const loc = area * 12 + localTile;
  const block = c.grid[loc];
  if (block === undefined || block < 0) return "";
  const paused = Boolean(c.off[loc]);
  const activeId = c.evo?.retrofits?.[loc];
  const activeSpec = getRetrofitSpec(activeId);
  const opts = retrofitOptionsForBlock(block);
  const redChk = canRedevelopLot(c, loc);
  const dockTag =
    block === 2
      ? r.active[loc]
        ? " · 运转中"
        : " · 缺8算力待机"
      : "";

  return (
    `<div id="tileHudCard" class="tile-hud-card" role="region" aria-label="地块直控卡">` +
    `<div class="thc-head">` +
    `<div class="thc-head-main">${renderBlockIcon(block, "b-ico b-ico-sm")}<div><strong>${activeSpec ? "★ " : ""}${BLOCK_NAMES[block] ?? "设施"}</strong>` +
    `<small>${AREA_NAMES[area] ?? ""} ${localTile + 1} 号地${paused ? " · 已暂停" : " · 运行中"}${dockTag}</small></div></div>` +
    `<button type="button" data-cmd="closeTileHud" class="thc-close" aria-label="收起地块卡">×</button>` +
    `</div>` +
    (activeSpec
      ? `<div class="thc-active-badge">★ ${activeSpec.name}：${activeSpec.brief}</div>`
      : "") +
    (opts.length > 0
      ? `<div class="thc-opts">` +
        opts
          .map((sp) => {
            const chk = canRetrofitLot(c, loc, sp.id);
            const isCur = activeId === sp.id;
            return (
              `<button type="button" data-cmd="retrofitLot" data-arg="${loc}:${sp.id}" class="${isCur ? "dark" : "primary"}" ${chk.ok ? "" : "disabled"}>` +
              `<span>${isCur ? "★ " : ""}${sp.name}</span><em>${isCur ? "已装" : `${renderResIcon("cash")}${chk.cost}`}</em>` +
              `</button>`
            );
          })
          .join("") +
        `</div>`
      : "") +
    `<div class="thc-actions">` +
    `<button type="button" data-cmd="off${loc}" class="${paused ? "primary" : "dark"}">${paused ? "恢复运行" : "暂停"}</button>` +
    (c.used === loc
      ? `<button type="button" data-cmd="undo" class="primary">↩ 撤销新建</button>`
      : `<button type="button" data-cmd="redevelopLot" data-arg="${loc}" ${redChk.ok ? "" : "disabled"}>拆改 ${redChk.cost ? renderResIcon("cash") + redChk.cost : "免费"}</button>`) +
    `<button type="button" data-cmd="openLotModal">详情</button>` +
    `</div></div>`
  );
}
