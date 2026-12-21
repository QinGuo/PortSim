import {
  advance,
  success,
  names,
  parallel,
  read,
  techs,
  type State,
} from "./game.ts";
import { voice } from "./stories.ts";
import { portraitQuote } from "./portraits.ts";
import { renderReplayEraComparison } from "./sociology.ts";

export function quotation(day: State) {
  const { who, words } = voice(day);
  return portraitQuote(who, words);
}

export function replay(
  days: State[],
  target: number,
  show: (day: State | null) => void,
) {
  const { route, change } = parallel(days);
  const main = document.querySelector("main")!;
  const box = document.createElement("article");
  box.className = "journal";
  main.classList.add("replaying");
  main.append(box);
  let index = 0,
    other = false,
    timer = 0;
  const stop = () => {
    clearTimeout(timer);
    timer = 0;
  };
  function leave() {
    stop();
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
    const d = (other ? route : days)[index],
      r = read(d);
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
      return `<button data-route="${list === days ? 0 : 1}" aria-pressed="${active}">${title} · ${stat.lost ? "无人码头" : "夜班仍在"}<b>${day.total + stat.cargo} 箱 / ${stat.stores} 家</b><span>${verdict}</span></button>`;
    };
    const selected =
      document.activeElement instanceof HTMLElement
        ? document.activeElement.dataset
        : null;
    box.innerHTML = `<div class="row"><h2>第 ${d.day} 周 · ${names[d.action] || ["汽笛响起", "换班时分", "热浪前夕", "限电周", "早餐街", "万家灯火"][index]}</h2><button data-exit>返回结局</button></div>
    <div class="routes">${tab(days, "本局", !other)}${tab(route, "平行", other)}</div>
    <p>${techs[d.tech] || "科技未解锁"} · 本周 +${r.cargo} 箱 · 民意 ${r.mood}%</p>
    ${quotation(d)}<div class="timeline">${days.map((_, i) => `<button data-day="${i}" aria-label="第 ${i + 1} 周" aria-pressed="${index === i}">${i + 1}</button>`).join("")}<button data-play>${timer ? "暂停" : index === 5 ? "重播" : "播放"}</button></div>
    <p>平行线 · ${change}</p>
    ${renderReplayEraComparison(days, route, index)}`;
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
    if ("exit" in data) return leave();
    const playing = timer;
    stop();
    if ("day" in data) index = Number(data.day);
    if ("route" in data) other = data.route === "1";
    if ("play" in data && !playing) play();
    refresh();
  };
  document.addEventListener("keydown", keys);
  refresh();
  box.querySelector("button")!.focus({ preventScroll: true });
}
