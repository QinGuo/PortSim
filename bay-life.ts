import { home, port, power, shops } from "./game.ts";
import type { City } from "./society.ts";

export type SupplyChainId = "campus_fab" | "ferry_fresh" | "heavy_slipway";

export interface BayLogisticsState {
  activeChains: SupplyChainId[];
}

export interface SupplyChainSpec {
  id: SupplyChainId;
  name: string;
  route: string;
  corridor: "rail" | "ferry" | "bridge";
  requirement: string;
  effectText: string;
  severHint: string;
  color: number;
}

export interface SupplyChainStatus {
  spec: SupplyChainSpec;
  eligible: boolean;
  enabled: boolean;
  state: "inactive" | "missing" | "active" | "backup" | "halved" | "severed";
  statusLabel: string;
}

export interface BayChainDelta {
  science: number;
  cargo: number;
  output: number;
  spending: number;
  mood: number;
  wages: number;
  jobs: number;
}

export const SUPPLY_CHAIN_SPECS: readonly SupplyChainSpec[] = [
  {
    id: "campus_fab",
    name: "学园清河智造链",
    route: "学园湾 ⇄ 东堤",
    corridor: "bridge",
    requirement: "学园湾在运大学/研究院 + 东堤在运工坊/工厂",
    effectText: "科研 +3 · 货运 +2 箱 · 产值 +20",
    severHint: "台风封桥时中断（东堤+内湾双独立电网或应急并网可保半效）",
    color: 0x45e0d4,
  },
  {
    id: "ferry_fresh",
    name: "环湾早市鲜配链",
    route: "南岸 ⇄ 旧港",
    corridor: "ferry",
    requirement: "南岸在运集市/合作社/供销社 + 旧港夜班在岗或在运住宅/集市/合作社",
    effectText: "消费 +12 · 民意 +4 · 工资 +4",
    severHint: "取消早班船时中断；台风周减半（发「环湾夜渡专班」可维持）",
    color: 0xffc65a,
  },
  {
    id: "heavy_slipway",
    name: "西山母港重工链",
    route: "旧港 ⇄ 学园湾/东堤",
    corridor: "rail",
    requirement: "旧港在运工坊/工厂/无人港 + 学园湾或东堤在运算力站",
    effectText: "货运 +2 箱 · 岗位 +4 · 工资 +5",
    severHint: "旧港产业工人罢工期间停摆",
    color: 0x7be08a,
  },
];

const ZERO_DELTA: BayChainDelta = {
  science: 0,
  cargo: 0,
  output: 0,
  spending: 0,
  mood: 0,
  wages: 0,
  jobs: 0,
};

export function defaultBayLogistics(): BayLogisticsState {
  return { activeChains: [] };
}

export function isBayUntouched(b?: BayLogisticsState): boolean {
  return !b || b.activeChains.length === 0;
}

function liveGrid(c: City): number[] {
  return c.grid.map((k, i) => (c.off[i] ? -1 : k));
}

function wardSlice(g: number[], ward: number): number[] {
  return g.slice(ward * 12, ward * 12 + 12);
}

export function inspectSupplyChains(
  c: City,
  storm: boolean,
  workerStrike: boolean,
): SupplyChainStatus[] {
  const g = liveGrid(c);
  const enabledSet = new Set(c.bay?.activeChains ?? []);
  const activeEdict = c.apex?.activeEdict ?? -1;

  const w0 = wardSlice(g, 0);
  const w1 = wardSlice(g, 1);
  const w2 = wardSlice(g, 2);
  const w3 = wardSlice(g, 3);

  const hasEastGrid = g[3 * 12 + power] === 3;
  const hasInnerGrid = [0, 1, 2].some((w) => g[w * 12 + power] === 3);
  const bridgeBackup = (hasEastGrid && hasInnerGrid) || activeEdict === 3;
  const nightFerry = activeEdict === 1;
  const ferryCancelled = c.decisions[0] === 1 && !nightFerry;

  return SUPPLY_CHAIN_SPECS.map((spec) => {
    let eligible = false;
    if (spec.id === "campus_fab") {
      eligible =
        w1.some((k) => k === 4 || k === 10) &&
        w3.some((k) => k === 6 || k === 11);
    } else if (spec.id === "ferry_fresh") {
      eligible =
        w2.some((k) => k === 1 || k === 9 || k === 13) &&
        (!c.lost[0] || w0.some((k) => k === 8 || k === 1 || k === 9));
    } else {
      eligible =
        w0.some((k) => k === 6 || k === 11 || k === 2) &&
        (w1.includes(0) || w3.includes(0));
    }

    const enabled = enabledSet.has(spec.id);
    if (!enabled) {
      return {
        spec,
        eligible,
        enabled: false,
        state: eligible ? "inactive" : "missing",
        statusLabel: eligible ? "可并网" : "缺设施",
      };
    }
    if (!eligible) {
      return {
        spec,
        eligible: false,
        enabled: true,
        state: "missing",
        statusLabel: "设施停摆",
      };
    }
    if (spec.id === "campus_fab" && storm) {
      return bridgeBackup
        ? {
            spec,
            eligible,
            enabled,
            state: "backup",
            statusLabel: "海底备线半效",
          }
        : {
            spec,
            eligible,
            enabled,
            state: "severed",
            statusLabel: "台风断流",
          };
    }
    if (spec.id === "ferry_fresh") {
      if (ferryCancelled) {
        return {
          spec,
          eligible,
          enabled,
          state: "severed",
          statusLabel: "早船停航断链",
        };
      }
      if (storm && !nightFerry) {
        return {
          spec,
          eligible,
          enabled,
          state: "halved",
          statusLabel: "台风减半",
        };
      }
    }
    if (spec.id === "heavy_slipway" && workerStrike) {
      return {
        spec,
        eligible,
        enabled,
        state: "severed",
        statusLabel: "罢工停运",
      };
    }
    return {
      spec,
      eligible,
      enabled,
      state: "active",
      statusLabel: "畅通运转",
    };
  });
}

export function toggleSupplyChain(
  c: City,
  id: SupplyChainId,
): { city: City; ok: boolean; active: boolean } {
  if (![0, 3, 4].includes(c.mode)) return { city: c, ok: false, active: false };
  if (!SUPPLY_CHAIN_SPECS.some((s) => s.id === id)) {
    return { city: c, ok: false, active: false };
  }
  const cur = c.bay?.activeChains ?? [];
  const exists = cur.includes(id);
  const nextChains = exists ? cur.filter((x) => x !== id) : [...cur, id];
  return {
    city: { ...c, bay: { activeChains: nextChains } },
    ok: true,
    active: !exists,
  };
}

export function pruneIneligibleSupplyChains(c: City): City {
  if (!c.bay || c.bay.activeChains.length === 0) return c;
  const statuses = inspectSupplyChains(c, false, false);
  const eligibleSet = new Set(
    statuses.filter((s) => s.eligible).map((s) => s.spec.id),
  );
  const kept = c.bay.activeChains.filter((id) => eligibleSet.has(id));
  if (kept.length === c.bay.activeChains.length) return c;
  return { ...c, bay: { activeChains: kept } };
}

export function evaluateBayChainDelta(
  c: City,
  ctx: { storm: boolean; workerStrike: boolean },
): BayChainDelta {
  if (isBayUntouched(c.bay)) return ZERO_DELTA;
  const statuses = inspectSupplyChains(c, ctx.storm, ctx.workerStrike);
  let science = 0;
  let cargo = 0;
  let output = 0;
  let spending = 0;
  let mood = 0;
  let wages = 0;
  let jobs = 0;

  for (const st of statuses) {
    if (st.state !== "active" && st.state !== "backup" && st.state !== "halved") {
      continue;
    }
    if (st.spec.id === "campus_fab") {
      if (st.state === "active") {
        science += 3;
        cargo += 2;
        output += 20;
      } else {
        science += 3;
        cargo += 1;
        output += 10;
      }
    } else if (st.spec.id === "ferry_fresh") {
      if (st.state === "active") {
        spending += 12;
        mood += 4;
        wages += 4;
      } else {
        spending += 6;
        mood += 2;
        wages += 2;
      }
    } else if (st.spec.id === "heavy_slipway") {
      cargo += 2;
      jobs += 4;
      wages += 5;
    }
  }
  return { science, cargo, output, spending, mood, wages, jobs };
}

export function computeWardVitality(
  c: City,
  baseStores: number,
  absent: boolean[],
  floodedLots: number[] = [],
): [number, number, number, number] {
  const g = liveGrid(c);
  const clamped = (n: number) => Math.max(1, Math.min(7, Math.round(n)));
  return [0, 1, 2, 3].map((w) => {
    const wg = wardSlice(g, w);
    const localMarkets = wg.filter((k) => k === 1 || k === 9 || k === 13).length;
    const localHomes = wg.filter((k) => k === 8).length;
    const localParks = wg.filter((k) => k === 7).length;
    const localFloods = floodedLots.filter((loc) => Math.floor(loc / 12) === w).length;
    let delta = 0;
    if (localMarkets >= 1) delta += 1;
    if (localMarkets >= 2) delta += 1;
    if (localHomes >= 1 && localParks >= 1) delta += 1;
    if (absent[w] && !c.laws[1]) delta -= 1;
    if (localFloods > 0) delta -= 1;
    if (
      w === 2 &&
      c.bay?.activeChains.includes("ferry_fresh") &&
      c.decisions[0] !== 1
    ) {
      delta += 1;
    }
    return clamped(baseStores + delta);
  }) as [number, number, number, number];
}

export function activeSupplyCorridors(
  c: City,
  storm: boolean,
  workerStrike: boolean,
): { bridge: boolean; ferry: boolean; rail: boolean; severed: boolean } {
  if (isBayUntouched(c.bay)) {
    return { bridge: false, ferry: false, rail: false, severed: false };
  }
  const sts = inspectSupplyChains(c, storm, workerStrike);
  const bridge = sts.some(
    (s) => s.spec.corridor === "bridge" && (s.state === "active" || s.state === "backup"),
  );
  const ferry = sts.some(
    (s) => s.spec.corridor === "ferry" && (s.state === "active" || s.state === "halved"),
  );
  const rail = sts.some((s) => s.spec.corridor === "rail" && s.state === "active");
  const severed = sts.some((s) => s.enabled && s.state === "severed");
  return { bridge, ferry, rail, severed };
}

export function renderBayChainsSection(
  c: City,
  storm: boolean,
  workerStrike: boolean,
): string {
  const list = inspectSupplyChains(c, storm, workerStrike);
  const activeCount = list.filter((x) => x.enabled && x.state !== "severed").length;
  return (
    `<div class="dock-subhead">跨湾产业链（${activeCount}/3 运转）</div>` +
    `<div class="dock-combo-list">` +
    list
      .map((st) => {
        const cls =
          st.state === "active" || st.state === "backup" || st.state === "halved"
            ? " active"
            : st.state === "severed"
              ? " warn"
              : st.eligible
                ? " ready"
                : "";
        return (
          `<div class="dock-combo-row${cls}">` +
          `<div><b>${st.spec.name} <em class="dock-mini-tag">${st.spec.route}</em></b>` +
          `<small>${st.spec.effectText} · ${st.statusLabel}</small>` +
          `<small class="dock-dim">${st.spec.requirement}</small></div>` +
          `<button type="button" data-cmd="toggleChain" data-arg="${st.spec.id}" class="${st.enabled ? "dark" : st.eligible ? "primary" : "dock-pill-btn"}">${st.enabled ? "断开" : st.eligible ? "并网" : "挂起"}</button>` +
          `</div>`
        );
      })
      .join("") +
    `</div>`
  );
}

// Keep unused imports referenced? No—export helper for local anchors used by 3D/tests.
export const BAY_HUB_TILES = { home, port, power, shops } as const;
