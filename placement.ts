import { detectNewCombosAtPlacement } from "./apex.ts";
import { renderBlockIcon } from "./lot-icons.ts";
import {
  home,
  near,
  port,
  power,
  read,
  shops,
  tiles,
  type State,
} from "./game.ts";
import { benefit, site, slopeCost } from "./sites.ts";
import { blocks, choices, type City } from "./society.ts";

export type HintTone = "good" | "warm" | "dual" | "cost";

export interface TilePlacementHint {
  badge: string;
  detail: string;
  tone: HintTone;
}

export interface PlacementOverlay {
  hints: Record<number, TilePlacementHint>;
  hoverLinks: Record<number, [number, number, number][]>;
}

const LINK_CARGO = 0x45e0d4;
const LINK_HOME = 0xffb347;
const LINK_POWER = 0x7be08a;

const STANDARD_LENS_OPTIONS = [
  [0, "算力站"],
  [1, "集市"],
  [7, "公园"],
  [8, "住宅"],
  [10, "研究院"],
] as const;

export function evaluateProloguePlacement(
  s: State,
  kind: number,
): PlacementOverlay {
  const hints: Record<number, TilePlacementHint> = {};
  const hoverLinks: Record<number, [number, number, number][]> = {};
  if (
    s.city ||
    s.day > 6 ||
    s.action !== -1 ||
    kind < 0 ||
    kind > 3 ||
    s.sites[kind] >= 0
  )
    return { hints, hoverLinks };

  if (kind === 0 || kind === 1) {
    for (let i = 0; i < 12; i++) {
      if ([home, port, power, shops].includes(i) || s.sites.includes(i)) continue;
      const adjPort = kind === 0 && near(i, port);
      const adjHome = near(i, home);
      if (!adjPort && !adjHome) continue;
      const links: [number, number, number][] = [];
      if (adjPort) links.push([i, port, LINK_CARGO]);
      if (adjHome) links.push([i, home, LINK_HOME]);
      hoverLinks[i] = links;
      if (adjPort && adjHome) {
        hints[i] = {
          badge: "+3箱+1店",
          detail: "邻港 +3 箱 · 邻宅 +1 店 · 造价 220",
          tone: "dual",
        };
      } else if (adjPort) {
        hints[i] = {
          badge: "+3箱",
          detail: "邻港 +3 箱装运 · 造价 100",
          tone: "good",
        };
      } else {
        hints[i] = {
          badge: "+1店",
          detail: "邻宅 +1 家早餐铺 · 造价 " + (kind === 0 ? 100 : 80),
          tone: "warm",
        };
      }
    }
  } else if (kind === 2 && read(s).cpu >= 8) {
    hints[port] = {
      badge: "+5箱",
      detail: "无人码头 · +5 箱（裁撤夜班 −2 店 · 需 8 算力）",
      tone: "good",
    };
  } else if (kind === 3) {
    hints[power] = {
      badge: "+12电",
      detail: "电站升级 · 供电 +12 · 造价 100",
      tone: "good",
    };
  }

  return { hints, hoverLinks };
}

export function attachPrologueHints(
  s: State,
  kind: number,
  isHome: boolean,
  isReplay: boolean,
): State {
  if (
    isHome ||
    isReplay ||
    s.city ||
    s.day > 6 ||
    s.action !== -1 ||
    kind < 0 ||
    kind > 3 ||
    s.sites[kind] >= 0
  )
    return s;
  const { hints, hoverLinks } = evaluateProloguePlacement(s, kind);
  if (!Object.keys(hints).length) return s;
  return { ...s, pinHints: hints, hoverLinks };
}

function stationClusterSet(grid: number[]) {
  const clusters = new Set<number>();
  for (let i = 0; i < grid.length; i++) {
    if (grid[i] !== 0) continue;
    const area = Math.floor(i / 12);
    const local = i % 12;
    const around = tiles[local].neighbors
      .map((j) => area * 12 + j)
      .filter((j) => grid[j] === 0);
    if (around.length >= 2) {
      clusters.add(i);
      for (const j of around) clusters.add(j);
    }
  }
  return clusters;
}

function compactBadge(tokens: string[]): string {
  const chosen: string[] = [];
  let len = 0;
  for (const tok of tokens) {
    if (chosen.length >= 2) break;
    if (chosen.length > 0 && len + tok.length > 7) break;
    chosen.push(tok);
    len += tok.length;
  }
  return chosen.join("");
}

export function evaluateStandardLotOption(
  c: City,
  loc: number,
  k: number,
): { hint: TilePlacementHint | null; links: [number, number, number][] } {
  const area = Math.floor(loc / 12);
  const local = loc % 12;
  const live = c.grid.map((v, i) => (c.off[i] ? -1 : v));
  const adj = tiles[local].neighbors.map((j) => area * 12 + j);
  const adjOf = (block: number) =>
    adj.filter(
      (j) =>
        live[j] === block ||
        (block === 8 && j % 12 === home) ||
        (block === 1 && j % 12 === shops),
    );
  const heat = c.day === 4 || c.day === 13;
  const extra = benefit(loc, k, heat);
  const slope = slopeCost(loc, k, c.grid[loc]);
  const prevCluster = stationClusterSet(live);

  const goodTokens: string[] = [];
  const warmTokens: string[] = [];
  const costTokens: string[] = [];
  const details: string[] = [];
  const links: [number, number, number][] = [];

  if (k === 0) {
    const portTiles = adj.filter((j) => j % 12 === port);
    const alreadyPortLinked = tiles[port].neighbors.some((j) => {
      const gIdx = area * 12 + j;
      return live[gIdx] === 0 && gIdx !== loc;
    });
    if (portTiles.length && !alreadyPortLinked) {
      goodTokens.push("+3箱");
      details.push("邻港 +3 箱（产值 +30）");
      links.push([local, port, LINK_CARGO]);
    }
    const homeTiles = adjOf(8);
    if (homeTiles.length) {
      warmTokens.push("+4薪");
      details.push("邻宅 +4 工资");
      links.push([local, homeTiles[0] % 12, LINK_HOME]);
    }
    const nextLive = live.slice();
    nextLive[loc] = 0;
    const nextCluster = stationClusterSet(nextLive);
    const clusterGain = (nextCluster.size - prevCluster.size) * 3;
    const adjStations = adj.filter((j) => live[j] === 0);
    if (clusterGain > 0) {
      goodTokens.unshift(`集群+${clusterGain}算`);
      details.push(`成簇 +${clusterGain} 算力`);
      for (const st of adjStations) links.push([local, st % 12, LINK_CARGO]);
    } else if (adjStations.length === 1) {
      details.push("再邻 1 站可成集群");
    }
    const adjFactory = adjOf(11);
    if (adjFactory.length) {
      goodTokens.push("+24产");
      details.push("邻厂产量 +24");
      links.push([local, adjFactory[0] % 12, LINK_CARGO]);
    }
    const adjUni = adjOf(4);
    if (adjUni.length) {
      goodTokens.push("创企+1");
      details.push("邻大学孵化企业");
      links.push([local, adjUni[0] % 12, LINK_CARGO]);
    }
    const adjHosp = adjOf(5);
    if (adjHosp.length) {
      goodTokens.push("可离线");
      details.push("邻医院离线接诊");
      links.push([local, adjHosp[0] % 12, LINK_CARGO]);
    }
    if (extra.power > 0) {
      goodTokens.unshift(`省${extra.power}电`);
      details.push(`河岸省 ${extra.power} 电`);
    }
  } else if (k === 1) {
    const homeTiles = adjOf(8);
    if (homeTiles.length) {
      warmTokens.push("+8消");
      details.push("邻宅消费 +8");
      links.push([local, homeTiles[0] % 12, LINK_HOME]);
    }
  } else if (k === 2) {
    goodTokens.push("+5箱");
    details.push("无人港 +5 箱（产值 +50 · 撤夜班）");
  } else if (k === 3) {
    const powerGain = 14 + (c.tech.includes(8) ? 8 : 0);
    goodTokens.push(`+${powerGain}电`);
    details.push(`独立电网 +${powerGain} 电`);
  } else if (k === 4) {
    const stTiles = adjOf(0);
    if (stTiles.length) {
      goodTokens.push("创企+1");
      details.push("邻站孵化企业");
      links.push([local, stTiles[0] % 12, LINK_CARGO]);
    }
    const parkTiles = adjOf(7);
    const homeTiles = adjOf(8);
    if (parkTiles.length && homeTiles.length) {
      warmTokens.push("创意区");
      details.push("激活创意社区");
      links.push([local, parkTiles[0] % 12, LINK_HOME]);
      links.push([local, homeTiles[0] % 12, LINK_HOME]);
    }
  } else if (k === 5) {
    const stTiles = adjOf(0);
    if (stTiles.length) {
      goodTokens.push("可离线");
      details.push("邻站离线接诊");
      links.push([local, stTiles[0] % 12, LINK_CARGO]);
    }
  } else if (k === 6) {
    if (extra.cargo > 0) {
      goodTokens.push(`+${extra.cargo}箱`);
      details.push(`桥头装运 +${extra.cargo}`);
    }
  } else if (k === 7) {
    if (extra.mood > 0) {
      warmTokens.push(`+${extra.mood}民`);
      details.push(
        extra.spending > 0
          ? `沙湾民意 +${extra.mood} · 消费 +${extra.spending}`
          : `山坡民意 +${extra.mood}`,
      );
    }
    if (area === 0 && [0, 4].includes(local) && c.grid[loc] === -1) {
      goodTokens.push("免坡");
      details.push("公园免护坡费");
    }
    if (c.mode === 0 && c.day <= 10 && (area === 1 || area === 2)) {
      const guarded = adj.filter((j) => !!site(j));
      if (guarded.length) {
        goodTokens.push("防洪");
        details.push("第 10 周护邻地块防洪");
        for (const gIdx of guarded) links.push([local, gIdx % 12, LINK_POWER]);
      }
    }
    const uniTiles = adjOf(4);
    const homeTiles = adjOf(8);
    if (uniTiles.length && homeTiles.length) {
      warmTokens.push("创意区");
      details.push("激活创意社区");
      links.push([local, uniTiles[0] % 12, LINK_HOME]);
      links.push([local, homeTiles[0] % 12, LINK_HOME]);
    }
  } else if (k === 8) {
    if (extra.mood > 0) {
      warmTokens.push(`+${extra.mood}民`);
      details.push(`沙湾民意 +${extra.mood} · 消费 +${extra.spending}`);
    }
    const marketTiles = adjOf(1);
    if (marketTiles.length) {
      warmTokens.push("+5消");
      details.push("邻集市消费 +5");
      links.push([local, marketTiles[0] % 12, LINK_HOME]);
    }
    const uniTiles = adjOf(4);
    const parkTiles = adjOf(7);
    if (uniTiles.length && parkTiles.length) {
      warmTokens.push("创意区");
      details.push("激活创意社区");
      links.push([local, uniTiles[0] % 12, LINK_HOME]);
      links.push([local, parkTiles[0] % 12, LINK_HOME]);
    }
  } else if (k === 9) {
    const homeTiles = adjOf(8);
    if (homeTiles.length) {
      warmTokens.push("+6消");
      details.push("邻宅消费 +6");
      links.push([local, homeTiles[0] % 12, LINK_HOME]);
    }
  } else if (k === 10) {
    if (extra.power > 0) {
      goodTokens.unshift(`省${extra.power}电`);
      details.push(`河岸省 ${extra.power} 电`);
    }
    const clusterAdj = adj.filter((j) => prevCluster.has(j));
    if (clusterAdj.length) {
      goodTokens.unshift("+6研");
      details.push("邻集群科研 +6");
      links.push([local, clusterAdj[0] % 12, LINK_CARGO]);
    }
  } else if (k === 11) {
    const stTiles = adjOf(0);
    if (stTiles.length) {
      goodTokens.push("+24产");
      details.push("邻站产量 +24");
      links.push([local, stTiles[0] % 12, LINK_CARGO]);
    }
    if (extra.cargo > 0) {
      goodTokens.push(`+${extra.cargo}箱`);
      details.push(`桥头装运 +${extra.cargo}`);
    }
    if (c.grid[loc] === 6 && area === 0 && [0, 4].includes(local)) {
      goodTokens.push("免坡");
      details.push("改建免护坡费");
    }
  } else if (k === 12) {
    warmTokens.push("创企+1");
    details.push("创意楼创业 +1");
    if (c.grid[loc] === 6 && area === 0 && [0, 4].includes(local)) {
      goodTokens.push("免坡");
      details.push("改建免护坡费");
    }
  } else if (k === 13) {
    warmTokens.push("+8消");
    details.push("供销社消费 +8");
    if (extra.cargo > 0) {
      goodTokens.push(`+${extra.cargo}箱`);
      details.push(`桥头装运 +${extra.cargo}`);
    }
  }

  if (slope > 0) {
    costTokens.push(`坡-${slope}`);
    details.push(`护坡费 ${slope}`);
  }

  const newCombos = detectNewCombosAtPlacement(c, loc, k);
  if (newCombos.length > 0) {
    for (const hit of newCombos) {
      goodTokens.unshift("成阵");
      details.push(`✦ 可成阵【${hit.spec.name}】+${hit.spec.instantCash}资`);
      for (const lnk of hit.links) links.push(lnk);
    }
  }

  const ordered = [...goodTokens, ...warmTokens, ...costTokens];
  if (!ordered.length) return { hint: null, links };

  const hasGood = goodTokens.length > 0;
  const hasWarm = warmTokens.length > 0;
  const tone: HintTone =
    hasGood && hasWarm ? "dual" : hasWarm ? "warm" : hasGood ? "good" : "cost";

  return {
    hint: {
      badge: compactBadge(ordered),
      detail: details.join(" · "),
      tone,
    },
    links,
  };
}

export function evaluateStandardPlacement(
  c: City,
  area: number,
  lens: number,
): PlacementOverlay {
  const hints: Record<number, TilePlacementHint> = {};
  const hoverLinks: Record<number, [number, number, number][]> = {};
  if (lens < 0 || c.used !== -1) return { hints, hoverLinks };
  for (let local = 0; local < 12; local++) {
    const loc = area * 12 + local;
    if (!choices(c, loc).includes(lens)) continue;
    const { hint, links } = evaluateStandardLotOption(c, loc, lens);
    if (hint) hints[local] = hint;
    if (links.length) hoverLinks[local] = links;
  }
  return { hints, hoverLinks };
}

export function renderBuildLensBar(buildLens: number): string {
  const chips = STANDARD_LENS_OPTIONS.map(([id, label]) => {
    const active = buildLens === id;
    return `<button type="button" data-cmd="${active ? "lensOff" : "lens" + id}" class="lens-chip${active ? " lens-on" : ""}" aria-pressed="${active}">${renderBlockIcon(id, "b-ico b-ico-lens")}${label}</button>`;
  }).join("");
  const clearBtn =
    buildLens >= 0
      ? `<button type="button" data-cmd="lensOff" class="lens-chip lens-clear" aria-label="清除试放">清除</button>`
      : "";
  return `<div class="build-lens-bar" role="group" aria-label="选址试放"><span class="lens-label">试放</span>${chips}${clearBtn}</div>`;
}

export { blocks };
