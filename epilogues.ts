import {
  acts,
  areas,
  cities,
  economy,
  finalOptions,
  morning,
  tally,
  technologies,
  type City,
} from "./society.ts";
import { households } from "./families.ts";

export type EpilogueId = "costly_freedom" | "digital_vassal";

export interface EpilogueTrace {
  decision: string;
  result: string;
}

export interface StreetEpilogue {
  id: EpilogueId;
  title: string;
  household: number;
  area: number;
  lot: number;
  locationLabel: string;
  objectName: string;
  finalAction: string;
  paragraphs: [string, string, string];
  traces: [EpilogueTrace, EpilogueTrace, EpilogueTrace];
}

export interface ResolutionVisitCard {
  resolution: number;
  title: string;
  question: string;
  lens: string;
  settledLedger: string;
  morningProjection: string;
}

export interface EpilogueEvaluation {
  isLegacySave: boolean;
  list: StreetEpilogue[];
  primary: StreetEpilogue | null;
  activeIndex: number;
  active: StreetEpilogue | null;
  resolutionVisit: ResolutionVisitCard | null;
}

export interface EpilogueVisualState {
  resolution: number;
  costlyFreedom: boolean;
  digitalVassal: boolean;
  vassalLot: number;
  extensionSeal: boolean;
  partitionMap: boolean;
}

const line = (name: string, text: string) =>
  `<blockquote><strong>${name}</strong>${text}</blockquote>`;

function liveIslands(c: City): number[] {
  const out: number[] = [];
  for (let i = 0; i < c.grid.length; i++) {
    if (c.grid[i] === 3 && !c.off[i]) out.push(i);
  }
  return out;
}

function areaHasLiveIsland(c: City, area: number): boolean {
  const base = area * 12;
  for (let i = 0; i < 12; i++) {
    if (c.grid[base + i] === 3 && !c.off[base + i]) return true;
  }
  return false;
}

function districtNames(indices: number[]): string {
  const seen = new Set<string>();
  for (const idx of indices) seen.add(areas[Math.floor(idx / 12)] ?? "旧港");
  return [...seen].join("、");
}

function findVassalTarget(c: City): {
  area: number;
  lot: number;
  facilityName: string;
  hasLocalIsland: boolean;
} {
  // Prefer a school (block 4 = 大学) without an independent grid in its district per GDD 13.3,
  // then hospital (block 5 = 医院) without an island, then any school/hospital, then power (lot 3).
  const candidates: { area: number; lot: number; facilityName: string; hasLocalIsland: boolean; rank: number }[] = [];
  for (let area = 0; area < 4; area++) {
    const base = area * 12;
    const island = areaHasLiveIsland(c, area);
    for (let lot = 0; lot < 12; lot++) {
      const k = c.grid[base + lot];
      if (k === 4) {
        candidates.push({
          area,
          lot,
          facilityName: "大学",
          hasLocalIsland: island,
          rank: island ? 2 : 0,
        });
      } else if (k === 5) {
        candidates.push({
          area,
          lot,
          facilityName: "医院",
          hasLocalIsland: island,
          rank: island ? 3 : 1,
        });
      }
    }
  }
  candidates.sort((a, b) => a.rank - b.rank || a.area - b.area || a.lot - b.lot);
  if (candidates.length > 0) return candidates[0];
  const fallbackArea = [0, 1, 2, 3].find((a) => !areaHasLiveIsland(c, a)) ?? 0;
  return {
    area: fallbackArea,
    lot: 3,
    facilityName: "配电站",
    hasLocalIsland: areaHasLiveIsland(c, fallbackArea),
  };
}

function computeDailyAutonomyUpkeep(c: City, islandCount: number): {
  total: number;
  items: string[];
} {
  let total = 0;
  const items: string[] = [];
  if (c.laws[8]) {
    total += 5;
    items.push("迁移与退出 5");
  }
  if (c.laws[7]) {
    total += 6;
    items.push("独立审计 6");
  }
  if (c.tech.includes(5)) {
    total += 4;
    items.push("离线模型 4");
  }
  if (c.tech.includes(11)) {
    total += 5;
    items.push("人工演练 5");
  }
  const hosted = c.contracts.filter((v) => v === 2).length;
  if (hosted > 0) {
    total += hosted * 6;
    items.push(`本地托管 ${hosted * 6}`);
  }
  if (islandCount > 0) {
    total += islandCount * 4;
    items.push(`独立电网巡检 ${islandCount * 4}`);
  }
  return { total, items };
}

function buildResolutionVisit(c: City): ResolutionVisitCard {
  const t = tally(c);
  const last = c.log.at(-1);
  const islands = liveIslands(c);
  const dawn = last ? morning(c) : { stores: 0, stays: 100, service: 100 };
  const cargo = t.cargo;
  const finalStores = last?.stores ?? economy(c).stores;
  const finalRights = last?.rights ?? economy(c).rights;
  const settledLedger =
    `二十日实际账目 · 累计装运 ${cargo} 批 · 期末营业 ${finalStores} 家 · 自主权 ${finalRights} · 财政余款 ${c.cash} · 在运独立电网 ${islands.length} 座`;
  const morningProjection =
    `公投次日估算（不计入委托评分） · 留在实体城市 ${dawn.stays}% · 供能保障 ${dawn.service}% · 预计营业 ${dawn.stores} 家`;

  if (c.final === 0) {
    const priority =
      c.decisions[0] === 0
        ? "早班渡轮仍靠剩余 2% 应急电优先发船"
        : islands.length > 0
          ? "仅有值班诊室与应急灯接入保留线路"
          : "余电只够维持港湾导航灯与基础住处照明";
    return {
      resolution: 0,
      title: "公投次日回访 · 批准托管",
      question: `交出 98% 能源后，余电先保渡轮、诊室还是住处？${priority}。`,
      lens: "模拟海湾的灯全亮着，真实码头只留一块发车牌",
      settledLedger,
      morningProjection: `${morningProjection} · 支持率 ${t.support}%，${dawn.stays}% 居民留在实体城市`,
    };
  }
  if (c.final === 1) {
    const shift =
      c.decisions[4] === 0
        ? "青年实训班接下早班检修，夜班工人仍等下一轮排班"
        : "码头工会把新排班表递回窗口，白班与夜班重新衔接";
    return {
      resolution: 1,
      title: "公投次日回访 · 否决协议",
      question: `${t.support}% 曾投下赞成托管的市民失去了期待已久的休息；${shift}。`,
      lens: "工会把另一份排班表递回窗口",
      settledLedger,
      morningProjection: `${morningProjection} · 电网继续由本地运营，实体街区预计维持 ${dawn.stores} 家`,
    };
  }
  if (c.final === 2) {
    const upkeep = computeDailyAutonomyUpkeep(c, islands.length);
    const guarantee = c.laws[7]
      ? "可核实保证：独立审计继续留存停机与账目记录"
      : islands.length > 0
        ? `可核实保证：${islands.length} 座独立电网维持封存备用`
        : "可核实保证：尚未加装独立审计或独立电网，过渡期需补建兜底";
    return {
      resolution: 2,
      title: "公投次日回访 · 延期谈判",
      question: `延期至下一轮公投议程，过渡期每日自治与巡检折算 ${upkeep.total}（现款余 ${c.cash}）；${guarantee}。`,
      lens: "已盖章的短约压在未拆的电表封条上",
      settledLedger,
      morningProjection: `${morningProjection} · 两套生活暂未拆离，街道维持过渡供电`,
    };
  }
  // c.final === 3 (分区共存)
  return {
    resolution: 3,
    title: "公投次日回访 · 分区共存",
    question: `已划拨 80 分区资金并公开 ${islands.length} 座独立电网边界（${districtNames(islands) || "旧港"}）；保留区供能按 ${dawn.service}% 估算，边界复议随下一季航线重启。`,
    lens: "两张电网图在渡口重叠，小满试刷同一张月票",
    settledLedger,
    morningProjection: `${morningProjection} · 留在保留区 ${dawn.stays}%，实体街区预计营业 ${dawn.stores} 家`,
  };
}

export function evaluateEpilogues(
  c: City,
  preferredMember = 1,
  pickedIndex = -1,
): EpilogueEvaluation {
  if (c.mode !== 0 || c.final < 0) {
    return {
      isLegacySave: false,
      list: [],
      primary: null,
      activeIndex: 0,
      active: null,
      resolutionVisit: null,
    };
  }
  const resolutionVisit = buildResolutionVisit(c);
  const hasFullEvidence =
    c.log.length >= 14 &&
    c.log.some((e) => Array.isArray(e.families) && e.families.length >= 3);
  if (!hasFullEvidence) {
    return {
      isLegacySave: true,
      list: [],
      primary: null,
      activeIndex: 0,
      active: null,
      resolutionVisit,
    };
  }

  const last = c.log.at(-1)!;
  const islands = liveIslands(c);
  const upkeep = computeDailyAutonomyUpkeep(c, islands.length);
  const list: StreetEpilogue[] = [];

  // Epilogue 1: 《昂贵的自由》 (GDD 13.3)
  // Triggered strictly by lived choices: kept local entity autonomy (not 批准托管),
  // preserved active 独立电网 + 迁移与退出, and actually bore maintenance / partition costs.
  if (
    c.final !== 0 &&
    islands.length >= 1 &&
    c.laws[8] &&
    (upkeep.total >= 9 || c.final === 3) &&
    last.stores >= 1
  ) {
    const ahTang = last.families?.[1];
    const ahTangBalance = ahTang ? `${ahTang.balance}` : "未记录";
    const islandLabel = districtNames(islands);
    const resolutionText = finalOptions[c.final];
    const costItems = upkeep.items.length
      ? upkeep.items.join("、")
      : "独立电网巡检";
    const day14Line =
      c.decisions[3] === 2
        ? "第 14 天选择了安全停机并保留本地隔离权"
        : c.decisions[3] === 0
          ? "第 14 天付了人工转接费守住供电"
          : `公投最终选择「${resolutionText}」`;

    list.push({
      id: "costly_freedom",
      title: "昂贵的自由",
      household: 1,
      area: 0,
      lot: 1,
      locationLabel: "旧港 · 早餐街阿棠铺口",
      objectName: "新价目牌与旧价餐券抽屉",
      finalAction:
        "清晨六点半，阿棠把写好新价目的木牌挂上早餐铺窗口，又把几张盖着旧价红章的纸质餐券叠齐，收进收银台最底层的木抽屉。",
      paragraphs: [
        `你保住了${islandLabel}的 ${islands.length} 座在运独立电网，并启用了「${acts[8][0]}」，公投选择「${resolutionText}」。${day14Line}，第 20 天结算自主权停在 ${last.rights}。`,
        `独立供电并非免费。账本里记着每日自治与维护成本（${costItems}，合计折算 ${upkeep.total}${c.final === 3 ? "，另付分区专款 80" : ""}）。街坊没有掉进托管网，却真金白银地分担了这份自由——期末营业 ${last.stores} 家，阿棠户二十日结余 ${ahTangBalance}。`,
        "清晨六点半，阿棠把写好新价目的木牌挂上早餐铺窗口，又把几张盖着旧价红章的纸质餐券叠齐，收进收银台最底层的木抽屉。",
      ],
      traces: [
        {
          decision: `启用「${acts[8][0]}」并保留 ${islands.length} 座独立电网（${islandLabel}）`,
          result: `公投选择「${resolutionText}」，期末自主权 ${last.rights}`,
        },
        {
          decision: `实际承担维护成本：${costItems}${c.final === 3 ? " + 分区资金 80" : ""}`,
          result: `日均自治开销折算 ${upkeep.total}，财政余款 ${c.cash}`,
        },
        {
          decision: `街区在非永久托管条件下继续营业`,
          result: `期末早餐铺营业 ${last.stores} 家，阿棠户结余 ${ahTangBalance}`,
        },
      ],
    });
  }

  // Epilogue 2: 《数字附庸》 (GDD 13.3)
  // Triggered strictly by lived external reliance + surrendered restoration priority,
  // independent of development path (t.path).
  const ordinaryDeals = c.contracts
    .map((v, i) => (v === 1 ? cities[i] : ""))
    .filter(Boolean);
  const target = findVassalTarget(c);
  const externalReliance = ordinaryDeals.length >= 1 || islands.length === 0;
  const lostPriority =
    c.decisions[1] === 1 ||
    c.decisions[3] === 1 ||
    c.final === 0 ||
    (c.ai >= 4 && !c.laws[7]);
  const feederExposed =
    !target.hasLocalIsland || ordinaryDeals.length >= 1 || c.final === 0;

  if (externalReliance && lostPriority && feederExposed) {
    const dealText =
      ordinaryDeals.length > 0
        ? `签署外城普通合约（${ordinaryDeals.join("、")}）`
        : "全城未保留在运独立电网";
    const triggerReasons: string[] = [];
    if (c.decisions[1] === 1) triggerReasons.push("第 8 天选择优先港口");
    if (c.decisions[3] === 1) triggerReasons.push("第 14 天选择继续运行");
    if (c.final === 0) triggerReasons.push("公投批准移交 98% 能源");
    if (c.ai >= 4 && !c.laws[7]) {
      triggerReasons.push(`开启 AI L${c.ai} 委托且未设独立审计`);
    }
    const reasonText = triggerReasons.join("、") || "放弃本地恢复次序";
    const areaName = areas[target.area] ?? "旧港";
    const linLan = last.families?.[2];
    const linLanText = linLan ? `林岚户二十日结余 ${linLan.balance}` : `期末财政 ${c.cash}`;

    list.push({
      id: "digital_vassal",
      title: "数字附庸",
      household: 2,
      area: target.area,
      lot: target.lot,
      locationLabel: `${areaName} · ${target.facilityName}配电终端`,
      objectName: "优先接电申请表与排队凭证打印机",
      finalAction:
        "外城主网恢复送电的绿灯亮了，本地却已无权指定合闸先后。学校总务处把优先接电申请递进窗口，配电终端旁的针式打印机咔哒作响，慢慢吐出一张印着排位号的纸质凭证。",
      paragraphs: [
        `你${dealText}，并在关键节点${reasonText}。这让本地主网依赖外城调度，哪怕系统最终恢复供电，合闸先后也已不再由本地议事会写进排程。`,
        `第 20 天结算自主权为 ${last.rights}，全城在运独立电网 ${islands.length} 座，${areaName}${target.facilityName}所在馈线处于外部优先排程之下（${linLanText}）。`,
        "外城主网恢复送电的绿灯亮了，本地却已无权指定合闸先后。学校总务处把优先接电申请递进窗口，配电终端旁的针式打印机咔哒作响，慢慢吐出一张印着排位号的纸质凭证。",
      ],
      traces: [
        {
          decision: dealText,
          result: `全城在运独立电网 ${islands.length} 座，本地兜底不足`,
        },
        {
          decision: reasonText,
          result: `${areaName}${target.facilityName}丧失本地优先恢复次序`,
        },
        {
          decision: `公投选择「${finalOptions[c.final]}」后进入结算`,
          result: `第 20 天自主权 ${last.rights}，${linLanText}`,
        },
      ],
    });
  }

  // Family-linked priority selection per GDD 13.3 replay rules.
  const wantId: EpilogueId | null =
    preferredMember === 1
      ? "costly_freedom"
      : preferredMember === 2
        ? "digital_vassal"
        : null;
  const preferredIdx = wantId ? list.findIndex((e) => e.id === wantId) : -1;
  const primary = preferredIdx >= 0 ? list[preferredIdx] : (list[0] ?? null);
  const defaultIdx = primary ? list.indexOf(primary) : 0;
  const activeIndex =
    list.length === 0
      ? 0
      : pickedIndex >= 0 && pickedIndex < list.length
        ? pickedIndex
        : defaultIdx;
  const active = list[activeIndex] ?? null;

  return {
    isLegacySave: false,
    list,
    primary,
    activeIndex,
    active,
    resolutionVisit,
  };
}

export function computeEpilogueVisual(
  c: City,
  area: number,
): EpilogueVisualState | undefined {
  if (c.mode !== 0 || c.final < 0) return undefined;
  const ev = evaluateEpilogues(c, 1, -1);
  const costly = ev.list.find((e) => e.id === "costly_freedom");
  const vassal = ev.list.find((e) => e.id === "digital_vassal");
  return {
    resolution: c.final,
    costlyFreedom: !!costly && costly.area === area,
    digitalVassal: !!vassal && vassal.area === area,
    vassalLot: vassal?.lot ?? 3,
    extensionSeal: c.final === 2,
    partitionMap: c.final === 3,
  };
}

export function renderPreVoteStakeCard(c: City): string {
  if (c.mode !== 0) return "";
  const t = tally(c);
  const r = economy(c);
  const islands = liveIslands(c);
  const ordinary = c.contracts
    .map((v, i) => (v === 1 ? cities[i] : ""))
    .filter(Boolean);
  const techList = c.tech.map((i) => technologies[i][0]).slice(0, 3).join("、") || "基础港湾设备";
  const proGain =
    `同意托管者（${t.support}%）看重的是恒温海湾与摆脱夜班：当前已累计 ${t.cargo} 批装运，${r.jobs} 岗位仍在运转，托管承诺不再依赖手动排班。`;
  const conDepend =
    `反对者仍依赖本地实体服务：${r.stores} 家早餐铺、${islands.length} 座在运独立电网、${ordinary.length ? `外城普通合约 ${ordinary.join("、")} 的替代接续` : "本地自主调度"}，以及「${techList}」。`;
  return line("表决前核对 · 同意与反对各自押上了什么", `${proGain}<br>${conDepend}`);
}

export function renderResolutionVisitCard(card: ResolutionVisitCard): string {
  return (
    line(card.title, `${card.question}<br><b>留下镜头</b>：${card.lens}`) +
    line("二十日实际账目", card.settledLedger) +
    line("公投次日估算", card.morningProjection)
  );
}

export function renderEpiloguePreview(ev: EpilogueEvaluation): string {
  if (ev.isLegacySave || !ev.active) return "";
  const multi =
    ev.list.length > 1
      ? `<br><small>本局共有 ${ev.list.length} 处街头留痕，可在尾声页或城市年鉴翻看其他地点。</small>`
      : "";
  return line(
    `街头尾声 · 《${ev.active.title}》（${ev.active.locationLabel}）`,
    `${ev.active.finalAction}${multi}`,
  );
}

export function renderEpilogueModal(
  c: City,
  ev: EpilogueEvaluation,
): string {
  const rv = ev.resolutionVisit;
  let html = `<h2>${ev.active ? `街头尾声 · 《${ev.active.title}》` : "公投次日 · 街头回访"}</h2>`;

  if (ev.list.length > 1) {
    html +=
      '<div class="wards">' +
      ev.list
        .map(
          (ep, i) =>
            `<button data-cmd="pickEpilogue${i}" class="${i === ev.activeIndex ? "dark" : ""}">《${ep.title}》<small>${ep.locationLabel}</small></button>`,
        )
        .join("") +
      "</div>";
  }

  if (ev.active) {
    const ep = ev.active;
    const owner = households[ep.household]?.name ?? "街坊";
    html += line(
      `${ep.locationLabel} · 关联家庭：${owner}`,
      `回访物件：<b>${ep.objectName}</b>`,
    );
    html += ep.paragraphs.map((p) => `<p>${p}</p>`).join("");
    html +=
      "<h3>可追溯因果链</h3>" +
      ep.traces
        .map((tr) => line(tr.decision, "→ " + tr.result))
        .join("");
    html += `<button data-cmd="visitObject" class="primary">走到这件物品前 · ${ep.locationLabel}</button>`;
  } else if (ev.isLegacySave) {
    html +=
      "<p>旧版存档缺少完整的家庭回访记录，按规则沿用现行结局与普通公投次日街景，不补写未经记录的尾声。</p>";
  } else {
    html +=
      "<p>本局没有触发《昂贵的自由》或《数字附庸》的完整经历条件，公投次日回到普通街景。</p>";
  }

  if (rv) {
    html += `<h3>${finalOptions[c.final]} · 次日账目核对</h3>` + renderResolutionVisitCard(rv);
  }
  return html;
}

export function renderYearbookEpilogueSection(
  c: City,
  ev: EpilogueEvaluation,
): string {
  const rv = ev.resolutionVisit;
  let html = "<h3>公投次日与街头尾声</h3>";
  if (rv) {
    html += line(
      finalOptions[c.final],
      `${rv.settledLedger}<br>${rv.morningProjection}`,
    );
  }
  if (ev.list.length > 0) {
    html +=
      '<div class="wards">' +
      ev.list
        .map(
          (ep, i) =>
            `<button data-cmd="openEpilogue${i}" class="${i === ev.activeIndex ? "dark" : ""}">《${ep.title}》<small>${ep.locationLabel}</small></button>`,
        )
        .join("") +
      "</div>";
  } else if (ev.isLegacySave) {
    html += "<p>旧版存档未含完整家庭经历记录，继续保留现行结局。</p>";
  } else {
    html += "<p>本局未触发特定街头尾声，公投次日沿用普通街景。</p>";
  }
  return html;
}
