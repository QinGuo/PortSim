import { areas, cities, deals, economy, type City } from "./society.ts";
import { isTreatyExitLockedByLegacy } from "./legacy.ts";

export type TreatyTier = 0 | 1 | 2;
export type RenewalDecision = "none" | "renewed" | "migrated" | "rejected";

export interface TreatyRecord {
  cityIdx: number;
  tier: TreatyTier;
  signedDay: number;
  lastActionDay: number;
  renewalDecision: RenewalDecision;
  rejectionCount: number;
  exitCount: number;
  exitFeesPaid: number;
}

export interface TreatyLedger {
  records: [TreatyRecord, TreatyRecord, TreatyRecord];
}

export interface TreatyVisualState {
  visible: boolean;
  lensCity: number;
  tiers: [number, number, number];
  alertCity: number;
  label: string;
}

export interface CityTreatySpec {
  cityIdx: number;
  name: string;
  landmark: string;
  offerTitle: string;
  whySign: string;
  whyRefuse: string;
  beneficiaries: string;
  payerSummary: string;
  dataPortability: string;
  terminator: string;
  replacementFacility: string;
  outageFloor: string;
  renewalTip: string;
}

export const TREATY_SPECS: [CityTreatySpec, CityTreatySpec, CityTreatySpec] = [
  {
    cityIdx: 0,
    name: "北辰城",
    landmark: "敲钟尖塔与十二座冷却塔",
    offerTitle: "跨海夜诊医疗云",
    whySign: "小医院能整夜接诊，独自值班的医生有了后援（健康 +14）。",
    whyRefuse: "退出统一调度前须找到接班人；普通合约断网停诊，无退出权退约需付 25 迁移费。",
    beneficiaries: "老年居民、独自值夜班的医生、需要复诊的林伯",
    payerSummary: "财政周费 6（普通）/ 12（本地托管）；断网转诊居民自付 +5",
    dataPortability: "普通合约仅可带走病历摘要；本地托管保留完整诊疗与值班日志",
    terminator: "理事长单方排班（无退出权时）；立《迁移与退出》后由市民与医院共同终止",
    replacementFacility: "邻近算力站的本地医院，或已研发「离线模型」",
    outageFloor: "本地双网可保基础接诊；单网且无备用时断网即停夜诊",
    renewalTip: "第 7、13 周续约窗口：确认医院是否有独立接班与本地托管",
  },
  {
    cityIdx: 1,
    name: "星河洲",
    landmark: "岛链与莫比乌斯竞价塔",
    offerTitle: "“牧群”算力与远洋订单",
    whySign: "三名学徒用借来的算力就能接第一笔远洋订单（算力 +16）。",
    whyRefuse: "图纸可以带走，客户关系与维修认证要重新积累；过度依赖时退约会出现负算力。",
    beneficiaries: "青年学生、学徒工坊、远洋修船订单组",
    payerSummary: "财政周费 6（普通）/ 12（本地托管）；立《数据授权》减少 4 外包算力",
    dataPortability: "船体图纸归本地；客户关系与维修认证锁在洲际竞价塔",
    terminator: "星河洲平台方；立《迁移与退出》后可免 25 迁移费撤出",
    replacementFacility: "本地算力站集群、工坊或「离线模型」（+6 算力）",
    outageFloor: "断网时普通合约清零；本地托管可维持远洋算力接入",
    renewalTip: "第 7、13 周续约窗口：核算退约后剩余算力是否被锁成负数",
  },
  {
    cityIdx: 2,
    name: "晴沙港",
    landmark: "暖红色垂直瀑布塔",
    offerTitle: "观影补贴与民生平台订单",
    whySign: "当天到账的观影补贴，交租家庭不用等月底，老周也可安心休息（居民收入 +14）。",
    whyRefuse: "奖励翻倍时段易撞上维修课，培训班空了半间；普通合约自主权 −6。",
    beneficiaries: "当月交租家庭、早餐街消费客流、轮休的夜班工人",
    payerSummary: "财政周费 4（普通）/ 10（本地托管）；隐性代价为培训出勤与长期自主权",
    dataPortability: "消费收据归住户；推荐权重与补贴积分留在平台",
    terminator: "民生基金主任 / 平台运营方；无退出权退约需付 25 迁移费",
    replacementFacility: "公共服务、全民分红、职业培训与社区合作社",
    outageFloor: "无补贴周仍保基本街区消费，但住户结余需靠工资与分红托底",
    renewalTip: "第 7、13 周续约窗口：复核奖励时段是否持续挤压维修课与船班",
  },
];

export const TIER_NAMES = ["退出", "普通", "本地托管"] as const;
const RENEWAL_NAMES: Record<RenewalDecision, string> = {
  none: "未复核",
  renewed: "已续约",
  migrated: "已迁移本地托管",
  rejected: "已拒签 / 退约",
};

export function defaultTreaties(): TreatyLedger {
  return {
    records: [
      {
        cityIdx: 0,
        tier: 0,
        signedDay: 0,
        lastActionDay: 0,
        renewalDecision: "none",
        rejectionCount: 0,
        exitCount: 0,
        exitFeesPaid: 0,
      },
      {
        cityIdx: 1,
        tier: 0,
        signedDay: 0,
        lastActionDay: 0,
        renewalDecision: "none",
        rejectionCount: 0,
        exitCount: 0,
        exitFeesPaid: 0,
      },
      {
        cityIdx: 2,
        tier: 0,
        signedDay: 0,
        lastActionDay: 0,
        renewalDecision: "none",
        rejectionCount: 0,
        exitCount: 0,
        exitFeesPaid: 0,
      },
    ],
  };
}

export function isRenewalWindow(day: number): boolean {
  return day === 7 || day === 13;
}

export interface CityTreatyInspection {
  spec: CityTreatySpec;
  tier: TreatyTier;
  isLegacyMissing: boolean;
  record: TreatyRecord | null;
  servedLots: { area: number; lot: number; label: string }[];
  exitCost: number;
  dailyFee: number;
  remainingAfterExit: number;
  forcedQuotaLock: boolean;
  whoLosesFirst: string;
  exitClassification: string;
  networkSummary: string;
  canLocalFallback: boolean;
}

function liveGrid(c: City): number[] {
  return c.grid.map((k, i) => (c.off[i] ? -1 : k));
}

function adj(i: number): number[] {
  const a = i % 4,
    b = Math.floor(i / 4);
  return Array.from({ length: 12 }, (_, k) => k)
    .filter((k) => Math.abs((k % 4) - a) + Math.abs(Math.floor(k / 4) - b) === 1)
    .map((j) => j + i - (i % 12));
}

export function hasMicrogridRetrofit(c: City): boolean {
  const rets = c.evo?.retrofits;
  if (!rets) return false;
  for (const [locStr, rid] of Object.entries(rets)) {
    const loc = Number(locStr);
    if (!Number.isInteger(loc) || c.off[loc] || c.grid[loc] < 0) continue;
    if (rid === "grid_micro") return true;
  }
  return false;
}

export function treatyExitFee(c: City, tier: number): number {
  if (tier !== 1 || c.laws[8]) return 0;
  return hasMicrogridRetrofit(c) ? 15 : 25;
}

export function inspectCityTreaty(
  c: City,
  cityIdx: number,
): CityTreatyInspection {
  const spec = TREATY_SPECS[cityIdx] ?? TREATY_SPECS[0];
  const tier = (c.contracts[cityIdx] ?? 0) as TreatyTier;
  const isLegacyMissing = !c.treaties;
  const record = c.treaties?.records[cityIdx] ?? null;
  const g = liveGrid(c);
  const r = economy(c);

  const servedLots: { area: number; lot: number; label: string }[] = [];
  const pushLots = (kinds: number[], fallbackArea: number, fallbackLot: number, fallbackLabel: string) => {
    g.forEach((k, i) => {
      if (kinds.includes(k)) {
        const a = Math.floor(i / 12),
          l = i % 12;
        servedLots.push({
          area: a,
          lot: l,
          label: `${areas[a]} #${l + 1}`,
        });
      }
    });
    if (servedLots.length === 0) {
      servedLots.push({ area: fallbackArea, lot: fallbackLot, label: fallbackLabel });
    }
  };

  let canLocalFallback = false;
  let whoLosesFirst = "";
  let networkSummary = "";

  if (cityIdx === 0) {
    pushLots([5], 0, 4, "旧港 #5（医院预留位）");
    canLocalFallback =
      g.some((k, i) => k === 5 && adj(i).some((j) => g[j] === 0)) ||
      c.tech.includes(5);
    whoLosesFirst = canLocalFallback
      ? "本地医院具备邻站/离线切换，退约期间可先保急诊与基础值班"
      : "值夜班医生与复诊老年居民最先失去跨海后援，需补邻站医院或离线模型";
    networkSummary = canLocalFallback
      ? "双网可切换"
      : tier === 1
        ? "北辰单网·无备份"
        : tier === 2
          ? "本地托管"
          : "仅本地日诊";
  } else if (cityIdx === 1) {
    pushLots([0, 6, 10], 0, 6, "旧港 #7（工坊 / 算力区）");
    canLocalFallback = g.some((k) => k === 0) || c.tech.includes(5);
    whoLosesFirst = canLocalFallback
      ? "船体图纸保留在本地，但远洋客户关系与认证需重新积累"
      : "学徒工坊与科研算力最先受阻，缺本地站会直接断单";
    networkSummary =
      tier === 1
        ? "牧群单网·客户锁定"
        : tier === 2
          ? "牧群托管·认证可迁"
          : canLocalFallback
            ? "本地算力·图纸自持"
            : "无外协算力";
  } else {
    pushLots([1, 8, 9], 0, 1, "旧港 #2（早餐街）");
    canLocalFallback = c.laws[1] || c.laws[2] || c.laws[9];
    whoLosesFirst = canLocalFallback
      ? "公共服务/分红可托底，退约只减少平台观影补贴与排期联动"
      : "当月交租家庭与早市客流最先感到现金减少，但可恢复晚间培训出勤";
    networkSummary =
      tier === 1
        ? "晴沙单网·撞期培训"
        : tier === 2
          ? "晴沙托管·补贴保底"
          : "本地集市·无补贴依赖";
  }

  const exitCost = treatyExitFee(c, tier);
  const dailyFee = tier === 0 ? 0 : [6, 6, 4][cityIdx] + (tier === 2 ? 6 : 0);
  const cloudLoss =
    cityIdx === 1 && tier > 0 ? Math.max(0, 16 - (c.laws[6] ? 4 : 0)) : 0;
  const remainingAfterExit = r.remaining - cloudLoss;
  const forcedQuotaLock = cityIdx === 1 && tier > 0 && remainingAfterExit < 0;

  let exitClassification = "自由退出";
  if (forcedQuotaLock) {
    exitClassification = `强制配额锁（退约后余算 ${remainingAfterExit}，即使 AI=L${c.ai} 亦无法直接撤出）`;
  } else if (exitCost > 0) {
    exitClassification = `高成本退出（无退出权，需付迁移费 ${exitCost}）`;
  } else if (!canLocalFallback && tier === 1) {
    exitClassification = "低替代退出（缺本地接替设施，退约即停服务）";
  } else if (tier === 2) {
    exitClassification = "托管可迁移（数据与日志可带走，免迁移费）";
  } else if (tier === 0) {
    exitClassification = "未签约 / 已退出";
  }

  return {
    spec,
    tier,
    isLegacyMissing,
    record,
    servedLots,
    exitCost,
    dailyFee,
    remainingAfterExit,
    forcedQuotaLock,
    whoLosesFirst,
    exitClassification,
    networkSummary,
    canLocalFallback,
  };
}

export function applyTreatyMapLens(
  c: City,
  area: number,
  lensCity: number,
  marks: string[],
  links: [number, number, number][],
) {
  if (c.mode !== 0 || lensCity < 0 || lensCity > 2) return;
  const base = area * 12;
  const g = c.grid.slice(base, base + 12);
  const live = g.map((k, i) => (c.off[base + i] ? -1 : k));
  const tier = (c.contracts[lensCity] ?? 0) as TreatyTier;
  const hub = live.indexOf(0);
  const adjLocal = (i: number) => {
    const a = i % 4,
      b = Math.floor(i / 4);
    return Array.from({ length: 12 }, (_, k) => k).some(
      (k) =>
        Math.abs((k % 4) - a) + Math.abs(Math.floor(k / 4) - b) === 1 &&
        live[k] === 0,
    );
  };
  const connect = (a: number, b: number, col: number) => {
    if (a >= 0 && a !== b) links.push([a, b, col]);
  };

  if (lensCity === 0) {
    live.forEach((k, i) => {
      if (k !== 5) return;
      const local = adjLocal(i) || c.tech.includes(5);
      if (local && tier === 2) {
        marks[i] = "本地托管·可迁移";
        connect(hub, i, 0x52e0a4);
      } else if (local) {
        marks[i] = "本地双网·不断诊";
        connect(hub, i, 0x22efea);
      } else if (tier === 1) {
        marks[i] = "北辰单网·退约先停";
        connect(3, i, 0xff6b4a);
      } else if (tier === 2) {
        marks[i] = "北辰托管·有日志";
        connect(3, i, 0xffffff);
      } else {
        marks[i] = "无云无备·仅日诊";
      }
    });
    // Also mark power station / fallback hub clearly so adjacent lots contrast visually
    if (live[3] === 3) marks[3] = "独立电网·应急兜底";
    else if (hub >= 0) marks[hub] = "本地站·双网节点";
  } else if (lensCity === 1) {
    live.forEach((k, i) => {
      if (![0, 6, 10].includes(k)) return;
      if (k === 0) {
        marks[i] = tier === 1 ? "混接牧群·退约核账" : "本地算力·图纸自持";
        return;
      }
      if (tier === 1) {
        marks[i] = "牧群单网·客户锁定";
        connect(hub, i, 0xffbe4f);
      } else if (tier === 2) {
        marks[i] = "牧群托管·认证可迁";
        connect(hub, i, 0x52e0a4);
      } else {
        marks[i] = "本地自营·图纸归己";
      }
    });
  } else if (lensCity === 2) {
    live.forEach((k, i) => {
      if (![1, 8, 9].includes(k)) return;
      if (tier === 1) {
        marks[i] = "晴沙单网·撞期培训";
        connect(1, i, 0xff9a3e);
      } else if (tier === 2) {
        marks[i] = "晴沙托管·补贴保底";
        connect(1, i, 0x52e0a4);
      } else {
        marks[i] = "本地集市·无补贴依赖";
      }
    });
  }
}

export function recordTreatyChange(
  c: City,
  cityIdx: number,
  nextTier: TreatyTier,
  paidFee = 0,
): TreatyLedger {
  const ledger: TreatyLedger = c.treaties
    ? structuredClone(c.treaties)
    : defaultTreaties();
  const rec = ledger.records[cityIdx];
  const prev = rec.tier;
  rec.tier = nextTier;
  rec.lastActionDay = c.day;
  if (nextTier > 0 && prev === 0) {
    rec.signedDay = c.day;
    rec.renewalDecision = "renewed";
  } else if (nextTier === 2 && prev === 1) {
    rec.renewalDecision = "migrated";
  } else if (nextTier === 0 && prev > 0) {
    rec.exitCount += 1;
    rec.exitFeesPaid += paidFee;
    rec.renewalDecision = "rejected";
  }
  return ledger;
}

export function recordTreatyRenewal(
  c: City,
  cityIdx: number,
  action: "renew" | "reject",
): TreatyLedger {
  const ledger: TreatyLedger = c.treaties
    ? structuredClone(c.treaties)
    : defaultTreaties();
  const rec = ledger.records[cityIdx];
  rec.lastActionDay = c.day;
  if (action === "renew") {
    rec.renewalDecision = "renewed";
  } else {
    rec.rejectionCount += 1;
    rec.renewalDecision = "rejected";
  }
  return ledger;
}

export function computeTreatyVisual(
  c: City,
  lensCity = -1,
): TreatyVisualState | undefined {
  if (c.mode !== 0) return undefined;
  const hasContracts = c.contracts.some((v) => v > 0);
  const hasHistory =
    !!c.treaties &&
    c.treaties.records.some(
      (r) =>
        r.lastActionDay > 0 || r.exitCount > 0 || r.rejectionCount > 0,
    );
  if (!hasContracts && !hasHistory && lensCity < 0) return undefined;

  let alertCity = -1;
  for (let i = 0; i < 3; i++) {
    const info = inspectCityTreaty(c, i);
    if (info.forcedQuotaLock || isRenewalWindow(c.day)) {
      if (info.forcedQuotaLock || c.contracts[i] > 0) {
        alertCity = i;
        break;
      }
    }
  }
  const activeLens = lensCity >= 0 && lensCity <= 2 ? lensCity : -1;
  return {
    visible: true,
    lensCity: activeLens,
    tiers: [
      c.contracts[0] ?? 0,
      c.contracts[1] ?? 0,
      c.contracts[2] ?? 0,
    ],
    alertCity,
    label:
      activeLens >= 0
        ? `网络透视 · ${TREATY_SPECS[activeLens].name}`
        : alertCity >= 0
          ? `协定警示 · ${TREATY_SPECS[alertCity].name}`
          : "海湾协定中继站",
  };
}

export function treatyYearbookSummary(c: City): string {
  if (!c.treaties) {
    const active = c.contracts
      .map((v, i) => (v > 0 ? `${cities[i]}(${TIER_NAMES[v]})` : ""))
      .filter(Boolean);
    return active.length
      ? `${active.join("、")} · 签约/续约记录：待核实（旧版存档）`
      : "签约/续约记录：待核实（旧版存档）";
  }
  return c.treaties.records
    .map((r, i) => {
      const state = TIER_NAMES[c.contracts[i] ?? 0];
      const extra =
        r.exitCount > 0
          ? `退约 ${r.exitCount} 次`
          : r.rejectionCount > 0
            ? `拒签 ${r.rejectionCount} 次`
            : RENEWAL_NAMES[r.renewalDecision];
      return `${cities[i]}：${state}（${extra}）`;
    })
    .join(" · ");
}

const signed = (n: number) => (n > 0 ? "+" + n : String(n));
const btn = (key: string, text: string, cls = "", disabled = false) =>
  `<button data-cmd="${key}" class="${cls}" ${disabled ? "disabled" : ""}>${text}</button>`;
const line = (name: string, text: string) =>
  `<blockquote><strong>${name}</strong>${text}</blockquote>`;
const row = (a: string, b: string) =>
  `<div class="row"><span>${a}</span><b>${b}</b></div>`;

export function renderTradeModal(c: City, treatyLens = -1): string {
  const r = economy(c);
  const windowHint = isRenewalWindow(c.day)
    ? line("本周续约窗口（第 " + c.day + " 周）", "请复核在签合约的本地接替与退出代价，可选择续约、迁往本地托管或退约。")
    : "";
  return (
    `<h1>海湾协定 · 谁能退出</h1>` +
    line(
      "临湾市 · 对外事务",
      "普通合约在云端中断周失效，降低自主权。加签本地托管每周多付 6，断网可用。解除普通合约需 25 迁移费，有退出权可免。相邻两栋楼可能接在不同网络上。",
    ) +
    windowHint +
    cities
      .map((n, i) => {
        const info = inspectCityTreaty(c, i);
        const recText = info.isLegacyMissing
          ? "签约与续约记录：待核实（旧版存档）"
          : `签约周：${info.record?.signedDay ? "第 " + info.record.signedDay + " 周" : "未签"} · 复核：${RENEWAL_NAMES[info.record?.renewalDecision ?? "none"]}`;
        return (
          `<h3>${n} · ${info.spec.offerTitle}</h3>` +
          `<p>${deals[i]}<br><small>${info.networkSummary} · ${info.exitClassification}<br>${recText}${isTreatyExitLockedByLegacy(c, i) ? "<br>传承长约锁定期至第 7 周（立《迁移与退出》可提前解约）" : ""}</small></p>` +
          `<div class="wards">` +
          ["退出", "普通", "本地托管"]
            .map((a, v) =>
              btn(
                "deal" + i + v,
                a,
                c.contracts[i] === v ? "dark" : "",
                (v === 0 && isTreatyExitLockedByLegacy(c, i)) ||
                  (c.contracts[i] === 1 && v !== 1 && !c.laws[8] && c.cash < 25),
              ),
            )
            .join("") +
          `</div>` +
          `<div class="pairs">` +
          btn("exitPreview" + i, "核查条款 / 退出预览", info.forcedQuotaLock ? "primary" : "") +
          btn(
            "mapTreaty" + i,
            treatyLens === i ? "关闭地图网络标注" : "地图查看受益与网络",
            treatyLens === i ? "dark" : "",
          ) +
          `</div>` +
          btn("lookCity" + i, "远眺" + n + "天际线")
        );
      })
      .join("") +
    `<p>预计周收支 ${signed(r.budget)} · 剩余算力 ${r.remaining} · 当前 AI 委托 L${c.ai}</p>`
  );
}

export function renderTreatyDetailModal(
  c: City,
  cityIdx: number,
  treatyLens = -1,
): string {
  const info = inspectCityTreaty(c, cityIdx);
  const s = info.spec;
  const r = economy(c);
  const rec = info.record;
  return (
    `<h1>${s.name} · ${s.offerTitle}</h1>` +
    `<p>远景地标：${s.landmark} · 当前状态：<b>${TIER_NAMES[info.tier]}</b>（AI 委托 L${c.ai}）</p>` +
    line("为什么值得签", s.whySign) +
    line("为什么值得拒绝", s.whyRefuse) +
    `<h2>六项合同证据核查</h2>` +
    line("受益地块", info.servedLots.map((x) => x.label).join("、")) +
    line("实际受益者", s.beneficiaries) +
    line("实际付款者", s.payerSummary) +
    line("数据带走范围", s.dataPortability) +
    line("终止权人", s.terminator) +
    line("接替与中断保底", `${s.replacementFacility}；${s.outageFloor}`) +
    `<h2>退出预览与强制配额检测</h2>` +
    row("退约迁移费", info.exitCost > 0 ? `需付 ${info.exitCost}` : "0（免迁移费）") +
    row("当前周费", String(info.dailyFee)) +
    row("退约后剩余算力", String(info.remainingAfterExit)) +
    row("退出分类", info.exitClassification) +
    line("退出后谁先失去服务", info.whoLosesFirst) +
    (info.forcedQuotaLock
      ? line(
          "强制配额锁警示",
          `当前即使 AI 委托仅 L${c.ai}，撤出星河洲「牧群」算力后剩余算力为 ${info.remainingAfterExit}，系统无法无痛退出。请先建本地算力站、研发离线模型或调低算力配额。`,
        )
      : "") +
    `<h2>签约、续约与拒签记录</h2>` +
    (info.isLegacyMissing
      ? line("旧版存档", "签约周、续约与拒签次数：待核实（不补造历史，不改写原存档）")
      : row(
          "历史记录",
          `签约：${rec?.signedDay ? "第 " + rec.signedDay + " 周" : "无"} · 续约状态：${RENEWAL_NAMES[rec?.renewalDecision ?? "none"]} · 拒签 ${rec?.rejectionCount ?? 0} 次 · 退约 ${rec?.exitCount ?? 0} 次`,
        )) +
    `<p>${s.renewalTip}</p>` +
    `<div class="pairs">` +
    btn("renewTreaty" + cityIdx, "记录续约复核", "dark") +
    btn("rejectTreaty" + cityIdx, "记录拒签理由") +
    `</div>` +
    btn(
      "mapTreaty" + cityIdx,
      treatyLens === cityIdx ? "关闭地图网络标注" : "在三维地图点亮相邻网络差异",
      "primary",
    ) +
    btn("lookCity" + cityIdx, "隔海远眺" + s.name + "天际线") +
    btn("trade", "返回海湾协定总览") +
    `<p>预计周收支 ${signed(r.budget)} · 剩余算力 ${r.remaining}</p>`
  );
}
