import { demands, isCradleLockBlockingL2, petitions, respond, voices, trustVote } from "./council.ts";
import {
  civicTrustVotes,
  defaultCivicAssembly,
  renderCivicClashCards,
} from "./civic-clash.ts";
import { economy, factions, type City } from "./society.ts";
import { avatarImg, type PortraitId } from "./portraits.ts";
import { PETITION_VOICE_BASE_ID, renderDialogueVoiceButton } from "./voices.ts";

const PETITION_AVATARS: readonly PortraitId[] = ["zhou", "tang", "lin"];

const signed = (x: number) => (x > 0 ? "+" + x : String(x));
export function hearing(
  c: City,
  done: boolean,
  diagnosisHtml = "",
  activeVoiceId = -1,
) {
  const current = voices(c),
    r = economy(c);
  const needs = demands(c, r);
  const parts = current
    .slice(0, 3)
    .map((v, i) => {
      if (!v.due && !v.strike) return "";
      const p = petitions[i],
        result = r.council[i];
      const reply = (choice: number, label: string) => {
        if (i === 2 && choice === 1 && isCradleLockBlockingL2(c)) {
          return `<button data-cmd="respond${i * 10 + choice}" disabled>🔒 接管锁 ≥L${c.apex!.cradle.minAi} 生效中 · ${label}<small>需启用《独立审计》或前往调度拔除《摇篮》接管锁</small></button>`;
        }
        const id = i * 10 + choice,
          after = respond(c, id),
          next = economy(after);
        const active =
          choice === 0 ? c.laws[p.law] : i === 1 ? c.laws[1] : c.ai < 3;
        const effect = !demands(after, next)[i];
        const impact =
          i === 1
            ? " · 营业 " +
              next.stores +
              " 家" +
              (choice === 0
                ? "，企业信任 " +
                  current[3].trust +
                  " → " +
                  next.council[3].trust
                : "")
            : i === 2 && choice === 1
              ? " · 装运 " + r.cargo + " → " + next.cargo + " 箱"
              : "";
        return `<button data-cmd="respond${id}" ${active ? "disabled" : ""}>${active ? "已实施 · " : ""}${label}<small>周收支 ${signed(r.budget)} → ${signed(next.budget)} · ${effect ? "可撤回请愿" : "诉求仍未满足"}${impact}</small></button>`;
      };
      const status = v.strike
        ? "本周行动"
        : v.due === c.day
          ? "本周截止"
          : "第 " + v.due + " 周截止";
      return `<article class="case"><div class="case-title"><span class="case-who">${avatarImg(PETITION_AVATARS[i] ?? "zhou", "avatar avatar-sm")}<b>${p.name} · ${p.title}</b></span><span>${status}</span></div>
 <p>“${p.request}”</p><div class="petition-voice-row">${renderDialogueVoiceButton(PETITION_VOICE_BASE_ID + i, "cmd", activeVoiceId)}</div><p>${p.other}</p>
 ${
   v.strike
     ? `<strong>${p.strike}，下周复工。</strong>`
     : `<p>撤回条件 · ${p.condition}</p><strong>周结预计 · ${result.news}</strong>
 ${reply(0, p.answer + (p.fee ? " · 每周 " + p.fee : ""))}
 ${i === 1 ? reply(1, "全民分红 · 每周 18") : i === 2 ? reply(1, "收回调度权至 L2") : ""}
 ${needs[i] ? `<button class="deny" data-cmd="respond${10 * i + 2}">${c.refused?.includes(i) ? "撤回驳回决定" : "驳回请愿 · 信任 −15"}</button>` : ""}
 <small>逾期或驳回后信任不高于 45，下周${p.strike}。</small>`
 }
 </article>`;
    })
    .join("");
  const cv = c.civic ?? defaultCivicAssembly();
  const cvVotes = civicTrustVotes(c);
  const clashHtml = renderCivicClashCards(c, done, activeVoiceId);
  const rows = [
    ...current.slice(0, 3).map((v, i) => {
      const next = done ? v : r.council[i];
      const a = trustVote(r.council, i);
      return `<div class="civic-row"><b>${factions[i]}</b><span>${v.trust}${next.trust !== v.trust ? " → " + next.trust : ""}</span><span>${signed(a)} 点</span></div>`;
    }),
    `<div class="civic-row"><b>${factions[3]}</b><span>${cv.youthTrust}</span><span>${signed(cvVotes.youth)} 点</span></div>`,
    `<div class="civic-row"><b>${factions[4]}</b><span>${cv.elderTrust}</span><span>${signed(cvVotes.elder)} 点</span></div>`,
    (() => {
      const v = current[3];
      const next = done ? v : r.council[3];
      const a = trustVote(r.council, 5);
      return `<div class="civic-row"><b>${factions[5]}</b><span>${v.trust}${next.trust !== v.trust ? " → " + next.trust : ""}</span><span>${signed(a)} 点</span></div>`;
    })(),
  ].join("");
  return `<div class="civic">${clashHtml}${parts ? `<p>方案可改，周结按实际政策和营业情况认定。</p>${parts}${diagnosisHtml}` : `${clashHtml ? "" : diagnosisHtml}${!clashHtml && !done ? "<p>目前没有待处理的请愿。若撤班后未转岗、营业不足四家且无全民分红，或 AI 达到 L3 且缺少独立审计，市民可在周结发起请愿。</p>" : ""}`}
 <h3>六阶层市民对市政厅的信任</h3><div class="civic-row"><span>群体</span><span>${done ? "最终" : "当前 → 周结"}</span><span>托管意愿修正</span></div>${rows}
 <p>信任从 60 开始。信任越低，越倾向把城市交给 AI。修正只作用于对应群体，各群体仍等权计票。</p>
 ${done ? "" : '<p>听证选择直接调整法典或委托，按周结实际状态结算。可在结束本周前修改。</p><button data-cmd="laws">调整法典</button><button data-cmd="dispatch">调整 AI 委托</button>'}
 ${done ? '<button data-cmd="log">回看年鉴中的请愿记录</button>' : ""}
 <button data-cmd="people">查看三户人家</button></div>`;
}
