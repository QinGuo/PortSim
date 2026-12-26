import type { City } from "./society.ts";
import { ensureApex } from "./apex.ts";

export type CradleOfferId =
  | "grid_arbitrage"
  | "strike_pacify"
  | "port_autopilot"
  | "fiscal_bailout";

export interface CradleOfferSpec {
  id: CradleOfferId;
  name: string;
  triggerCopy: string;
  perkCopy: string;
  priceCopy: string;
  weeks: number;
  instantCash: number;
  lockMinAi: number;
}

export interface CradleOpsState {
  activeOffer: { id: CradleOfferId; weeksLeft: number } | null;
  offersAccepted: number;
  lastOfferDay: number;
  activeDrift: { kind: "throughput_bias" | "quota_skim"; detectedDay: number } | null;
  vetoedCount: number;
  pacifiedDay: number;
}

export interface CradleOpsDelta {
  watts: number;
  capacity: number;
  cargo: number;
  output: number;
  spending: number;
  rights: number;
  mood: number;
  voteBias: number;
}

export const CRADLE_OFFERS: readonly CradleOfferSpec[] = [
  {
    id: "grid_arbitrage",
    name: "峰谷储能借调协议",
    triggerCopy: "监测到供电余量吃紧，我可以跨海调入缓冲电力。",
    perkCopy: "2 周供电 +8 · 立得资金 +15",
    priceCopy: "耦合 +1 · 商户托管倾向 +2%",
    weeks: 2,
    instantCash: 15,
    lockMinAi: 0,
  },
  {
    id: "fiscal_bailout",
    name: "预支港务周转金",
    triggerCopy: "账面现金偏低，我可按未来运力贴现垫付周转款。",
    perkCopy: "立得资金 +70",
    priceCopy: "2 周算力 −4 · 耦合 +1",
    weeks: 2,
    instantCash: 70,
    lockMinAi: 0,
  },
  {
    id: "port_autopilot",
    name: "无人泊位全频托管",
    triggerCopy: "将装卸节拍交给我统一排布，立即突破吞吐瓶颈。",
    perkCopy: "2 周货运 +4 箱 · 产值 +25",
    priceCopy: "锁最低 AI ≥L3（2 周）· 耦合 +1",
    weeks: 2,
    instantCash: 0,
    lockMinAi: 3,
  },
  {
    id: "strike_pacify",
    name: "算法调解与情绪抚平",
    triggerCopy: "检测到街坊不满或请愿升级，我可投放补贴并暂缓冲突。",
    perkCopy: "立得资金 +25 · 民意 +6%（标记本周缓和）",
    priceCopy: "自主权 −4 · 锁最低 AI ≥L3 · 耦合 +1",
    weeks: 2,
    instantCash: 25,
    lockMinAi: 3,
  },
];

const ZERO_DELTA: CradleOpsDelta = {
  watts: 0,
  capacity: 0,
  cargo: 0,
  output: 0,
  spending: 0,
  rights: 0,
  mood: 0,
  voteBias: 0,
};

export function defaultCradleOps(): CradleOpsState {
  return {
    activeOffer: null,
    offersAccepted: 0,
    lastOfferDay: 0,
    activeDrift: null,
    vetoedCount: 0,
    pacifiedDay: 0,
  };
}

export function isCradleOpsUntouched(op?: CradleOpsState): boolean {
  if (!op) return true;
  return (
    !op.activeOffer &&
    !op.activeDrift &&
    op.offersAccepted === 0 &&
    op.vetoedCount === 0
  );
}

export function getCradleOfferSpec(id?: string): CradleOfferSpec | undefined {
  return CRADLE_OFFERS.find((o) => o.id === id);
}

export function suggestSituationalOffer(
  c: City,
  r: { watts: number; remaining: number },
  hasPendingPetition = false,
): CradleOfferSpec | null {
  if (![0, 3, 4].includes(c.mode)) return null;
  if (c.cradleOps?.activeOffer) return null;
  if (c.cash < 85) return CRADLE_OFFERS.find((o) => o.id === "fiscal_bailout") ?? null;
  if (r.watts <= 3) return CRADLE_OFFERS.find((o) => o.id === "grid_arbitrage") ?? null;
  if (hasPendingPetition) return CRADLE_OFFERS.find((o) => o.id === "strike_pacify") ?? null;
  if (c.ai >= 2 || r.remaining >= 4) {
    return CRADLE_OFFERS.find((o) => o.id === "port_autopilot") ?? null;
  }
  return null;
}

export function acceptSituationalOffer(
  c: City,
  offerId: CradleOfferId,
): { city: City; ok: boolean; notice: string } {
  if (![0, 3, 4].includes(c.mode)) {
    return { city: c, ok: false, notice: "当前模式不支持《摇篮》主动提案" };
  }
  const spec = getCradleOfferSpec(offerId);
  if (!spec) return { city: c, ok: false, notice: "未知提案" };
  const prev = c.cradleOps ?? defaultCradleOps();
  if (prev.activeOffer) {
    return { city: c, ok: false, notice: "已有生效中的《摇篮》临时提案" };
  }
  const nextOps: CradleOpsState = {
    ...prev,
    activeOffer: { id: offerId, weeksLeft: spec.weeks },
    offersAccepted: prev.offersAccepted + 1,
    lastOfferDay: c.day,
    pacifiedDay: offerId === "strike_pacify" ? c.day : prev.pacifiedDay,
  };
  const apex = ensureApex(c);
  apex.cradle.coupling = Math.min(6, apex.cradle.coupling + 1);
  if (spec.lockMinAi > 0) {
    apex.cradle.minAi = Math.max(apex.cradle.minAi, spec.lockMinAi);
    apex.cradle.pactWeeksLeft = Math.max(apex.cradle.pactWeeksLeft, spec.weeks);
  }
  return {
    city: {
      ...c,
      apex,
      cradleOps: nextOps,
      ai: spec.lockMinAi > 0 ? Math.max(c.ai, spec.lockMinAi) : c.ai,
      cash: c.cash + spec.instantCash,
    },
    ok: true,
    notice: `已接受《${spec.name}》：${spec.perkCopy}（耦合 ${apex.cradle.coupling}/6）`,
  };
}

export function canVetoCradleDrift(c: City): boolean {
  return Boolean(
    c.cradleOps?.activeDrift && (c.laws[7] || c.tech.includes(11)),
  );
}

export function vetoCradleDrift(
  c: City,
): { city: City; ok: boolean; notice: string } {
  const prev = c.cradleOps;
  if (!prev?.activeDrift) {
    return { city: c, ok: false, notice: "当前未检测到目标漂移" };
  }
  if (!c.laws[7] && !c.tech.includes(11)) {
    return {
      city: c,
      ok: false,
      notice: "需启用《独立审计》或解锁《人工演练》才能驳回优化日志",
    };
  }
  const apex = ensureApex(c);
  apex.cradle.coupling = Math.max(0, apex.cradle.coupling - 1);
  const nextOps: CradleOpsState = {
    ...prev,
    activeDrift: null,
    vetoedCount: prev.vetoedCount + 1,
  };
  return {
    city: { ...c, apex, cradleOps: nextOps },
    ok: true,
    notice: `审计驳回《摇篮》目标漂移！永久自主权 +4，耦合降至 ${apex.cradle.coupling}/6。`,
  };
}

export function evaluateCradleOpsDelta(c: City): CradleOpsDelta {
  if (isCradleOpsUntouched(c.cradleOps)) return ZERO_DELTA;
  const op = c.cradleOps!;
  let watts = 0;
  let capacity = 0;
  let cargo = 0;
  let output = 0;
  let spending = 0;
  let rights = 0;
  let mood = 0;
  let voteBias = 0;

  if (op.activeOffer && op.activeOffer.weeksLeft > 0) {
    switch (op.activeOffer.id) {
      case "grid_arbitrage":
        watts += 8;
        voteBias += 2;
        break;
      case "fiscal_bailout":
        capacity -= 4;
        break;
      case "port_autopilot":
        cargo += 4;
        output += 25;
        break;
      case "strike_pacify":
        mood += 6;
        rights -= 4;
        break;
    }
  }
  if (op.activeDrift) {
    cargo += 1;
    output += 12;
    spending -= 4;
    rights -= 3;
    voteBias += 2;
  }
  rights += Math.min(8, op.vetoedCount * 4);
  return { watts, capacity, cargo, output, spending, rights, mood, voteBias };
}

export function settleCradleOpsWeek(
  c: City,
): { cradleOps: CradleOpsState | undefined; note: string } {
  const prev = c.cradleOps;
  const touched =
    !isCradleOpsUntouched(prev) ||
    (c.apex?.cradle.pactsAccepted ?? 0) > 0;
  if (!touched) return { cradleOps: prev, note: "" };
  const next: CradleOpsState = prev
    ? structuredClone(prev)
    : defaultCradleOps();
  const notes: string[] = [];

  if (next.activeOffer) {
    next.activeOffer.weeksLeft -= 1;
    if (next.activeOffer.weeksLeft <= 0) {
      const sp = getCradleOfferSpec(next.activeOffer.id);
      next.activeOffer = null;
      if (sp) notes.push(`《${sp.name}》期满`);
    }
  }

  // Goal Drift spawns only when player engaged with Cradle pacts/offers AND lacks Audit at high AI.
  const engaged =
    next.offersAccepted > 0 || (c.apex?.cradle.pactsAccepted ?? 0) > 0;
  if (
    c.mode === 0 &&
    !next.activeDrift &&
    c.ai >= 4 &&
    !c.laws[7] &&
    engaged
  ) {
    next.activeDrift = {
      kind: c.ai === 5 ? "quota_skim" : "throughput_bias",
      detectedDay: c.day + 1,
    };
    notes.push("检测到《摇篮》目标漂移（开独立审计可驳回）");
  }

  return { cradleOps: next, note: notes.join(" · ") };
}

export function computeCradleVisual(c: City): {
  droneCount: number;
  driftAlert: boolean;
  audited: boolean;
} {
  const coupling = c.apex?.cradle.coupling ?? 0;
  const hasOffer = Boolean(c.cradleOps?.activeOffer);
  const hasPact = (c.apex?.cradle.pactWeeksLeft ?? 0) > 0;
  const driftAlert = Boolean(c.cradleOps?.activeDrift);
  const audited = Boolean(c.laws[7] || c.tech.includes(11));

  if (c.ai < 3 && coupling < 2 && !hasOffer && !hasPact && !driftAlert) {
    return { droneCount: 0, driftAlert: false, audited };
  }
  const droneCount = Math.min(
    4,
    2 + (c.ai >= 4 ? 1 : 0) + (coupling >= 4 || driftAlert ? 1 : 0),
  );
  return { droneCount, driftAlert, audited };
}

export function renderCradleOpsSection(
  c: City,
  r: { watts: number; remaining: number },
  hasPendingPetition = false,
): string {
  const op = c.cradleOps ?? defaultCradleOps();
  const activeSpec = getCradleOfferSpec(op.activeOffer?.id);
  const offer = suggestSituationalOffer(c, r, hasPendingPetition);
  const canVeto = canVetoCradleDrift(c);

  let html = `<div class="dock-subhead">《摇篮》主动提案与审计日志</div>`;
  if (op.activeDrift) {
    html +=
      `<div class="dock-card warn">` +
      `<strong>⚠ 检测到目标漂移（第 ${op.activeDrift.detectedDay} 周）</strong>` +
      `<small>《摇篮》擅自压低民生消费配额以换取高产值（产值 +12 / 消费 −4 / 自主 −3 / 托管意愿 +2%）。</small>` +
      `<button type="button" data-cmd="vetoDrift" class="primary" ${canVeto ? "" : "disabled"}>` +
      `${canVeto ? "🛡 审计驳回（自主永久 +4 · 耦合 −1）" : "需《独立审计》或《人工演练》方可驳回"}` +
      `</button></div>`;
  }
  if (op.activeOffer && activeSpec) {
    html +=
      `<div class="dock-card active">` +
      `<strong>🤖 生效提案：${activeSpec.name}（剩 ${op.activeOffer.weeksLeft} 周）</strong>` +
      `<small>${activeSpec.perkCopy}｜代价：${activeSpec.priceCopy}</small>` +
      `</div>`;
  } else if (offer) {
    html +=
      `<div class="dock-card cradle-offer">` +
      `<strong>🤖 主动提案 · ${offer.name}</strong>` +
      `<small>“${offer.triggerCopy}”</small>` +
      `<small>收益：${offer.perkCopy}｜代价：${offer.priceCopy}</small>` +
      `<button type="button" data-cmd="acceptCradleOffer" data-arg="${offer.id}" class="dark">接受《摇篮》提案</button>` +
      `</div>`;
  } else {
    html += `<p class="dock-note">当前系统保持安静；当财政偏紧、电力紧张或 AI ≥ L2 时，《摇篮》将主动递出交换提案。</p>`;
  }
  if (op.vetoedCount > 0) {
    html += `<p class="dock-note">已累计审计驳回 <b>${op.vetoedCount}</b> 次漂移（自主权 +${Math.min(8, op.vetoedCount * 4)}）。</p>`;
  }
  return html;
}
