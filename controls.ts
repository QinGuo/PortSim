import { clockLabel, quality } from "./daylight";
import { cycle } from "./motion.ts";
import { getShopAssetMode, setShopAssetMode } from "./shop";

export type QualityGuardStats = {
  initialLevel: number;
  activeLevel: number;
  locked: boolean;
  autoDowngraded: boolean;
  downgradeCount: number;
  reason: string;
  maxSamples: number;
  isMobile: boolean;
  compressedTrimFormat: string;
};

declare global {
  interface Window {
    __PORTSIM_QUALITY_GUARD__?: QualityGuardStats;
  }
}

export function lightingPanel(parent: HTMLElement, refresh: () => void) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const isMobile =
    matchMedia("(pointer: coarse)").matches ||
    /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const devMem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  const state = {
    hour: 7.5,
    speed: reduced.matches ? 0 : 180,
    level: 1,
    locked: false,
    playing: false,
    rain: false,
  };
  try {
    const rawSaved = localStorage.getItem("portsim-quality");
    if (rawSaved !== null) {
      const saved = Number(rawSaved);
      if (quality[saved]) {
        state.level = saved;
        state.locked = true;
      }
    } else if (devMem !== undefined && devMem <= 2) {
      state.level = 0;
    }
  } catch {}
  const guardStats: QualityGuardStats = {
    initialLevel: state.level,
    activeLevel: state.level,
    locked: state.locked,
    autoDowngraded: false,
    downgradeCount: 0,
    reason: devMem !== undefined && devMem <= 2 && !state.locked ? "low-memory" : "",
    maxSamples: 0,
    isMobile,
    compressedTrimFormat: "pending",
  };
  if (typeof window !== "undefined") {
    window.__PORTSIM_QUALITY_GUARD__ = guardStats;
  }
  const panel = document.createElement("div");
  panel.className = "lighting";
  panel.hidden = true;
  parent.append(panel);
  const times = [
    ["黎明", 5.5],
    ["清晨", 7.5],
    ["正午", 13],
    ["落日", 18 + 1 / 3],
    ["蓝调", 19],
    ["夜晚", 22],
  ] as const;
  panel.innerHTML = `<div class="row"><strong>光与时间</strong><output>07:30</output><button aria-label="关闭光照设置">×</button></div>
 <input aria-label="港湾时间" type="range" min="0" max="1439" step="1">
 <div class="moments"></div><div class="rates"></div><div class="weathers"></div>
 <div class="levels"></div><div class="models"></div><small>时间与天气只影响景色，经营日由你推进。</small>`;
  const output = panel.querySelector("output")!,
    slider = panel.querySelector("input")!;
  const rateButtons: HTMLButtonElement[] = [],
    weatherButtons: HTMLButtonElement[] = [],
    qualityButtons: HTMLButtonElement[] = [],
    modelButtons: HTMLButtonElement[] = [];
  function sync() {
    output.value = clockLabel(state.hour);
    badge.textContent = output.value;
    slider.value = String(Math.floor(state.hour * 60 + 0.00001));
    rateButtons.forEach((b, i) =>
      b.setAttribute("aria-pressed", String([0, 180, 45][i] === state.speed)),
    );
    weatherButtons.forEach((b, i) =>
      b.setAttribute("aria-pressed", String(state.rain === (i === 1))),
    );
    qualityButtons.forEach((b, i) =>
      b.setAttribute("aria-pressed", String(state.level === i)),
    );
    modelButtons.forEach((b, i) =>
      b.setAttribute(
        "aria-pressed",
        String(getShopAssetMode() === (i === 0 ? "hd" : "legacy")),
      ),
    );
  }
  function manual(hour: number) {
    state.hour = hour;
    state.speed = 0;
    sync();
    refresh();
  }
  function add(group: string, label: string, click: () => void) {
    const b = document.createElement("button");
    b.textContent = label;
    b.onclick = click;
    panel.querySelector("." + group)!.append(b);
    return b;
  }
  for (const [label, h] of times) add("moments", label, () => manual(h));
  ["定格", "自然流逝", "延时"].forEach((label, i) => {
    const b = add("rates", label, () => {
      state.speed = [0, 180, 45][i];
      sync();
    });
    rateButtons.push(b);
  });
  ["晴朗", "海边微雨"].forEach((label, i) => {
    const b = add("weathers", label, () => {
      state.rain = i === 1;
      sync();
      refresh();
    });
    weatherButtons.push(b);
  });
  quality.forEach(({ name }, i) => {
    const b = add("levels", name, () => {
      state.level = i;
      state.locked = true;
      guardStats.activeLevel = i;
      guardStats.locked = true;
      try {
        localStorage.setItem("portsim-quality", String(i));
      } catch {}
      sync();
      refresh();
    });
    if (i === 3) b.title = "桌面级 4× MSAA + 半分辨率 GTAO + 接触阴影";
    qualityButtons.push(b);
  });
  ["精模店面", "原版方块"].forEach((label, i) =>
    modelButtons.push(
      add("models", label, () => {
        setShopAssetMode(i === 0 ? "hd" : "legacy");
        sync();
        refresh();
      }),
    ),
  );
  slider.oninput = () => manual(Number(slider.value) / 60);
  const close = () => (panel.hidden = true);
  const badge = document.createElement("button");
  badge.className = "suntime";
  badge.setAttribute("aria-label", "港湾光照与画质");
  badge.onclick = () => {
    panel.hidden = !panel.hidden;
    sync();
  };
  parent.append(badge);
  panel.querySelector("button")!.onclick = close;
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") close();
  });
  document.addEventListener("pointerdown", (e) => {
    if (
      !panel.contains(e.target as Node) &&
      !(e.target as Element).closest('[aria-label="切换光照"],.suntime')
    )
      close();
  });
  const cinema = document.createElement("button");
  cinema.className = "cinema";
  cinema.textContent = "▷ 电影漫游";
  cinema.setAttribute("aria-label", "电影漫游");
  parent.append(cinema);
  function stop() {
    state.playing = false;
    cinema.textContent = "▷ 电影漫游";
    cinema.setAttribute("aria-pressed", "false");
    parent.classList.remove("touring");
  }
  cinema.onclick = () => {
    if (state.playing) {
      stop();
      return;
    }
    state.playing = true;
    cinema.textContent = "Ⅱ 停止漫游";
    cinema.setAttribute("aria-pressed", "true");
    parent.classList.add("touring");
  };
  function motion() {
    if (reduced.matches) {
      stop();
      state.speed = 0;
    }
    for (const b of rateButtons.slice(1)) b.disabled = reduced.matches;
    cinema.disabled = reduced.matches;
    cinema.title = reduced.matches
      ? "系统已启用减少动态效果"
      : "缓慢环游临湾港";
    sync();
  }
  reduced.addEventListener("change", motion);
  motion();
  return {
    state,
    guardStats,
    autoDowngrade(reason: string, targetLevel?: number) {
      if (state.locked || state.level <= 0) return false;
      const next =
        targetLevel !== undefined
          ? Math.max(0, Math.min(state.level - 1, targetLevel))
          : state.level - 1;
      if (next >= state.level) return false;
      state.level = next;
      guardStats.activeLevel = next;
      guardStats.autoDowngraded = true;
      guardStats.downgradeCount++;
      guardStats.reason = reason;
      sync();
      return true;
    },
    stop,
    open() {
      panel.hidden = !panel.hidden;
      sync();
    },
    tick(dt: number) {
      if (state.speed > 0)
        state.hour = cycle(state.hour + (24 * dt) / state.speed, 24);
      const label = clockLabel(state.hour);
      if (!panel.hidden && output.value !== label) sync();
      if (badge.textContent !== label) badge.textContent = label;
    },
  };
}
