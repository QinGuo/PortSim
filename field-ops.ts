import { areas, cities, deals, delegates, type City } from "./society.ts";
import { detectLiveCombos } from "./apex.ts";
import {
  ROUTE_LABELS,
  isFoundryUntouched,
  pendingHullTrial,
} from "./foundry.ts";
import { CLASH_SPECS, clashVoiceIds } from "./civic-clash.ts";
import { renderDialogueVoiceButton, renderVoiceButton } from "./voices.ts";
import { getStandardAct } from "./narrative.ts";

export type LongTermEvidenceId =
  | "park_blindspot"
  | "apprentice_record"
  | "harbor_screens"
  | "outage_order"
  | "manual_bench"
  | "long_class";

export interface FieldOpsState {
  remedies: Partial<Record<LongTermEvidenceId, boolean>>;
}

export interface LongTermEvidenceSpec {
  id: LongTermEvidenceId;
  area: number;
  title: string;
  locationLabel: string;
  localX: number;
  localY: number;
  localZ: number;
  evidenceText: string;
  remedyLabel: string;
  remedyEffect: string;
  oneTimeCost: number;
  delta: {
    budget: number;
    rights: number;
    mood: number;
    jobs: number;
    cargo: number;
    science: number;
    wages: number;
    care: number;
    voteBias: number;
  };
  trustBump?: { youth?: number; elder?: number };
}

export interface FieldOpsDelta {
  budget: number;
  rights: number;
  mood: number;
  jobs: number;
  cargo: number;
  science: number;
  wages: number;
  care: number;
  voteBias: number;
}

export interface FieldSpot {
  id: string;
  kind: "combo" | "clash" | "slipway" | "kiosk" | "relay" | "evidence";
  icon: string;
  label: string;
  sub: string;
  tone: "teal" | "amber" | "coral" | "green";
  localX: number;
  localY: number;
  localZ: number;
  evidenceId?: LongTermEvidenceId;
}

export const ZERO_FIELD_DELTA: FieldOpsDelta = {
  budget: 0,
  rights: 0,
  mood: 0,
  jobs: 0,
  cargo: 0,
  science: 0,
  wages: 0,
  care: 0,
  voteBias: 0,
};

export const EVIDENCE_SPECS: readonly LongTermEvidenceSpec[] = [
  {
    id: "park_blindspot",
    area: 2,
    title: "老公园树影盲区",
    locationLabel: "南岸 · 滨海公园树荫",
    localX: 0.4,
    localY: 0.55,
    localZ: 6.25,
    evidenceText: "高委托度下监控覆盖了大半广场，老公园只剩最后一块无镜头树影。",
    remedyLabel: "保留树影盲区",
    remedyEffect: "周财政 −2 · 自主权 +3 · 民意 +2",
    oneTimeCost: 0,
    delta: {
      budget: -2,
      rights: 3,
      mood: 2,
      jobs: 0,
      cargo: 0,
      science: 0,
      wages: 0,
      care: 0,
      voteBias: 0,
    },
  },
  {
    id: "apprentice_record",
    area: 1,
    title: "学徒招聘旧档表",
    locationLabel: "学园湾 · 招聘核验栏",
    localX: -4.2,
    localY: 0.55,
    localZ: 6.2,
    evidenceText: "早年的轻度操作失误仍反复出现在学徒招聘推荐表里，无人复核过期记录。",
    remedyLabel: "缩短留存并开人工申诉",
    remedyEffect: "一次付 15 · 岗位 +2 · 自主 +2 · 青年信任 +4",
    oneTimeCost: 15,
    delta: {
      budget: 0,
      rights: 2,
      mood: 0,
      jobs: 2,
      cargo: 0,
      science: 0,
      wages: 0,
      care: 0,
      voteBias: 0,
    },
    trustBump: { youth: 4 },
  },
  {
    id: "harbor_screens",
    area: 0,
    title: "港湾同频播报屏",
    locationLabel: "旧港 · 码头信息屏",
    localX: 3.2,
    localY: 0.65,
    localZ: 6.35,
    evidenceText: "码头多块公屏循环播放同一份外城口径简报，本地地方台已停更两周。",
    remedyLabel: "采购地方台独立现场报道",
    remedyEffect: "周财政 −3 · 自主权 +4 · 托管盲从 −2%",
    oneTimeCost: 0,
    delta: {
      budget: -3,
      rights: 4,
      mood: 0,
      jobs: 0,
      cargo: 0,
      science: 0,
      wages: 0,
      care: 0,
      voteBias: -2,
    },
  },
  {
    id: "outage_order",
    area: 3,
    title: "停云恢复次序牌",
    locationLabel: "东堤 · 互备母线闸口",
    localX: 7.35,
    localY: 0.65,
    localZ: 1.8,
    evidenceText: "独立电网不足两座时，外城断供后的恢复顺位把诊室排在了港口装卸之后。",
    remedyLabel: "加装医院优先互助母线",
    remedyEffect: "一次付 20 · 医疗 +5 · 长者信任 +4",
    oneTimeCost: 20,
    delta: {
      budget: 0,
      rights: 0,
      mood: 0,
      jobs: 0,
      cargo: 0,
      science: 0,
      wages: 0,
      care: 5,
      voteBias: 0,
    },
    trustBump: { elder: 4 },
  },
  {
    id: "manual_bench",
    area: 0,
    title: "维修间积灰复位台",
    locationLabel: "旧港 · 栈桥维修台",
    localX: -6.8,
    localY: 0.55,
    localZ: 5.8,
    evidenceText: "撤掉夜班后手动复位工位落满灰尘，演练时只剩退休师傅记得接线顺序。",
    remedyLabel: "退休师傅带薪轮岗",
    remedyEffect: "周货运 −1 · 岗位 +3 · 自主 +3（兼作演练备份）",
    oneTimeCost: 0,
    delta: {
      budget: 0,
      rights: 3,
      mood: 0,
      jobs: 3,
      cargo: -1,
      science: 0,
      wages: 0,
      care: 0,
      voteBias: 0,
    },
  },
  {
    id: "long_class",
    area: 1,
    title: "夜校撞期半空教室",
    locationLabel: "学园湾 · 技能夜校门廊",
    localX: 3.6,
    localY: 0.55,
    localZ: 6.2,
    evidenceText: "平台观影奖励翻倍时段恰与维修长课撞车，夜校后排空了一半座位。",
    remedyLabel: "错开补贴时段并发出勤津贴",
    remedyEffect: "一次付 15 · 科研 +2 · 工资 +3 · 青年信任 +3",
    oneTimeCost: 15,
    delta: {
      budget: 0,
      rights: 0,
      mood: 0,
      jobs: 0,
      cargo: 0,
      science: 2,
      wages: 3,
      care: 0,
      voteBias: 0,
    },
    trustBump: { youth: 3 },
  },
];

export function defaultFieldOps(): FieldOpsState {
  return { remedies: {} };
}

export function isFieldOpsUntouched(f?: FieldOpsState): boolean {
  if (!f || !f.remedies) return true;
  return Object.values(f.remedies).every((v) => !v);
}

export function getEvidenceSpec(id: LongTermEvidenceId): LongTermEvidenceSpec | undefined {
  return EVIDENCE_SPECS.find((e) => e.id === id);
}

function isEvidenceTriggered(c: City, id: LongTermEvidenceId): boolean {
  if (c.mode !== 0 || c.day < 7) return false;
  if (c.fieldOps?.remedies?.[id]) return true;
  const islands = c.grid.filter((k, i) => k === 3 && !c.off[i]).length;
  switch (id) {
    case "park_blindspot":
      return c.ai >= 3 && !c.laws[6];
    case "apprentice_record":
      return (c.tech.includes(4) || c.tech.includes(10) || c.ai >= 3) && !c.laws[7];
    case "harbor_screens":
      return (
        c.contracts.filter((x) => x > 0).length >= 2 ||
        Boolean(c.cradleOps?.activeDrift)
      );
    case "outage_order":
      return c.day >= 8 && islands < 2;
    case "manual_bench":
      return c.lost.some(Boolean) && !c.tech.includes(11);
    case "long_class":
      return c.contracts[2] > 0 && c.laws[9];
  }
}

export function inspectLongTermEvidences(c: City) {
  return EVIDENCE_SPECS.map((spec) => ({
    spec,
    triggered: isEvidenceTriggered(c, spec.id),
    remedied: Boolean(c.fieldOps?.remedies?.[spec.id]),
  }));
}

export function applyFieldRemedy(
  c: City,
  id: LongTermEvidenceId,
): { ok: boolean; city: City; notice: string } {
  const spec = getEvidenceSpec(id);
  if (!spec || c.mode !== 0) {
    return { ok: false, city: c, notice: "当前模式不支持此项现场处置。" };
  }
  if (c.fieldOps?.remedies?.[id]) {
    return { ok: false, city: c, notice: `已落实「${spec.remedyLabel}」。` };
  }
  if (spec.oneTimeCost > c.cash) {
    return {
      ok: false,
      city: c,
      notice: `资金不足（需 ${spec.oneTimeCost}）。`,
    };
  }
  const prevOps = c.fieldOps ?? defaultFieldOps();
  const nextOps: FieldOpsState = {
    remedies: { ...prevOps.remedies, [id]: true },
  };
  const nextCivic = c.civic ? { ...c.civic } : undefined;
  if (nextCivic && spec.trustBump) {
    const clamp = (n: number) => Math.max(0, Math.min(100, n));
    if (spec.trustBump.youth) {
      nextCivic.youthTrust = clamp(nextCivic.youthTrust + spec.trustBump.youth);
    }
    if (spec.trustBump.elder) {
      nextCivic.elderTrust = clamp(nextCivic.elderTrust + spec.trustBump.elder);
    }
  }
  return {
    ok: true,
    city: {
      ...c,
      cash: c.cash - spec.oneTimeCost,
      fieldOps: nextOps,
      ...(nextCivic ? { civic: nextCivic } : {}),
    },
    notice: `已落实「${spec.remedyLabel}」（${spec.remedyEffect}）。`,
  };
}

export function evaluateFieldOpsDelta(c: City): FieldOpsDelta {
  if (c.mode !== 0 || isFieldOpsUntouched(c.fieldOps)) return ZERO_FIELD_DELTA;
  const out: FieldOpsDelta = { ...ZERO_FIELD_DELTA };
  const remedies = c.fieldOps!.remedies;
  for (const spec of EVIDENCE_SPECS) {
    if (!remedies[spec.id]) continue;
    out.budget += spec.delta.budget;
    out.rights += spec.delta.rights;
    out.mood += spec.delta.mood;
    out.jobs += spec.delta.jobs;
    out.cargo += spec.delta.cargo;
    out.science += spec.delta.science;
    out.wages += spec.delta.wages;
    out.care += spec.delta.care;
    out.voteBias += spec.delta.voteBias;
  }
  return out;
}

function comboAnchorInArea(area: number, anchorTile: number): [number, number] {
  if (anchorTile < 0 || Math.floor(anchorTile / 12) !== area) return [0, 0];
  const i = anchorTile % 12;
  return [4 * ((i % 4) - 1.5), 4 * (Math.floor(i / 4) - 1)];
}

export function computeFieldSpots(c: City, area: number): FieldSpot[] {
  if (area < 0 || area > 3 || ![0, 3, 4].includes(c.mode)) return [];
  const spots: FieldSpot[] = [];

  // 1. Spatial combo beacon (available in all Acts W1+ whenever ready in this ward)
  const readyCombo = detectLiveCombos(c).find(
    (cb) => cb.ready && cb.wards.includes(area),
  );
  if (readyCombo) {
    const [lx, lz] = comboAnchorInArea(area, readyCombo.anchorTile);
    spots.push({
      id: "combo",
      kind: "combo",
      icon: "✦",
      label: readyCombo.spec.name,
      sub: `可授牌 +${readyCombo.spec.instantCash}`,
      tone: "teal",
      localX: lx,
      localY: 1.45,
      localZ: lz,
    });
  }

  if (c.mode === 0) {
    // 2. Active dual-citizen street clash
    if (c.civic?.activeClash && (area === 0 || area === 2 || spots.length === 0)) {
      const sp = CLASH_SPECS.find((x) => x.id === c.civic?.activeClash);
      spots.push({
        id: "clash",
        kind: "clash",
        icon: "⚖",
        label: "街头对质",
        sub: sp
          ? `${sp.sideA.speaker.split(" ")[0]}·${sp.sideB.speaker.split(" ")[0]}`
          : "待裁决",
        tone: "coral",
        localX: -4.4,
        localY: 0.55,
        localZ: 6.35,
      });
    }

    // 3. Substation meter & breaker kiosk (Act II+ or incident weeks)
    const dayIncident = [4, 8, 11, 14, 17].indexOf(c.day);
    const showKiosk =
      c.day >= 8 ||
      dayIncident === 1 ||
      dayIncident === 3 ||
      Boolean(c.dossier?.day8RosterChecked || c.dossier?.day14MeterChecked);
    if (showKiosk && area === 0) {
      spots.push({
        id: "kiosk",
        kind: "kiosk",
        icon: "⚡",
        label: "配电室封条",
        sub: c.dossier?.day14MeterChecked ? "已核验电表" : c.day >= 14 ? "待查电表" : "值班表",
        tone: c.day >= 14 && !c.dossier?.day14MeterChecked ? "amber" : "teal",
        localX: 4.58,
        localY: 0.92,
        localZ: -2.38,
      });
    }

    // 4. Apprentice slipway cradle (Old Port)
    const hasFoundryWork =
      c.foundry &&
      (!isFoundryUntouched(c.foundry) || c.foundry.trials.length > 0);
    if (
      area === 0 &&
      (c.day >= 7 ||
        hasFoundryWork ||
        c.grid.some((k, i) => (k === 6 || k === 10) && !c.off[i]))
    ) {
      const pend = pendingHullTrial(c);
      spots.push({
        id: "slipway",
        kind: "slipway",
        icon: "⚓",
        label: "学徒船坞",
        sub: pend ? "船壳待处置" : ROUTE_LABELS[c.foundry?.route ?? "balanced"],
        tone: pend ? "green" : "teal",
        localX: -0.68,
        localY: 0.72,
        localZ: 6.18,
      });
    }

    // 5. Three-city sea-cable relay post
    if (area === 0 && (c.day >= 7 || c.contracts.some((x) => x > 0))) {
      spots.push({
        id: "relay",
        kind: "relay",
        icon: "📡",
        label: "海缆中继",
        sub: `${c.contracts.filter((x) => x > 0).length}/3 协定`,
        tone: "teal",
        localX: 7.38,
        localY: 0.92,
        localZ: -2.38,
      });
    }

    // 6. GDD §12.3 Six Long-Term Street Evidences (unresolved prioritized)
    const evs = inspectLongTermEvidences(c)
      .filter((e) => e.triggered && e.spec.area === area)
      .sort((a, b) => Number(a.remedied) - Number(b.remedied));
    for (const ev of evs) {
      if (spots.length >= 3) break;
      spots.push({
        id: "evidence:" + ev.spec.id,
        kind: "evidence",
        icon: ev.remedied ? "✓" : "🔎",
        label: ev.spec.title.slice(0, 6),
        sub: ev.remedied ? "已处置" : "现场证物",
        tone: ev.remedied ? "green" : "amber",
        localX: ev.spec.localX,
        localY: ev.spec.localY,
        localZ: ev.spec.localZ,
        evidenceId: ev.spec.id,
      });
    }
  }

  return spots.slice(0, 3);
}

export function renderActPacingStrip(c: City): string {
  if (c.mode !== 0) return "";
  const act = getStandardAct(c.day);
  const act4Active = Boolean((c as { act4?: { active?: boolean } }).act4?.active);
  const stages = act4Active
    ? [
        { k: 1, t: "一幕 1–6", d: "筑基选址" },
        { k: 2, t: "二幕 7–13", d: "跨湾并网" },
        { k: 3, t: "三幕 14–20", d: "奇点听证" },
        { k: 4, t: "四幕 21–26", d: "潮汐之后" },
      ]
    : [
        { k: 1, t: "一幕 1–6", d: "筑基选址" },
        { k: 2, t: "二幕 7–13", d: "跨湾并网" },
        { k: 3, t: "三幕 14–20", d: "奇点听证" },
      ];
  const cur = act4Active && c.day >= 21 ? 4 : act.act;
  return (
    `<div class="act-pacing-strip" aria-label="治理阶段进度">` +
    stages
      .map(
        (s) =>
          `<div class="act-pace-step${s.k < cur ? " done" : s.k === cur ? " current" : ""}">` +
          `<b>${s.t}</b><small>${s.d}</small></div>`,
      )
      .join("") +
    `</div>`
  );
}

export function renderFieldHudCard(
  c: City,
  area: number,
  spotId: string,
  activeVoiceId = -1,
): string {
  const head = (badge: string, title: string, extraCls = "") =>
    `<div class="tile-hud-head"><div><span class="tile-hud-badge${extraCls}">${badge}</span><strong>${title}</strong></div>` +
    `<button type="button" class="hud-close" data-cmd="closeFieldHud" aria-label="关闭现场面板">×</button></div>`;

  if (spotId === "combo") {
    const ready = detectLiveCombos(c).filter(
      (cb) => cb.ready && cb.wards.includes(area),
    );
    const items = ready.length
      ? ready
          .map(
            (cb) =>
              `<div class="field-item"><b>${cb.spec.name}</b><small>${cb.spec.effectText}</small>` +
              `<button type="button" class="primary" data-cmd="claimCombo" data-arg="${cb.spec.id}">✦ 授牌 +${cb.spec.instantCash} 资金</button></div>`,
          )
          .join("")
      : `<p class="tile-hud-meta">本区连携阵型已授牌或待补齐。</p>`;
    return `<div id="fieldHudCard" class="tile-hud-card field-hud-card" data-spot="combo">${head("空间连携", `${areas[area]} 阵型现场`)}<div class="field-hud-body">${items}</div></div>`;
  }

  if (spotId === "slipway") {
    const f = c.foundry;
    const pend = pendingHullTrial(c);
    const route = f?.route ?? "balanced";
    const routeBtns = (["balanced", "quota", "apprentice", "central"] as const)
      .map(
        (rk, idx) =>
          `<button type="button" data-cmd="fieldFoundryRoute" data-arg="${idx}" class="field-chip${route === rk ? " active" : ""}">${ROUTE_LABELS[rk]}</button>`,
      )
      .join("");
    const bpHtml = pend
      ? `<div class="field-sub">成品船壳待处置（第 ${pend.day} 周试制）：</div>` +
        `<div class="field-chip-row">` +
        `<button type="button" data-cmd="fieldBlueprint" data-arg="0" class="primary">公开图纸</button>` +
        `<button type="button" data-cmd="fieldBlueprint" data-arg="1">授权 +24</button>` +
        `<button type="button" data-cmd="fieldBlueprint" data-arg="2">交合作社</button>` +
        `</div>`
      : "";
    return (
      `<div id="fieldHudCard" class="tile-hud-card field-hud-card" data-spot="slipway">` +
      head("旧港船坞", "学徒船架与算力倾斜") +
      `<div class="field-hud-body">` +
      `<p class="tile-hud-meta">本周路线：<b>${ROUTE_LABELS[route]}</b> · 独家调度：<b>${f?.exclusiveDispatch ? "已签" : "未签"}</b></p>` +
      `<div class="field-chip-row">${routeBtns}</div>` +
      bpHtml +
      `<div class="field-actions">` +
      `<button type="button" data-cmd="fieldFoundryEx" class="${f?.exclusiveDispatch ? "selected" : ""}">${f?.exclusiveDispatch ? "解除独家调度" : "签独家调度（省2电）"}</button>` +
      `<button type="button" data-cmd="foundry">完整试船账本 ›</button>` +
      `</div></div></div>`
    );
  }

  if (spotId === "kiosk") {
    const d = c.dossier;
    const proto = d?.protocol ?? "default";
    const voiceBtns =
      (c.day >= 8 ? renderVoiceButton(0, activeVoiceId) : "") +
      (c.day >= 14 ? renderVoiceButton(3, activeVoiceId) : "");
    return (
      `<div id="fieldHudCard" class="tile-hud-card field-hud-card" data-spot="kiosk">` +
      head("现场取证", "配电室封条与电表", d?.day14MeterChecked ? " paused" : "") +
      `<div class="field-hud-body">` +
      `<p class="tile-hud-meta">值班表：<b>${d?.day8RosterChecked ? "已查核" : "待查核"}</b> · 电表：<b>${d?.day14MeterChecked ? "晚11分钟" : "未核验"}</b> · 停机权：<b>${proto === "override" ? "单方拉闸" : proto === "cosign" ? "三院会签" : "未修订"}</b></p>` +
      `<div class="field-chip-row">` +
      `<button type="button" data-cmd="fieldKioskAct" data-arg="roster" class="${d?.day8RosterChecked ? "selected" : ""}">查核值班表</button>` +
      `<button type="button" data-cmd="fieldKioskAct" data-arg="check" class="${d?.day14MeterChecked ? "selected" : ""}">比对电表差值</button>` +
      `<button type="button" data-cmd="fieldKioskAct" data-arg="keeper" class="${d?.day14KeeperAsked ? "selected" : ""}">询问守站人</button>` +
      `</div>` +
      `<div class="field-chip-row">` +
      `<button type="button" data-cmd="fieldKioskAct" data-arg="override" class="${proto === "override" ? "selected" : ""}">单方拉闸权</button>` +
      `<button type="button" data-cmd="fieldKioskAct" data-arg="cosign" class="${proto === "cosign" ? "selected" : ""}">维持三院会签</button>` +
      `</div>` +
      (voiceBtns ? `<div class="field-voice-row">${voiceBtns}</div>` : "") +
      `<div class="field-actions"><button type="button" data-cmd="dossier" class="primary">打开停机卷宗 ›</button></div>` +
      `</div></div>`
    );
  }

  if (spotId === "relay") {
    const rows = cities
      .map(
        (nm, i) =>
          `<div class="field-relay-row"><span><b>${nm}</b><small>${deals[i].split("·")[1]?.trim() ?? deals[i]}</small></span>` +
          `<div class="field-mini-btns">` +
          ["退", "普", "托"]
            .map(
              (lbl, v) =>
                `<button type="button" data-cmd="deal${i}${v}" class="${c.contracts[i] === v ? "selected" : ""}">${lbl}</button>`,
            )
            .join("") +
          `<button type="button" data-cmd="mapTreaty${i}" title="地图网络透视">透</button>` +
          `</div></div>`,
      )
      .join("");
    return (
      `<div id="fieldHudCard" class="tile-hud-card field-hud-card" data-spot="relay">` +
      head("海缆中继", "三城协定快速闸口") +
      `<div class="field-hud-body">${rows}` +
      `<div class="field-actions"><button type="button" data-cmd="trade">三城条款详情 ›</button></div>` +
      `</div></div>`
    );
  }

  if (spotId === "clash") {
    const sp = CLASH_SPECS.find((x) => x.id === c.civic?.activeClash);
    if (!sp) {
      return `<div id="fieldHudCard" class="tile-hud-card field-hud-card" data-spot="clash">${head("街头议事", "当前无待决对质")}<div class="field-hud-body"><p class="tile-hud-meta">街头争执已暂告平息。</p><div class="field-actions"><button type="button" data-cmd="council">前往议事厅 ›</button></div></div></div>`;
    }
    const synthOk = sp.synthCheck(c) && c.cash >= sp.synthCost;
    const vids = clashVoiceIds(sp.id);
    const voiceBtns = vids
      ? `<div class="clash-voice-row">${renderDialogueVoiceButton(vids[0], "cmd", activeVoiceId)}${renderDialogueVoiceButton(vids[1], "cmd", activeVoiceId)}</div>`
      : "";
    return (
      `<div id="fieldHudCard" class="tile-hud-card field-hud-card" data-spot="clash">` +
      head("双人对质", sp.title) +
      `<div class="field-hud-body">` +
      `<p class="field-quote"><b>${sp.sideA.speaker}</b>：${sp.sideA.quote}</p>` +
      `<p class="field-quote"><b>${sp.sideB.speaker}</b>：${sp.sideB.quote}</p>` +
      voiceBtns +
      `<div class="field-clash-btns">` +
      `<button type="button" data-cmd="fieldClash0">${sp.sideA.optionLabel}</button>` +
      `<button type="button" data-cmd="fieldClash1">${sp.sideB.optionLabel}</button>` +
      `<button type="button" class="primary" data-cmd="fieldClash2" ${synthOk ? "" : "disabled"}>${sp.synthLabel}（${sp.synthCost} 资）</button>` +
      `</div>` +
      `<div class="field-actions"><button type="button" data-cmd="council">展开完整议事厅 ›</button></div>` +
      `</div></div>`
    );
  }

  if (spotId.startsWith("evidence:")) {
    const evId = spotId.slice("evidence:".length) as LongTermEvidenceId;
    const spec = getEvidenceSpec(evId);
    if (!spec) return "";
    const remedied = Boolean(c.fieldOps?.remedies?.[evId]);
    const canAfford = c.cash >= spec.oneTimeCost;
    return (
      `<div id="fieldHudCard" class="tile-hud-card field-hud-card" data-spot="${spotId}">` +
      head("现场证物 · §12.3", spec.title) +
      `<div class="field-hud-body">` +
      `<p class="tile-hud-meta">${spec.locationLabel}</p>` +
      `<p class="field-quote">${spec.evidenceText}</p>` +
      `<p class="tile-hud-meta">处置方案：<b>${spec.remedyLabel}</b>（${spec.remedyEffect}）</p>` +
      `<div class="field-actions">` +
      (remedied
        ? `<span class="field-done-pill">✓ 已处置落实</span>`
        : `<button type="button" class="primary" data-cmd="applyRemedy" data-arg="${spec.id}" ${canAfford ? "" : "disabled"}>落实处置${spec.oneTimeCost ? `（${spec.oneTimeCost} 资）` : ""}</button>`) +
      `</div></div></div>`
    );
  }

  return "";
}
