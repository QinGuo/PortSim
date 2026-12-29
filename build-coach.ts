import {
  cost,
  home,
  names,
  near,
  port,
  power,
  read,
  techs,
  tiles,
  type State,
} from "./game.ts";
import { evaluateStandardLotOption } from "./placement.ts";
import { benefit, site, slopeCost } from "./sites.ts";
import {
  acts,
  areas,
  blocks,
  choices,
  economy,
  technologies,
  type City,
} from "./society.ts";

export type BuildCoachScope = "prologue" | "standard";
export type BuildVerdictTone = "optimal" | "balanced" | "tradeoff" | "caution";
export type BuildCoachKind = "build" | "tech" | "law";

export const BUILD_COACH_STORAGE_KEY = "portsim-build-coach-v1";

export interface BuildChoiceAnalysis {
  scope: BuildCoachScope;
  kind?: BuildCoachKind;
  title: string;
  lotLabel: string;
  paid: number;
  undoLabel?: string;
  tone: BuildVerdictTone;
  badge: string;
  pros: string[];
  cons: string[];
  mechanism: string;
  recommendUndo: boolean;
  custodyShift?: string;
}

interface BuildCoachPrefs {
  mutePrologue?: boolean;
  muteStandard?: boolean;
}

function defaultStorage(): Storage | null {
  try {
    return typeof localStorage !== "undefined" ? localStorage : null;
  } catch {
    return null;
  }
}

function readPrefs(storage: Storage | null | undefined): BuildCoachPrefs {
  const s = storage === undefined ? defaultStorage() : storage;
  if (!s) return {};
  try {
    const raw = s.getItem(BUILD_COACH_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as BuildCoachPrefs) : {};
  } catch {
    return {};
  }
}

export function isBuildCoachMuted(
  scope: BuildCoachScope,
  storage?: Storage | null,
): boolean {
  const p = readPrefs(storage);
  return scope === "prologue" ? !!p.mutePrologue : !!p.muteStandard;
}

export function setBuildCoachMuted(
  scope: BuildCoachScope,
  muted: boolean,
  storage?: Storage | null,
): void {
  const s = storage === undefined ? defaultStorage() : storage;
  if (!s) return;
  const p = readPrefs(s);
  if (scope === "prologue") p.mutePrologue = muted;
  else p.muteStandard = muted;
  try {
    s.setItem(BUILD_COACH_STORAGE_KEY, JSON.stringify(p));
  } catch {
    // ignore quota/private mode errors
  }
}

export function analyzePrologueBuildChoice(
  before: State,
  after: State,
  kind: number,
  lot: number,
  target = 82,
): BuildChoiceAnalysis {
  const r0 = read(before);
  const r1 = read(after);
  const paid = cost(kind, lot);
  const adjPort = near(lot, port);
  const adjHome = near(lot, home);
  const dCargo = r1.cargo - r0.cargo;
  const dStores = r1.stores - r0.stores;
  const dWatts = r1.watts - r0.watts;
  const dCpu = r1.cpu - r0.cpu;
  const lotLabel =
    lot === port
      ? "旧港码头"
      : lot === power
        ? "东堤电站"
        : `${lot + 1} 号空地`;

  const pros: string[] = [];
  const cons: string[] = [];
  let tone: BuildVerdictTone = "balanced";
  let badge = "⚖️ 权衡之选";
  let mechanism =
    "每周限建 1 座设施；只要还没点「结束本周」，你都可以全额撤销重选。";
  let recommendUndo = false;

  if (kind === 0) {
    pros.push(`每周算力 +${dCpu}（可供无人码头或第 3 周科技使用）`);
    if (adjPort && adjHome) {
      tone = "tradeoff";
      badge = "⚖️ 双邻接高价位";
      pros.push(`邻港装运 +${dCargo} 箱/周，且邻宅早餐铺 +${dStores} 家`);
      cons.push(`一次性耗资 ${paid}（含旧码头加固费 +120），前期现金偏紧`);
      cons.push(`常驻耗电 ${-dWatts}；第 4 周热浪供电 −12 时需提前防超载`);
      mechanism =
        "紧贴港口与住宅虽能同时吃满双邻接，但会触发 +120 加固费；若只想保货运目标，优先单贴港口（100）更划算。";
    } else if (adjPort) {
      tone = "optimal";
      badge = "🌟 黄金选址";
      pros.push(`邻港加成：每周装运 +${dCargo} 箱（冲刺 ${target} 箱目标；资金每周固定拨款 +40）`);
      pros.push(`仅耗资 ${paid}，无加固溢价，留足资金应对第 2–3 周`);
      cons.push(`常驻耗电 ${-dWatts}；第 4 周热浪供电将骤降 12，建议提前升电站或选节能冷却`);
      mechanism =
        "边缘算力站只需与港口「上下左右」相邻即可白嫖 +3 箱/周运力，斜角不计入邻接。";
    } else if (adjHome) {
      tone = "balanced";
      badge = "🏮 民生偏向位";
      pros.push(`邻宅加成：早餐铺 +${dStores} 家（帮老街多留一盏灯）`);
      cons.push("未贴近港口，错失核心的 +3 箱/周装运加成");
      cons.push(`常驻耗电 ${-dWatts}，第 4 周热浪需留意供电余量`);
      mechanism =
        "算力站贴住宅只加店铺、不加运力；若想冲刺运量达标，可考虑撤销改放港口旁，第 3 周再用集市补店。";
    } else {
      tone = "caution";
      badge = "⚠️ 零邻接空地（建议重选）";
      cons.push("既不邻港也不邻宅，完全没有 +3 箱/周 或 +1 家店的邻接加成");
      cons.push(`同样花费 ${paid} 资金与 ${-dWatts} 电力，收益远低于紧邻港口的格子`);
      mechanism =
        "本作核心是「正交邻接（上下左右）」：把算力站挪到发光的港口旁格子，同样造价立刻多赚 +3 箱/周！";
      recommendUndo = true;
    }
  } else if (kind === 1) {
    if (adjHome) {
      tone = "optimal";
      badge = "🏮 旺铺选址";
      pros.push(`邻宅加成：立即多开 +${dStores} 家早餐铺（抵消夜班冲击）`);
      pros.push(`仅耗资 ${paid}，用电仅 ${-dWatts}（低功耗稳老街）`);
      cons.push("不直接增加货运箱数；若热浪缺电，可在「运行调度」临时暂停 1 周");
      mechanism =
        "暂停集市能省 4 电，但邻宅加成也会停用。恢复营业后再检查早餐铺数量。";
    } else {
      tone = "caution";
      badge = "⚠️ 远离住户（建议重选）";
      cons.push("未紧邻住宅，无法带来任何早餐铺增量（+0 家店）");
      cons.push(`白白支出 ${paid} 资金与 ${-dWatts} 电力`);
      mechanism =
        "街区集市只有放在住宅的上下左右四格内才能带动早餐街客流；点下方撤销可全额退回资金。";
      recommendUndo = true;
    }
  } else if (kind === 2) {
    tone = "tradeoff";
    badge = "⚖️ 高产但有不可逆代价";
    pros.push(`运行时每周装运 +${dCargo} 箱，本周末预计累计 ${after.total + r1.cargo}/${target} 箱，营业 ${r1.stores}/3 店`);
    cons.push("首次运行并完成周结，旧港夜班永久撤销，早餐铺少开 2 家。新客流能让铺子重开。");
    cons.push(`耗资 ${paid}，运行时占用 8 点算力（剩余算力 ${r1.cpu}）`);
    mechanism =
      "周结前可全额撤销。也可以在「运行调度」暂停无人码头，保留夜班，同时放弃这周的额外运量。";
  } else {
    tone = "optimal";
    badge = "🛡️ 抗灾底座";
    pros.push(`永久增加 +${dWatts} 供电（当前余电 ${r1.watts}）`);
    pros.push("即使第 4 周热浪骤降 12 电，全港设施也能满负荷不停机");
    cons.push(`耗资 ${paid}，本周不直接增加装运箱数`);
    mechanism =
      "稳健发电是保住「有人夜班线」的关键：提前升电站后，第 3 周可放心选「智能排泊（+2 箱）」而不怕热浪断电。";
  }

  if (r1.watts < 0) {
    tone = "caution";
    badge = "⚠️ 余电为负（无法周结）";
    cons.unshift(`当前余电 ${r1.watts}：必须先在「运行调度」暂停设施或撤销重选`);
    recommendUndo = true;
  } else if (r1.cpu < 0) {
    tone = "caution";
    badge = "⚠️ 算力为负（无法周结）";
    cons.unshift(`当前算力 ${r1.cpu}：需先恢复算力站或暂停耗算设施`);
    recommendUndo = true;
  }

  return {
    scope: "prologue",
    title: `${names[kind]} · ${lotLabel}`,
    lotLabel,
    paid,
    tone,
    badge,
    pros,
    cons,
    mechanism,
    recommendUndo,
  };
}

export function analyzeStandardBuildChoice(
  before: City,
  after: City,
  kind: number,
  lot: number,
): BuildChoiceAnalysis {
  const r0 = economy(before);
  const r1 = economy(after);
  const paid = Math.max(0, before.cash - after.cash);
  const area = Math.floor(lot / 12);
  const local = lot % 12;
  const lotLabel = `${areas[area]} ${local + 1} 号地`;
  const zone = site(lot);
  const extra = benefit(lot, kind, r0.heat);
  const slope = slopeCost(lot, kind, before.grid[lot]);
  const opt = evaluateStandardLotOption(before, lot, kind);

  const dCargo = r1.cargo - r0.cargo;
  const dWatts = r1.watts - r0.watts;
  const dCap = r1.capacity - r0.capacity;
  const dStores = r1.stores - r0.stores;
  const dIncome = r1.income - r0.income;
  const dSci = r1.science - r0.science;
  const dMood = r1.mood - r0.mood;
  const dOutput = r1.output - r0.output;
  const dJobs = r1.jobs - r0.jobs;
  const liveGridsAfter = after.grid.filter((k, i) => k === 3 && !after.off[i]).length;
  const hasGridAging = Boolean(
    before.mode === 0 && before.tide?.mutators?.includes("grid_aging"),
  );
  const hasAusterity = Boolean(
    before.mode === 0 && before.tide?.origin === "austerity",
  );
  const hasSiliconEmbargo = Boolean(
    before.mode === 0 && before.tide?.mutators?.includes("silicon_embargo"),
  );
  const heatDropNext =
    before.day === 3 || before.day === 12 ? 12 + (hasGridAging ? 4 : 0) : 0;

  const pros: string[] = [];
  const cons: string[] = [];

  if (dCargo > 0)
    pros.push(
      `每周装运 +${dCargo} 箱（港务产值 +${dOutput}，推进 320 箱目标并转化为工资与税收）`,
    );
  else if (dOutput > 0)
    pros.push(`产业总产值 +${dOutput}（带动工资、分红与企业税收）`);
  if (dCap > 0) pros.push(`全城算力上限 +${dCap}（可供给无人港、科技与各部门配额）`);
  if (dWatts > 0) pros.push(`永久供电 +${dWatts}（当前余电 ${r1.watts}）`);
  if (dJobs > 0)
    pros.push(`新增就业岗位 +${dJobs} 人（在岗 ${r0.jobs} → ${r1.jobs} 人，支撑街坊消费）`);
  if (dStores > 0) pros.push(`民生留灯：老街早餐铺 +${dStores} 家（就业与消费回暖信号）`);
  if (dIncome > 0) pros.push(`居民收入 +${dIncome}，提升街区消费与民意`);
  if (dSci > 0) pros.push(`科研产出 +${dSci}/周，每 3 点使每周财政收入增加 1，并降低技术人员托管意愿`);
  if (dMood > 0) pros.push(`全城民意 +${dMood}%`);
  if (zone && extra.label) {
    pros.push(`地形加成：${zone.name} · ${extra.label}${extra.spending ? `（消费 +${extra.spending}）` : ""}`);
  }
  if (kind === 3 && liveGridsAfter >= 2) {
    pros.push(`已建成 ${liveGridsAfter}/2 座在运独立电网，满足「分区共存」硬件条件`);
  }
  if (kind === 3 && (hasGridAging || hasAusterity || heatDropNext > 0)) {
    pros.push(
      "关键抗压：对冲电网老化/紧缩与热浪（−12 至 −16 电），避免高峰周停摆",
    );
  }
  if (hasSiliconEmbargo && kind === 0) {
    const isRiverLot = area === 1 && (local === 0 || local === 4);
    if (isRiverLot || dCap >= 16) {
      pros.push("芯片紧缺红利：激活河岸或三连智算簇额外 +4 算力，对冲涨价 +20");
    } else if ([16, 12].some((rLoc) => choices(before, rLoc).includes(0))) {
      cons.push(
        "⚡ 芯片紧缺提示：算力站造价 +20；改建在学园湾 1/5 号河岸地可多拿 +4 算力并省 2 电",
      );
    }
  }
  if (kind === 5) {
    const adjStation = tiles[local].neighbors.some(
      (n) => before.grid[area * 12 + n] === 0 && !before.off[area * 12 + n],
    );
    if (adjStation) {
      pros.push("紧邻在运算力站：医院可离线接诊，抵御第 8 周云端断供");
    } else {
      cons.push("尚未紧邻算力站，医院断网时无法切换本地算力接诊");
    }
  }
  if (kind === 7) {
    pros.push("公园可为同街边建筑提供洪水防护，并与大学/住宅组成创意社区");
  }
  if (!pros.length) {
    pros.push(`完成 ${blocks[kind]} 部署，扩展本区基础功能`);
  }

  if (paid > 0) {
    cons.push(`花费资金 ${paid}${slope ? `（含坡地一次性护坡费 +${slope}）` : ""}`);
  }
  if (dWatts < 0) cons.push(`设施常驻耗电 ${-dWatts}（当前余电 ${r1.watts}）`);
  if (
    dWatts < 0 &&
    r1.watts >= 0 &&
    ((heatDropNext > 0 && r1.watts < heatDropNext) ||
      ((hasGridAging || hasAusterity) && liveGridsAfter === 0 && r1.watts < 8))
  ) {
    cons.push(
      "⚡ 电网预警：当前词缀或下周热浪将骤扣 12–16 电，建议尽快补建独立电网",
    );
  }
  if (
    (hasGridAging || hasAusterity) &&
    liveGridsAfter === 0 &&
    before.day >= 5 &&
    kind !== 3
  ) {
    cons.push(
      "⚡ 零微电网高危：紧缩或电网老化下第 6/13/19 周极易全城停机，建议优先补独立电网",
    );
  }
  if (dCargo < 0) cons.push(`每周装运 ${dCargo} 箱`);
  if (dJobs < 0)
    cons.push(`就业岗位 ${dJobs} 人（在岗 ${r0.jobs} → ${r1.jobs} 人，留意收入下滑与托管意愿上升）`);
  if (dStores < 0) cons.push(`老街早餐铺 ${dStores} 家`);
  if (dIncome < 0) cons.push(`居民收入 ${dIncome}`);

  let tone: BuildVerdictTone = "balanced";
  let badge = "⚖️ 稳健布局";
  let recommendUndo = false;
  const hasPositiveHint = !!opt.hint && opt.hint.tone !== "cost";

  if (kind === 2) {
    tone = "tradeoff";
    badge = "⚖️ 高产但有不可逆代价";
    if (!before.lost[area]) {
      cons.push(`首次运行将永久撤掉${areas[area]}夜班工人，岗位收缩削弱街坊收入与老店客流`);
    }
    if (!r1.active[lot]) {
      cons.push("⚠ 当前处于待机状态：需在「算力调度」为工业分配满 8 算力才真正运转");
    } else {
      cons.push("永久占用 8 点工业算力（剩余可用算力 " + r1.remaining + "）");
    }
  } else if (kind === 11) {
    tone = "tradeoff";
    badge = "⚖️ 工业增产 · 岗位收缩";
    cons.push("工厂邻接算力站产量翻倍，但会减少人工岗位、抬高托管支持意愿");
  } else if (
    (kind === 0 || kind === 1) &&
    !hasPositiveHint &&
    !extra.label &&
    dCargo === 0 &&
    dStores === 0 &&
    dIncome <= 0
  ) {
    tone = "caution";
    badge = "⚠️ 零邻接空地（建议重选）";
    cons.push("此格未吃到任何邻接或地形加成，同样造价收益偏低");
    recommendUndo = true;
  } else if (kind === 3) {
    tone = "optimal";
    badge = liveGridsAfter >= 2 ? "🛡️ 双电网战略达成" : "🛡️ 抗灾电力底座";
  } else if (hasPositiveHint || extra.label || dCargo >= 3 || dStores >= 1) {
    tone = "optimal";
    badge = "🌟 黄金选址";
  }

  if (r1.watts < 0) {
    tone = "caution";
    badge = "⚠️ 余电为负（无法周结）";
    cons.unshift(`余电跌至 ${r1.watts}：必须先暂停高耗电设施、建独立电网或撤销`);
    recommendUndo = true;
  } else if (r1.remaining < 0) {
    tone = "caution";
    badge = "⚠️ 算力超配（无法周结）";
    cons.unshift(`可用算力跌至 ${r1.remaining}：请下调配额或撤销重选`);
    recommendUndo = true;
  }

  const mechMap: Record<number, string> = {
    0: "三座算力站互相相邻会形成「算力集群」，与港口、工厂、医院、研究院均可联动叠加。",
    1: "集市必须紧邻住宅才能最大化消费与老街留灯；本区沙湾地形还可额外叠加消费奖励。",
    2: "无人港按港区顺序消耗 8 工业算力，首次周结运转会永久撤掉本区夜班；周结前仍可全额撤销。",
    3: "独立电网独立供电且不受热浪削弱；备齐 2 座在运独立电网＋《退出权》法典可解锁「分区共存」结局。",
    4: "大学邻算力站可孵化企业，邻公园与住宅可激活创意社区并提升长期创新。",
    5: "医院邻接在运算力站即可离线接诊，在第 8 周云端断供危机中提供本地安全切换。",
    6: "工坊造价低廉，后续可就地免护坡费改建为工厂、创意楼或供销社。",
    7: "公园不仅提升生活品质，还能直接保护同一街边相邻地块免受第 10 周洪水损失。",
    8: "住宅会随收入与营业情况扩展人口，紧邻集市或合作社能同时拉动消费与民意。",
    9: "合作社让居民共享企业收益，紧邻住宅增加客流，有助于稳住第 20 周自主留守意愿。",
    10: "研究院提高科研产出，紧邻算力集群再加 6 点科研。科技仍按周解锁。",
    11: "工厂由工坊改建免护坡费，邻接算力站产值翻倍，但需留意岗位减少引发的听证请愿。",
    12: "创意楼兼具创业收入与科研进度，适合平衡民生与技术路线。",
    13: "供销社分享利润并增加街区客流，是保住老街烟火与降低托管依赖的稳健选择。",
  };

  return {
    scope: "standard",
    title: `${blocks[kind]} · ${lotLabel}`,
    lotLabel,
    paid,
    tone,
    badge,
    pros,
    cons,
    mechanism:
      mechMap[kind] ?? "各港区共享资金、余电与算力，邻接加成仅在同区内计算。",
    recommendUndo,
  };
}

const avgVotes = (votes: readonly number[]): number =>
  Math.round(votes.reduce((a, b) => a + b, 0) / Math.max(1, votes.length));

export function analyzePrologueTechChoice(
  before: State,
  techId: number,
  target = 82,
): BuildChoiceAnalysis {
  const after: State = { ...before, tech: techId };
  const r0 = read(before);
  const r1 = read(after);
  const name = techs[techId] ?? `科技 ${techId + 1}`;
  const dCargo = r1.cargo - r0.cargo;
  const dStores = r1.stores - r0.stores;
  const dWatts = r1.watts - r0.watts;
  const dCpu = r1.cpu - r0.cpu;

  const pros: string[] = [];
  const cons: string[] = [];
  let tone: BuildVerdictTone = "optimal";
  let badge = "⚡ 科技已选定";
  let mechanism =
    "第 3 周科技永久生效；在点「结束本周」前仍可重选，第 4 周热浪供电将骤降 12。";
  let recommendUndo = false;

  if (techId === 0) {
    tone = "optimal";
    badge = "🚢 运力提速";
    pros.push(`每周装运 +${dCargo} 箱，本周末预计累计 ${after.total + r1.cargo}/${target} 箱`);
    pros.push("无额外资金消耗，保留现金应对后续建设");
    cons.push(`占用 ${Math.max(4, -dCpu)} 算力，剩余 ${r1.cpu}`);
    cons.push("第 4 周热浪供电 −12 时若算力站断电，智能排泊需先暂停");
    mechanism =
      "电站升级后，热浪期间仍可为算力站供电。开启排泊每周多运 2 箱，无需撤掉旧港夜班。";
  } else if (techId === 1) {
    tone = "balanced";
    badge = "🏮 老街护航";
    pros.push(`早餐铺 +${Math.max(1, dStores)} 家（${r0.stores} → ${r1.stores} 家）`);
    pros.push("可有效抵消无人码头撤夜班带来的客流损失");
    cons.push(`占用 ${Math.max(4, -dCpu)} 算力，剩余 ${r1.cpu}`);
    cons.push("不直接增加每周货运箱数");
    mechanism =
      "撤班后，社区团购能让附近住户接手一部分订单。热浪缺电时可在「运行调度」临时暂停团购。";
  } else {
    tone = "optimal";
    badge = "🛡️ 节能过热浪";
    pros.push(`算力站耗电降低（当前余电 ${r0.watts} → ${r1.watts}${dWatts > 0 ? `，+${dWatts}` : ""}）`);
    pros.push("零算力占用、零维护费，第 4 周热浪更不易停机");
    cons.push("不直接增加装运箱数或早餐铺数量");
    mechanism =
      "节能冷却使算力站耗电从 12 降到 8。第 4 周热浪期间仍需检查余电，必要时暂停耗电设施。";
  }

  if (r1.watts < 0) {
    tone = "caution";
    badge = "⚠️ 余电为负（建议调整）";
    cons.unshift(`当前余电 ${r1.watts}：需先暂停设施或重选「节能冷却」`);
    recommendUndo = true;
  } else if (r1.cpu < 0) {
    tone = "caution";
    badge = "⚠️ 算力为负（建议重选）";
    cons.unshift(`当前余算力 ${r1.cpu}：需先恢复算力站或改选「节能冷却」`);
    recommendUndo = true;
  }

  return {
    scope: "prologue",
    kind: "tech",
    title: `${name} · 第 3 周科技`,
    lotLabel: "第 3 周科技",
    paid: 0,
    undoLabel: "↩ 重选科技",
    tone,
    badge,
    pros,
    cons,
    mechanism,
    recommendUndo,
  };
}

const STD_TECH_MECH: Record<number, { tone: BuildVerdictTone; badge: string; mech: string }> = {
  0: {
    tone: "tradeoff",
    badge: "⚙ 自动化增产",
    mech: "适合工厂已成规模的工业路线，但岗位减少会推高托管意愿。",
  },
  1: {
    tone: "balanced",
    badge: "🤝 开放普惠",
    mech: "放大社区算力民生回报，适合压低托管支持率、巩固自主留守阵营。",
  },
  2: {
    tone: "optimal",
    badge: "⚡ 算力省电",
    mech: "站越多省电越多，是中后期集群扩张和应对热浪的万金油。",
  },
  3: {
    tone: "optimal",
    badge: "🔬 科研加速",
    mech: "分配给科研的算力产出翻倍。科技按周解锁，科研满载时额外耗电 2。",
  },
  4: {
    tone: "balanced",
    badge: "🛠 就业缓冲",
    mech: "补充培训岗位抵消自动化失业，耗电 +2 需提前核对电网余量。",
  },
  5: {
    tone: "optimal",
    badge: "🛡 断云保险",
    mech: "第 8 周云端断供时的保底算力，守住本地医疗与调度底线。",
  },
  6: {
    tone: "optimal",
    badge: "🚢 港运跃升",
    mech: "记得在「算力调度」为交通配满 4 算力，每周才能触发 +3 箱加成。",
  },
  7: {
    tone: "balanced",
    badge: "🏮 社区增收",
    mech: "提升社区算力工资转化率，稳住老街消费与早餐铺营业。",
  },
  8: {
    tone: "optimal",
    badge: "🌬 独立强电",
    mech: "每座独立电网再多供 8 电，与「双电网 · 分区共存」路线绝配。",
  },
  9: {
    tone: "balanced",
    badge: "🧪 研究院联动",
    mech: "研究院越多回报越高；注意每座每回合带来固定维护费。",
  },
  10: {
    tone: "tradeoff",
    badge: "⚖ 满意与隐私权衡",
    mech: "大幅抬高文娱满意度，但未颁布《数据授权》时会损失自主权。",
  },
  11: {
    tone: "optimal",
    badge: "🔑 手动接管钥匙",
    mech: "第 14 周停机刀闸实测的关键前提之一，并长期保留 5 个技术岗位。",
  },
};

export function analyzeStandardTechChoice(
  before: City,
  after: City,
  techId: number,
): BuildChoiceAnalysis {
  const r0 = economy(before);
  const r1 = economy(after);
  const meta = technologies[techId] ?? ["技术突破", ""];
  const info = STD_TECH_MECH[techId] ?? {
    tone: "balanced" as BuildVerdictTone,
    badge: "⚡ 科技突破",
    mech: "本局永久生效；可在周结前重选以匹配当前港区格局。",
  };

  const dCargo = r1.cargo - r0.cargo;
  const dWatts = r1.watts - r0.watts;
  const dCap = r1.capacity - r0.capacity;
  const dSci = r1.science - r0.science;
  const dIncome = r1.income - r0.income;
  const dJobs = r1.jobs - r0.jobs;
  const dMood = r1.mood - r0.mood;
  const dRights = r1.rights - r0.rights;
  const dBudget = r1.budget - r0.budget;
  const dStores = r1.stores - r0.stores;
  const v0 = avgVotes(r0.votes);
  const v1 = avgVotes(r1.votes);

  const pros: string[] = [];
  const cons: string[] = [];
  if (dCargo > 0)
    pros.push(`每周装运 +${dCargo} 箱（港务产值 +${r1.output - r0.output}，推进 320 箱目标）`);
  if (dWatts > 0) pros.push(`永久余电 +${dWatts}（当前余电 ${r1.watts}）`);
  if (dCap > 0) pros.push(`全城算力上限 +${dCap}`);
  if (dSci > 0) pros.push(`科研产出 +${dSci}/周`);
  if (dIncome > 0) pros.push(`居民收入 +${dIncome}`);
  if (dStores > 0) pros.push(`老街早餐铺 +${dStores} 家`);
  if (dJobs > 0) pros.push(`保留/新增岗位 +${dJobs}`);
  if (dMood > 0) pros.push(`民意 +${dMood}%`);
  if (dRights > 0) pros.push(`自主权 +${dRights}`);
  if (dBudget > 0) pros.push(`周财政 +${dBudget}`);
  if (!pros.length) pros.push(meta[1] || `永久解锁「${meta[0]}」`);

  if (dWatts < 0) cons.push(`余电 ${dWatts}（当前余电 ${r1.watts}）`);
  if (dJobs < 0) cons.push(`岗位 ${dJobs}（注意街坊生计与请愿风险）`);
  if (dRights < 0) cons.push(`自主权 ${dRights}（请留意《数据授权》保护）`);
  if (dBudget < 0) cons.push(`周财政 ${dBudget}（固定维护/减收成本）`);
  if (dCargo < 0) cons.push(`装运 ${dCargo} 箱`);
  if (techId === 6 && r1.allocation[4] < 4)
    cons.unshift(
      "尚未触发 +3 箱，请在「调度」配满 4 点交通算力",
    );
  if (!cons.length) cons.push("本轮只能三选一，会错过同批另外两项科技");

  let tone = info.tone;
  let badge = info.badge;
  let recommendUndo = false;
  if (r1.watts < 0) {
    tone = "caution";
    badge = "⚠️ 余电为负（建议重选）";
    cons.unshift(`当前余电 ${r1.watts}：需先暂停设施或重选更省电科技`);
    recommendUndo = true;
  } else if (r1.remaining < 0) {
    tone = "caution";
    badge = "⚠️ 算力不足（建议重选）";
    cons.unshift(`当前可用算力 ${r1.remaining}：请下调配额或重选`);
    recommendUndo = true;
  } else if (after.cash + r1.budget < 0) {
    tone = "caution";
    badge = "⚠️ 财政赤字预警";
    cons.unshift(`预计下周结余资金 ${after.cash + r1.budget}，可能阻塞周结`);
    recommendUndo = true;
  }

  const custodyShift = v0 !== v1 ? `本周托管意愿 ${v0}% → ${v1}%` : undefined;
  return {
    scope: "standard",
    kind: "tech",
    title: `${meta[0]} · 科技突破`,
    lotLabel: "科技突破",
    paid: 0,
    undoLabel: "↩ 重选科技",
    tone,
    badge,
    pros,
    cons,
    mechanism: info.mech,
    recommendUndo,
    custodyShift,
  };
}

const LAW_MECH: Record<number, string> = {
  0: "对冲无人化利润集中，但会降低企业税后留存再投资速度。",
  1: "直接稳住老街消费与居民现金流，是最见效的短期民生兜底，但每周支出 18。",
  2: "同步拉升医疗与街区消费，适合在灾害与转型期稳住基本盘。",
  3: "把企业盈利转化成居民红利，长期降低市民对永久托管的依赖。",
  4: "用每港 −1 箱吞吐换取更充足的就业岗位，适合冲刺留守与口碑。",
  5: "保障居民至少拿到 8 点公共算力，提升社区福祉并稳住自主权。",
  6: "守住数据隐私红线，配合「智能眼镜」可避免自主权 −8；代价是外包算力 −4。",
  7: "第 11 周核验请愿真伪、第 14 周手动接管停机刀闸的关键法典。",
  8: "终局第四条史诗结局「双电网 · 分区共存」的三大硬门槛之一，且可免除海湾协定 25 违约迁移费。",
  9: "让失业港工顺利转岗维修与科研，同时抵消老周一家搬迁风险。",
};

export function analyzeStandardLawChoice(
  before: City,
  after: City,
  lawId: number,
): BuildChoiceAnalysis {
  const r0 = economy(before);
  const r1 = economy(after);
  const enacted = !!after.laws[lawId];
  const meta = acts[lawId] ?? ["市政法典", ""];
  const dBudget = r1.budget - r0.budget;
  const dIncome = r1.income - r0.income;
  const dRights = r1.rights - r0.rights;
  const dCare = r1.care - r0.care;
  const dCargo = r1.cargo - r0.cargo;
  const dStores = r1.stores - r0.stores;
  const dJobs = r1.jobs - r0.jobs;
  const dMood = r1.mood - r0.mood;
  const dRem = r1.remaining - r0.remaining;
  const v0 = avgVotes(r0.votes);
  const v1 = avgVotes(r1.votes);
  const dv = v1 - v0;
  const custodyShift = `本周托管意愿 ${v0}% → ${v1}%（${dv > 0 ? `+${dv}` : dv}%）`;

  const pros: string[] = [];
  const cons: string[] = [];
  const pushDelta = (val: number, upLabel: string, downLabel: string) => {
    if (val > 0) pros.push(`${upLabel} +${val}`);
    else if (val < 0) cons.push(`${downLabel} ${val}`);
  };
  pushDelta(dIncome, "居民收入", "居民收入");
  pushDelta(dStores, "老街早餐铺", "老街早餐铺");
  pushDelta(dCargo, "每周装运箱数", "每周装运箱数");
  pushDelta(dJobs, "就业岗位", "就业岗位");
  pushDelta(dCare, "公共医疗", "公共医疗");
  pushDelta(dRights, "城市自主权", "城市自主权");
  pushDelta(dMood, "全城民意(%)", "全城民意(%)");
  pushDelta(dRem, "可用算力", "可用算力");
  pushDelta(dBudget, "周财政结余", "周财政支出");
  if (lawId === 8 && enacted) {
    pros.unshift("解锁「双电网 · 分区共存」法典门槛，且解除普通合约免 25 迁移费");
  }
  if (lawId === 7 && enacted) {
    pros.unshift("解锁第 11 周请愿核验与第 14 周手动接管关键前置");
  }
  if (!pros.length) {
    pros.push(enacted ? meta[1] || "法典已生效" : "立即停扣该项法典的每周开支或限制");
  }
  if (!cons.length) {
    cons.push(enacted ? "法典可随时撤销，周结前请确认财政与托管风向" : "撤销后相关权益与路线门槛将同步退回");
  }

  let tone: BuildVerdictTone = enacted
    ? lawId === 8 || lawId === 7
      ? "optimal"
      : dBudget < -10
        ? "tradeoff"
        : "balanced"
    : "tradeoff";
  let badge = enacted ? "📜 已颁布" : "↩ 已撤销";
  let recommendUndo = false;
  if (after.cash + r1.budget < 0) {
    tone = "caution";
    badge = "⚠️ 财政赤字预警";
    cons.unshift(`当前现金 + 周收支 = ${after.cash + r1.budget}，周结前必须减支或撤回`);
    recommendUndo = true;
  } else if (r1.remaining < 0) {
    tone = "caution";
    badge = "⚠️ 算力缺口预警";
    cons.unshift(`可用算力跌至 ${r1.remaining}：请下调配额或撤回`);
    recommendUndo = true;
  }

  return {
    scope: "standard",
    kind: "law",
    title: `${meta[0]} · ${enacted ? "已颁布" : "已撤销"}`,
    lotLabel: "市政法典",
    paid: 0,
    undoLabel: "↩ 撤回此项变更",
    tone,
    badge,
    pros,
    cons,
    mechanism:
      LAW_MECH[lawId] ??
      "市政法典随时可组合或撤销，直接改变收入分配、自主权与终局公投托管意愿。",
    recommendUndo,
    custodyShift,
  };
}

export function renderLawAnalysisCard(a: BuildChoiceAnalysis): string {
  const prosHtml = a.pros.map((p) => `<li>${p}</li>`).join("");
  const consHtml = a.cons.map((c) => `<li>${c}</li>`).join("");
  const shiftHtml = a.custodyShift
    ? `<div class="law-custody-shift">🗳 ${a.custodyShift}</div>`
    : "";
  return (
    `<div class="law-analysis-card tone-${a.tone}" role="region" aria-label="法典利弊分析">` +
    `<div class="ba-head">` +
    `<div class="ba-title-wrap"><span class="ba-badge tone-${a.tone}">${a.badge}</span><strong>${a.title}</strong></div>` +
    `<button type="button" class="ba-close" data-cmd="okLaw" aria-label="关闭法典分析">×</button>` +
    `</div>` +
    shiftHtml +
    `<div class="ba-grid">` +
    `<div class="ba-col ba-pros"><strong>✅ 利</strong><ul>${prosHtml}</ul></div>` +
    `<div class="ba-col ba-cons"><strong>⚠ 弊</strong><ul>${consHtml}</ul></div>` +
    `</div>` +
    `<p class="ba-mech"><b>💡 机制：</b>${a.mechanism}</p>` +
    `<div class="ba-actions">` +
    `<button type="button" data-cmd="undoLaw" class="${a.recommendUndo ? "ba-btn primary" : "ba-btn"}">${a.undoLabel ?? "↩ 撤回此项变更"}</button>` +
    `<button type="button" data-cmd="okLaw" class="${a.recommendUndo ? "ba-btn" : "ba-btn primary"}">明白了</button>` +
    `</div>` +
    `<div class="ba-foot"><button type="button" class="ba-mute" data-cmd="muteCoach">教学期不再自动弹出（可在暂停菜单重置引导）</button></div>` +
    `</div>`
  );
}

export function renderPreviewProsConsCard(a: BuildChoiceAnalysis): string {
  const prosHtml = a.pros.slice(0, 2).map((p) => `<li>${p}</li>`).join("");
  const consHtml = a.cons.slice(0, 2).map((c) => `<li>${c}</li>`).join("");
  return (
    `<div class="preview-pros-cons tone-${a.tone}" role="region" aria-label="参谋利弊速判">` +
    `<div class="ba-head"><b>🎓 参谋利弊速判</b><span class="ba-badge tone-${a.tone}">${a.badge}</span></div>` +
    `<div class="ba-grid">` +
    `<div class="ba-col ba-pros"><strong>✅ 利</strong><ul>${prosHtml}</ul></div>` +
    `<div class="ba-col ba-cons"><strong>⚠ 弊</strong><ul>${consHtml}</ul></div>` +
    `</div>` +
    `<p class="ba-mech"><b>💡 机制：</b>${a.mechanism}</p>` +
    `</div>`
  );
}

export function renderBuildAnalysisDialogHtml(a: BuildChoiceAnalysis): string {
  const prosHtml = a.pros.map((p) => `<li>${p}</li>`).join("");
  const consHtml = a.cons.map((c) => `<li>${c}</li>`).join("");
  const undoLabel = a.undoLabel ?? `↩ 撤销重选（退 ${a.paid}）`;
  const okLabel = a.kind === "tech" ? "明白了，保留科技" : "明白了，保留建设";
  const shiftHtml = a.custodyShift
    ? `<div class="law-custody-shift">🗳 ${a.custodyShift}</div>`
    : "";
  const tech = a.kind === "tech";
  const detailToggle = tech
    ? '<button type="button" class="ba-detail-toggle" data-coach-act="details" aria-expanded="false" aria-controls="baDetails">详情</button>'
    : "";
  const mute = '<div class="ba-foot"><button type="button" class="ba-mute" data-coach-act="mute">教学期不再自动弹出（可在暂停菜单重置引导）</button></div>';
  return (
    `<div class="ba-head">` +
    `<div class="ba-title-wrap">${tech ? "" : `<span class="ba-badge tone-${a.tone}">${a.badge}</span>`}<strong>${a.title}</strong></div>` +
    detailToggle +
    `<button type="button" class="ba-close" data-coach-act="ok" aria-label="关闭分析框">×</button>` +
    `</div>` +
    (tech
      ? `<div class="ba-brief"><div class="ba-pros"><b>收益</b>${a.pros[0]}</div><div class="ba-cons"><b>代价</b>${a.cons[0]}</div></div>`
      : "") +
    `<div id="baDetails" class="ba-body"${tech ? " hidden" : ""}>` +
    shiftHtml +
    `<div class="ba-grid">` +
    `<div class="ba-col ba-pros"><strong>✅ 利（本次收益）</strong><ul>${prosHtml}</ul></div>` +
    `<div class="ba-col ba-cons"><strong>⚠ 弊（代价与风险）</strong><ul>${consHtml}</ul></div>` +
    `</div>` +
    `<p class="ba-mech"><b>💡 机制点拨：</b>${a.mechanism}</p>` +
    mute +
    `</div>` +
    `<div class="ba-actions">` +
    `<button type="button" data-coach-act="undo" class="${a.recommendUndo ? "ba-btn primary" : "ba-btn"}">${undoLabel}</button>` +
    `<button type="button" data-coach-act="ok" class="${a.recommendUndo ? "ba-btn" : "ba-btn primary"}">${okLabel}</button>` +
    `</div>`
  );
}

let activeHandlers: {
  onUndo: () => void;
  onMute: () => void;
  onClose?: () => void;
} | null = null;
let listenersBound = false;

function getDialogEl(): HTMLElement | null {
  return typeof document !== "undefined"
    ? document.getElementById("buildAnalysisDialog")
    : null;
}

export function closeBuildAnalysisDialog(): void {
  const el = getDialogEl();
  if (el && !el.hidden) {
    el.hidden = true;
    el.innerHTML = "";
  }
  activeHandlers = null;
}

function ensureGlobalListeners(): void {
  if (listenersBound || typeof document === "undefined") return;
  listenersBound = true;
  document.addEventListener(
    "pointerdown",
    (e) => {
      const el = getDialogEl();
      if (!el || el.hidden) return;
      const target = e.target as Node | null;
      if (target && el.contains(target)) return;
      closeBuildAnalysisDialog();
    },
    true,
  );
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    const modal = document.querySelector("dialog");
    if (modal?.open) return;
    const el = getDialogEl();
    if (!el || el.hidden) return;
    closeBuildAnalysisDialog();
  });
}

export function openBuildAnalysisDialog(
  a: BuildChoiceAnalysis,
  handlers: { onUndo: () => void; onMute: () => void; onClose?: () => void },
): void {
  const el = getDialogEl();
  if (!el) return;
  ensureGlobalListeners();
  activeHandlers = handlers;
  el.className = `build-analysis-dialog kind-${a.kind ?? "build"} tone-${a.tone}`;
  el.innerHTML = renderBuildAnalysisDialogHtml(a);
  el.hidden = false;
  el.scrollTop = 0;
  el.onclick = (e) => {
    const act = (e.target as HTMLElement).closest<HTMLElement>(
      "[data-coach-act]",
    )?.dataset.coachAct;
    if (!act) return;
    e.stopPropagation();
    if (act === "details") {
      const toggle = el.querySelector<HTMLButtonElement>(".ba-detail-toggle")!;
      const body = el.querySelector<HTMLElement>(".ba-body")!;
      const brief = el.querySelector<HTMLElement>(".ba-brief")!;
      const expand = body.hidden;
      body.hidden = !expand;
      brief.hidden = expand;
      body.scrollTop = 0;
      toggle.setAttribute("aria-expanded", String(expand));
      toggle.textContent = expand ? "收起" : "详情";
      return;
    }
    const h = activeHandlers;
    closeBuildAnalysisDialog();
    if (act === "undo") h?.onUndo();
    else if (act === "mute") h?.onMute();
    else h?.onClose?.();
  };
}
