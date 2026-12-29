import { actFourIssue } from "./act-four.ts";
import { detectLiveCombos } from "./apex.ts";
import { inspectSupplyChains } from "./bay-life.ts";
import { getClashSpec } from "./civic-clash.ts";
import { petitions, voices } from "./council.ts";
import { households, projectFamilies, temporary } from "./families.ts";
import { isFoundryUntouched } from "./foundry.ts";
import { home, port, power, shops, tiles } from "./game.ts";
import { upcoming } from "./hazards.ts";
import { evaluateStandardLotOption } from "./placement.ts";
import { site } from "./sites.ts";
import {
  areas,
  blocks,
  buildPrice,
  choices,
  construct,
  descriptions,
  economy,
  issue,
  plan,
  type City,
} from "./society.ts";

export type BubbleKind = "ai" | "street";
export type BubbleTone = "ai" | "auto" | "warn" | "street" | "urgent";

export type BubbleAction =
  | { type: "preview"; area: number; tile: number; block: number }
  | {
      type: "modal";
      page:
        | "dispatch"
        | "laws"
        | "council"
        | "issue"
        | "dossier"
        | "facilities"
        | "weather"
        | "foundry"
        | "trade";
    }
  | { type: "resident"; area: number; tile: number }
  | { type: "family"; member: number }
  | { type: "witness"; member: number; relocate?: boolean };

export interface HarborBubble {
  id: string;
  kind: BubbleKind;
  tone: BubbleTone;
  area: number;
  tile: number;
  speaker: string;
  body: string;
  text: string;
  badge: string;
  sub?: string;
  action: BubbleAction;
  hoverLinks?: [number, number, number][];
}

function areaOrder(currentArea: number): number[] {
  return [currentArea, 0, 1, 2, 3].filter((v, i, arr) => arr.indexOf(v) === i);
}

function findEmptyPowerLot(c: City, currentArea: number): number {
  for (const a of areaOrder(currentArea)) {
    const loc = a * 12 + power;
    if (choices(c, loc).includes(3) && buildPrice(c, loc, 3) <= c.cash) {
      return loc;
    }
  }
  return -1;
}

function aiSpeaker(ai: number): string {
  return ai === 0 ? "林岚" : `AI L${ai}`;
}

export function computeAiBubble(
  c: City,
  currentArea: number,
): HarborBubble | null {
  const r = economy(c);
  const speaker = aiSpeaker(c.ai);
  const base = currentArea * 12;
  const localHub = c.grid
    .slice(base, base + 12)
    .findIndex((k, i) => k === 0 && !c.off[base + i]);

  // 1. Supply deficit blockers
  if (r.watts < 0) {
    if (c.used === -1) {
      const pLoc = findEmptyPowerLot(c, currentArea);
      if (pLoc >= 0) {
        const pArea = Math.floor(pLoc / 12);
        return {
          id: "ai-watts-build",
          kind: "ai",
          tone: "urgent",
          area: pArea,
          tile: power,
          speaker,
          body: `余电 ${r.watts} · 需补独立电网`,
          text: `余电${r.watts}·建独电`,
          badge: `⚡余电${r.watts}·建独电`,
          sub: "供电缺口阻止周结 · 点此一键预览",
          action: { type: "preview", area: pArea, tile: power, block: 3 },
        };
      }
    }
    return {
      id: "ai-watts-off",
      kind: "ai",
      tone: "urgent",
      area: currentArea,
      tile: power,
      speaker,
      body: `余电 ${r.watts} · 需暂停高耗设施`,
      text: `余电${r.watts}·停设施`,
      badge: `⚡余电${r.watts}·停设施`,
      sub: "供电缺口阻止周结 · 点此管理设施",
      action: { type: "modal", page: "facilities" },
    };
  }
  if (r.remaining < 0) {
    return {
      id: "ai-cpu-deficit",
      kind: "ai",
      tone: "urgent",
      area: currentArea,
      tile: localHub >= 0 ? localHub : port,
      speaker,
      body: `算力 ${r.remaining} · 需下调配额`,
      text: `算力${r.remaining}·调配额`,
      badge: `⚡算力${r.remaining}·调配额`,
      sub: "算力超配阻止周结 · 点此调整调度",
      action: { type: "modal", page: "dispatch" },
    };
  }

  // 2. Starved unmanned port
  if (r.capacity >= 8) {
    for (const a of areaOrder(currentArea)) {
      const pLoc = a * 12 + port;
      if (c.grid[pLoc] === 2 && !c.off[pLoc] && !r.active[pLoc]) {
        return {
          id: "ai-port-starved",
          kind: "ai",
          tone: "warn",
          area: a,
          tile: port,
          speaker,
          body: "无人港待机 · 需配 8 工业算力",
          text: "无人港缺8算",
          badge: "🤖无人港缺8算",
          sub: "点此前往算力调度启用",
          action: { type: "modal", page: "dispatch" },
        };
      }
    }
  }

  // 2b. Pre-heatwave / harsh-mutator grid coaching (1 week ahead)
  if (c.mode === 0 && c.used === -1) {
    const hasGridAging = Boolean(c.tide?.mutators?.includes("grid_aging"));
    const hasAusterity = Boolean(c.tide?.origin === "austerity");
    const liveGrids = c.grid.filter((k, i) => k === 3 && !c.off[i]).length;
    const heatDropNext =
      c.day === 3 || c.day === 12 ? 12 + (hasGridAging ? 4 : 0) : 0;
    if (
      (heatDropNext > 0 && r.watts < heatDropNext) ||
      ((hasGridAging || hasAusterity) && liveGrids === 0 && r.watts <= 10)
    ) {
      const pLoc = findEmptyPowerLot(c, currentArea);
      if (pLoc >= 0) {
        const pArea = Math.floor(pLoc / 12);
        if (hasGridAging || hasAusterity) {
          return {
            id: "ai-heat-grid",
            kind: "ai",
            tone: "warn",
            area: pArea,
            tile: power,
            speaker,
            body: "电网承压 · 提前补独立电网",
            text: "电网老化·补独电",
            badge: "⚡电网老化·补独电",
            sub: "紧缩/老化叠加高峰将扣 12–16 电 · 点此预览",
            action: { type: "preview", area: pArea, tile: power, block: 3 },
          };
        }
        return {
          id: "ai-heat-grid",
          kind: "ai",
          tone: "warn",
          area: pArea,
          tile: power,
          speaker,
          body: "下周热浪 −12 电 · 提前建独电",
          text: "热浪前补独电",
          badge: "🌡热浪前补独电",
          sub: "下周用电高峰扣 12 电 · 点此一键预览",
          action: { type: "preview", area: pArea, tile: power, block: 3 },
        };
      }
    }
  }

  // 2c. Silicon embargo coaching: steer toward Academy Bay riverbank (+4 CPU, -2W)
  if (
    c.mode === 0 &&
    c.used === -1 &&
    c.tide?.mutators?.includes("silicon_embargo")
  ) {
    const riverCompute = [12, 16].filter(
      (loc) => c.grid[loc] === 0 && !c.off[loc],
    ).length;
    if (riverCompute === 0) {
      const rLoc = [16, 12].find(
        (loc) => choices(c, loc).includes(0) && buildPrice(c, loc, 0) <= c.cash,
      );
      if (rLoc !== undefined) {
        return {
          id: "ai-silicon-river",
          kind: "ai",
          tone: "ai",
          area: 1,
          tile: rLoc % 12,
          speaker,
          body: "芯片紧缺 · 学园湾河岸站 +4 算力且省 2 电",
          text: "芯片紧缺·河岸站",
          badge: "🔬芯片紧缺·河岸站",
          sub: "对冲算力站涨价 +20 · 点此一键预览",
          action: { type: "preview", area: 1, tile: rLoc % 12, block: 0 },
        };
      }
    }
  }

  // 3. Imminent disaster mitigation (within 2 days, standard mode, not yet built)
  const alert = upcoming(c);
  if (c.mode === 0 && alert && alert.day - c.day <= 2 && c.used === -1) {
    if (alert.kind === "storm") {
      const targetGrids = alert.day === 6 ? 2 : 3;
      const liveGrids = c.grid.filter((k, i) => k === 3 && !c.off[i]).length;
      if (liveGrids < targetGrids) {
        const pLoc = findEmptyPowerLot(c, currentArea);
        if (pLoc >= 0) {
          const pArea = Math.floor(pLoc / 12);
          return {
            id: "ai-storm-grid",
            kind: "ai",
            tone: "warn",
            area: pArea,
            tile: power,
            speaker,
            body: "台风前补独立电网",
            text: "台风前补独电",
            badge: "⛈台风前补独电",
            sub: "每座抵消 4 电与 1 箱港运损失",
            action: { type: "preview", area: pArea, tile: power, block: 3 },
          };
        }
      }
    }
    if (alert.kind === "flood") {
      const floodAreas = areaOrder(currentArea).filter(
        (a) => a === 1 || a === 2,
      );
      for (const a of floodAreas) {
        const zoneLots = a === 1 ? [0, 4] : [7, 11];
        for (const local of zoneLots) {
          const zLoc = a * 12 + local;
          const k = c.grid[zLoc];
          if (k < 0 || c.off[zLoc] || k === 7) continue;
          const safe = tiles[local].neighbors.some(
            (n) => c.grid[a * 12 + n] === 7 && !c.off[a * 12 + n],
          );
          if (safe) continue;
          for (const nLocal of tiles[local].neighbors) {
            const nLoc = a * 12 + nLocal;
            if (
              choices(c, nLoc).includes(7) &&
              buildPrice(c, nLoc, 7) <= c.cash &&
              !site(nLoc)
            ) {
              const ev = evaluateStandardLotOption(c, nLoc, 7);
              return {
                id: "ai-flood-park",
                kind: "ai",
                tone: "warn",
                area: a,
                tile: nLocal,
                speaker,
                body: "洪峰将至 · 建公园护邻",
                text: "建公园防洪",
                badge: "🌊建公园防洪",
                sub: "护住相邻低洼设施免扣 8 消费",
                action: { type: "preview", area: a, tile: nLocal, block: 7 },
                hoverLinks: ev.links,
              };
            }
          }
          // Fallback: allow flood-zone lot itself if parkable
          if (choices(c, zLoc).includes(7)) continue;
          for (const nLocal of tiles[local].neighbors) {
            const nLoc = a * 12 + nLocal;
            if (
              choices(c, nLoc).includes(7) &&
              buildPrice(c, nLoc, 7) <= c.cash
            ) {
              const ev = evaluateStandardLotOption(c, nLoc, 7);
              return {
                id: "ai-flood-park",
                kind: "ai",
                tone: "warn",
                area: a,
                tile: nLocal,
                speaker,
                body: "洪峰将至 · 建公园护邻",
                text: "建公园防洪",
                badge: "🌊建公园防洪",
                sub: "护住相邻低洼设施免扣 8 消费",
                action: { type: "preview", area: a, tile: nLocal, block: 7 },
                hoverLinks: ev.links,
              };
            }
          }
        }
      }
    }
    if (alert.kind === "hot" && r.remaining < 8) {
      for (const loc of [12, 16]) {
        if (choices(c, loc).includes(0) && buildPrice(c, loc, 0) <= c.cash) {
          const ev = evaluateStandardLotOption(c, loc, 0);
          return {
            id: "ai-hot-river",
            kind: "ai",
            tone: "ai",
            area: 1,
            tile: loc % 12,
            speaker,
            body: "过热前建河岸水冷站",
            text: "建河岸水冷站",
            badge: "🌡建河岸水冷站",
            sub: "第 16 周河岸水冷站免扣 4 算力",
            action: { type: "preview", area: 1, tile: loc % 12, block: 0 },
            hoverLinks: ev.links,
          };
        }
      }
    }
  }

  // 3.5. L5 imminent auto-build of unmanned port (must never be shadowed by optional cluster expansion)
  if (c.used === -1 && c.ai === 5) {
    const proposal = plan(c);
    if (proposal) {
      const loc = proposal.used;
      const pArea = Math.floor(loc / 12);
      const pTile = loc % 12;
      const k = proposal.grid[loc];
      if (k === 2 && !c.lost[pArea]) {
        return {
          id: "ai-plan-port-l5",
          kind: "ai",
          tone: "warn",
          area: pArea,
          tile: pTile,
          speaker,
          body: "周结自建无人港（⚠撤夜班）",
          text: "L5自建无人港",
          badge: "L5自建无人港⚠",
          sub: "不改建将在周结自动落实并撤掉夜班",
          action: { type: "preview", area: pArea, tile: pTile, block: k },
        };
      }
    }
  }

  // 4. One-station-away 3-compute cluster
  if (c.used === -1) {
    for (const a of areaOrder(currentArea)) {
      for (let local = 0; local < 12; local++) {
        const loc = a * 12 + local;
        if (!choices(c, loc).includes(0) || buildPrice(c, loc, 0) > c.cash)
          continue;
        const ev = evaluateStandardLotOption(c, loc, 0);
        if (!ev.hint?.badge.includes("集群+")) continue;
        const next = construct(c, loc, 0);
        if (!next || economy(next).watts < 0) continue;
        const match = ev.hint.badge.match(/集群\+\d+算/)?.[0] ?? "集群";
        return {
          id: "ai-cluster-gap",
          kind: "ai",
          tone: c.ai === 5 ? "warn" : "ai",
          area: a,
          tile: local,
          speaker,
          body: `补此站成三连集群 ${match}`,
          text: `补站${match}`,
          badge: `✦${match}`,
          sub: ev.hint.detail + " · 点此预览",
          action: { type: "preview", area: a, tile: local, block: 0 },
          hoverLinks: ev.links,
        };
      }
    }
  }

  // 5. Daily plan(c) build proposal
  if (c.used === -1) {
    const proposal = plan(c);
    if (proposal) {
      const loc = proposal.used;
      const pArea = Math.floor(loc / 12);
      const pTile = loc % 12;
      const k = proposal.grid[loc];
      const ev = evaluateStandardLotOption(c, loc, k);
      const eff = ev.hint?.badge ? " " + ev.hint.badge : "";
      if (k === 2 && !c.lost[pArea]) {
        if (c.ai === 5) {
          return {
            id: "ai-plan-port-l5",
            kind: "ai",
            tone: "warn",
            area: pArea,
            tile: pTile,
            speaker,
            body: "周结自建无人港（⚠撤夜班）",
            text: "L5自建无人港",
            badge: "L5自建无人港⚠",
            sub: "不改建将在周结自动落实并撤掉夜班",
            action: { type: "preview", area: pArea, tile: pTile, block: k },
            hoverLinks: ev.links,
          };
        }
        return {
          id: "ai-plan-port",
          kind: "ai",
          tone: c.ai >= 3 ? "auto" : "warn",
          area: pArea,
          tile: pTile,
          speaker,
          body:
            c.ai >= 3
              ? "拟建无人港 +5箱（⚠撤夜班）"
              : "可建无人港 +5箱（撤夜班）",
          text: c.ai >= 3 ? `${speaker}:无人港` : "议建无人港",
          badge: c.ai >= 3 ? `${speaker}:无人港⚠` : "议建无人港⚠",
          sub: "首次周结运行将永久撤掉本区夜班 · 点此预览",
          action: { type: "preview", area: pArea, tile: pTile, block: k },
          hoverLinks: ev.links,
        };
      }
      if (c.ai === 5) {
        return {
          id: "ai-plan-l5",
          kind: "ai",
          tone: "warn",
          area: pArea,
          tile: pTile,
          speaker,
          body: `周结自建${blocks[k]}${eff}`,
          text: `L5自建${blocks[k]}`,
          badge: `L5自建${blocks[k]}`,
          sub:
            (ev.hint?.detail ? ev.hint.detail + " · " : "") +
            "周结前可改选或降级委托",
          action: { type: "preview", area: pArea, tile: pTile, block: k },
          hoverLinks: ev.links,
        };
      }
      const shortPrefix = c.ai > 0 ? `L${c.ai}` : "林岚";
      return {
        id: "ai-plan",
        kind: "ai",
        tone: c.ai >= 3 ? "auto" : "ai",
        area: pArea,
        tile: pTile,
        speaker,
        body: `荐建${blocks[k]}${eff}`,
        text: `${shortPrefix}:建${blocks[k]}`,
        badge: `${shortPrefix}:建${blocks[k]}`,
        sub: ev.hint?.detail
          ? `${ev.hint.detail} · 点此预览`
          : "点此一键查看施工预览",
        action: { type: "preview", area: pArea, tile: pTile, block: k },
        hoverLinks: ev.links,
      };
    }
  }

  // 6. Post-build governance nudges
  if (c.used >= 0) {
    if (
      c.ai === 1 &&
      r.remaining >= 4 &&
      economy({ ...c, ai: 4 }).allocation.some(
        (n, i) => Math.floor(n / 4) * 4 !== c.levels[i],
      )
    ) {
      return {
        id: "ai-l1-quota",
        kind: "ai",
        tone: "ai",
        area: currentArea,
        tile: localHub >= 0 ? localHub : power,
        speaker,
        body: "空闲算力可套用配额建议",
        text: "L1:套用配额",
        badge: "L1:套用配额",
        sub: "点此前往算力调度一键套用",
        action: { type: "modal", page: "dispatch" },
      };
    }
    if (c.mode === 0 && c.ai >= 3 && !c.laws[7]) {
      return {
        id: "ai-no-audit",
        kind: "ai",
        tone: "auto",
        area: currentArea,
        tile: power,
        speaker,
        body: "自动调度中 · 未开独立审计",
        text: `L${c.ai}缺审计`,
        badge: `L${c.ai}缺独立审计`,
        sub: "托管意愿逐周上升 · 点此查法典",
        action: { type: "modal", page: "laws" },
      };
    }
    if (
      c.tech.includes(6) &&
      r.allocation[4] < 4 &&
      r.remaining >= 4 &&
      !r.managed.includes(4)
    ) {
      return {
        id: "ai-tech6-traffic",
        kind: "ai",
        tone: "warn",
        area: currentArea,
        tile: port,
        speaker,
        body: "智能排泊待激活 · 需配 4 交通算力",
        text: "排泊缺4交通算",
        badge: "🚢排泊需4算力",
        sub: "点此前往「调度」开启每周 +3 箱",
        action: { type: "modal", page: "dispatch" },
      };
    }
    if (c.ai === 0 && r.remaining >= 4 && c.day <= 6) {
      return {
        id: "ai-idle-compute",
        kind: "ai",
        tone: "ai",
        area: currentArea,
        tile: localHub >= 0 ? localHub : port,
        speaker,
        body: `尚有 ${r.remaining} 空闲算力可分配`,
        text: `${r.remaining}算力待分配`,
        badge: `▣${r.remaining}算力可配`,
        sub: "点此在「调度」投向交通、科研或医疗",
        action: { type: "modal", page: "dispatch" },
      };
    }
    if (
      c.mode === 0 &&
      isFoundryUntouched(c.foundry) &&
      r.watts >= 4 &&
      c.grid.some((k, idx) => (k === 6 || k === 10) && !c.off[idx])
    ) {
      return {
        id: "ai-foundry-discover",
        kind: "ai",
        tone: "ai",
        area: currentArea,
        tile: port,
        speaker,
        body: "余电充裕 · 可开启工坊试船或配额",
        text: "可开厂与试船",
        badge: "⚓开厂与试船",
        sub: "点此打开《谁能开厂》调配余电试造船壳",
        action: { type: "modal", page: "foundry" },
      };
    }
    if (
      c.mode === 0 &&
      c.day >= 2 &&
      c.day <= 5 &&
      c.contracts.every((x) => x === 0) &&
      (!c.treaties || c.treaties.records.every((rec) => rec.lastActionDay === 0))
    ) {
      return {
        id: "ai-trade-discover",
        kind: "ai",
        tone: "ai",
        area: currentArea,
        tile: power,
        speaker,
        body: "可查阅海湾三城医疗与算力协定",
        text: "查三城协定",
        badge: "🌐海湾三城协定",
        sub: "点此打开「外交」评估签约收益与断供风险",
        action: { type: "modal", page: "trade" },
      };
    }
    const readyCombos = detectLiveCombos(c).filter((x) => x.ready);
    if (readyCombos.length > 0) {
      const top = readyCombos[0];
      const cArea = top.wards[0] ?? currentArea;
      const cTile = top.anchorTile >= 0 ? top.anchorTile % 12 : port;
      return {
        id: "ai-combo-ready",
        kind: "ai",
        tone: "ai",
        area: cArea,
        tile: cTile,
        speaker,
        body: `阵型【${top.spec.name}】已成 · 授牌领 +${top.spec.instantCash} 资`,
        text: `成阵:${top.spec.name}`,
        badge: `✦成阵·授牌`,
        sub: `${top.spec.effectText} · 点此打开战术舱授牌`,
        action: { type: "modal", page: "dispatch" },
        hoverLinks: top.linksByWard[cArea],
      };
    }
    if (c.cradleOps?.activeDrift) {
      return {
        id: "ai-cradle-drift",
        kind: "ai",
        tone: "urgent",
        area: currentArea,
        tile: power,
        speaker: "审计告警",
        body: "检测到《摇篮》目标漂移，开独立审计可驳回",
        text: "AI目标漂移",
        badge: "⚠AI目标漂移",
        sub: "点此打开战术舱/调度核查",
        action: { type: "modal", page: "dispatch" },
      };
    }
    const readyChain = inspectSupplyChains(
      c,
      r.hazard.storm,
      voices(c)[0]?.strike ?? false,
    ).find((x) => x.eligible && !x.enabled);
    if (readyChain) {
      return {
        id: "ai-chain-ready",
        kind: "ai",
        tone: "ai",
        area: currentArea,
        tile: port,
        speaker,
        body: `可并网跨湾链【${readyChain.spec.name}】`,
        text: `跨湾:${readyChain.spec.route}`,
        badge: `🔗可并网跨湾链`,
        sub: `${readyChain.spec.effectText} · 在战术舱第 3 页签启用`,
        action: { type: "modal", page: "dispatch" },
      };
    }
  }

  return null;
}

export function computeStreetBubble(
  c: City,
  currentArea: number,
): HarborBubble | null {
  if (c.mode !== 0) return null;
  const r = economy(c);
  const vList = voices(c);
  const fams = projectFamilies(c, r);
  const homeTileOf = (who: number) => (fams[who]?.address === temporary ? 0 : [0, 2, 3][who]);
  const landmarkOf = (who: number) => [port, shops, power][who];

  // 1. Active strike
  for (let i = 0; i < 3; i++) {
    if (!vList[i]?.strike) continue;
    const name = petitions[i].name;
    const actWord = ["罢工", "罢市", "停研"][i];
    return {
      id: `street-strike-${i}`,
      kind: "street",
      tone: "urgent",
      area: homeTileOf(i),
      tile: landmarkOf(i),
      speaker: name,
      body: petitions[i].strike,
      text: `${name}${actWord}`,
      badge: `✊${name}${actWord}`,
      sub: "点此切镜去街头看现场",
      action: { type: "witness", member: i },
    };
  }

  // 2. Pending petition countdown (earliest due first)
  let dueIdx = -1;
  let minLeft = Infinity;
  for (let i = 0; i < 3; i++) {
    const due = vList[i]?.due ?? 0;
    if (due > 0 && due - c.day < minLeft) {
      minLeft = due - c.day;
      dueIdx = i;
    }
  }
  if (dueIdx >= 0) {
    const name = petitions[dueIdx].name;
    const left = Math.max(1, vList[dueIdx].due - c.day);
    return {
      id: `street-petition-${dueIdx}`,
      kind: "street",
      tone: "urgent",
      area: homeTileOf(dueIdx),
      tile: landmarkOf(dueIdx),
      speaker: name,
      body: `请愿《${petitions[dueIdx].title}》剩 ${left} 周`,
      text: `${name}请愿剩 ${left} 周`,
      badge: `📜${name}请愿剩 ${left} 周`,
      sub: "逾期或驳回将触发集体行动 · 点此听证",
      action: { type: "modal", page: "council" },
    };
  }

  // 3. Today's unresolved crisis proposal
  const ask = issue(c);
  const pendingIssue =
    ask &&
    (ask.e >= 100
      ? (() => {
          const q4 = actFourIssue(c);
          return q4 ? q4.chosen < 0 || (q4.chosen === 2 && !ask.available) : false;
        })()
      : c.decisions[ask.e] < 0 || (c.decisions[ask.e] === 2 && !ask.available));
  if (pendingIssue && ask) {
    return {
      id: `street-issue-${ask.e}`,
      kind: "street",
      tone: "warn",
      area: currentArea,
      tile: power,
      speaker: "林岚",
      body: `本周提案待裁决 · ${ask.lines[0]}`,
      text: "本周提案待决",
      badge: "🔍本周提案待决",
      sub: "周结前需作出裁决 · 点此审阅",
      action: { type: "modal", page: "issue" },
    };
  }

  // 4. Substation forensic seal follow-up
  if (
    (c.day === 9 && c.dossier?.day8RosterChecked && !c.dossier?.day9Visited) ||
    (c.day === 15 && c.dossier?.day14MeterChecked && !c.dossier?.day15Visited)
  ) {
    return {
      id: "street-dossier",
      kind: "street",
      tone: "street",
      area: 0,
      tile: power,
      speaker: "林岚",
      body: "配电室新封条与记录可核查",
      text: "配电室新记录",
      badge: "🔍配电室新记录",
      sub: "点此打开《谁能停机》调查卷宗",
      action: { type: "modal", page: "dossier" },
    };
  }

  // 5. Old Zhou night shift lost & unemployed
  if (r.absent[0] && fams[0]?.job === "待业") {
    return {
      id: "street-zhou-idle",
      kind: "street",
      tone: "warn",
      area: 0,
      tile: port,
      speaker: "老周",
      body: "夜班撤了 · 正在招工栏等新岗",
      text: "老周待业等岗",
      badge: "💬老周待业等岗",
      sub: "可开办职业培训或孵化创企 · 点此跟拍",
      action: { type: "witness", member: 0 },
    };
  }

  // 6. Household moved to ferry shared tenement
  const movedIdx = fams.findIndex((f) => f.address === temporary);
  if (movedIdx >= 0) {
    const name = households[movedIdx].name;
    return {
      id: `street-moved-${movedIdx}`,
      kind: "street",
      tone: "warn",
      area: 0,
      tile: 8,
      speaker: name,
      body: "储蓄见底 · 已搬至渡口合租房",
      text: `${name}搬合租房`,
      badge: `🏠${name}搬合租房`,
      sub: "点此查看家庭收支账本",
      action: { type: "family", member: movedIdx },
    };
  }

  // 7. Breakfast street shrinking
  if (r.stores < 4) {
    return {
      id: "street-shops-low",
      kind: "street",
      tone: "warn",
      area: currentArea,
      tile: shops,
      speaker: "阿棠",
      body: `客流冷清，只剩 ${r.stores} 家店亮灯`,
      text: `剩${r.stores}家早餐店`,
      badge: `💬阿棠:剩${r.stores}家店`,
      sub: "期末需保住至少 3 家 · 点此走访",
      action: { type: "resident", area: currentArea, tile: shops },
    };
  }

  // 7b. Dual-citizen clash awaiting adjudication in the civic assembly
  if (c.civic?.activeClash) {
    const cl = getClashSpec(c.civic.activeClash);
    if (cl) {
      return {
        id: `street-clash-${cl.id}`,
        kind: "street",
        tone: "warn",
        area: currentArea,
        tile: home,
        speaker: "议事会",
        body: `双人对质待裁决：${cl.title}`,
        text: "双人对质待决",
        badge: "⚖双人对质",
        sub: "点此打开市民听证会",
        action: { type: "modal", page: "council" },
      };
    }
  }

  // 8. Warm morning ambient pulse
  if (r.absent[0] && fams[0]?.trained) {
    return {
      id: "street-zhou-trained",
      kind: "street",
      tone: "street",
      area: 0,
      tile: port,
      speaker: "老周",
      body: "转岗维修栈桥 · 赶在放学前接小满",
      text: "老周白班修栈桥",
      badge: "🔧老周白班修栈桥",
      sub: "点此走访老周",
      action: { type: "resident", area: 0, tile: port },
    };
  }
  if (r.stores >= 5) {
    return {
      id: "street-shops-boom",
      kind: "street",
      tone: "street",
      area: currentArea,
      tile: shops,
      speaker: "阿棠",
      body: `木栈道新摊开张，整街 ${r.stores} 家飘香`,
      text: `早餐街${r.stores}家开张`,
      badge: `🥟早餐街${r.stores}家开张`,
      sub: "点此走访阿棠",
      action: { type: "resident", area: currentArea, tile: shops },
    };
  }
  if (currentArea === 0 && !r.absent[0]) {
    return {
      id: "street-zhou-morning",
      kind: "street",
      tone: "street",
      area: 0,
      tile: port,
      speaker: "老周",
      body: "刚下夜班，给小满捎了热兔子包",
      text: "老周下夜班买包",
      badge: "🥟老周下夜班买包",
      sub: "点此走访老周",
      action: { type: "resident", area: 0, tile: port },
    };
  }
  return {
    id: "street-tang-morning",
    kind: "street",
    tone: "street",
    area: currentArea,
    tile: shops,
    speaker: "阿棠",
    body: `清晨第一笼兔子包刚出屉（${r.stores} 家营业）`,
    text: `早餐街${r.stores}家营业`,
    badge: `🥟早餐街${r.stores}家营业`,
    sub: "点此走访阿棠",
    action: { type: "resident", area: currentArea, tile: shops },
  };
}

export function computeHarborBubbles(
  c: City,
  currentArea: number,
): HarborBubble[] {
  const out: HarborBubble[] = [];
  const ai = computeAiBubble(c, currentArea);
  if (ai) out.push(ai);
  const st = computeStreetBubble(c, currentArea);
  if (st) out.push(st);
  return out;
}

export function renderAiProposalGuideNote(
  c: City,
  proposal: City | null,
): string {
  const speaker =
    c.ai === 0
      ? "林岚 · 市长参谋"
      : c.ai <= 2
        ? `AI 辅助 · L${c.ai}`
        : c.ai <= 4
          ? `AI 托管 · L${c.ai}`
          : "AI 全权 · L5";
  if (!proposal) {
    return `<blockquote><strong>${speaker}</strong>先查看电力和财政，下周还可以继续建设。</blockquote>`;
  }
  const loc = proposal.used;
  const pArea = Math.floor(loc / 12);
  const k = proposal.grid[loc];
  const locName = `${areas[pArea]} ${(loc % 12) + 1} 号地`;
  const ev = evaluateStandardLotOption(c, loc, k);
  const notes: string[] = [];
  if (c.mode === 0) {
    if (k === 2 && !c.lost[pArea]) {
      notes.push("⚠ 首次运行将永久撤掉本区夜班");
    }
    if (c.ai === 5) {
      notes.push("周结前若未施工，L5 将自动落实本方案");
    } else if (c.ai >= 3) {
      notes.push(`当前托管 L${c.ai}，每周托管意愿 +${c.ai * 5}%`);
    }
  }
  const extra = [ev.hint?.detail, ...notes].filter(Boolean).join("；");
  return `<blockquote><strong>${speaker}</strong>${locName} · ${blocks[k]}。${descriptions[k]}${extra ? `<br><small>${extra}</small>` : ""}</blockquote>`;
}
