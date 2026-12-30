import type { City } from "./society.ts";
import { avatarImg, type PortraitId } from "./portraits.ts";
import { CLASH_VOICE_BASE_ID, renderDialogueVoiceButton } from "./voices.ts";

export type ClashId =
  | "night_compute_vs_clinic"
  | "berth_expansion_vs_mentor"
  | "bazaar_rent_vs_elder_quiet"
  | "open_data_vs_grid_security";

export interface CivicDelta {
  science: number;
  wages: number;
  care: number;
  mood: number;
  cargo: number;
  output: number;
  jobs: number;
  spending: number;
  rights: number;
}

export interface CivicAssemblyState {
  youthTrust: number; // faction 3: 青年学生
  elderTrust: number; // faction 4: 老年居民
  activeClash: ClashId | null;
  resolvedClashes: { id: ClashId; day: number; choice: 0 | 1 | 2 }[];
  weekDelta: CivicDelta;
}

export interface ClashSide {
  speaker: string;
  factionLabel: string;
  avatar: PortraitId;
  quote: string;
  optionLabel: string;
  effectHint: string;
}

export interface ClashSpec {
  id: ClashId;
  title: string;
  sideA: ClashSide;
  sideB: ClashSide;
  synthLabel: string;
  synthCost: number;
  synthHint: string;
  synthCheck: (c: City) => boolean;
}

const ZERO_DELTA: CivicDelta = {
  science: 0,
  wages: 0,
  care: 0,
  mood: 0,
  cargo: 0,
  output: 0,
  jobs: 0,
  spending: 0,
  rights: 0,
};

export const CLASH_SPECS: readonly ClashSpec[] = [
  {
    id: "night_compute_vs_clinic",
    title: "夜间算力之争：创客试算 vs 急诊带宽",
    sideA: {
      speaker: "小满 · 青年创客",
      factionLabel: "青年学生",
      avatar: "xiaoman",
      quote: "大学机房夜里闲着也是闲着，放开给学生跑模型，明年就能接第一单船图！",
      optionLabel: "优先开放创客算力",
      effectHint: "科研 +4 · 工资 +4 · 青年信任 +10 / 老年信任 −8 · 医疗 −3",
    },
    sideB: {
      speaker: "林伯 · 社区银发代表",
      factionLabel: "老年居民",
      avatar: "linbo",
      quote: "半夜三点急诊要传影像，线路一卡，谁来替排队的老街坊担责？",
      optionLabel: "保底医疗夜诊冗余",
      effectHint: "医疗 +6 · 民意 +3 · 老年信任 +10 / 青年信任 −8",
    },
    synthLabel: "分时独立双网调度",
    synthCost: 15,
    synthHint: "需在运医院或《独立审计》 · 科研 +3 · 医疗 +4 · 双方信任 +6",
    synthCheck: (c) => c.grid.some((k, i) => k === 5 && !c.off[i]) || c.laws[7],
  },
  {
    id: "berth_expansion_vs_mentor",
    title: "扩泊之辩：自动快泊 vs 师徒带教班",
    sideA: {
      speaker: "陈港务 · 本土船厂东家",
      factionLabel: "企业经营者",
      avatar: "zhou",
      quote: "远洋船期不等人！把老泊位改成全自动快装，多运的箱子能撑起半个市财政。",
      optionLabel: "核准自动化快泊",
      effectHint: "货运 +2 箱 · 产值 +18 · 青年信任 +4 / 老年信任 −6 · 岗位 −3",
    },
    sideB: {
      speaker: "老周 · 带教老师傅",
      factionLabel: "产业工人",
      avatar: "zhou",
      quote: "新来的学徒连手摇刹车都没摸过，全交给机器，下回断电谁来靠岸？",
      optionLabel: "保留师徒带教班次",
      effectHint: "岗位 +5 · 自主权 +4 · 老年信任 +6 / 青年信任 +2",
    },
    synthLabel: "工学交替实训泊位",
    synthCost: 15,
    synthHint: "需在运工坊/工厂或《职业培训》 · 货运 +1 箱 · 岗位 +4 · 自主 +3",
    synthCheck: (c) =>
      c.grid.some((k, i) => (k === 6 || k === 11) && !c.off[i]) || c.laws[9],
  },
  {
    id: "bazaar_rent_vs_elder_quiet",
    title: "早市夜摊：霓虹延长 vs 街坊休养",
    sideA: {
      speaker: "阿棠 · 早市商户",
      factionLabel: "小商户",
      avatar: "tang",
      quote: "白班客人少了一半，把廊桥延长到深夜卖宵夜，整条街的铺子才撑得下去。",
      optionLabel: "核准夜市延长营业",
      effectHint: "消费 +8 · 工资 +3 · 青年信任 +8 / 老年信任 −7",
    },
    sideB: {
      speaker: "唐姨 · 老街住户",
      factionLabel: "老年居民",
      avatar: "tangyi",
      quote: "蒸笼声到半夜十二点，楼上老人家睡不着，诊所的降压药都多开了半盒。",
      optionLabel: "划定静音歇业时段",
      effectHint: "民意 +4 · 医疗 +3 · 老年信任 +9 / 青年信任 −6",
    },
    synthLabel: "隔音雨棚错峰摊位",
    synthCost: 15,
    synthHint: "需在运公园或住宅 · 消费 +6 · 民意 +3 · 双方信任 +6",
    synthCheck: (c) =>
      c.grid.some((k, i) => (k === 7 || k === 8) && !c.off[i]),
  },
  {
    id: "open_data_vs_grid_security",
    title: "开源之争：透明算法 vs 闭源保稳",
    sideA: {
      speaker: "小满 · 开源社团",
      factionLabel: "青年学生",
      avatar: "xiaoman",
      quote: "把港务预测算法开源给市民核验，大家才知道为什么某片街区先被限电。",
      optionLabel: "推动数据与规则开源",
      effectHint: "自主 +6 · 科研 +3 · 青年信任 +10 / 老年信任 −5",
    },
    sideB: {
      speaker: "林岚 · 变电值班",
      factionLabel: "技术人员",
      avatar: "lin",
      quote: "开源文档同时暴露了接口边界，没有备用物理隔离开关，我不敢签字放开。",
      optionLabel: "暂缓开源强化内网",
      effectHint: "医疗 +3 · 民意 +2 · 老年信任 +7 / 青年信任 −7",
    },
    synthLabel: "独立审计沙盒开放",
    synthCost: 15,
    synthHint: "需《数据授权》或《独立审计》 · 自主 +6 · 科研 +3 · 双方信任 +6",
    synthCheck: (c) => c.laws[6] || c.laws[7],
  },
];

export function defaultCivicAssembly(): CivicAssemblyState {
  return {
    youthTrust: 60,
    elderTrust: 60,
    activeClash: null,
    resolvedClashes: [],
    weekDelta: { ...ZERO_DELTA },
  };
}

export function isCivicUntouched(cv?: CivicAssemblyState): boolean {
  if (!cv) return true;
  const d = cv.weekDelta;
  const zeroD =
    !d ||
    (d.science === 0 &&
      d.wages === 0 &&
      d.care === 0 &&
      d.mood === 0 &&
      d.cargo === 0 &&
      d.output === 0 &&
      d.jobs === 0 &&
      d.spending === 0 &&
      d.rights === 0);
  return (
    cv.youthTrust === 60 &&
    cv.elderTrust === 60 &&
    cv.resolvedClashes.length === 0 &&
    zeroD
  );
}

const clampTrust = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

export function getClashSpec(id?: string | null): ClashSpec | undefined {
  return CLASH_SPECS.find((s) => s.id === id);
}

export function clashVoiceIds(id?: ClashId | null): [number, number] | null {
  const idx = CLASH_SPECS.findIndex((s) => s.id === id);
  if (idx < 0) return null;
  const base = CLASH_VOICE_BASE_ID + idx * 2;
  return [base, base + 1];
}

export function evaluateCivicDelta(c: City): CivicDelta {
  if (isCivicUntouched(c.civic)) return ZERO_DELTA;
  return c.civic!.weekDelta ?? ZERO_DELTA;
}

export function civicTrustVotes(c: City): { youth: number; elder: number } {
  if (!c.civic) return { youth: 0, elder: 0 };
  return {
    youth: Math.round((60 - c.civic.youthTrust) / 3),
    elder: Math.round((60 - c.civic.elderTrust) / 3),
  };
}

export function detectTriggeredClash(c: City): ClashId | null {
  if (c.mode !== 0 || c.day > (c.act4?.active ? 24 : 18)) return null;
  const cv = c.civic ?? defaultCivicAssembly();
  if (cv.activeClash) return cv.activeClash;
  const doneIds = new Set(cv.resolvedClashes.map((x) => x.id));
  const hasAny = (blocks: number[]) =>
    c.grid.some((k, i) => !c.off[i] && blocks.includes(k));

  if (!doneIds.has("night_compute_vs_clinic") && c.day >= 3 && hasAny([0, 4, 5])) {
    return "night_compute_vs_clinic";
  }
  if (!doneIds.has("berth_expansion_vs_mentor") && c.day >= 6 && hasAny([2, 6, 11])) {
    return "berth_expansion_vs_mentor";
  }
  if (!doneIds.has("bazaar_rent_vs_elder_quiet") && c.day >= 9 && hasAny([1, 8, 9, 13])) {
    return "bazaar_rent_vs_elder_quiet";
  }
  if (!doneIds.has("open_data_vs_grid_security") && c.day >= 12 && (c.ai >= 2 || hasAny([3, 10]))) {
    return "open_data_vs_grid_security";
  }
  return null;
}

export function settleCivicWeek(c: City): CivicAssemblyState | undefined {
  if (c.mode !== 0) return c.civic;
  const prev = c.civic ? structuredClone(c.civic) : defaultCivicAssembly();
  if (!prev.activeClash) {
    prev.activeClash = detectTriggeredClash(c);
  }
  return prev;
}

export function resolveClash(
  c: City,
  choice: 0 | 1 | 2,
): { city: City; ok: boolean; notice: string } {
  if (c.mode !== 0) return { city: c, ok: false, notice: "仅标准局开放六阶层对质听证" };
  const prev = c.civic ? structuredClone(c.civic) : defaultCivicAssembly();
  const activeId = prev.activeClash ?? detectTriggeredClash(c);
  const spec = getClashSpec(activeId);
  if (!spec) return { city: c, ok: false, notice: "当前无待裁决对质案" };
  let cash = c.cash;
  if (choice === 2) {
    if (!spec.synthCheck(c)) {
      return { city: c, ok: false, notice: "未满足制度折中条件：" + spec.synthHint };
    }
    if (cash < spec.synthCost) {
      return { city: c, ok: false, notice: `资金不足（需 ${spec.synthCost}）` };
    }
    cash -= spec.synthCost;
  }

  const d = { ...prev.weekDelta };
  if (spec.id === "night_compute_vs_clinic") {
    if (choice === 0) {
      d.science += 4; d.wages += 4; d.care -= 3;
      prev.youthTrust = clampTrust(prev.youthTrust + 10);
      prev.elderTrust = clampTrust(prev.elderTrust - 8);
    } else if (choice === 1) {
      d.care += 6; d.mood += 3;
      prev.elderTrust = clampTrust(prev.elderTrust + 10);
      prev.youthTrust = clampTrust(prev.youthTrust - 8);
    } else {
      d.science += 3; d.care += 4;
      prev.youthTrust = clampTrust(prev.youthTrust + 6);
      prev.elderTrust = clampTrust(prev.elderTrust + 6);
    }
  } else if (spec.id === "berth_expansion_vs_mentor") {
    if (choice === 0) {
      d.cargo += 2; d.output += 18; d.jobs -= 3;
      prev.youthTrust = clampTrust(prev.youthTrust + 4);
      prev.elderTrust = clampTrust(prev.elderTrust - 6);
    } else if (choice === 1) {
      d.jobs += 5; d.rights += 4;
      prev.elderTrust = clampTrust(prev.elderTrust + 6);
      prev.youthTrust = clampTrust(prev.youthTrust + 2);
    } else {
      d.cargo += 1; d.jobs += 4; d.rights += 3;
      prev.youthTrust = clampTrust(prev.youthTrust + 5);
      prev.elderTrust = clampTrust(prev.elderTrust + 5);
    }
  } else if (spec.id === "bazaar_rent_vs_elder_quiet") {
    if (choice === 0) {
      d.spending += 8; d.wages += 3;
      prev.youthTrust = clampTrust(prev.youthTrust + 8);
      prev.elderTrust = clampTrust(prev.elderTrust - 7);
    } else if (choice === 1) {
      d.mood += 4; d.care += 3;
      prev.elderTrust = clampTrust(prev.elderTrust + 9);
      prev.youthTrust = clampTrust(prev.youthTrust - 6);
    } else {
      d.spending += 6; d.mood += 3;
      prev.youthTrust = clampTrust(prev.youthTrust + 6);
      prev.elderTrust = clampTrust(prev.elderTrust + 6);
    }
  } else {
    if (choice === 0) {
      d.rights += 6; d.science += 3;
      prev.youthTrust = clampTrust(prev.youthTrust + 10);
      prev.elderTrust = clampTrust(prev.elderTrust - 5);
    } else if (choice === 1) {
      d.care += 3; d.mood += 2;
      prev.elderTrust = clampTrust(prev.elderTrust + 7);
      prev.youthTrust = clampTrust(prev.youthTrust - 7);
    } else {
      d.rights += 6; d.science += 3;
      prev.youthTrust = clampTrust(prev.youthTrust + 6);
      prev.elderTrust = clampTrust(prev.elderTrust + 6);
    }
  }

  prev.weekDelta = d;
  prev.resolvedClashes.push({ id: spec.id, day: c.day, choice });
  prev.activeClash = null;

  return {
    city: { ...c, civic: prev, cash },
    ok: true,
    notice: `已裁决《${spec.title}》。`,
  };
}

export function renderCivicClashCards(
  c: City,
  done: boolean,
  activeVoiceId = -1,
): string {
  if (c.mode !== 0 || done) return "";
  const activeId = c.civic?.activeClash ?? null;
  const spec = getClashSpec(activeId);
  if (!spec) return "";
  const vids = clashVoiceIds(spec.id);
  const voiceA = vids
    ? `<div class="clash-voice-row">${renderDialogueVoiceButton(vids[0], "cmd", activeVoiceId)}</div>`
    : "";
  const voiceB = vids
    ? `<div class="clash-voice-row">${renderDialogueVoiceButton(vids[1], "cmd", activeVoiceId)}</div>`
    : "";
  const synthOk = spec.synthCheck(c) && c.cash >= spec.synthCost;
  return (
    `<article class="case clash-case">` +
    `<div class="case-title"><b>⚖ 双人利益对质 · ${spec.title}</b><span>议事会待裁决</span></div>` +
    `<div class="clash-pair">` +
    `<div class="clash-side"><span class="case-who">${avatarImg(spec.sideA.avatar, "avatar avatar-sm")}<b>${spec.sideA.speaker}</b></span><p>“${spec.sideA.quote}”</p>${voiceA}</div>` +
    `<div class="clash-side"><span class="case-who">${avatarImg(spec.sideB.avatar, "avatar avatar-sm")}<b>${spec.sideB.speaker}</b></span><p>“${spec.sideB.quote}”</p>${voiceB}</div>` +
    `</div>` +
    `<div class="clash-actions">` +
    `<button type="button" data-cmd="resolveClash0">${spec.sideA.optionLabel}<small>${spec.sideA.effectHint}</small></button>` +
    `<button type="button" data-cmd="resolveClash1">${spec.sideB.optionLabel}<small>${spec.sideB.effectHint}</small></button>` +
    `<button type="button" data-cmd="resolveClash2" class="primary" ${synthOk ? "" : "disabled"}>✦ 折中：${spec.synthLabel}（● ${spec.synthCost}）<small>${spec.synthHint}</small></button>` +
    `</div></article>`
  );
}
