import { renderWeekSailStrip } from "./fx.ts";
import { households, net, temporary } from "./families.ts";
import { renderDockyardFollowupCard } from "./foundry.ts";
import { forecast, upcoming } from "./hazards.ts";
import {
  actTransitionCloseLabel,
  getStandardAct,
  isActTransitionWeek,
  renderActTransitionFrontispiece,
} from "./narrative.ts";
import { PORTRAITS } from "./portraits.ts";
import { renderFollowupCard } from "./shutdown.ts";
import {
  duration,
  economy,
  factions,
  issue,
  modes,
  tally,
  type City,
} from "./society.ts";
import { renderSocialCompassInline } from "./sociology.ts";
import { renderChronicleMasthead } from "./immersion.ts";
import { renderWeeklyStoryletCard } from "./storylets.ts";
import { isRenewalWindow } from "./treaties.ts";
import { renderVoteVoiceButton } from "./voices.ts";

const avgVotes = (votes: readonly number[]): number =>
  Math.round(votes.reduce((a, b) => a + b, 0) / Math.max(1, votes.length));

const signed = (n: number): string => (n > 0 ? "+" + n : String(n));

export interface CustodyPulse {
  cumulative: number;
  today: number;
  prevDay: number | null;
  delta: number;
  topFaction: string;
  topFactionDelta: number;
  independentGrids: number;
  hasExitLaw: boolean;
  hasSplitCash: boolean;
}

export function computeCustodyPulse(
  c: City,
  liveVotes?: readonly number[],
): CustodyPulse {
  const last = c.log.at(-1);
  const prev = c.log.length >= 2 ? c.log[c.log.length - 2] : undefined;
  const todayVotes = liveVotes ?? last?.votes ?? [50, 50, 50, 50, 50, 50];
  const today = avgVotes(todayVotes);
  const cumulative = c.log.length > 0 ? tally(c).support : today;
  const prevDay = prev ? avgVotes(prev.votes) : null;
  const delta = last && prev ? avgVotes(last.votes) - avgVotes(prev.votes) : 0;

  let topIdx = 0;
  let topDelta = 0;
  if (last && prev) {
    for (let i = 0; i < factions.length; i++) {
      const d = (last.votes[i] ?? 0) - (prev.votes[i] ?? 0);
      if (Math.abs(d) > Math.abs(topDelta)) {
        topDelta = d;
        topIdx = i;
      }
    }
  }

  return {
    cumulative,
    today,
    prevDay,
    delta,
    topFaction: factions[topIdx] ?? factions[0],
    topFactionDelta: topDelta,
    independentGrids: c.grid.filter((k, i) => k === 3 && !c.off[i]).length,
    hasExitLaw: !!c.laws[8],
    hasSplitCash: c.cash >= 80,
  };
}

export function renderCustodyReportBar(c: City): string {
  const p = computeCustodyPulse(c);
  const trendText =
    p.prevDay === null
      ? "首周基线"
      : p.delta === 0 && p.topFactionDelta === 0
        ? "风向持平"
        : p.topFactionDelta > 0
          ? `较上周 ${signed(p.delta)}% · ${p.topFaction}更倾向托管（+${p.topFactionDelta}%）`
          : p.topFactionDelta < 0
            ? `较上周 ${signed(p.delta)}% · ${p.topFaction}更愿留守（${p.topFactionDelta}%）`
            : `较上周 ${signed(p.delta)}%`;
  const gridOk = p.independentGrids >= 2;
  const meterTone = p.cumulative >= 55 ? " high" : p.cumulative >= 45 ? " mid" : "";
  return (
    `<div class="custody-pulse">` +
    `<div class="custody-pulse-top">` +
    `<span>🗳 公投托管风向 <b>${p.cumulative}%</b></span>` +
    `<small>${trendText}</small>` +
    `</div>` +
    `<div class="custody-meter${meterTone}" aria-hidden="true"><i style="width:${Math.max(4, Math.min(100, p.cumulative))}%"></i></div>` +
    `<div class="custody-pulse-chips">` +
    `<span class="${gridOk ? "ok" : ""}">独立电网 ${p.independentGrids}/2</span>` +
    `<span class="${p.hasExitLaw ? "ok" : ""}">退出法典 ${p.hasExitLaw ? "✓" : "○"}</span>` +
    `<span class="${p.hasSplitCash ? "ok" : ""}">分区资金 ${p.hasSplitCash ? "✓" : "○"}</span>` +
    `</div>` +
    `</div>`
  );
}

export function renderLawsCustodyPreview(
  c: City,
  liveVotes: readonly number[],
): string {
  const p = computeCustodyPulse(c, liveVotes);
  const stance = p.today >= 50 ? "过半赞成永久托管" : "多数倾向自主留守";
  return (
    `<div class="custody-inline-tip">` +
    `🗳 本周托管意愿 <b>${p.today}%</b>（${stance}） · 分区：电网 ${p.independentGrids}/2 · 退出法典 ${p.hasExitLaw ? "✓" : "○"}` +
    `</div>`
  );
}

export function renderDispatchAiCustodyHint(
  aiLevel: number,
  liveVotes: readonly number[],
): string {
  return `<p class="custody-inline-tip">🗳 当前 AI 委托 <b>L${aiLevel}</b>（每升 1 级全城托管意愿 +5% · 本周托管意愿 <b>${avgVotes(liveVotes)}%</b>）</p>`;
}

export function renderIssueCustodyBadge(
  c: City,
  liveVotes: readonly number[],
  rights: number,
  care: number,
): string {
  const sup = c.log.length > 0 ? tally(c).support : avgVotes(liveVotes);
  return `<div class="custody-inline-tip">🗳 公投风向：当前托管支持率 <b>${sup}%</b> · 自主权 ${rights} · 医疗 ${care}</div>`;
}

export interface DailySpotlight {
  badge: string;
  headline: string;
  body: string;
  avatarSrc?: string;
  avatarAlt?: string;
  witnessCmd?: string;
  witnessLabel?: string;
  isWeather?: boolean;
}

const CAST_PORTRAITS = [PORTRAITS.zhou, PORTRAITS.tang, PORTRAITS.lin] as const;

export function selectDailySpotlight(
  c: City,
  canFollow: boolean,
  activeProtests: readonly boolean[] = [false, false, false],
): DailySpotlight | null {
  const last = c.log.at(-1);
  if (!last) return null;
  const prev = c.log.length >= 2 ? c.log[c.log.length - 2] : undefined;
  const prevFam = prev?.families;
  const fam = last.families;

  // 1. Household Relocation (highest drama)
  if (c.mode === 0 && fam && prevFam) {
    const moveIdx = fam.findIndex((a, i) => prevFam[i]?.address !== a.address);
    if (moveIdx >= 0) {
      const a = fam[moveIdx];
      const toShared = a.address === temporary;
      return {
        badge: "🏠 街坊搬迁",
        headline: toShared
          ? `${households[moveIdx].name}一家搬进了渡口合租房`
          : `${households[moveIdx].name}一家搬回了${a.address}`,
        body: a.note,
        avatarSrc: CAST_PORTRAITS[moveIdx],
        avatarAlt: households[moveIdx].name,
        witnessCmd: canFollow ? `witnessMove${moveIdx}` : undefined,
        witnessLabel: `🎥 去街上看这一幕 · ${households[moveIdx].name}搬家`,
      };
    }
  }

  // 2. Collective Action / Strike / Boycott
  if (c.mode === 0 && fam) {
    const prevVoices = c.log[last.day - 2]?.voices;
    const yesterdayStrike = prevVoices
      ? prevVoices.findIndex((v) => v.strike)
      : -1;
    const todayStrike =
      yesterdayStrike < 0 ? activeProtests.findIndex(Boolean) : -1;
    const strikeWho = yesterdayStrike >= 0 ? yesterdayStrike : todayStrike;
    if (strikeWho >= 0) {
      const headlines = ["码头工人停工请愿", "早餐街联合罢市", "工程师暂停科研复核"];
      const todayNotes = [
        "老周和工友在码头举起旧工牌，本周少运 3 箱。",
        "阿棠收起蒸笼参与罢市，本周少开 1 家店。",
        "林岚递交复核申请，本周暂停 6 点科研。",
      ];
      const scenes = ["码头集会", "罢市现场", "电站集会"];
      return {
        badge: "✊ 街头集体行动",
        headline: headlines[strikeWho],
        body: yesterdayStrike >= 0 ? fam[strikeWho].note : todayNotes[strikeWho],
        avatarSrc: CAST_PORTRAITS[strikeWho],
        avatarAlt: households[strikeWho].name,
        witnessCmd: canFollow
          ? yesterdayStrike >= 0
            ? `witness${strikeWho}`
            : `witnessToday${strikeWho}`
          : undefined,
        witnessLabel: `🎥 去街上看这一幕 · ${scenes[strikeWho]}`,
      };
    }
  }

  // 3. Old Zhou Night-Shift / Career Turning Point
  if (
    c.mode === 0 &&
    fam &&
    ((last.day === 1 && fam[0].job !== "码头夜班") ||
      (prevFam && prevFam[0].job !== fam[0].job))
  ) {
    return {
      badge: "⚙ 夜班与岗位变局",
      headline: prevFam
        ? `老周：${prevFam[0].job} → ${fam[0].job}`
        : `旧港撤掉夜班 · 老周转为${fam[0].job}`,
      body: fam[0].note,
      avatarSrc: PORTRAITS.zhou,
      avatarAlt: "老周",
      witnessCmd: canFollow ? "witness0" : undefined,
      witnessLabel: "🎥 去街上看这一幕 · 跟随老周",
    };
  }

  // 4. Disaster Day
  if (last.weather) {
    const who = last.day === 10 ? 1 : 2;
    return {
      badge: "⛈ 上周灾情",
      headline: last.weather,
      body: fam ? fam[who].note : last.story,
      avatarSrc: CAST_PORTRAITS[who],
      avatarAlt: households[who].name,
      witnessCmd:
        c.mode === 0 && canFollow && fam ? `witness${who}` : undefined,
      witnessLabel: `🎥 去街上看灾后现场 · 跟随${households[who].name}`,
      isWeather: true,
    };
  }

  // 5. Daily Street Moment
  const changedWho = fam ? fam.findIndex((a) => a.change) : -1;
  const who = changedWho >= 0 ? changedWho : (last.day - 1) % 3;
  return {
    badge: "🏮 清晨街角",
    headline: fam ? `${households[who].name} · ${fam[who].job}` : "港湾电台",
    body: fam ? fam[who].note : last.story,
    avatarSrc: CAST_PORTRAITS[who],
    avatarAlt: households[who].name,
    witnessCmd: c.mode === 0 && canFollow && fam ? `witness${who}` : undefined,
    witnessLabel: `🎥 去街上看这一幕 · 跟随${households[who].name}`,
  };
}

export interface CompactReportParams {
  c: City;
  canFollow: boolean;
  activeProtests: readonly boolean[];
  news: string;
  cases: number;
  protestCount: number;
  budget: number;
  heat: boolean;
  hasTech: boolean;
  pendingIssueTitle?: string;
  activeVoiceId: number;
}

export function renderCompactDailyReport(p: CompactReportParams): string {
  const { c, canFollow, activeProtests, news, cases, protestCount } = p;
  const last = c.log.at(-1);
  if (!last) return "";
  const t = tally(c);
  const spot = selectDailySpotlight(c, canFollow, activeProtests);
  const alert = upcoming(c);
  const risk = forecast(c, alert?.day);
  const warning = alert
    ? (alert.day === c.day ? "本周" : "第 " + alert.day + " 周") + " · " + alert.name
    : "";

  const btn = (cmd: string, label: string, cls = "") =>
    `<button type="button" data-cmd="${cmd}" class="${cls}">${label}</button>`;

  let progLabel = `海港复兴 · 装运 ${t.cargo} / 320 箱`;
  let progPct = Math.min(100, Math.round((t.cargo / 320) * 100));
  if (c.mode === 1) {
    progLabel = `累计装运 ${t.cargo} / 96 箱`;
    progPct = Math.min(100, Math.round((t.cargo / 96) * 100));
  } else if (c.mode === 2) {
    progLabel = `当前收入 ${last.income} / 85`;
    progPct = Math.min(100, Math.round((last.income / 85) * 100));
  } else if (c.mode === 3) {
    const chGoals: [string, number, number][] = [
      ["临湾装运", t.cargo, 130],
      ["北辰科研", t.science, 45],
      ["星河自主权", last.rights, 80],
      ["晴沙收入", last.income, 90],
    ];
    const [lbl, cur, target] = chGoals[c.chapter] ?? chGoals[0];
    progLabel = `${lbl} ${cur} / ${target}`;
    progPct = Math.min(100, Math.round((cur / target) * 100));
  } else if (c.mode === 4) {
    progLabel = `自由沙盒 · 累计装运 ${t.cargo} 箱`;
    progPct = 100;
  }

  const storeGoal = c.mode === 2 ? 4 : 3;
  const storesOk = last.stores >= storeGoal;

  const extraStrips: string[] = [];
  if (last.weather && !spot?.isWeather) {
    extraStrips.push(
      `<div class="report-alert-line"><b>⛈ 上周灾情</b><span>${last.weather}</span></div>`,
    );
  }
  if (c.mode === 0 && [9, 12, 15, 18].includes(c.day)) {
    extraStrips.push(
      renderFollowupCard(c, p.activeVoiceId) +
        btn("dossier", "查看《谁能停机》卷宗"),
    );
  }
  if (c.mode === 0) {
    const dock = renderDockyardFollowupCard(c);
    if (dock) extraStrips.push(dock);
  }
  if (c.mode === 0 && isRenewalWindow(c.day)) {
    extraStrips.push(
      `<div class="report-alert-line"><b>📜 续约窗口</b><span>第 ${c.day} 周可复核三城合约退出与强制配额风险。</span></div>` +
        btn("trade", "前往《谁能退出》复核窗口"),
    );
  }
  if (cases || protestCount) {
    extraStrips.push(
      (news ? `<div class="report-news-line">💬 ${news}</div>` : "") +
        btn("council", "前往听证会", "primary"),
    );
  } else if (news) {
    extraStrips.push(`<div class="report-news-line">💬 ${news}</div>`);
  }

  const famStrip = last.families
    ? `<div class="report-family-strip"><small>上周家庭结余</small><div class="fam-pill-row">` +
      last.families
        .map(
          (a, i) =>
            `<button type="button" data-cmd="family${i}" class="fam-pill${net(a) < 0 ? " neg" : ""}">${households[i].name} <b>${signed(net(a))}</b></button>`,
        )
        .join("") +
      `</div></div>`
    : "";

  const tomorrowParts: string[] = [];
  if (alert && alert.day - c.day <= 2) {
    tomorrowParts.push(`⚠ ${warning}：${risk.summary}`);
  }
  if (p.hasTech) tomorrowParts.push("本周有技术突破可选");
  else if (p.pendingIssueTitle)
    tomorrowParts.push(`本周提案：${p.pendingIssueTitle}`);
  else if (p.heat) tomorrowParts.push("本周电网供给减少 12");
  else if (c.day === 3) tomorrowParts.push("下周用电高峰（−12 电）");
  else tomorrowParts.push(`预计本周财政 ${signed(p.budget)}`);

  const spotMood = spot?.isWeather
    ? " is-weather"
    : spot?.badge.includes("集体行动")
      ? " is-strike"
      : spot?.badge.includes("搬迁")
        ? " is-move"
        : "";
  const spotlightHtml = spot
    ? `<div class="report-spotlight${spotMood}">` +
      `<div class="spotlight-top">` +
      (spot.avatarSrc
        ? `<img class="spotlight-avatar" src="${spot.avatarSrc}" alt="${spot.avatarAlt ?? ""}" decoding="async">`
        : "") +
      `<div class="spotlight-head">` +
      `<span class="spotlight-badge">${spot.badge}</span>` +
      `<strong>${spot.headline}</strong>` +
      `</div>` +
      `</div>` +
      `<p>${spot.body}</p>` +
      (spot.witnessCmd
        ? `<button type="button" data-cmd="${spot.witnessCmd}" class="witness-btn">${spot.witnessLabel}</button>`
        : "") +
      `</div>`
    : "";

  const actEyebrow =
    c.mode === 0
      ? `${modes[c.mode]} · ${getStandardAct(c.day).shortTag} · 距公投 ${getStandardAct(c.day).weeksLeft} 周`
      : `${modes[c.mode]}　/　第 ${Math.min(c.day, duration(c))} 周`;
  const frontispiece = isActTransitionWeek(c.mode, c.day)
    ? renderActTransitionFrontispiece(c, p.activeVoiceId)
    : "";
  const storePillLabel =
    c.mode === 0
      ? `民生留灯 ${last.stores} / 3 家`
      : `早餐铺 ${last.stores} 家`;
  const curJobs = economy(c).jobs;
  const lastVal = last.cargo * 10;

  return (
    renderChronicleMasthead(last.day, modes[c.mode] ?? "临湾市") +
    `<small>${actEyebrow}</small>` +
    frontispiece +
    `<h2>上周 · ${last.action}</h2>` +
    renderWeekSailStrip(last.day, last.cargo, `财结 ${signed(p.budget)}`) +
    `<div class="report-mandate-card">` +
    `<div class="report-prog-row"><span>${progLabel}</span><small>上周 +${last.cargo} 箱${c.mode === 0 ? `（产值 ${lastVal}）` : ""}</small></div>` +
    `<div class="report-prog-track"><i style="width:${progPct}%"></i></div>` +
    `<div class="report-pills">` +
    `<span class="${storesOk ? "ok" : "bad"}">${storePillLabel}</span>` +
    (c.mode === 0 ? `<span>在岗 ${curJobs} 人</span>` : "") +
    `<span>收入 ${last.income}</span>` +
    `<span>民意 ${last.mood}%</span>` +
    `</div>` +
    (c.mode === 0 ? renderCustodyReportBar(c) : "") +
    (c.mode === 0 ? renderSocialCompassInline(c) : "") +
    `</div>` +
    spotlightHtml +
    renderWeeklyStoryletCard(c) +
    extraStrips.join("") +
    famStrip +
    `<div class="report-tomorrow">${tomorrowParts.join(" · ")}</div>` +
    btn("close", actTransitionCloseLabel(c.mode, c.day), "primary")
  );
}

export function renderVoteDuelSection(activeVoiceId = -1): string {
  return (
    `<div class="vote-duel">` +
    `<div class="duel-card duel-pro">` +
    `<img class="duel-avatar" src="${PORTRAITS.zhou}" alt="老周" decoding="async">` +
    `<div class="duel-body">` +
    `<div class="duel-head"><b>老周</b><span>赞成托管 · 三十年夜班港工</span></div>` +
    `<p>“我替这座城上了三十年夜班。现在我想休息，你为什么不许？”</p>` +
    renderVoteVoiceButton(0, activeVoiceId) +
    `</div>` +
    `</div>` +
    `<div class="duel-card duel-con">` +
    `<div class="duel-ferry-icon" aria-hidden="true">⛴</div>` +
    `<div class="duel-body">` +
    `<div class="duel-head"><b>渡轮乘客</b><span>投反对票 · 早班渡轮常客</span></div>` +
    `<p>“我投了反对票。明天早上，渡轮还开吗？”</p>` +
    renderVoteVoiceButton(1, activeVoiceId) +
    `</div>` +
    `</div>`
  );
}

export function pendingIssueShortTitle(c: City): string | undefined {
  const q = issue(c);
  if (!q) return undefined;
  return q.lines[0];
}
