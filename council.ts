import type { City } from "./society.ts";
import { changeAiWithRatchet } from "./apex.ts";

export function isCradleLockBlockingL2(c: City): boolean {
  return Boolean(
    (c.apex?.cradle.pactWeeksLeft ?? 0) > 0 && (c.apex?.cradle.minAi ?? 0) > 2,
  );
}

export const petitions = [
  {
    name: "老周",
    title: "撤班后的岗位",
    request: "工牌交了，下一份工作在哪儿？我想学修吊机。",
    condition: "老周完成转岗培训",
    strike: "港工罢工 · 装运 −3 箱",
    answer: "开办职业培训",
    law: 9,
    fee: 8,
    other: "阿棠说，白班有了工资，夜班那桌客人却未必再来。",
  },
  {
    name: "阿棠",
    title: "保住早餐街",
    request: "街上没几家店开着，第二笼包子卖给谁？请把利润分给街坊。",
    condition: "恢复至少四店营业，或实行全民分红",
    strike: "商户罢市 · 少开 1 家店",
    answer: "居民持股",
    law: 3,
    fee: 0,
    other: "企业代表说，拿出利润分红，会减少下一轮设备投资。",
  },
  {
    name: "林岚",
    title: "谁能复核调度",
    request: "调度权交给了系统。它停掉一条线路，谁能拿到原始记录？",
    condition: "启用独立审计，或将 AI 限制在 L2 以内",
    strike: "技术员停研 · 科研 −6，最低为零",
    answer: "启用独立审计",
    law: 7,
    fee: 6,
    other: "值班主任希望保留自动调度，让工程师腾出手来巡线。",
  },
];
export type Voice = {
  trust: number;
  due: number;
  strike: boolean;
  rest: number;
  news: string;
};
const fresh = (): Voice => ({
  trust: 60,
  due: 0,
  strike: false,
  rest: 0,
  news: "",
});
export function voices(c: City): Voice[] {
  return c.mode === 0
    ? (c.log.at(-1)?.voices ?? Array.from({ length: 4 }, fresh))
    : Array.from({ length: 4 }, fresh);
}
type Conditions = { absent: boolean[]; trained: number; stores: number };
export function demands(c: City, r: Conditions) {
  return [
    r.absent[0] && !r.trained && !c.log.at(-1)?.families?.[0]?.trained,
    r.stores < 4 && !c.laws[1],
    c.ai >= 3 && !c.laws[7],
  ];
}
// Pending cases and today's industrial actions come only from the last close.
// Projecting a law, opening a hearing or reloading must never advance a case.
export function review(c: City, r: Conditions) {
  const current = voices(c),
    needs = demands(c, r);
  const maxDay = c.act4?.active ? 26 : 20;
  if (c.mode !== 0 || c.day > maxDay) return current;
  return current.map((prior, i) => {
    const v = {
      ...prior,
      news: "",
      strike: false,
      rest: Math.max(0, prior.rest - 1),
    };
    const change = (delta: number, text: string) => {
      v.trust = Math.max(0, Math.min(100, v.trust + delta));
      v.news = text + " · 信任 " + prior.trust + " → " + v.trust;
    };
    if (i === 3) {
      const was = c.log.at(-1)?.sharing ?? false;
      if (
        was !== c.laws[3] &&
        (!c.log.length || c.log.at(-1)?.sharing !== undefined)
      )
        change(
          c.laws[3] ? -8 : 4,
          c.laws[3] ? "企业反对分出留存利润" : "企业恢复留存利润",
        );
      return v;
    }
    const title = petitions[i].name;
    if (prior.strike) {
      v.rest = 2;
      change(
        needs[i] ? 0 : 8,
        title + " · " + petitions[i].strike + "，下周复工",
      );
    } else if (prior.due) {
      if (!needs[i]) {
        v.due = 0;
        const reason = [
          "转岗培训完成",
          r.stores >= 4 ? "营业恢复至 " + r.stores + " 家" : "全民分红生效",
          c.laws[7] ? "独立审计生效" : "AI 已降至 L" + c.ai,
        ][i];
        change(10, title + "撤回请愿 · " + reason);
      } else if (c.refused?.includes(i) || c.day >= prior.due) {
        v.due = 0;
        if (c.refused?.includes(i)) change(-15, title + "的请愿被驳回");
        else change(-10, title + "的请愿到期");
        v.strike = v.trust <= 45 && c.day < maxDay;
        v.rest = v.strike ? 0 : 2;
        v.news += v.strike ? " · 下周" + petitions[i].strike : " · 暂缓行动";
      } else change(-4, title + "等待答复");
    } else if (needs[i] && !prior.rest && c.day <= maxDay - 3) {
      v.due = c.day + 2;
      change(-6, title + "发起请愿 · 第 " + v.due + " 周截止");
    } else if (!needs[i] && v.trust < 60) v.trust++;
    return v;
  });
}
export const trustVote = (v: Voice[], i: number) =>
  Math.round((60 - (v[i === 5 ? 3 : i < 3 ? i : -1]?.trust ?? 60)) / 3);
export function respond(c: City, id: number) {
  const i = Math.floor(id / 10),
    choice = id % 10;
  const maxDay = c.act4?.active ? 26 : 20;
  if (!voices(c)[i]?.due || c.day > maxDay || !petitions[i]) return c;
  const refused = (c.refused ?? []).filter((k) => k !== i);
  if (choice === 2)
    return {
      ...c,
      refused: c.refused?.includes(i) ? refused : [...refused, i],
    };
  const laws = c.laws.slice();
  if (choice === 0) laws[petitions[i].law] = true;
  else if (choice === 1 && i === 1) laws[1] = true;
  else if (choice === 1 && i === 2) {
    if (isCradleLockBlockingL2(c)) return c;
    const res = changeAiWithRatchet({ ...c, refused }, Math.min(c.ai, 2));
    return res.blocked ? c : res.city;
  } else return c;
  return { ...c, refused, laws };
}
