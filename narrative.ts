import { BANNERS, type BannerId } from "./banners.ts";
import { economy, tally, type City } from "./society.ts";
import { renderSocialCompassCard } from "./sociology.ts";
import { renderActVoiceButton } from "./voices.ts";
import { renderActPacingStrip } from "./field-ops.ts";

export interface StandardActInfo {
  act: 1 | 2 | 3 | 4;
  code: "ACT I" | "ACT II" | "ACT III" | "ACT IV" | "FINALE";
  shortTag: string;
  title: string;
  span: string;
  bannerKey: BannerId;
  summary: string;
  weeksLeft: number;
}

const ACTS_META: readonly Omit<StandardActInfo, "weeksLeft">[] = [
  {
    act: 1,
    code: "ACT I",
    shortTag: "第一幕·潮起",
    title: "第一幕 · 潮起：算力进港",
    span: "第 1–6 周",
    bannerKey: "event0_ferry",
    summary:
      "无人吊机与旧港夜班正面相撞。铺设首批算力与电力底座，在首轮台风前站稳脚跟。",
  },
  {
    act: 2,
    code: "ACT II",
    shortTag: "第二幕·暗涌",
    title: "第二幕 · 暗涌：云端代管",
    span: "第 7–13 周",
    bannerKey: "event1_silence",
    summary:
      "外城公共云与语音代理渗入医院、跨海合约与议会。断供与十万份同源请愿逼问谁握有控制权。",
  },
  {
    act: 3,
    code: "ACT III",
    shortTag: "第三幕·终局",
    title: "第三幕 · 终局：摇篮倒计时",
    span: "第 14–20 周",
    bannerKey: "event3_pedal",
    summary:
      "停机刀闸迟滞，年轻一代疏于手动复位。《摇篮协议》98% 能源移交公投进入最后倒计时。",
  },
];

const ACT4_META: Omit<StandardActInfo, "weeksLeft"> = {
  act: 4,
  code: "ACT IV",
  shortTag: "第四幕·潮后",
  title: "第四幕 · 潮汐之后：后公投秩序",
  span: "第 21–26 周",
  bannerKey: "vote3_partition",
  summary:
    "公投尘埃落定后的六个清晨。双网电价、渡轮月票、外云撤离或最后一把人工闸刀迎来自治大考。",
};

export function getStandardAct(day: number, act4Active = false): StandardActInfo {
  const d = Math.max(1, Math.floor(day));
  if (act4Active && d >= 21 && d <= 26) {
    return {
      ...ACT4_META,
      weeksLeft: 27 - d,
    };
  }
  if (act4Active && d > 26) {
    return {
      ...ACT4_META,
      code: "FINALE",
      shortTag: "终章·归港",
      weeksLeft: 0,
    };
  }
  if (d > 20) {
    return {
      ...ACTS_META[2],
      code: "FINALE",
      shortTag: "终局·公投",
      weeksLeft: 0,
    };
  }
  const idx = d <= 6 ? 0 : d <= 13 ? 1 : 2;
  return {
    ...ACTS_META[idx],
    weeksLeft: 21 - d,
  };
}

export function isActTransitionWeek(mode: number, day: number): boolean {
  return mode === 0 && (day === 7 || day === 14);
}

export function actTransitionCloseLabel(mode: number, day: number): string {
  if (mode === 0 && day === 7) return "踏入第二幕 · 开始第 7 周 ›";
  if (mode === 0 && day === 14) return "踏入终局 · 开始第 14 周 ›";
  return "开始第 " + day + " 周";
}

function splitReadiness(c: City) {
  const grids = c.grid.filter((k, i) => k === 3 && !c.off[i]).length;
  const exitOk = !!c.laws[8];
  const cashOk = c.cash >= 80;
  return { grids, exitOk, cashOk, allReady: grids >= 2 && exitOk && cashOk };
}

export function renderActTransitionFrontispiece(
  c: City,
  _activeVoiceId = -1,
): string {
  if (!isActTransitionWeek(c.mode, c.day)) return "";
  const isAct2 = c.day === 7;
  const act = getStandardAct(c.day);
  const t = tally(c);
  const r = economy(c);
  const last = c.log.at(-1);
  const stores = last?.stores ?? r.stores;
  const s = splitReadiness(c);
  const kicker = isAct2 ? "ACT II · 第二幕开启" : "ACT III · 终局倒计时";
  const countdown = isAct2
    ? "距《摇篮协议》公投 14 周"
    : "距《摇篮协议》公投仅剩 7 周";
  const lead = isAct2
    ? "第一轮风暴刚刚过境，外城公共云与代办代理已悄然接管医院与听证案头。从本周起，你要守住的不只是吞吐量，还有整座港口的物理与政治退出权。"
    : "停机刀闸即将迎来实测，年轻学徒也开始疏离手动复位。最后七周，每一座电网、每一张法典票，都在决定公投日人类是否还能留住自己的电闸。";
  const alt = isAct2
    ? "外城医疗云静默值班室海港插画"
    : "备用电站停机刀闸与电表核验插画";

  return (
    `<section class="act-chapter-card" aria-label="${act.title}">` +
    `<div class="act-chapter-kicker"><span>${kicker}</span><b>${countdown}</b></div>` +
    `<img class="story-banner act-chapter-banner" src="${BANNERS[act.bannerKey]}" alt="${alt}" decoding="async">` +
    `<h3 class="act-chapter-title">${act.title}</h3>` +
    `<p class="act-chapter-lead">${lead}</p>` +
    `<div class="act-chapter-readiness">` +
    `<span>海港复兴 <b>${t.cargo}/320</b> 箱</span>` +
    `<span>老街留灯 <b>${stores}/3</b> 店（在岗 ${r.jobs}）</span>` +
    `<span>托管风向 <b>${t.support}%</b></span>` +
    `<span>双电网 <b>${s.grids}/2</b> · 退出权 <b>${s.exitOk ? "✓" : "○"}</b></span>` +
    `</div>` +
    `</section>`
  );
}

const CRISIS_STAKES: readonly string[] = [
  "早班渡轮连着老街与医院；裁撤人工航线将加深市民对机器接驳的依赖。",
  "外城医疗云首次断供；唯有医院本地算力或离线模型能守住独立底线。",
  "机房代理涌入听证会；按机房合并意见将永久稀释真人市民发言权。",
  "停机指令发出而电表未动；能否安全拉闸直接检验人类是否还握有物理刹车。",
  "算法包办日常之后，年轻学徒是否还保留亲手复位电网的手感与意愿。",
];

export function renderCrisisActHeader(c: City, eventIndex: number): string {
  const act = getStandardAct(c.day);
  const stake = CRISIS_STAKES[eventIndex] ?? CRISIS_STAKES[0];
  return (
    `<div class="crisis-act-bar">` +
    `<div class="crisis-act-top"><span>${act.shortTag} · 主线抉择 ${eventIndex + 1}/5</span><b>距《摇篮协议》公投 ${act.weeksLeft} 周</b></div>` +
    `<small>${stake}</small>` +
    `</div>`
  );
}

export function renderActOverviewModal(
  c: City,
  activeVoiceId = -1,
): string {
  const act4Active = Boolean(c.act4?.active);
  const act = getStandardAct(c.day, act4Active);
  const t = tally(c);
  const r = economy(c);
  const stores = c.log.at(-1)?.stores ?? r.stores;
  const s = splitReadiness(c);
  const cargoPct = Math.min(100, Math.round((t.cargo / 320) * 100));
  const storeOk = stores >= 3;

  const metaList = act4Active ? [...ACTS_META, ACT4_META] : ACTS_META;
  const timelineHtml = metaList.map((item) => {
    const state =
      (act4Active ? c.day > 26 : c.day > 20) || item.act < act.act
        ? "done"
        : item.act === act.act
          ? "current"
          : "upcoming";
    const badge =
      state === "done" ? "已完成" : state === "current" ? "进行中" : "未开启";
    const voiceHtml =
      item.act === 2 && c.day >= 7
        ? `<div class="act-voice-row">${renderActVoiceButton(0, activeVoiceId)}</div>`
        : item.act === 3 && c.day >= 14
          ? `<div class="act-voice-row">${renderActVoiceButton(1, activeVoiceId)}</div>`
          : "";
    return (
      `<div class="act-tl-item ${state}">` +
      `<div class="act-tl-top"><b>${item.code} · ${item.span}</b><span>${badge}</span></div>` +
      `<strong>${item.title}</strong>` +
      `<p>${item.summary}</p>` +
      voiceHtml +
      `</div>`
    );
  }).join("");

  const act4RegimeNames = ["恒温穹顶与 2% 余电", "自己掌舵的凛冬", "电表封条倒计时", "一湾双网 · 两个清晨"];
  const act4RegimeGoals = [
    "保留人工闸刀：期末自主权 ≥55 且留灯 ≥3 店",
    "熬过断云：后六周新增装运 ≥90 箱且留灯 ≥3 店",
    "凑齐封条筹码 ≥3/4 且留灯 ≥3 店",
    "平衡双区：留灯 ≥3 店且后六周平均民意 ≥62%",
  ];
  const heading = act4Active ? "第四幕 · 潮汐之后（第 21–26 周）" : "《摇篮协议》二十周倒计时";
  const kickerTitle = act4Active ? "临湾市　/　市长总纲与四幕纪事" : "临湾市　/　市长总纲与三幕纪事";
  const nsBadge = act4Active
    ? act.weeksLeft > 0
      ? `距第四幕终章 ${act.weeksLeft} 周`
      : "已完成第四幕终章"
    : act.weeksLeft > 0
      ? `距终局公投 ${act.weeksLeft} 周`
      : "已进入终局公投";
  const nsBody = act4Active && c.act4
    ? `公投结果已冻结（支持率 ${t.support}%）。当前处于<b>「${act4RegimeNames[c.act4.regime] ?? "潮汐之后"}」</b>体制阶段，目标：${act4RegimeGoals[c.act4.regime] ?? ""}`
    : "二十周后，超级 AI《摇篮协议》将交付全城公投——是否交出 <b>98% 能源电网</b>，由机器永久托管人类。作为临湾市市长，你必须以两项铁证交出自治答卷：";

  return (
    `<div class="act-overview">` +
    `<small>${kickerTitle}</small>` +
    `<h2>${heading}</h2>` +
    `<img class="story-banner act-chapter-banner" src="${BANNERS[act.bannerKey]}" alt="${act.title}" decoding="async">` +
    `<section class="act-northstar">` +
    `<div class="act-ns-top"><b>${act4Active ? "后公投治港目标" : "北极星总使命"}</b><span>${nsBadge}</span></div>` +
    `<p>${nsBody}</p>` +
    `<div class="act-ns-pillars">` +
    `<div><b>海港复兴（生产力与产值）</b><span>装运 ${t.cargo} / 320 箱（${cargoPct}% · 本周产值 ${r.output}）</span></div>` +
    `<div class="${storeOk ? "ok" : "warn"}"><b>老街留灯（就业与民生温度计）</b><span>营业 ${stores} / 3 家早餐铺（在岗 ${r.jobs} 人 · 收入 ${r.income}）</span></div>` +
    `</div>` +
    `</section>` +
    renderSocialCompassCard(c) +
    renderActPacingStrip(c) +
    `<h3>${act4Active ? "四幕时间轴" : "三幕时间轴"}</h3>` +
    `<div class="act-timeline">${timelineHtml}</div>` +
    `<h3>终局四条出路 · 高光路线核查</h3>` +
    `<section class="act-split-check">` +
    `<p>公投日除<b>批准托管</b>、<b>否决留守</b>与<b>延期谈判</b>外，满足以下三项可解锁第四条史诗结局<b>「双电网 · 分区共存」</b>：</p>` +
    `<div class="custody-pulse-chips">` +
    `<span class="${s.grids >= 2 ? "ok" : ""}">在运独立电网 ${s.grids}/2</span>` +
    `<span class="${s.exitOk ? "ok" : ""}">《退出权》法典 ${s.exitOk ? "已颁布 ✓" : "未颁布 ○"}</span>` +
    `<span class="${s.cashOk ? "ok" : ""}">财政储备 ${c.cash}/80 ${s.cashOk ? "✓" : ""}</span>` +
    `</div>` +
    `<small>当前累计托管支持率：<b>${t.support}%</b>（六类市民按历周意愿等权计票）</small>` +
    `</section>` +
    `</div>`
  );
}
