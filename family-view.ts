import { households, net, type Account } from "./families.ts";
import { householdAvatarPair } from "./portraits.ts";
const delta = (n: number) => (n > 0 ? "+" + n : String(n));
export const funds = (n: number) => (n < 0 ? "欠款 " + -n : "存款 " + n);
export function familyCards(rows: Account[], preview: boolean) {
  return (
    '<div class="household-list">' +
    rows
      .map(
        (a, i) =>
          `<button class="household has-avatar" data-cmd="family${i}">${householdAvatarPair(i)}<span class="household-meta"><strong>${households[i].name} · ${a.job}</strong><small>${a.address}　${funds(a.balance)}</small><small>${a.change || a.note}</small></span><b>${delta(net(a))} ›</b></button>`,
      )
      .join("") +
    "</div><p>" +
    (preview ? "右侧为本周预计结余，周结入账。" : "右侧为最后一周的结余。") +
    "点击家庭回看每周账目。</p>"
  );
}
export function accountPage(
  history: Account[],
  who: number,
  day: number,
  preview: boolean,
) {
  const person = households[who],
    a = history.find((h) => h.day === day) ?? history[history.length - 1];
  const i = history.indexOf(a),
    last = history.length - 1;
  const lo = Math.min(0, ...history.map((h) => h.balance)),
    hi = Math.max(1, ...history.map((h) => h.balance));
  const y = (n: number) => Math.round(6 + (52 * (hi - n)) / (hi - lo));
  const x = (i: number) => 8 + (264 * i) / Math.max(1, last);
  const points = history.map((h, j) => x(j) + "," + y(h.balance)).join(" ");
  const netTotal = a.wage + a.dividend + a.share,
    spent = a.living + a.rent + a.extra;
  const entry = (name: string, n: number) =>
    `<div><span>${name}</span><b>${n}</b></div>`;
  const select = (index: number, label: string) =>
    `<button data-cmd="record${history[index]?.day ?? 0}" ${history[index] ? "" : "disabled"}>${label}</button>`;
  return `<div class="account">
 <div class="family-banner">${householdAvatarPair(who, "avatar-pair avatar-pair-lg")}<div><small>临湾市　/　家庭手记</small><h2>${person.name}${person.kin}</h2></div></div>
 <div class="wards">${households.map((h, j) => `<button data-cmd="switchFamily${j}" class="${j === who ? "dark" : ""}">${h.name}</button>`).join("")}</div>
 <h3>${a.job}　·　${a.address}</h3>
 <div class="account-total"><strong>${funds(a.balance)}</strong><span>当周结余 ${delta(net(a))}</span></div>
 <div class="balance-chart"><svg viewBox="0 0 280 66" role="img" aria-label="存款走势，低于零为欠款"><path d="M8 ${y(0)}H272" stroke="#b89e78" stroke-dasharray="4 3"/><polyline points="${points}" fill="none" stroke="#147973" stroke-width="2.4" stroke-linejoin="round"/>${history.map((h, j) => `<circle cx="${x(j)}" cy="${y(h.balance)}" r="${j === i ? 4.8 : 2.1}" fill="${j === i ? "#b34918" : "#147973"}"/>`).join("")}</svg><div>${history.map((h, j) => `<button aria-label="查看第 ${h.day} 周，${funds(h.balance)}" data-cmd="record${h.day}" style="left:${x(j) / 2.8}%;width:${Math.min(11, 94.28 / Math.max(1, last))}%"></button>`).join("")}</div></div>
 <div class="row">${select(i - 1, "上一周")}<b>第 ${a.day} 周 · ${preview && i === last ? "预计" : "已结算"}</b>${select(i + 1, "下一周")}</div>
 <blockquote>${a.change ? "<strong>" + a.change + "</strong>" : ""}${a.note}</blockquote>
 <div class="account-grid"><div>${entry("收入", netTotal)}${entry(who === 1 ? "营业净收入" : "工资与接单", a.wage)}${entry("全民分红", a.dividend)}${entry("持股分配", a.share)}</div><div>${entry("支出", spent)}${entry("生活", a.living)}${entry("房租", a.rent)}${entry("临时开支", a.extra)}</div></div>
 <p>周初${funds(a.opening)}，本周${net(a) >= 0 ? "结余" : "缺口"} ${Math.abs(net(a))}。</p>
 ${history[0].day > 1 ? "<p>旧档从第 \" + history[0].day + \" 周起记账，此前无家庭记录。</p>" : ""}
 <details><summary>回看工作、搬家与分配变化</summary>${history.map((h) => (h.change ? `<button data-cmd="record${h.day}">第 ${h.day} 周 · ${h.change}</button>` : "")).join("") || "<p>还没有变化。</p>"}</details>
 <p>家庭收支按游戏单位估算，不重复计入全城财政。新住宅减租，公共服务减生活费。欠款时搬去合租，有房源且存满 12 后搬回。</p></div>`;
}
