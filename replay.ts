import {
  advance,
  success,
  names,
  parallel,
  marketAlternative,
  read,
  techs,
  type State,
} from "./game.ts";
import { orderLabel, orderTicket } from "./breakfast.ts";
import { voice } from "./stories.ts";
import { portraitQuote } from "./portraits.ts";
import { renderReplayEraComparison } from "./sociology.ts";
import { renderDialogueVoiceButton } from "./voices.ts";

export function quotation(
  day: State,
  activeVoiceId = -1,
  attr: "id" | "cmd" = "id",
) {
  const { who, words, voiceId } = voice(day);
  return portraitQuote(
    who,
    words,
    renderDialogueVoiceButton(voiceId, attr, activeVoiceId),
  );
}

export function replay(
  days: State[],
  target: number,
  show: (day: State | null) => void,
  firstWeek = 0,
  voiceHooks?: {
    play: (voiceId: number, onEnded?: () => void) => void;
    stop: () => void;
    activeId: () => number;
    autoVoice: () => boolean;
  },
) {
  const { route, change, example } = parallel(days);
  const market = marketAlternative(days);
  const main = document.querySelector("main")!;
  const box = document.createElement("article");
  box.className = "journal";
  main.classList.add("replaying");
  main.append(box);
  let index = firstWeek,
    compareMarket = false,
    other = false,
    timer = 0;
  const stop = () => {
    clearTimeout(timer);
    timer = 0;
  };
  function leave() {
    stop();
    voiceHooks?.stop();
    document.removeEventListener("keydown", keys);
    main.classList.remove("replaying");
    box.remove();
    show(null);
  }
  function keys(e: KeyboardEvent) {
    if (e.key === "Escape") leave();
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      stop();
      index = Math.max(
        0,
        Math.min(5, index + (e.key === "ArrowRight" ? 1 : -1)),
      );
      refresh();
    }
  }
  function play() {
    if (index === 5) index = 0;
    timer = window.setTimeout(() => {
      index++;
      if (index === 5) stop();
      else play();
      refresh();
    }, 4800);
  }
  function refresh() {
    if (index !== 5) compareMarket = false;
    const d = compareMarket && market ? market : (other ? route : days)[index],
      r = read(d);
    let marketToggle = "";
    if (index === 4) {
      marketToggle = `<button class="tang-switch" data-morning-next>下一周 · 再看阿棠的第三扇门 ›</button>`;
    } else if (market && index === 5 && !other) {
      const alt = read(market);
      const title = market.sites[1] < 0 ? "试试不建集市"
        : market.off[1] ? "试试暂停集市"
        : days[5].sites[1] < 0 ? "试建住宅旁集市" : "试试恢复集市";
      const counts = `${market.total + alt.cargo} 箱 / ${alt.stores} 家`;
      marketToggle = `<button class="tang-switch" data-market-compare aria-pressed="${compareMarket}">${compareMarket
        ? `假设 ${counts} · ${success(advance(market), target) ? "达标" : "未达标"} · 返回本局`
        : `${title} · ${counts} · 夜班已撤`}</button>`;
    }
    const tab = (list: State[], title: string, active: boolean) => {
      const day = list[index],
        stat = read(day);
      const verdict =
        index === 5
          ? success(advance(day), target)
            ? "已达标"
            : stat.stores < 3
              ? "店铺不足"
              : "装运不足"
          : "累计装运";
      return `<button data-route="${list === days ? 0 : 1}" aria-pressed="${active}">${title} · ${stat.lost ? day.off[2] ? "夜班已撤" : "无人码头" : "夜班仍在"}<b>${day.total + stat.cargo} 箱 / ${stat.stores} 家</b><span>${verdict}</span></button>`;
    };
    const selected =
      document.activeElement instanceof HTMLElement
        ? document.activeElement.dataset
        : null;
    box.innerHTML = `<div class="row"><h2>第 ${d.day} 周 · ${compareMarket ? "集市假设" : names[d.action] || ["汽笛响起", "换班时分", "热浪前夕", "限电周", "早餐街", "万家灯火"][index]}</h2><button data-exit>返回结局</button></div>
    <div class="routes">${tab(days, "本局", !other && !compareMarket)}${tab(route, example ? "示例" : "平行", other)}</div>
    ${marketToggle}
    <p class="tang-line">${index >= 4 ? `07:30 · 阿棠早点 · ${orderLabel(d)}` : techs[d.tech] || "科技未解锁"} · 本周 +${r.cargo} 箱</p>
    ${orderTicket(d)}${quotation(d, voiceHooks?.activeId() ?? -1)}<div class="timeline">${days.map((_, i) => `<button data-day="${i}" aria-label="第 ${i + 1} 周" aria-pressed="${index === i}">${i + 1}</button>`).join("")}<button data-play>${timer ? "暂停" : index === 5 ? "重播" : "播放"}</button></div>
    ${compareMarket ? "<p>仅改变第六周的集市。前五周、夜班和本局存档不变。</p>"
      : `<p>${example ? "示例" : "平行线"} · ${change}</p>${example ? "" : renderReplayEraComparison(days, route, index)}`}`;
    if (selected && "marketCompare" in selected)
      box.querySelector<HTMLElement>("[data-market-compare]")?.focus({ preventScroll: true });
    if (selected)
      for (const key of ["day", "route", "play"])
        if (key in selected)
          box
            .querySelector<HTMLElement>(`[data-${key}="${selected[key]}"]`)
            ?.focus({ preventScroll: true });
    show(d);
  }
  box.onclick = (e) => {
    const b = (e.target as HTMLElement).closest("button");
    if (!b) return;
    const data = b.dataset;
    if (data.id?.startsWith("playClip")) {
      e.stopPropagation();
      const clipId = Number(data.id.slice(8));
      voiceHooks?.play(clipId, () => refresh());
      refresh();
      return;
    }
    if ("exit" in data) return leave();
    const playing = timer;
    stop();
    if ("marketCompare" in data) {
      other = false;
      compareMarket = !compareMarket;
    } else compareMarket = false;
    if ("morningNext" in data) index = 5;
    if ("day" in data) index = Number(data.day);
    if ("route" in data) other = data.route === "1";
    if ("play" in data && !playing) play();
    refresh();
    if (voiceHooks?.autoVoice() && ("day" in data || "morningNext" in data || "route" in data || "marketCompare" in data)) {
      const cur = compareMarket && market ? market : (other ? route : days)[index];
      voiceHooks.play(voice(cur).voiceId, () => refresh());
    }
  };
  document.addEventListener("keydown", keys);
  refresh();
  box.querySelector("button")!.focus({ preventScroll: true });
}
